"use client"

// Agregar varios clientes a un arquitecto de una vez.
// Los que ya tienen otro arquitecto se ven más oscuros con el nombre del arquitecto; al tildarlos se pide
// confirmar el cambio. Los que no tienen arquitecto se tildan directo.

import { useMemo, useState, useTransition } from "react"
import { AlertTriangle, Check, Loader2, Search, UserPlus, X } from "lucide-react"
import { asignarClientesArquitecto } from "../actions"
import type { IClienteParaAsignar } from "../queries"

const norm = (s: string | null | undefined) =>
  (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

interface Props {
  arquitecto: { id: string; nombre: string }
  clientes: IClienteParaAsignar[]
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function AgregarClientesModal({ arquitecto, clientes, onCerrar, onGuardado }: Props) {
  const [busqueda, setBusqueda] = useState("")
  const [elegidos, setElegidos] = useState<Set<string>>(new Set())
  const [confirmar, setConfirmar] = useState<IClienteParaAsignar | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [guardando, startTransition] = useTransition()

  // Los que ya son de este arquitecto no se listan
  const disponibles = useMemo(
    () => clientes.filter((c) => !c.arquitectos.some((a) => a.id === arquitecto.id)),
    [clientes, arquitecto.id]
  )
  const q = norm(busqueda.trim())
  const visibles = q
    ? disponibles.filter((c) => norm(c.nombre).includes(q) || norm(c.localidad).includes(q) || c.arquitectos.some((a) => norm(a.nombre).includes(q)))
    : disponibles

  const otrosArquitectos = (c: IClienteParaAsignar) => c.arquitectos.map((a) => a.nombre).join(", ")

  function alternar(c: IClienteParaAsignar) {
    if (elegidos.has(c.id)) {
      setElegidos((prev) => {
        const s = new Set(prev)
        s.delete(c.id)
        return s
      })
      return
    }
    // Con otro arquitecto: doble confirmación
    if (c.arquitectos.length > 0) return setConfirmar(c)
    setElegidos((prev) => new Set(prev).add(c.id))
  }

  function guardar() {
    setError(null)
    startTransition(async () => {
      const res = await asignarClientesArquitecto(arquitecto.id, [...elegidos])
      if (!res.success) return setError(res.error)
      const { agregados, cambiados } = res.data
      onGuardado(
        `Se agregaron ${agregados} cliente${agregados === 1 ? "" : "s"} a ${arquitecto.nombre}` +
          (cambiados > 0 ? ` (${cambiados} cambiado${cambiados === 1 ? "" : "s"} de arquitecto).` : ".")
      )
    })
  }

  const cambios = disponibles.filter((c) => elegidos.has(c.id) && c.arquitectos.length > 0).length

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Agregar clientes</h2>
            <p className="text-xs text-slate-500">a {arquitecto.nombre}</p>
          </div>
          <button type="button" onClick={onCerrar} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Cerrar">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar cliente, localidad o arquitecto..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {visibles.length === 0 && (
            <li className="px-4 py-10 text-center text-sm text-slate-500">
              {disponibles.length === 0 ? "Todos los clientes ya son de este arquitecto." : "Ningún cliente coincide con la búsqueda."}
            </li>
          )}
          {visibles.map((c) => {
            const marcado = elegidos.has(c.id)
            const conOtro = c.arquitectos.length > 0
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => alternar(c)}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                    marcado ? "bg-indigo-50" : conOtro ? "bg-slate-100 hover:bg-slate-200/70" : "hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                      marcado ? "border-indigo-600 bg-indigo-600 text-white" : conOtro ? "border-slate-400 bg-slate-200" : "border-slate-300 bg-white"
                    }`}
                  >
                    {marcado && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-semibold ${conOtro && !marcado ? "text-slate-500" : "text-slate-900"}`}>
                      {c.nombre}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {conOtro ? (
                        marcado ? (
                          <span className="font-semibold text-amber-700">Pasa de {otrosArquitectos(c)} a {arquitecto.nombre}</span>
                        ) : (
                          <>Asignado a <strong className="text-slate-600">{otrosArquitectos(c)}</strong></>
                        )
                      ) : (
                        c.localidad || "Sin arquitecto"
                      )}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <div className="space-y-2 border-t border-slate-200 p-3">
          {error && <p className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">{error}</p>}
          {cambios > 0 && (
            <p className="text-xs text-amber-700">
              {cambios} cliente{cambios === 1 ? "" : "s"} va{cambios === 1 ? "" : "n"} a cambiar de arquitecto.
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCerrar}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={elegidos.size === 0 || guardando}
              className="inline-flex flex-[2] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Agregar {elegidos.size > 0 ? `${elegidos.size} cliente${elegidos.size === 1 ? "" : "s"}` : "clientes"} a arquitecto
            </button>
          </div>
        </div>
      </div>

      {/* Doble confirmación: el cliente ya tiene otro arquitecto */}
      {confirmar && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">¿Cambiar de arquitecto?</h3>
                <p className="mt-1 text-sm text-slate-600">
                  <strong>{confirmar.nombre}</strong> está asignado a <strong>{otrosArquitectos(confirmar)}</strong>. ¿Querés pasarlo a{" "}
                  <strong>{arquitecto.nombre}</strong>?
                </p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmar(null)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  setElegidos((prev) => new Set(prev).add(confirmar.id))
                  setConfirmar(null)
                }}
                className="flex-1 rounded-xl bg-amber-600 px-3 py-2 text-sm font-bold text-white hover:bg-amber-700"
              >
                Sí, cambiar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
