// Archivos de las aberturas medidas (solo servidor): se guardan en Supabase Storage, bucket privado
// "mediciones", y en la tabla archivos_medicion queda la ruta. Para verlos se arman links firmados.

import { createClient } from "@supabase/supabase-js"
import { prisma } from "@/lib/prisma"
import {
  MAX_BYTES_ARCHIVO,
  textoLimiteArchivo,
  tipoArchivo,
  type IArchivoMedicion,
  type TipoArchivoMedicion,
} from "./archivos-tipos"

export const BUCKET_MEDICIONES = "mediciones"
/** Cuánto dura el link para ver un archivo */
const VENCE_LINK_SEG = 12 * 60 * 60

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("Falta la configuración de Supabase en el servidor")
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

let bucketVerificado = false
async function asegurarBucket() {
  if (bucketVerificado) return
  const sb = supabaseAdmin()
  const { data } = await sb.storage.getBucket(BUCKET_MEDICIONES)
  if (!data) {
    const { error } = await sb.storage.createBucket(BUCKET_MEDICIONES, { public: false, fileSizeLimit: MAX_BYTES_ARCHIVO })
    if (error && !/exist/i.test(error.message)) throw new Error(error.message)
  }
  bucketVerificado = true
}

function nombreSeguro(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(-80)
  return limpio || "archivo"
}

export interface ISubidaArchivo {
  ruta: string
  urlFirmada: string
}

/** Link firmado para subir un archivo a la abertura (vence a las 2 horas, lo pone Supabase). */
export async function iniciarSubidaArchivo(datos: {
  itemMedicionId: string
  nombre: string
  tamano: number
}): Promise<ISubidaArchivo> {
  if (datos.tamano > MAX_BYTES_ARCHIVO) throw new Error(textoLimiteArchivo(datos.tamano))
  const item = await prisma.itemMedicion.findUnique({ where: { id: datos.itemMedicionId }, select: { id: true } })
  if (!item) throw new Error("La abertura ya no existe en la medición")
  await asegurarBucket()
  const ruta = `${item.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${nombreSeguro(datos.nombre)}`
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_MEDICIONES).createSignedUploadUrl(ruta)
  if (error || !data) throw new Error(error?.message || "No se pudo preparar la subida")
  return { ruta, urlFirmada: data.signedUrl }
}

/** Registra el archivo ya subido. Si vuelve a llegar el mismo de la tablet, devuelve el que ya estaba. */
export async function registrarArchivo(datos: {
  itemMedicionId: string
  ruta: string
  nombre: string
  mime?: string | null
  tamano: number
  origen: "WEB" | "TABLET"
  idLocalTablet?: string | null
  usuarioId?: string | null
}): Promise<IArchivoMedicion> {
  if (!datos.ruta.startsWith(`${datos.itemMedicionId}/`)) throw new Error("Ruta de archivo inválida")
  if (datos.idLocalTablet) {
    const ya = await prisma.archivoMedicion.findUnique({ where: { idLocalTablet: datos.idLocalTablet } })
    if (ya) return (await serializar([ya]))[0]
  }
  // El archivo tiene que estar subido
  const carpeta = datos.ruta.slice(0, datos.ruta.lastIndexOf("/"))
  const nombreArchivo = datos.ruta.slice(datos.ruta.lastIndexOf("/") + 1)
  const { data: lista } = await supabaseAdmin().storage.from(BUCKET_MEDICIONES).list(carpeta, { search: nombreArchivo })
  const subido = lista?.find((f) => f.name === nombreArchivo)
  if (!subido) throw new Error("El archivo no terminó de subirse")
  const tamano = Number((subido.metadata as { size?: number } | null)?.size) || datos.tamano || 0
  const mime = datos.mime || (subido.metadata as { mimetype?: string } | null)?.mimetype || null

  const creado = await prisma.archivoMedicion.create({
    data: {
      itemMedicionId: datos.itemMedicionId,
      ruta: datos.ruta,
      nombre: datos.nombre.slice(0, 200) || nombreArchivo,
      tipo: tipoArchivo(mime, datos.nombre),
      mime,
      tamano,
      origen: datos.origen,
      idLocalTablet: datos.idLocalTablet || null,
      usuarioId: datos.usuarioId || null,
    },
  })
  return (await serializar([creado]))[0]
}

type FilaArchivo = {
  id: string
  itemMedicionId: string
  ruta: string
  nombre: string
  tipo: string
  mime: string | null
  tamano: number
  origen: string
  creadoEn: Date
}

async function serializar(filas: FilaArchivo[]): Promise<IArchivoMedicion[]> {
  if (filas.length === 0) return []
  let urls = new Map<string, string>()
  try {
    const { data } = await supabaseAdmin()
      .storage.from(BUCKET_MEDICIONES)
      .createSignedUrls(
        filas.map((f) => f.ruta),
        VENCE_LINK_SEG
      )
    urls = new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]))
  } catch (e) {
    console.error("No se pudieron armar los links de los archivos:", e)
  }
  return filas.map((f) => ({
    id: f.id,
    itemMedicionId: f.itemMedicionId,
    nombre: f.nombre,
    tipo: f.tipo as TipoArchivoMedicion,
    mime: f.mime,
    tamano: f.tamano,
    url: urls.get(f.ruta) ?? null,
    origen: f.origen,
    creadoEn: f.creadoEn.toISOString(),
  }))
}

/** Archivos de varias aberturas, agrupados por abertura (del más viejo al más nuevo). */
export async function archivosDeItems(itemMedicionIds: (string | null | undefined)[]): Promise<Map<string, IArchivoMedicion[]>> {
  const ids = [...new Set(itemMedicionIds.filter((x): x is string => Boolean(x)))]
  const res = new Map<string, IArchivoMedicion[]>()
  if (ids.length === 0) return res
  try {
    const filas = await prisma.archivoMedicion.findMany({
      where: { itemMedicionId: { in: ids } },
      orderBy: { creadoEn: "asc" },
    })
    for (const a of await serializar(filas)) {
      const lista = res.get(a.itemMedicionId) ?? []
      lista.push(a)
      res.set(a.itemMedicionId, lista)
    }
  } catch (e) {
    console.error("Error al obtener archivos de las aberturas:", e)
  }
  return res
}

export async function eliminarArchivo(id: string): Promise<void> {
  const a = await prisma.archivoMedicion.findUnique({ where: { id } })
  if (!a) return
  await supabaseAdmin().storage.from(BUCKET_MEDICIONES).remove([a.ruta])
  await prisma.archivoMedicion.delete({ where: { id } })
}

/**
 * Abertura del ERP a la que va un archivo de la tablet: por su id del ERP o, si la cortina se creó en la
 * tablet, por su código de la tablet dentro de esa medición.
 */
export async function resolverItemDesdeTablet(datos: {
  itemId?: string | null
  itemIdLocal?: string | null
  medicionIdServidor?: string | null
  medicionIdLocal?: string | null
}): Promise<string | null> {
  if (datos.itemId) {
    const it = await prisma.itemMedicion.findUnique({ where: { id: datos.itemId }, select: { id: true } })
    if (it) return it.id
  }
  if (!datos.itemIdLocal) return null
  const medicion = [
    ...(datos.medicionIdServidor ? [{ id: datos.medicionIdServidor }] : []),
    ...(datos.medicionIdLocal ? [{ idLocalTablet: datos.medicionIdLocal }] : []),
  ]
  if (medicion.length === 0) return null
  const it = await prisma.itemMedicion.findFirst({
    where: { idLocalTablet: datos.itemIdLocal, ambiente: { medicion: { OR: medicion } } },
    select: { id: true },
  })
  return it?.id ?? null
}
