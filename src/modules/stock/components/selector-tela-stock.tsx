"use client"

// Módulo: Stock & Inventario
// Elige a qué tela de las listas de precios corresponde un insumo, y de qué color.
// Con eso se descuenta sola al aceptar un presupuesto que la use.

import { useMemo, useState } from "react"
import { Link2, Search, X } from "lucide-react"
import { claveTela } from "@/modules/presupuestos/lib/tradicional"
import type { ITelaVinculable } from "../lib/telas-stock"

export interface TelaElegida {
  telaClave: string
  telaNombre: string
  telaColor: string
}

export const telaCompleta = (t: TelaElegida) => t.telaColor.trim() !== ""

interface SelectorTelaStockProps {
  telas: ITelaVinculable[]
  valor: TelaElegida | null
  onCambiar: (valor: TelaElegida | null) => void
}

export function SelectorTelaStock({ telas, valor, onCambiar }: SelectorTelaStockProps) {
  const [busqueda, setBusqueda] = useState("")

  const encontradas = useMemo(() => {
    const palabras = claveTela(busqueda).split(" ").filter(Boolean)
    if (palabras.length === 0) return []
    return telas
      .filter((t) => {
        const texto = claveTela(`${t.nombre} ${t.origen}`)
        return palabras.every((p) => texto.includes(p))
      })
      .slice(0, 30)
  }, [busqueda, telas])

  const colores = telas.find((t) => t.clave === valor?.telaClave)?.colores ?? []

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
        <Link2 className="h-3.5 w-3.5 text-indigo-600" />
        ¿Es una tela de las listas de precios?
      </p>

      {valor ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2">
            <span className="text-xs font-bold text-slate-900">{valor.telaNombre}</span>
            <button
              type="button"
              onClick={() => onCambiar(null)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
            >
              <X className="h-3 w-3" /> Cambiar
            </button>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Color <span className="text-red-500">*</span>
            {colores.length > 0 ? (
              <select
                value={valor.telaColor}
                onChange={(e) => onCambiar({ ...valor, telaColor: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-normal"
              >
                <option value="">— Elegí el color —</option>
                {valor.telaColor && !colores.includes(valor.telaColor) && (
                  <option value={valor.telaColor}>{valor.telaColor}</option>
                )}
                {colores.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                maxLength={80}
                value={valor.telaColor}
                onChange={(e) => onCambiar({ ...valor, telaColor: e.target.value })}
                placeholder="Ej. Gris Claro"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-normal"
              />
            )}
          </label>
          <p className="text-[11px] text-slate-500">
            Al aceptar un presupuesto con esta tela y este color, los metros se descuentan solos.
          </p>
        </div>
      ) : (
        <div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              // Enter elige la primera en vez de mandar el formulario
              onKeyDown={(e) => {
                if (e.key !== "Enter") return
                e.preventDefault()
                if (encontradas[0]) {
                  onCambiar({ telaClave: encontradas[0].clave, telaNombre: encontradas[0].nombre, telaColor: "" })
                  setBusqueda("")
                }
              }}
              placeholder="Buscala por nombre (si no es una tela, dejalo vacío)"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs"
            />
          </div>
          {busqueda.trim() !== "" && (
            <ul className="mt-1 max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
              {encontradas.length === 0 && (
                <li className="px-3 py-2 text-[11px] text-slate-500">No hay ninguna tela con ese nombre en las listas.</li>
              )}
              {encontradas.map((t) => (
                <li key={t.clave}>
                  <button
                    type="button"
                    onClick={() => {
                      onCambiar({ telaClave: t.clave, telaNombre: t.nombre, telaColor: "" })
                      setBusqueda("")
                    }}
                    className="block w-full px-3 py-2 text-left hover:bg-indigo-50"
                  >
                    <span className="block text-xs font-bold text-slate-900">{t.nombre}</span>
                    <span className="block text-[11px] text-slate-500">{t.origen}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
