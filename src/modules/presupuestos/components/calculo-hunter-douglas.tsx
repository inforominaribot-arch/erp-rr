"use client"

// Pestaña Hunter Douglas de la calculadora, con la lista Sunset: tela + accionamiento (según la grilla) − descuentos.

import { AlertTriangle, Tag } from "lucide-react"
import {
  telasDeLista,
  tipoTelaHD,
  TIPOS_TELA_HD,
  type IItemListaHD,
  type ResultadoCortinaHD,
  type TuboHD,
} from "../lib/hunter-douglas"
import { preciosTubos, TUBOS_HD } from "../lib/hunter-douglas"

export interface EstadoCalculoHD {
  tela: string
  estampada: boolean
  soloTela: boolean
  tuboElegido: TuboHD | null
}

interface CalculoHunterDouglasProps {
  lista: IItemListaHD[]
  vigencia: string | null
  estado: EstadoCalculoHD
  onCambiar: (estado: EstadoCalculoHD) => void
  resultado: ResultadoCortinaHD
  /** Nombre de la tela en la medición (para avisar si no se encontró en la lista) */
  telaMedicion?: string | null
}

const fechaCorta = (f: string) => f.split("-").reverse().slice(0, 2).join("/")

export function CalculoHunterDouglas({ lista, vigencia, estado, onCambiar, resultado, telaMedicion }: CalculoHunterDouglasProps) {
  const telas = telasDeLista(lista)
  const precios = preciosTubos(lista)
  const tela = telas.find((t) => t.nombre === estado.tela)
  const tipo = estado.tela ? tipoTelaHD(estado.tela) : null

  return (
    <div className="space-y-3">
      {telaMedicion && !estado.tela && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          La tela de la medición (&quot;{telaMedicion}&quot;) no se encontró en la lista HD: elegila.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-bold text-slate-700">Tela</label>
          <select
            value={estado.tela}
            onChange={(e) => onCambiar({ ...estado, tela: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
          >
            <option value="">— Elegí la tela —</option>
            {telas.map((t) => (
              <option key={t.nombre} value={t.nombre}>
                {t.nombre} · U$S {t.precio.toFixed(2)}/m²
              </option>
            ))}
          </select>
          {tipo && <p className="mt-1 text-[11px] text-slate-500">Tipo: {TIPOS_TELA_HD[tipo]}</p>}
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700">Accionamiento</label>
          <select
            value={estado.tuboElegido ?? ""}
            disabled={estado.soloTela}
            onChange={(e) => onCambiar({ ...estado, tuboElegido: (e.target.value || null) as TuboHD | null })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {estado.soloTela
                ? "Sin accionamiento (solo tela)"
                : resultado.posibles[0]
                ? `Automático: ${resultado.posibles[0]} (el más barato que entra)`
                : "Automático (no entra ninguno)"}
            </option>
            {TUBOS_HD.filter((t) => precios[t] !== undefined).map((t) => (
              <option key={t} value={t}>
                {t} · U$S {precios[t]?.toFixed(2)}/m{resultado.posibles.includes(t) ? "" : " · no entra"}
              </option>
            ))}
          </select>
          {!estado.soloTela && resultado.posibles.length > 0 && (
            <p className="mt-1 text-[11px] text-slate-500">Entran: {resultado.posibles.join(", ")}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
        <label className="inline-flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={estado.soloTela}
            onChange={(e) => onCambiar({ ...estado, soloTela: e.target.checked })}
          />
          Solo tela (+10 %)
        </label>
        <label className={`inline-flex items-center gap-1.5 ${tela?.precioEstampada == null ? "opacity-50" : ""}`}>
          <input
            type="checkbox"
            checked={estado.estampada}
            disabled={tela?.precioEstampada == null}
            onChange={(e) => onCambiar({ ...estado, estampada: e.target.checked })}
          />
          Estampada{tela?.precioEstampada != null ? ` (U$S ${tela.precioEstampada.toFixed(2)}/m²)` : ""}
        </label>
      </div>

      {resultado.usd !== null && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950 space-y-1">
          <div className="flex justify-between">
            <span>
              Tela {resultado.precioTela.toFixed(2)} × {resultado.areaCobrada.toFixed(2)} m²
              {resultado.area < 1 ? " (mínimo 1 m²)" : ""}
            </span>
            <span className="font-mono">U$S {(resultado.precioTela * resultado.areaCobrada).toFixed(2)}</span>
          </div>
          {!estado.soloTela && resultado.tubo && (
            <div className="flex justify-between">
              <span>
                Accionamiento {resultado.tubo} {resultado.precioTubo.toFixed(2)} × {resultado.anchoCobrado.toFixed(2)} m
              </span>
              <span className="font-mono">U$S {(resultado.precioTubo * resultado.anchoCobrado).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-emerald-200 pt-1 font-bold">
            <span>Precio de lista</span>
            <span className="font-mono">U$S {resultado.usdLista.toFixed(2)}</span>
          </div>
          {resultado.descuentos.map((d) => (
            <div key={d.nombre} className="flex justify-between text-emerald-800">
              <span className="inline-flex items-center gap-1">
                <Tag className="h-3 w-3" />− {d.porcentaje}% {d.nombre}
                {d.valeHasta ? ` (vale hasta el ${fechaCorta(d.valeHasta)})` : ""}
              </span>
            </div>
          ))}
          {estado.soloTela && <div className="text-emerald-800">+ 10 % solo tela</div>}
          <div className="flex justify-between border-t border-emerald-200 pt-1 text-sm font-black">
            <span>Precio HD</span>
            <span className="font-mono">U$S {resultado.usd.toFixed(2)}</span>
          </div>
          {resultado.valeHasta && (
            <p className="text-[11px] font-semibold text-amber-800">
              Este precio usa un descuento que vale para presupuestos hasta el {fechaCorta(resultado.valeHasta)}.
            </p>
          )}
        </div>
      )}

      {resultado.avisos.length > 0 && (
        <ul className="space-y-1">
          {resultado.avisos.map((a) => (
            <li key={a} className="flex items-start gap-1.5 text-xs text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              {a}
            </li>
          ))}
        </ul>
      )}

      {vigencia && <p className="text-[11px] text-slate-400">Lista HD Sunset: {vigencia}.</p>}
    </div>
  )
}
