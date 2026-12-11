// App del equipo: la comanda de trabajo completa (el mismo formato que imprime el ERP). Solo lectura.
// GET /api/equipo/comanda?id=<id de la comanda>

import { handleCorsPreflight, jsonResponse } from "@/lib/api-auth"
import { autenticarEquipo } from "@/modules/equipo/lib/auth"
import { obtenerComandaPorId } from "@/modules/comandas/queries"

export async function OPTIONS() {
  return handleCorsPreflight()
}

export async function GET(req: Request) {
  const auth = await autenticarEquipo(req)
  if (!auth.ok) return jsonResponse({ success: false, error: auth.error }, { status: 401 })

  const id = new URL(req.url).searchParams.get("id")
  if (!id || id.length > 64) return jsonResponse({ success: false, error: "Falta la comanda." }, { status: 400 })

  const comanda = await obtenerComandaPorId(id)
  if (!comanda) return jsonResponse({ success: false, error: "No se encontró la comanda." }, { status: 404 })
  return jsonResponse({ success: true, comanda })
}
