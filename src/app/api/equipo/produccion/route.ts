// App del equipo: el taller marca una cortina como lista (se fabrica) o llegó (de proveedor), o la desmarca.
// POST /api/equipo/produccion { itemId, listo }
// Cuando quedan todas, la comanda pasa a "Lista para instalar" y sale el aviso en la campana del ERP.

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { handleCorsPreflight, jsonResponse } from "@/lib/api-auth"
import { autenticarEquipo } from "@/modules/equipo/lib/auth"
import { marcarItemComanda } from "@/modules/comandas/lib/marcar-item"

const cuerpoSchema = z.object({ itemId: z.string().min(1).max(64), listo: z.boolean() })

export async function OPTIONS() {
  return handleCorsPreflight()
}

export async function POST(req: Request) {
  const auth = await autenticarEquipo(req)
  if (!auth.ok) return jsonResponse({ success: false, error: auth.error }, { status: 401 })
  if (!auth.usuario.puedeProduccion) {
    return jsonResponse({ success: false, error: "Tu usuario no puede marcar Producción." }, { status: 403 })
  }

  const val = cuerpoSchema.safeParse(await req.json().catch(() => null))
  if (!val.success) return jsonResponse({ success: false, error: "Datos inválidos" }, { status: 400 })

  try {
    const marcado = await marcarItemComanda(val.data.itemId, val.data.listo)
    if (!marcado) return jsonResponse({ success: false, error: "La cortina no existe." }, { status: 404 })

    revalidatePath("/produccion")
    revalidatePath("/comandas")
    revalidatePath(`/comandas/${marcado.comandaId}`)
    revalidatePath("/instalaciones")

    return jsonResponse({
      success: true,
      listo: marcado.completado,
      comandaLista: marcado.comandaEstado === "LISTO_PARA_INSTALAR",
    })
  } catch (error) {
    console.error("Error en POST /api/equipo/produccion:", error)
    return jsonResponse({ success: false, error: "No se pudo guardar. Probá de nuevo." }, { status: 500 })
  }
}
