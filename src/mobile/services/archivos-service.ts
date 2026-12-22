// Tablet: videos, fotos y audios de las aberturas.
// Se guardan en la tablet (funciona sin internet) y se suben al ERP en la sincronización, después de la
// medición (la cortina tiene que existir en el ERP). El archivo va directo a Supabase con un link firmado.

import type { IArchivoMedicion } from "@/modules/mediciones/lib/archivos-tipos"
import { subirConLinkFirmado } from "@/modules/mediciones/lib/archivos-tipos"
import {
  eliminarArchivoLocal,
  guardarArchivoLocal,
  obtenerArchivosLocales,
  obtenerConfiguracion,
  obtenerMedicionesLocales,
  type IArchivoLocal,
} from "./storage-service"

export interface IArchivoServidorTablet extends IArchivoMedicion {
  /** Código de la cortina en la tablet (si se creó ahí) */
  itemIdLocal: string | null
}

async function conexion() {
  const config = await obtenerConfiguracion()
  const base = config.erpUrl.replace(/\/+$/, "")
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (config.apiKey) headers["x-sync-api-key"] = config.apiKey
  return { base, headers }
}

export async function agregarArchivoTablet(datos: {
  medicionIdLocal: string
  itemId: string | null
  itemIdLocal: string
  archivo: File
}): Promise<IArchivoLocal> {
  const local: IArchivoLocal = {
    id: `arch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    medicionIdLocal: datos.medicionIdLocal,
    itemId: datos.itemId,
    itemIdLocal: datos.itemIdLocal,
    nombre: datos.archivo.name || "archivo",
    mime: datos.archivo.type || "",
    tamano: datos.archivo.size,
    blob: datos.archivo,
    creadoEn: new Date().toISOString(),
  }
  await guardarArchivoLocal(local)
  return local
}

/** Archivos que ya están en el ERP para esta medición (si hay internet). */
export async function obtenerArchivosServidor(medicion: {
  idLocal: string
  idServidor?: string | null
}): Promise<IArchivoServidorTablet[]> {
  const { base, headers } = await conexion()
  const params = new URLSearchParams({ medicionIdLocal: medicion.idLocal })
  if (medicion.idServidor) params.set("medicionId", medicion.idServidor)
  const resp = await fetch(`${base}/api/mediciones/archivos?${params}`, { headers })
  if (!resp.ok) throw new Error(`No se pudieron traer los archivos (${resp.status})`)
  const data = await resp.json()
  return data.success ? (data.archivos as IArchivoServidorTablet[]) : []
}

export async function borrarArchivoServidor(id: string): Promise<void> {
  const { base, headers } = await conexion()
  const resp = await fetch(`${base}/api/mediciones/archivos`, {
    method: "POST",
    headers,
    body: JSON.stringify({ accion: "borrar", id }),
  })
  const data = await resp.json().catch(() => null)
  if (!resp.ok || !data?.success) throw new Error(data?.error || `No se pudo borrar (${resp.status})`)
}

/**
 * Sube los archivos pendientes de las mediciones ya sincronizadas. No corta la sincronización:
 * devuelve cuántos subió y los errores (los que fallan quedan para la próxima).
 */
export async function subirArchivosPendientes(): Promise<{ subidos: number; errores: string[] }> {
  const pendientes = await obtenerArchivosLocales()
  if (pendientes.length === 0) return { subidos: 0, errores: [] }
  const mediciones = new Map((await obtenerMedicionesLocales()).map((m) => [m.idLocal, m]))
  const { base, headers } = await conexion()
  let subidos = 0
  const errores: string[] = []

  for (const a of pendientes) {
    const med = mediciones.get(a.medicionIdLocal)
    // La medición tiene que haber llegado al ERP primero (o se borró de la tablet: se intenta igual)
    if (med && !med.idServidor) continue
    // La cortina puede haber recibido su id del ERP después de agregar el archivo
    const item = med?.ambientes.flatMap((x) => x.items).find((it) => it.idLocal === a.itemIdLocal || (a.itemId && it.id === a.itemId))
    try {
      const respIni = await fetch(`${base}/api/mediciones/archivos`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          accion: "iniciar",
          itemId: item?.id || a.itemId,
          itemIdLocal: a.itemIdLocal,
          medicionIdServidor: med?.idServidor ?? null,
          medicionIdLocal: a.medicionIdLocal,
          nombre: a.nombre,
          tamano: a.tamano,
        }),
      })
      const ini = await respIni.json().catch(() => null)
      if (!respIni.ok || !ini?.success) {
        if (!ini?.reintentar) throw new Error(ini?.error || `Error ${respIni.status}`)
        continue
      }
      await subirConLinkFirmado(ini.urlFirmada, a.blob)
      const respConf = await fetch(`${base}/api/mediciones/archivos`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          accion: "confirmar",
          itemMedicionId: ini.itemMedicionId,
          ruta: ini.ruta,
          nombre: a.nombre,
          mime: a.mime || null,
          tamano: a.tamano,
          idLocal: a.id,
        }),
      })
      const conf = await respConf.json().catch(() => null)
      if (!respConf.ok || !conf?.success) throw new Error(conf?.error || `Error ${respConf.status}`)
      await eliminarArchivoLocal(a.id)
      subidos++
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error al subir"
      errores.push(`${a.nombre}: ${msg}`)
      await guardarArchivoLocal({ ...a, error: msg })
    }
  }
  return { subidos, errores }
}
