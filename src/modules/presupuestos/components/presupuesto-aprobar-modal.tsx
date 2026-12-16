"use client"

import { useState, useTransition, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  X,
  CheckCircle2,
  CheckCheck,
  Send,
  XCircle,
  FileEdit,
  Loader2,
  AlertCircle,
  Package,
  Layers,
  Ruler,
} from "lucide-react"
import type { EstadoPresupuesto } from "@/types"
import type { IPresupuestoDetalle } from "../types"
import { cambiarEstadoPresupuesto, verificarStockPresupuestoAction } from "../actions"
import type { IReporteDisponibilidadStock } from "../lib/explosion-materiales"
import { formatearPrecio } from "@/lib/utils"
import { agruparCortinas, etiquetaOpcion, medidasOpcion } from "../lib/alternativas"
import { NO_DESCONTAR, TelasADescontar, rollosPorDefecto } from "./telas-a-descontar"
import { conGasa } from "../lib/texto-presupuesto"

interface PresupuestoAprobarModalProps {
  abierto: boolean
  onCerrar: () => void
  presupuesto: IPresupuestoDetalle
}

export function PresupuestoAprobarModal({
  abierto,
  onCerrar,
  presupuesto,
}: PresupuestoAprobarModalProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [cargandoStock, setCargandoStock] = useState<boolean>(false)
  const [reporteStock, setReporteStock] = useState<IReporteDisponibilidadStock | null>(null)

  // De qué rollo se descuenta cada tela ("" = falta elegir, NO_DESCONTAR = no se descuenta)
  const [rollosElegidos, setRollosElegidos] = useState<Record<string, string>>({})
  const rieles = reporteStock?.materiales.filter((m) => m.tipo === "RIEL") ?? []

  const [estadoSeleccionado, setEstadoSeleccionado] = useState<EstadoPresupuesto>(
    presupuesto.estado === "BORRADOR" ? "ENVIADO" : "ACEPTADO_TOTAL"
  )

  // Cortinas del presupuesto con sus opciones (alternativas)
  const cortinas = useMemo(() => agruparCortinas(presupuesto.items), [presupuesto.items])
  const hayAlternativas = cortinas.some((c) => c.opciones.length > 1)

  // Opción elegida por el cliente en cada cortina (por defecto la ya aceptada o la principal)
  const [opcionElegida, setOpcionElegida] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      cortinas.map((c) => [c.clave, (c.opciones.find((o) => o.aceptado) ?? c.principal).id])
    )
  )

  // Para aceptación parcial: cortinas tildadas
  const [cortinasAceptadas, setCortinasAceptadas] = useState<string[]>(() => {
    // Si ya tiene cortinas aceptadas previamente, conservarlas; si no, todas tildadas por defecto
    const previas = cortinas.filter((c) => c.opciones.some((o) => o.aceptado)).map((c) => c.clave)
    return previas.length > 0 ? previas : cortinas.map((c) => c.clave)
  })

  // Ítems aprobados = opción elegida de cada cortina aceptada
  const itemsAceptados = useMemo(() => {
    const claves =
      estadoSeleccionado === "ACEPTADO_PARCIAL"
        ? cortinasAceptadas
        : cortinas.map((c) => c.clave)
    // Todas las cortinas de la opción elegida en cada capa aceptada
    return cortinas
      .filter((c) => claves.includes(c.clave))
      .flatMap((c) => {
        const elegida = c.opciones.find((o) => o.id === opcionElegida[c.clave]) ?? c.principal
        return elegida.filas.map((f) => f.id)
      })
  }, [cortinas, cortinasAceptadas, opcionElegida, estadoSeleccionado])
  const claveIdsAceptados = itemsAceptados.join(",")

  // Chequear stock cuando se selecciona ACEPTADO_TOTAL o ACEPTADO_PARCIAL
  useEffect(() => {
    if (
      !abierto ||
      (estadoSeleccionado !== "ACEPTADO_TOTAL" &&
        estadoSeleccionado !== "ACEPTADO_PARCIAL")
    ) {
      setReporteStock(null)
      return
    }

    let activo = true
    setCargandoStock(true)

    const idsAEvaluar = claveIdsAceptados ? claveIdsAceptados.split(",") : []

    verificarStockPresupuestoAction(presupuesto.id, idsAEvaluar)
      .then((res) => {
        if (!activo) return
        if (res.success && res.data) {
          setReporteStock(res.data)
          setRollosElegidos(rollosPorDefecto(res.data.telas))
        } else {
          setReporteStock(null)
        }
      })
      .catch((err) => {
        console.error("Error al consultar stock:", err)
      })
      .finally(() => {
        if (activo) setCargandoStock(false)
      })

    return () => {
      activo = false
    }
  }, [abierto, estadoSeleccionado, claveIdsAceptados, presupuesto.id])

  function toggleCortina(clave: string) {
    setCortinasAceptadas((prev) =>
      prev.includes(clave) ? prev.filter((c) => c !== clave) : [...prev, clave]
    )
  }

  function seleccionarTodos() {
    setCortinasAceptadas(cortinas.map((c) => c.clave))
  }

  function deseleccionarTodos() {
    setCortinasAceptadas([])
  }

  /** Botones para elegir la opción del cliente en una cortina con alternativas */
  function renderSelectorOpcion(c: (typeof cortinas)[number]) {
    if (c.opciones.length <= 1) return null
    return (
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {c.opciones.map((o, idx) => {
          const activa = (opcionElegida[c.clave] ?? c.principal.id) === o.id
          return (
            <button
              key={o.id}
              type="button"
              onClick={(e) => {
                e.preventDefault()
                setOpcionElegida((prev) => ({ ...prev, [c.clave]: o.id }))
              }}
              className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                activa
                  ? "border-emerald-500 bg-emerald-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {etiquetaOpcion(o, idx)} · {formatearPrecio(o.subtotal)}
            </button>
          )
        })}
      </div>
    )
  }

  // Cálculo en vivo de total parcial
  const itemsAceptadosDetalle = presupuesto.items.filter((it) =>
    itemsAceptados.includes(it.id)
  )
  const subtotalParcial = itemsAceptadosDetalle.reduce(
    (acc, it) => acc + it.subtotal,
    0
  )
  const totalParcial = Math.round(
    subtotalParcial * (1 - presupuesto.descuento / 100)
  )

  async function handleConfirmar() {
    setError(null)

    if (estadoSeleccionado === "ACEPTADO_PARCIAL" && itemsAceptados.length === 0) {
      setError("Debés tildar al menos una capa o ítem para la aceptación parcial.")
      return
    }

    const acepta = estadoSeleccionado === "ACEPTADO_PARCIAL" || estadoSeleccionado === "ACEPTADO_TOTAL"
    const telas = acepta ? reporteStock?.telas.telas : undefined
    const sinElegir = telas?.find((t) => !rollosElegidos[t.id])
    if (sinElegir) {
      setError(`Elegí de qué rollo se descuenta "${sinElegir.nombre}" (o "No descontar").`)
      return
    }
    // Si no se pudo consultar el stock, va sin esto y el servidor descuenta las que coinciden
    const descuentosTela = telas
      ?.filter((t) => rollosElegidos[t.id] !== NO_DESCONTAR)
      .map((t) => ({ productoId: rollosElegidos[t.id], metros: t.metros }))

    startTransition(async () => {
      const res = await cambiarEstadoPresupuesto({
        descuentosTela,
        id: presupuesto.id,
        estado: estadoSeleccionado,
        itemsAceptadosIds:
          estadoSeleccionado === "ACEPTADO_PARCIAL" || estadoSeleccionado === "ACEPTADO_TOTAL"
            ? itemsAceptados
            : undefined,
      })

      if (!res.success) {
        setError(res.error || "Ocurrió un error al actualizar el estado.")
        return
      }

      router.refresh()
      onCerrar()
    })
  }

  if (!abierto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
        {/* Encabezado */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 sm:px-6 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Gestionar Ciclo y Aprobación
              </h3>
              <p className="text-xs text-slate-500 line-clamp-1">
                Actualizá el estado comercial del presupuesto #PRE-
                {String(presupuesto.numero).padStart(4, "0")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto touch-scroll flex-1 min-h-0">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 border border-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Opciones de Estado */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Seleccionar Nuevo Estado
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* ENVIADO */}
              <button
                type="button"
                onClick={() => setEstadoSeleccionado("ENVIADO")}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  estadoSeleccionado === "ENVIADO"
                    ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Send className="h-4 w-4 text-blue-600 mt-0.5" />
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Presupuesto Enviado
                  </span>
                  <span className="text-[11px] text-slate-500">
                    En negociación. Actualiza el cliente a PRESUPUESTO_ENVIADO.
                  </span>
                </div>
              </button>

              {/* ACEPTADO TOTAL */}
              <button
                type="button"
                onClick={() => setEstadoSeleccionado("ACEPTADO_TOTAL")}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  estadoSeleccionado === "ACEPTADO_TOTAL"
                    ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <CheckCheck className="h-4 w-4 text-emerald-600 mt-0.5" />
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Aceptado Total
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Cliente aprueba el 100% de las cortinas presupuestadas.
                  </span>
                </div>
              </button>

              {/* ACEPTADO PARCIAL */}
              <button
                type="button"
                onClick={() => setEstadoSeleccionado("ACEPTADO_PARCIAL")}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  estadoSeleccionado === "ACEPTADO_PARCIAL"
                    ? "border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/20"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 text-indigo-600 mt-0.5" />
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Aceptado Parcial
                  </span>
                  <span className="text-[11px] text-slate-500">
                    El cliente aprueba sólo algunas cortinas del presupuesto.
                  </span>
                </div>
              </button>

              {/* RECHAZADO */}
              <button
                type="button"
                onClick={() => setEstadoSeleccionado("RECHAZADO")}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  estadoSeleccionado === "RECHAZADO"
                    ? "border-rose-500 bg-rose-50/60 ring-2 ring-rose-500/20"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <XCircle className="h-4 w-4 text-rose-600 mt-0.5" />
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Rechazado
                  </span>
                  <span className="text-[11px] text-slate-500">
                    El cliente no aprobó la cotización.
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Elección de opción en ACEPTACIÓN TOTAL (solo si hay alternativas) */}
          {estadoSeleccionado === "ACEPTADO_TOTAL" && hayAlternativas && (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/30 p-4">
              <div>
                <span className="text-xs font-bold text-emerald-950 block">
                  Opción elegida por el cliente
                </span>
                <span className="text-[11px] text-slate-500">
                  La comanda y el stock se calculan con la opción elegida en cada capa
                </span>
              </div>
              <div className="divide-y divide-emerald-100/80 rounded-xl border border-emerald-100 bg-white overflow-hidden max-h-56 overflow-y-auto">
                {cortinas
                  .filter((c) => c.opciones.length > 1)
                  .map((c) => (
                    <div key={c.clave} className="p-3 text-xs">
                      <span className="font-bold text-slate-900 block">
                        {c.principal.ambiente ? `[${c.principal.ambiente}] ` : ""}
                        {conGasa(c.principal.descripcion)}
                      </span>
                      {renderSelectorOpcion(c)}
                    </div>
                  ))}
              </div>
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-600 font-medium">Total con las opciones elegidas:</span>
                <div className="text-right">
                  <span className="text-sm font-black text-emerald-900 font-mono">
                    {formatearPrecio(totalParcial)}
                  </span>
                  {presupuesto.descuento > 0 && (
                    <span className="text-[10px] text-slate-400 block">
                      (Con {presupuesto.descuento}% desc.)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Selector de Cortinas en ACEPTACIÓN PARCIAL */}
          {estadoSeleccionado === "ACEPTADO_PARCIAL" && (
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-indigo-950 block">
                    Capas Aprobadas por el Cliente
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Se acepta cada capa entera (todas sus cortinas). La comanda va por abertura.
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={seleccionarTodos}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Todas
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={deseleccionarTodos}
                    className="font-bold text-slate-500 hover:underline"
                  >
                    Ninguna
                  </button>
                </div>
              </div>

              <div className="divide-y divide-indigo-100/80 rounded-xl border border-indigo-100 bg-white overflow-hidden max-h-56 overflow-y-auto">
                {cortinas.map((c) => {
                  const it = c.principal
                  const check = cortinasAceptadas.includes(c.clave)
                  const elegida =
                    c.opciones.find((o) => o.id === opcionElegida[c.clave]) ?? c.principal
                  return (
                    <div
                      key={c.clave}
                      className={`flex items-start justify-between p-3 text-xs transition ${
                        check ? "bg-indigo-50/40" : "hover:bg-slate-50"
                      }`}
                    >
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={check}
                          onChange={() => toggleCortina(c.clave)}
                          className="mt-0.5 h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <div>
                          <span className="font-bold text-slate-900 block whitespace-pre-line">
                            {it.ambiente ? `[${it.ambiente}] ` : ""}
                            {conGasa(it.descripcion)}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {medidasOpcion(elegida)}
                          </span>
                          {check && renderSelectorOpcion(c)}
                        </div>
                      </label>
                      <span className="font-bold font-mono text-slate-800">
                        {formatearPrecio(elegida.subtotal)}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Total Parcial Calculado */}
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-600 font-medium">
                  {cortinasAceptadas.length} de {cortinas.length} capas / ítems aprobados:
                </span>
                <div className="text-right">
                  <span className="text-sm font-black text-indigo-900 font-mono">
                    {formatearPrecio(totalParcial)}
                  </span>
                  {presupuesto.descuento > 0 && (
                    <span className="text-[10px] text-slate-400 block">
                      (Con {presupuesto.descuento}% desc.)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── PANEL DE ANÁLISIS DE STOCK & RIELES ── */}
          {(estadoSeleccionado === "ACEPTADO_TOTAL" ||
            estadoSeleccionado === "ACEPTADO_PARCIAL") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-900">
                    Disponibilidad de Materiales en Taller
                  </span>
                </div>
                {cargandoStock && (
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Verificando stock...
                  </span>
                )}
              </div>

              {reporteStock && (
                <div className="space-y-2.5">
                  <TelasADescontar
                    informe={reporteStock.telas}
                    elegidos={rollosElegidos}
                    onElegir={(id, productoId) => setRollosElegidos((prev) => ({ ...prev, [id]: productoId }))}
                  />

                  {/* Lista de Materiales y Rieles Calculados */}
                  {rieles.length > 0 && (
                    <div className="divide-y divide-slate-200/80 rounded-lg border border-slate-200 bg-white overflow-hidden text-xs">
                      {rieles.map((mat, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 hover:bg-slate-50/50"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">
                                {mat.nombre}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                                  mat.tieneStockSuficiente
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {mat.tieneStockSuficiente
                                  ? "Stock OK"
                                  : `Falta ${mat.faltante} ${mat.unidadMedida === "metro" ? "m" : "u"}`}
                              </span>
                            </div>
                            {mat.detalles && (
                              <p className="text-[11px] text-slate-500">
                                {mat.detalles}
                              </p>
                            )}
                          </div>

                          <div className="text-right text-[11px] font-mono shrink-0 pl-3">
                            <span className="text-slate-500 block">
                              Nec: <strong>{mat.cantidadRequerida}</strong> {mat.unidadMedida === "metro" ? "m" : "u"}
                            </span>
                            <span className="text-slate-400 text-[10px]">
                              Stock: {mat.stockActual} {mat.unidadMedida === "metro" ? "m" : "u"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie con Botones */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-4 sm:px-6 py-3.5 shrink-0">
          <button
            type="button"
            onClick={onCerrar}
            disabled={isPending}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 min-h-[44px] text-xs font-bold text-slate-700 hover:bg-slate-100 transition text-center"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            disabled={isPending || cargandoStock}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 min-h-[44px] text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition disabled:opacity-50"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
            <span>Confirmar Cambio de Estado</span>
          </button>
        </div>
      </div>
    </div>
  )
}
