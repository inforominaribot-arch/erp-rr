// App del equipo: el instalador marca qué cortinas quedaron colocadas.
// POST /api/equipo/instalacion { instalacionId, itemIds, comentario? }
// Todas → instalación completa. Algunas → parcial, y Administración agenda la vuelta.

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { handleCorsPreflight, jsonResponse } from "@/lib/api-auth"
import { autenticarEquipo } from "@/modules/equipo/lib/auth"
import { marcarCortinasInstaladas } from "@/modules/instalaciones/lib/marcar-instalacion"

const cuerpoSchema = z.object({
  instalacionId: z.string().min(1).max(64),
  itemIds: z.array(z.string().min(1).max(64)).min(1).max(200),
  comentario: z.string().max(1000).optional().nullable(),
})

export async function OPTIONS() {
  return handleCorsPreflight()
}

export async function POST(req: Request) {
  const auth = await autenticarEquipo(req)
  if (!auth.ok) return jsonResponse({ success: false, error: auth.error }, { status: 401 })
  if (!auth.usuario.puedeInstalar) {
    return jsonResponse({ success: false, error: "Tu usuario no puede marcar instalaciones." }, { status: 403 })
  }

  const val = cuerpoSchema.safeParse(await req.json().catch(() => null))
  if (!val.success) return jsonResponse({ success: false, error: "Datos inválidos" }, { status: 400 })

  try {
    const res = await marcarCortinasInstaladas(val.data)
    if (!res.ok) return jsonResponse({ success: false, error: res.error }, { status: 400 })

    revalidatePath("/instalaciones")
    revalidatePath(`/instalaciones/${val.data.instalacionId}`)
    revalidatePath("/instalaciones/taller")
    revalidatePath("/comandas")
    revalidatePath("/clientes")

    return jsonResponse({ success: true, estado: res.estado, faltan: res.faltan })
  } catch (error) {
    console.error("Error en POST /api/equipo/instalacion:", error)
    return jsonResponse({ success: false, error: "No se pudo guardar. Probá de nuevo." }, { status: 500 })
  }
}
