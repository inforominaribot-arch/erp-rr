// App del equipo (celular de Taller e Instalación): todo lo que muestra la app, de una vez (solo lectura).
// GET /api/equipo/datos · Authorization: Bearer <token de Supabase del usuario>

import { handleCorsPreflight, jsonResponse } from "@/lib/api-auth"
import { autenticarEquipo } from "@/modules/equipo/lib/auth"
import { obtenerDatosEquipo } from "@/modules/equipo/queries"

export async function OPTIONS() {
  return handleCorsPreflight()
}

export async function GET(req: Request) {
  const auth = await autenticarEquipo(req)
  if (!auth.ok) return jsonResponse({ success: false, error: auth.error }, { status: 401 })
  try {
    const datos = await obtenerDatosEquipo(auth.usuario)
    return jsonResponse({ success: true, ...datos })
  } catch (error) {
    console.error("Error en GET /api/equipo/datos:", error)
    return jsonResponse({ success: false, error: "No se pudieron traer los datos." }, { status: 500 })
  }
}
