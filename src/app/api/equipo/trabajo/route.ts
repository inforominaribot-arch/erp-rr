// App del equipo: el instalador marca como hecho un trabajo sin comanda (arreglo, tapizado…).
// POST /api/equipo/trabajo { trabajoId, comentario? }

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { handleCorsPreflight, jsonResponse } from "@/lib/api-auth"
import { autenticarEquipo } from "@/modules/equipo/lib/auth"
import { marcarTrabajoHecho } from "@/modules/instalaciones/lib/marcar-trabajo"

const cuerpoSchema = z.object({
  trabajoId: z.string().min(1).max(64),
  comentario: z.string().max(1000).optional().nullable(),
})

export async function OPTIONS() {
  return handleCorsPreflight()
}

export async function POST(req: Request) {
  const auth = await autenticarEquipo(req)
  if (!auth.ok) return jsonResponse({ success: false, error: auth.error }, { status: 401 })
  if (!auth.usuario.puedeInstalar) {
    return jsonResponse({ success: false, error: "Tu usuario no puede marcar trabajos." }, { status: 403 })
  }

  const val = cuerpoSchema.safeParse(await req.json().catch(() => null))
  if (!val.success) return jsonResponse({ success: false, error: "Datos inválidos" }, { status: 400 })

  try {
    const res = await marcarTrabajoHecho(val.data.trabajoId, val.data.comentario, { avisar: true })
    if (!res.ok) return jsonResponse({ success: false, error: res.error }, { status: 400 })
    revalidatePath("/instalaciones")
    return jsonResponse({ success: true })
  } catch (error) {
    console.error("Error en POST /api/equipo/trabajo:", error)
    return jsonResponse({ success: false, error: "No se pudo guardar. Probá de nuevo." }, { status: 500 })
  }
}
