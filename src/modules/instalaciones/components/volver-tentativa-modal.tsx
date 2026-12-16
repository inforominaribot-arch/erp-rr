"use client"

// Módulo: Agenda & Instalación
// Vuelve una colocación a gris (tentativa, sin horario). Si ya hay cortinas colocadas se marca cuáles
// falta terminar, y en cualquiera se puede indicar que hay que rehacerla y por qué (se cuentan los errores).

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, RotateCcw, X } from "lucide-react"
import type { IInstalacion } from "../types"
import { volverATentativa } from "../actions-agenda"
import { MOTIVOS_REHACER, type MotivoRehacer } from "../lib/trabajos"

interface Props {
  instalacion: IInstalacion
  onCerrar: () => void
  onListo?: () => void
}

type Situacion = "BIEN" | "FALTA" | "REHACER"

const COLOR_SITUACION: Record<Situacion, string> = {
  BIEN: "border-emerald-500 bg-emerald-600 text-white",
  FALTA: "border-slate-600 bg-slate-700 text-white",
  REHACER: "border-red-500 bg-red-600 text-white",
}

export function VolverTentativaModal({ instalacion, onCerrar, onListo }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [fecha, setFecha] = useState(instalacion.fecha.split("T")[0])
  const items = instalacion.comanda.items
  const [situacion, setSituacion] = useState<Record<string, Situacion>>(() =>
    Object.fromEntries(items.map((i) => [i.id, i.instalado ? "BIEN" : "FALTA"]))
  )
  const [motivos, setMotivos] = useState<Record<string, { motivo: MotivoRehacer | ""; detalle: string }>>({})

  const hayColocadas = items.some((i) => i.instalado)

  const opcionesDe = (instalado: boolean): Array<[Situacion, string]> => [
    ...(instalado ? ([["BIEN", "Colocada, quedó bien"]] as Array<[Situacion, string]>) : []),
    ["FALTA", instalado ? "Falta terminar" : "Falta colocar"],
    ["REHACER", "Hay que rehacerla"],
  ]

  const guardar = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const rehacer = items.filter((i) => situacion[i.id] === "REHACER")
    const sinMotivo = rehacer.find((i) => !motivos[i.id]?.motivo)
    if (sinMotivo) {
      setError(`Elegí por qué hay que rehacer "${sinMotivo.descripcion}".`)
      return
    }
    if (items.length > 0 && items.every((i) => situacion[i.id] === "BIEN")) {
      setError("Está todo colocado: marcá qué cortina falta terminar o hay que rehacer.")
      return
    }

    startTransition(async () => {
      const res = await volverATentativa({
        instalacionId: instalacion.id,
        fecha,
        faltanIds: items.filter((i) => i.instalado && situacion[i.id] === "FALTA").map((i) => i.id),
        rehacer: rehacer.map((i) => ({
          itemId: i.id,
          motivo: motivos[i.id].motivo as MotivoRehacer,
          detalle: motivos[i.id].detalle.trim() || undefined,
        })),
      })
      if (!res.success) {
        setError(res.error)
        return
      }
      router.refresh()
      onCerrar()
      onListo?.()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-600">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Volver a tentativa (gris)</h2>
              <p className="text-xs text-slate-500">
                {instalacion.comanda.cliente.nombre} · queda sin horario hasta que la vuelvas a agendar
              </p>
            </div>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-700">
              Día en que queda en el calendario
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900"
              />
            </label>

            <div>
              <p className="text-xs font-semibold text-slate-700">¿Cómo quedó cada cortina?</p>
              <p className="mb-2 text-[11px] text-slate-500">
                {hayColocadas
                  ? "Las que quedaron bien siguen marcadas como colocadas; las otras se agendan de nuevo."
                  : "Si alguna hay que rehacerla, marcala y elegí el motivo: queda anotado para contar los errores."}
              </p>
              <ul className="space-y-2">
                {items.map((i) => (
                  <li key={i.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
                    <p className="font-bold text-slate-900">
                      {i.ambiente ? `[${i.ambiente}] ` : ""}
                      {i.descripcion}
                      {i.ancho > 0 && (
                        <span className="font-mono font-normal text-slate-500">
                          {" "}
                          · {i.ancho}×{i.alto} m
                        </span>
                      )}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {opcionesDe(i.instalado).map(([valor, texto]) => (
                        <button
                          key={valor}
                          type="button"
                          aria-pressed={situacion[i.id] === valor}
                          onClick={() => setSituacion((p) => ({ ...p, [i.id]: valor }))}
                          className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                            situacion[i.id] === valor
                              ? COLOR_SITUACION[valor]
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {texto}
                        </button>
                      ))}
                    </div>
                    {situacion[i.id] === "REHACER" && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          aria-label={`Motivo para rehacer ${i.descripcion}`}
                          value={motivos[i.id]?.motivo ?? ""}
                          onChange={(e) =>
                            setMotivos((p) => ({
                              ...p,
                              [i.id]: { detalle: p[i.id]?.detalle ?? "", motivo: e.target.value as MotivoRehacer },
                            }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                        >
                          <option value="">— ¿Por qué? —</option>
                          {MOTIVOS_REHACER.map((m) => (
                            <option key={m.valor} value={m.valor}>
                              {m.nombre}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          maxLength={300}
                          aria-label={`Detalle para rehacer ${i.descripcion}`}
                          value={motivos[i.id]?.detalle ?? ""}
                          onChange={(e) =>
                            setMotivos((p) => ({ ...p, [i.id]: { motivo: p[i.id]?.motivo ?? "", detalle: e.target.value } }))
                          }
                          placeholder="Detalle (ej.: quedó 5 cm corta)"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 p-4">
            <button type="button" onClick={onCerrar} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-slate-700 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {isPending ? "Guardando..." : "Dejar en gris"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
