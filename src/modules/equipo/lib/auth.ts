// Módulo: App del equipo
// Quién hace la petición: la app manda el token de Supabase del usuario que entró (Authorization: Bearer).
// El rol del usuario en el ERP decide qué puede ver y marcar.

import { autenticarPeticionApi } from "@/lib/api-auth"
import { permisosDeRol, type IUsuarioEquipo, type RolEquipo } from "../types"

const ROLES: RolEquipo[] = ["ADMIN_GENERAL", "ADMINISTRACION", "TALLER", "INSTALACION"]

export async function autenticarEquipo(
  req: Request
): Promise<{ ok: true; usuario: IUsuarioEquipo } | { ok: false; error: string }> {
  const auth = await autenticarPeticionApi(req)
  if (!auth.autenticado || !auth.usuario) return { ok: false, error: auth.error || "No autorizado" }

  let rol = auth.usuario.rol as RolEquipo
  // Solo en desarrollo: probar la app como Taller o Instalación sin tener esos usuarios
  if (process.env.NODE_ENV === "development") {
    const rolPrueba = req.headers.get("x-rol-prueba") as RolEquipo | null
    if (rolPrueba && ROLES.includes(rolPrueba)) rol = rolPrueba
  }
  if (!ROLES.includes(rol)) return { ok: false, error: "Tu usuario no tiene acceso a la app." }

  return { ok: true, usuario: permisosDeRol(auth.usuario.nombre, rol) }
}
