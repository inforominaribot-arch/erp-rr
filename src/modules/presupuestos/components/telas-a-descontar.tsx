"use client"

// Módulo: Presupuestos
// Al aceptar: telas del presupuesto, de qué rollo del stock se descuenta cada una y si alcanza.

import { AlertTriangle } from "lucide-react"
import type { InformeTelas } from "../lib/telas-presupuesto"

/** Valor del selector para dejar una tela sin descontar */
export const NO_DESCONTAR = "NO"

const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 })
const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * Rollo propuesto para cada tela: el que coincide en tela y color. Si la tela está en stock pero no se
 * sabe el color queda sin elegir (hay que decidirlo); si no está en stock, no se descuenta.
 */
export function rollosPorDefecto(informe: InformeTelas): Record<string, string> {
  const usados = new Set(informe.telas.map((t) => t.productoId).filter(Boolean))
  return Object.fromEntries(
    informe.telas.map((t) => {
      // Presupuestos aceptados antes de que se descontara: no se descuentan salvo que se elija
      if (informe.aceptadoSinDescontar) return [t.id, NO_DESCONTAR]
      if (t.productoId) return [t.id, t.productoId]
      // Ya se había elegido un rollo a mano la vez anterior
      const anterior = Object.entries(informe.yaDescontado).find(([id, m]) => !usados.has(id) && m === t.metros)
      if (anterior) return [t.id, anterior[0]]
      return [t.id, t.hayEnOtroColor ? "" : NO_DESCONTAR]
    })
  )
}

interface TelasADescontarProps {
  informe: InformeTelas
  elegidos: Record<string, string>
  onElegir: (telaId: string, productoId: string) => void
}

export function TelasADescontar({ informe, elegidos, onElegir }: TelasADescontarProps) {
  if (informe.telas.length === 0) {
    return <p className="text-[11px] text-slate-500">Este presupuesto no lleva telas para descontar del stock.</p>
  }

  // Lo que sale de cada rollo en total (una misma tela puede estar en varias filas)
  const porRollo = new Map<string, number>()
  for (const t of informe.telas) {
    const id = elegidos[t.id]
    if (id && id !== NO_DESCONTAR) porRollo.set(id, r2((porRollo.get(id) ?? 0) + t.metros))
  }

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-600">
        Al confirmar se descuentan estos metros del stock. Si después se rechaza o vuelve a borrador, se devuelven.
      </p>
      {informe.aceptadoSinDescontar && (
        <p className="rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-semibold text-slate-600">
          Este presupuesto ya estaba aceptado sin descontar telas: solo se descuenta si elegís un rollo.
        </p>
      )}
      <ul className="divide-y divide-slate-200/80 overflow-hidden rounded-lg border border-slate-200 bg-white text-xs">
        {informe.telas.map((t) => {
          const elegido = elegidos[t.id] ?? ""
          return (
            <li key={t.id} className="space-y-1.5 p-2.5">
              <div className="flex items-start justify-between gap-3">
                <span className="font-bold text-slate-900">
                  {t.nombre}
                  <span className="font-semibold text-slate-600"> · {t.color || "sin color cargado"}</span>
                </span>
                <span className="shrink-0 font-mono font-bold text-slate-900">{fmt(t.metros)} m</span>
              </div>
              <p className="text-[11px] text-slate-500">{t.cortinas.join(" · ")}</p>
              <select
                aria-label={`Rollo del que se descuenta ${t.nombre}`}
                value={elegido}
                onChange={(e) => onElegir(t.id, e.target.value)}
                className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-semibold ${
                  elegido ? "border-slate-300 text-slate-900" : "border-amber-400 text-amber-900"
                }`}
              >
                {!elegido && <option value="">— Elegí de qué rollo se descuenta —</option>}
                <option value={NO_DESCONTAR}>No descontar del stock</option>
                {informe.productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} (hay {fmt(r2(p.stockActual + (informe.yaDescontado[p.id] ?? 0)))} m)
                  </option>
                ))}
              </select>
              {!t.productoId && t.hayEnOtroColor && (
                <p className="text-[11px] font-semibold text-amber-700">
                  Esta tela está en stock, pero el color no coincide o falta cargarlo.
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {[...porRollo].map(([id, metros]) => {
        const p = informe.productos.find((x) => x.id === id)
        if (!p) return null
        const queda = r2(p.stockActual + (informe.yaDescontado[id] ?? 0) - metros)
        if (queda >= 0) return null
        return (
          <p
            key={id}
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {p.nombre}: faltan {fmt(-queda)} m. Podés aceptar igual; el stock queda en {fmt(queda)} m.
            </span>
          </p>
        )
      })}
    </div>
  )
}
