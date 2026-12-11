// Sesión del usuario: entra con el mail y la contraseña del ERP y queda guardada en el celular.
import { createClient } from "@supabase/supabase-js"

export const supabase = createClient(
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL,
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, storageKey: "rr-equipo-sesion" } }
)
