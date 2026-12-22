// Archivos de las aberturas desde la tablet (video, foto, audio).
// GET  ?medicionId=<id del ERP>&medicionIdLocal=<código de la tablet> → archivos de esa medición
// POST { accion: "iniciar", itemId?, itemIdLocal?, medicionIdServidor?, medicionIdLocal?, nombre, tamano }
//      → { itemMedicionId, ruta, urlFirmada } (el archivo se sube directo a Supabase con esa URL)
// POST { accion: "confirmar", itemMedicionId, ruta, nombre, mime?, tamano, idLocal? } → archivo registrado
// POST { accion: "borrar", id }

import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { autenticarPeticionApi, handleCorsPreflight, jsonResponse } from "@/lib/api-auth"
import {
  archivosDeItems,
  eliminarArchivo,
  iniciarSubidaArchivo,
  registrarArchivo,
  resolverItemDesdeTablet,
} from "@/modules/mediciones/lib/archivos-servidor"

export async function OPTIONS() {
  return handleCorsPreflight()
}

const ROLES_ESCRITURA = ["ADMIN_GENERAL", "ADMINISTRACION"]

const accionSchema = z.discriminatedUnion("accion", [
  z.object({
    accion: z.literal("iniciar"),
    itemId: z.string().max(64).nullable().optional(),
    itemIdLocal: z.string().max(120).nullable().optional(),
    medicionIdServidor: z.string().max(64).nullable().optional(),
    medicionIdLocal: z.string().max(120).nullable().optional(),
    nombre: z.string().min(1).max(300),
    tamano: z.number().int().min(0),
  }),
  z.object({
    accion: z.literal("confirmar"),
    itemMedicionId: z.string().min(1).max(64),
    ruta: z.string().min(1).max(400),
    nombre: z.string().min(1).max(300),
    mime: z.string().max(120).nullable().optional(),
    tamano: z.number().int().min(0),
    idLocal: z.string().max(120).nullable().optional(),
  }),
  z.object({ accion: z.literal("borrar"), id: z.string().min(1).max(64) }),
])

const msg = (e: unknown, defecto: string) => (e instanceof Error && e.message ? e.message : defecto)

export async function GET(req: Request) {
  const auth = await autenticarPeticionApi(req)
  if (!auth.autenticado) return jsonResponse({ success: false, error: auth.error || "No autorizado" }, { status: 401 })

  const params = new URL(req.url).searchParams
  const medicionId = params.get("medicionId")
  const medicionIdLocal = params.get("medicionIdLocal")
  const or = [
    ...(medicionId ? [{ id: medicionId }] : []),
    ...(medicionIdLocal ? [{ idLocalTablet: medicionIdLocal }] : []),
  ]
  if (or.length === 0) return jsonResponse({ success: false, error: "Falta la medición" }, { status: 400 })

  const items = await prisma.itemMedicion.findMany({
    where: { ambiente: { medicion: { OR: or } } },
    select: { id: true, idLocalTablet: true },
  })
  const porItem = await archivosDeItems(items.map((i) => i.id))
  const archivos = items.flatMap((i) =>
    (porItem.get(i.id) ?? []).map((a) => ({ ...a, itemIdLocal: i.idLocalTablet }))
  )
  return jsonResponse({ success: true, archivos })
}

export async function POST(req: Request) {
  const auth = await autenticarPeticionApi(req)
  if (!auth.autenticado || !auth.usuario) {
    return jsonResponse({ success: false, error: auth.error || "No autorizado" }, { status: 401 })
  }
  if (!ROLES_ESCRITURA.includes(auth.usuario.rol)) {
    return jsonResponse({ success: false, error: "Solo Administración puede subir archivos" }, { status: 403 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ success: false, error: "JSON inválido" }, { status: 400 })
  }
  const datos = accionSchema.safeParse(body)
  if (!datos.success) return jsonResponse({ success: false, error: "Datos inválidos" }, { status: 400 })
  const d = datos.data

  try {
    if (d.accion === "iniciar") {
      const itemMedicionId = await resolverItemDesdeTablet(d)
      if (!itemMedicionId) {
        // La cortina todavía no llegó al ERP (se reintenta en la próxima sincronización)
        return jsonResponse({ success: false, error: "La cortina todavía no está en el ERP", reintentar: true }, { status: 409 })
      }
      const subida = await iniciarSubidaArchivo({ itemMedicionId, nombre: d.nombre, tamano: d.tamano })
      return jsonResponse({ success: true, itemMedicionId, ...subida })
    }
    if (d.accion === "confirmar") {
      const archivo = await registrarArchivo({
        itemMedicionId: d.itemMedicionId,
        ruta: d.ruta,
        nombre: d.nombre,
        mime: d.mime,
        tamano: d.tamano,
        origen: "TABLET",
        idLocalTablet: d.idLocal,
        usuarioId: auth.usuario.id,
      })
      return jsonResponse({ success: true, archivo })
    }
    await eliminarArchivo(d.id)
    return jsonResponse({ success: true })
  } catch (e) {
    console.error("Error en /api/mediciones/archivos:", e)
    return jsonResponse({ success: false, error: msg(e, "Error con el archivo") }, { status: 500 })
  }
}
