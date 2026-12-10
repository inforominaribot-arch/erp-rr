"use client"

// Subir la lista nueva en PDF de un proveedor con tablas de precios por medida (ej: MagicRoll)
// o la lista de cortinas roller de Rollershade.
// El PDF se lee acá en el navegador (puede pesar más de lo que acepta el servidor); al servidor va el texto.
// Primero muestra qué cambia en cada tabla y recién al confirmar guarda.

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, CheckCircle2, FileUp, Loader2, X } from "lucide-react"
import {
  aplicarListaMedidaAction,
  aplicarListaRollerAction,
  revisarListaMedidaAction,
  revisarListaRollerAction,
} from "../actions"
import type { IRevisionListaMedida } from "../lib/tablas-medida-pdf"

const pct = (n: number) => `${n >= 0 ? "+" : ""}${(n * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`

const ACCIONES = {
  medida: { revisar: revisarListaMedidaAction, aplicar: aplicarListaMedidaAction, grupo: "Tabla", unidades: "Medidas" },
  roller: { revisar: revisarListaRollerAction, aplicar: aplicarListaRollerAction, grupo: "Sección", unidades: "Ítems" },
}

export function SubirListaMedida({
  proveedorId,
  tipo = "medida",
  etiqueta = "Subir lista nueva (PDF)",
}: {
  proveedorId: string
  tipo?: keyof typeof ACCIONES
  etiqueta?: string
}) {
  const acciones = ACCIONES[tipo]
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [pendiente, startTransition] = useTransition()
  const [leyendo, setLeyendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paginas, setPaginas] = useState<string[][] | null>(null)
  const [revision, setRevision] = useState<IRevisionListaMedida | null>(null)
  const [cargada, setCargada] = useState<IRevisionListaMedida | null>(null)

  async function elegir(file: File) {
    setError(null)
    setRevision(null)
    setCargada(null)
    setLeyendo(true)
    let texto: string[][]
    try {
      const { leerPaginasPdf } = await import("../lib/listas-telas/leer-archivos")
      texto = await leerPaginasPdf(new Uint8Array(await file.arrayBuffer()))
    } catch {
      setLeyendo(false)
      setError("No se pudo leer el PDF. ¿Es la lista de precios del proveedor?")
      return
    } finally {
      if (input.current) input.current.value = ""
    }
    setLeyendo(false)
    startTransition(async () => {
      const r = await acciones.revisar(proveedorId, texto)
      if (r.success) {
        setPaginas(texto)
        setRevision(r.data)
      } else setError(r.error)
    })
  }

  function confirmar() {
    if (!paginas) return
    setError(null)
    startTransition(async () => {
      const r = await acciones.aplicar(proveedorId, paginas)
      if (r.success) {
        setCargada(r.data)
        setRevision(null)
        setPaginas(null)
        router.refresh()
      } else setError(r.error)
    })
  }

  function cancelar() {
    setRevision(null)
    setPaginas(null)
  }

  const ocupado = leyendo || pendiente

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) elegir(f)
          }}
        />
        {!revision && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => input.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
            {leyendo ? "Leyendo el PDF…" : pendiente ? "Revisando…" : etiqueta}
          </button>
        )}
      </div>

      {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

      {cargada && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <p className="font-bold">
            Lista cargada{cargada.vigencia ? ` (${cargada.vigencia})` : ""}: {cargada.celdasACambiar} precios actualizados.
          </p>
          <p>Para pasar los precios nuevos a los presupuestos abiertos, tocá “Recalcular presupuestos”.</p>
        </div>
      )}

      {revision && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
          <p className="text-xs font-bold text-slate-800">
            Revisá antes de cargar{revision.vigencia ? ` — ${revision.vigencia}` : ""}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wide text-slate-500">
                  <th className="py-1 pr-2">{acciones.grupo}</th>
                  <th className="py-1 pr-2 text-right">{acciones.unidades}</th>
                  <th className="py-1 pr-2 text-right">Cambian</th>
                  <th className="py-1 pr-2 text-right">Variación</th>
                  <th className="py-1">Estado</th>
                </tr>
              </thead>
              <tbody>
                {revision.tablas.map((t) => (
                  <tr key={t.tabla} className="border-t border-indigo-100 align-top">
                    <td className="py-1.5 pr-2">
                      <span className="font-semibold text-slate-800">{t.nombreModelo}</span>
                      {t.tabla !== t.nombreModelo && <span className="text-slate-400"> · {t.tabla}</span>}
                    </td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{t.celdas}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{t.problema && !t.cambian ? "—" : t.cambian}</td>
                    <td className="py-1.5 pr-2 text-right tabular-nums whitespace-nowrap">
                      {t.cambian > 0 ? (
                        <>
                          {pct(t.promedio)}{" "}
                          <span className="text-slate-400">
                            ({pct(t.minimo)} a {pct(t.maximo)})
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-1.5">
                      {t.ok && (t.cambian > 0 || !t.aviso) ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Coincide
                        </span>
                      ) : t.ok ? null : (
                        <span className="inline-flex items-start gap-1 font-semibold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-px" /> {t.problema}
                        </span>
                      )}
                      {t.aviso && <p className="text-amber-700">{t.aviso}</p>}
                      {t.detalles && t.detalles.length > 0 && (
                        <ul className="mt-0.5 space-y-0.5 text-amber-800">
                          {t.detalles.map((d) => (
                            <li key={d}>• {d}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {revision.tablas.some((t) => !t.ok) && (
            <p className="text-xs text-rose-700">
              Lo marcado en rojo no se carga: queda con los precios que tiene.
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={pendiente || revision.celdasACambiar === 0}
              onClick={confirmar}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {pendiente ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {revision.celdasACambiar === 0 ? "No hay precios que cambien" : `Cargar ${revision.celdasACambiar} precios nuevos`}
            </button>
            <button
              type="button"
              disabled={pendiente}
              onClick={cancelar}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" /> Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
