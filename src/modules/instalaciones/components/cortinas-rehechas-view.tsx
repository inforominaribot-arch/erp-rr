"use client"

// Módulo: Agenda & Instalación
// Conteo de errores: cortinas rehechas por motivo en el año elegido, y el listado.

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import type { ICortinaRehecha } from "../types"
import { MOTIVOS_REHACER, nombreMotivo } from "../lib/trabajos"
import { eliminarCortinaRehecha } from "../actions-agenda"

const ZONA = "America/Argentina/Buenos_Aires"
const anioDe = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { year: "numeric", timeZone: ZONA })

export function CortinasRehechasView({ registros }: { registros: ICortinaRehecha[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const anios = [...new Set(registros.map((r) => anioDe(r.creadoEn)))].sort().reverse()
  const [anio, setAnio] = useState("TODOS")
  const [motivo, setMotivo] = useState<string | null>(null)

  const delPeriodo = registros.filter((r) => anio === "TODOS" || anioDe(r.creadoEn) === anio)
  const lista = delPeriodo.filter((r) => !motivo || r.motivo === motivo)

  if (registros.length === 0) {
    return (
      <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Todavía no hay ninguna. Se anotan solas al volver una instalación a gris y marcar &quot;Hay que rehacerla&quot;.
      </p>
    )
  }

  const borrar = (r: ICortinaRehecha) => {
    if (!window.confirm(`¿Borrar del conteo "${r.descripcion}" de ${r.clienteNombre}?`)) return
    startTransition(async () => {
      const res = await eliminarCortinaRehecha(r.id)
      if (!res.success) window.alert(res.error)
      else router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Total: <b className="text-slate-900">{delPeriodo.length}</b>
        </p>
        <select
          aria-label="Año"
          value={anio}
          onChange={(e) => setAnio(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="TODOS">Todos los años</option>
          {anios.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {MOTIVOS_REHACER.map((m) => {
          const activo = motivo === m.valor
          return (
            <button
              key={m.valor}
              type="button"
              aria-pressed={activo}
              onClick={() => setMotivo(activo ? null : m.valor)}
              className={`rounded-xl border p-4 text-left ${
                activo ? "border-indigo-500 bg-indigo-50" : "border-slate-200 bg-white hover:border-indigo-300"
              }`}
            >
              <span className="block text-2xl font-black text-slate-900">
                {delPeriodo.filter((r) => r.motivo === m.valor).length}
              </span>
              <span className="text-xs font-semibold text-slate-600">{m.nombre}</span>
            </button>
          )
        })}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Cortina</th>
              <th className="px-4 py-3">Motivo</th>
              <th className="px-4 py-3">Anotó</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lista.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 text-slate-500">
                  {new Date(r.creadoEn).toLocaleDateString("es-AR", { timeZone: ZONA })}
                </td>
                <td className="px-4 py-3 font-bold text-slate-900">
                  {r.clienteNombre}
                  <span className="block font-mono text-[11px] font-normal text-slate-500">Comanda #{r.comandaNumero}</span>
                </td>
                <td className="px-4 py-3 text-slate-700">{r.descripcion}</td>
                <td className="px-4 py-3">
                  <span className="font-semibold text-slate-900">{nombreMotivo(r.motivo)}</span>
                  {r.detalle && <span className="block text-slate-500">{r.detalle}</span>}
                </td>
                <td className="px-4 py-3 text-slate-500">{r.registradoPor ?? "—"}</td>
                <td className="px-2 py-3">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => borrar(r)}
                    title="Borrar del conteo"
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {lista.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  Ninguna con ese motivo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
