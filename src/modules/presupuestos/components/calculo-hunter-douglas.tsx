"use client"

// Pestaña Hunter Douglas de la calculadora, con la lista Sunset: tipo de cortina → tela / lámina + accionamiento
// (según la grilla o las medidas de HD) + motores y opcionales − descuentos.

import { useState } from "react"
import { AlertTriangle, Plus, Tag, X } from "lucide-react"
import {
  accionamientosDeFamilia,
  CONFIG_FAMILIAS_HD,
  extrasDeFamilia,
  FAMILIAS_HD,
  OPCIONES_FAMILIA_HD,
  preciosTubos,
  telasDeLista,
  tipoTelaHD,
  TIPOS_TELA_HD,
  TUBOS_HD,
  type ExtraElegidoHD,
  type FamiliaHD,
  type IItemListaHD,
  type OpcionHD,
  type ResultadoCortinaHD,
  type TuboHD,
} from "../lib/hunter-douglas"

export interface EstadoCalculoHD {
  familia: FamiliaHD
  tela: string
  tela2: string
  opciones: Partial<Record<OpcionHD, boolean>>
  tuboElegido: TuboHD | null
  accionamiento: string | null
  extras: ExtraElegidoHD[]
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
const claseBase = "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
const claseCampo = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold disabled:bg-slate-100 disabled:text-slate-400"

export function CalculoHunterDouglas({ lista, vigencia, estado, onCambiar, resultado, telaMedicion }: CalculoHunterDouglasProps) {
  const { familia, opciones: op } = estado
  const cfg = CONFIG_FAMILIAS_HD[familia]
  const telas = telasDeLista(lista, familia)
  const tela = telas.find((t) => t.nombre === estado.tela)
  const tipo = estado.tela ? tipoTelaHD(estado.tela) : null
  const precios = preciosTubos(lista, Boolean(op.motorizada))
  const accionamientos = accionamientosDeFamilia(lista, familia)
  const extras = extrasDeFamilia(lista, familia)
  const [extraNuevo, setExtraNuevo] = useState("")
  const [cantidadNueva, setCantidadNueva] = useState("1")

  const usaTela = cfg.telas.length > 0 && !(familia === "VERTICAL" && op.soloRiel)
  const usaTubo = familia === "ENROLLABLE" && !op.soloTela
  const usaAccionamiento =
    accionamientos.length > 0 && !(familia === "DUO" && op.soloTela) && !(familia === "VERTICAL" && !op.soloRiel)

  function cambiarOpcion(id: OpcionHD, valor: boolean) {
    const nuevas = { ...op, [id]: valor }
    // Top Down y Top Down - Bottom Up se excluyen
    if (id === "topDown" && valor) nuevas.topDownBottomUp = false
    if (id === "topDownBottomUp" && valor) nuevas.topDown = false
    onCambiar({ ...estado, opciones: nuevas, ...(id === "motorizada" ? { tuboElegido: null } : {}) })
  }

  function agregarExtra() {
    const cantidad = Number(cantidadNueva.replace(",", "."))
    if (!extraNuevo || !(cantidad > 0)) return
    const otros = estado.extras.filter((e) => e.id !== extraNuevo)
    onCambiar({ ...estado, extras: [...otros, { id: extraNuevo, cantidad }] })
    setExtraNuevo("")
    setCantidadNueva("1")
  }

  // Extras agrupados por sección para el selector
  const secciones = [...new Set(extras.map((e) => e.seccion))]

  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs font-bold text-slate-700">Tipo de cortina HD</label>
        <select
          value={familia}
          onChange={(e) =>
            onCambiar({
              ...estado,
              familia: e.target.value as FamiliaHD,
              tela: "",
              tela2: "",
              opciones: {},
              tuboElegido: null,
              accionamiento: null,
              extras: [],
            })
          }
          className={claseCampo}
        >
          {(Object.keys(FAMILIAS_HD) as FamiliaHD[]).map((f) => (
            <option key={f} value={f}>
              {FAMILIAS_HD[f]}
            </option>
          ))}
        </select>
      </div>

      {telaMedicion && usaTela && !estado.tela && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          La tela de la medición (&quot;{telaMedicion}&quot;) no se encontró en la lista HD: elegila.
        </div>
      )}

      {OPCIONES_FAMILIA_HD[familia].length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-700">
          {OPCIONES_FAMILIA_HD[familia].map((o) => {
            const sinEstampada = o.id === "estampada" && tela?.precioEstampada == null
            return (
              <label key={o.id} className={`inline-flex items-center gap-1.5 ${sinEstampada ? "opacity-50" : ""}`}>
                <input
                  type="checkbox"
                  checked={Boolean(op[o.id])}
                  disabled={sinEstampada}
                  onChange={(e) => cambiarOpcion(o.id, e.target.checked)}
                />
                {o.texto}
                {o.id === "estampada" && tela?.precioEstampada != null ? ` (U$S ${tela.precioEstampada.toFixed(2)}/m²)` : ""}
              </label>
            )
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {usaTela && (
          <div>
            <label className="text-xs font-bold text-slate-700">{cfg.etiquetaTela}</label>
            <select value={estado.tela} onChange={(e) => onCambiar({ ...estado, tela: e.target.value })} className={claseCampo}>
              <option value="">— Elegí —</option>
              {telas.map((t) => (
                <option key={t.id} value={t.nombre}>
                  {t.nombre} · U$S {t.precio.toFixed(2)}/m²
                </option>
              ))}
            </select>
            {tipo && <p className="mt-1 text-[11px] text-slate-500">Tipo: {TIPOS_TELA_HD[tipo]}</p>}
          </div>
        )}

        {usaTela && familia === "CELULAR" && op.duolite && (
          <div>
            <label className="text-xs font-bold text-slate-700">Segunda tela (Duolite)</label>
            <select value={estado.tela2} onChange={(e) => onCambiar({ ...estado, tela2: e.target.value })} className={claseCampo}>
              <option value="">— Elegí —</option>
              {telas.map((t) => (
                <option key={t.id} value={t.nombre}>
                  {t.nombre} · U$S {t.precio.toFixed(2)}/m²
                </option>
              ))}
            </select>
          </div>
        )}

        {usaTubo && (
          <div>
            <label className="text-xs font-bold text-slate-700">Accionamiento{op.motorizada ? " (apto motor)" : ""}</label>
            <select
              value={estado.tuboElegido ?? ""}
              onChange={(e) => onCambiar({ ...estado, tuboElegido: (e.target.value || null) as TuboHD | null })}
              className={claseCampo}
            >
              <option value="">
                {resultado.posibles[0] ? `Automático: ${resultado.posibles[0]} (el más barato que entra)` : "Automático (no entra ninguno)"}
              </option>
              {TUBOS_HD.filter((t) => precios[t] !== undefined).map((t) => (
                <option key={t} value={t}>
                  {t} · U$S {precios[t]?.toFixed(2)}/m{resultado.posibles.includes(t) ? "" : " · no entra"}
                </option>
              ))}
            </select>
            {resultado.posibles.length > 0 && <p className="mt-1 text-[11px] text-slate-500">Entran: {resultado.posibles.join(", ")}</p>}
          </div>
        )}

        {usaAccionamiento && (
          <div>
            <label className="text-xs font-bold text-slate-700">
              {familia === "RIEL_SCORPIO" || familia === "RIEL_EXTENSIBLE" ? "Riel" : familia === "VERTICAL" ? "Riel" : "Accionamiento"}
              <span className="font-normal text-slate-400"> (por metro de ancho)</span>
            </label>
            <select
              value={estado.accionamiento ?? ""}
              onChange={(e) => onCambiar({ ...estado, accionamiento: e.target.value || null })}
              className={claseCampo}
            >
              {accionamientos.length > 1 && (
                <option value="">
                  {resultado.accionamientosPosibles[0] && familia !== "RIEL_SCORPIO"
                    ? `Automático: ${resultado.accionamientosPosibles[0]}`
                    : "— Elegí —"}
                </option>
              )}
              {accionamientos.map((a) => (
                <option key={a.id} value={a.descripcion}>
                  {a.descripcion} · U$S {a.precio.toFixed(2)}/m
                  {familia === "PANEL" || familia === "DUO"
                    ? resultado.accionamientosPosibles.includes(a.descripcion)
                      ? ""
                      : " · no entra"
                    : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {extras.length > 0 && (
        <div className="rounded-lg border border-slate-200 p-3 space-y-2">
          <p className="text-xs font-bold text-slate-700">Motores, emisores y opcionales</p>
          {estado.extras.length > 0 && (
            <ul className="space-y-1">
              {estado.extras.map((e) => {
                const it = lista.find((i) => i.id === e.id)
                return (
                  <li key={e.id} className="flex items-center justify-between gap-2 text-xs">
                    <span>
                      {e.cantidad} × {it?.descripcion ?? "Ítem que ya no está en la lista"}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCambiar({ ...estado, extras: estado.extras.filter((x) => x.id !== e.id) })}
                      className="text-slate-400 hover:text-rose-600"
                      title="Sacar"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <div className="flex gap-2">
            <select value={extraNuevo} onChange={(e) => setExtraNuevo(e.target.value)} className={`${claseBase} min-w-0 flex-1`}>
              <option value="">— Sumar motor, emisor u opcional —</option>
              {secciones.map((s) => (
                <optgroup key={s} label={s}>
                  {extras
                    .filter((x) => x.seccion === s)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.descripcion} · U$S {x.precio.toFixed(2)}
                        {x.unidad === "ml" ? "/m" : ""}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <input
              value={cantidadNueva}
              inputMode="decimal"
              onChange={(e) => setCantidadNueva(e.target.value)}
              className={`${claseBase} w-16 shrink-0 text-center`}
              aria-label="Cantidad"
            />
            <button
              type="button"
              onClick={agregarExtra}
              disabled={!extraNuevo}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-3 text-xs font-bold text-white disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> Sumar
            </button>
          </div>
        </div>
      )}

      {resultado.usd !== null && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950 space-y-1">
          {resultado.lineas.map((l, i) => (
            <div key={i} className="flex justify-between gap-3">
              <span>{l.texto}</span>
              <span className="font-mono whitespace-nowrap">U$S {l.usd.toFixed(2)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-emerald-200 pt-1 font-bold">
            <span>Precio de lista</span>
            <span className="font-mono">U$S {resultado.usdLista.toFixed(2)}</span>
          </div>
          {resultado.descuentos.map((d) => (
            <div key={d.nombre} className="flex justify-between text-emerald-800">
              <span className="inline-flex items-center gap-1">
                <Tag className="h-3 w-3" />− {d.porcentaje}% {d.nombre}
                {d.sobre === "MOTORES" ? " (sobre los motores)" : ""}
                {d.valeHasta ? ` (vale hasta el ${fechaCorta(d.valeHasta)})` : ""}
              </span>
            </div>
          ))}
          {op.soloTela && <div className="text-emerald-800">+ 10 % solo tela</div>}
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
