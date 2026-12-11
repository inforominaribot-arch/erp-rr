// Entrada con el usuario del ERP. Queda guardada: no hace falta volver a ponerla.

import { useState, type FormEvent } from "react"
import { supabase } from "../servicios/supabase"
import { Boton } from "./ui"

export function Ingreso({ mensaje }: { mensaje?: string | null }) {
  const [email, setEmail] = useState("")
  const [clave, setClave] = useState("")
  const [error, setError] = useState<string | null>(mensaje ?? null)
  const [entrando, setEntrando] = useState(false)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEntrando(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave })
    setEntrando(false)
    if (err) setError(err.message === "Invalid login credentials" ? "El correo o la contraseña no son correctos." : "No se pudo entrar. Revisá internet.")
  }

  return (
    <div className="flex h-full flex-col">
      <header className="bg-indigo-700 px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <h1 className="text-[24px] font-extrabold">RR Equipo</h1>
        <p className="opacity-85">Taller e Instalación</p>
      </header>
      <form onSubmit={entrar} className="flex-1 overflow-y-auto px-5 py-6">
        <p className="text-slate-600">Entrá con tu usuario del sistema. Queda guardado: no hace falta volver a ponerlo.</p>
        <label htmlFor="email" className="mb-1.5 mt-5 block font-bold">
          Correo
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border-2 border-slate-300 bg-white p-3.5"
        />
        <label htmlFor="clave" className="mb-1.5 mt-4 block font-bold">
          Contraseña
        </label>
        <input
          id="clave"
          type="password"
          autoComplete="current-password"
          required
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="w-full rounded-xl border-2 border-slate-300 bg-white p-3.5"
        />
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 font-bold text-red-700">{error}</p>}
        <div className="mt-3">
          <Boton tipo="submit" disabled={entrando}>
            {entrando ? "Entrando…" : "Entrar"}
          </Boton>
        </div>
      </form>
    </div>
  )
}
