"use client"

// Descuentos del proveedor (Hunter Douglas): se cargan a mano con % y fechas y bajan el precio al cliente.
// En los presupuestos cada descuento deja de valer 2 días antes de la fecha de fin; al terminar llega un aviso.

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Plus, Tag, Trash2, X } from "lucide-react"
import {
  descuentoVigente,
  fechaLocal,
  FAMILIAS_DESCUENTO_HD,
  familiasDeDescuento,
  TIPOS_TELA_HD,
  ultimoDiaPresupuesto,
  type FamiliaDescuentoHD,
  type IDescuentoHD,
  type TipoTelaHD,
} from "@/modules/presupuestos/lib/hunter-douglas"
import { guardarDescuentoProveedor, quitarDescuentoProveedor } from "../actions"

interface DescuentosProveedorProps {
  proveedorId: string
  descuentos: IDescuentoHD[]
  /** Telas de la lista, para elegir telas puntuales */
  telas: string[]
  puedeAdministrar: boolean
}

interface Borrador {
  id?: string
  nombre: string
  porcentaje: string
  /** Vacío = todas las cortinas HD */
  familias: FamiliaDescuentoHD[]
  tiposTela: TipoTelaHD[]
  telas: string[]
  desde: string
  hasta: string
}

const VACIO: Borrador = { nombre: "", porcentaje: "", familias: [], tiposTela: [], telas: [], desde: "", hasta: "" }
type FamiliaConNombre = keyof typeof FAMILIAS_DESCUENTO_HD
const fechaAR = (f: string) => f.split("-").reverse().join("/")

function alcance(d: IDescuentoHD): string {
  const familias = familiasDeDescuento(d.familia)
  const partes = [
    familias.length === 0
      ? "Todas las cortinas HD"
      : familias.map((f) => FAMILIAS_DESCUENTO_HD[f as FamiliaConNombre] ?? f).join(", "),
  ]
  if (d.tiposTela.length) partes.push(d.tiposTela.map((t) => TIPOS_TELA_HD[t as TipoTelaHD] ?? t).join(", "))
  if (d.telas.length) partes.push(`solo ${d.telas.join(", ")}`)
  return partes.join(" · ")
}

export function DescuentosProveedor({ proveedorId, descuentos, telas, puedeAdministrar }: DescuentosProveedorProps) {
  const router = useRouter()
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  const hoy = fechaLocal()

  function editar(d: IDescuentoHD) {
    setError(null)
    setBorrador({
      id: d.id,
      nombre: d.nombre,
      porcentaje: String(d.porcentaje),
      familias: familiasDeDescuento(d.familia),
      tiposTela: d.tiposTela as TipoTelaHD[],
      telas: d.telas,
      desde: d.desde ?? "",
      hasta: d.hasta ?? "",
    })
  }

  function guardar() {
    if (!borrador) return
    setError(null)
    iniciar(async () => {
      const r = await guardarDescuentoProveedor({
        id: borrador.id,
        proveedorId,
        nombre: borrador.nombre,
        porcentaje: Number(borrador.porcentaje.replace(",", ".")),
        familia: borrador.familias.length === 0 ? "TODAS" : borrador.familias.join(","),
        tiposTela: borrador.tiposTela,
        telas: borrador.telas,
        desde: borrador.desde || null,
        hasta: borrador.hasta || null,
      })
      if (!r.success) return setError(r.error)
      setBorrador(null)
      router.refresh()
    })
  }

  function quitar(d: IDescuentoHD) {
    if (!confirm(`¿Sacar el descuento "${d.nombre}"? Deja de aplicarse en los presupuestos nuevos.`)) return
    iniciar(async () => {
      const r = await quitarDescuentoProveedor(d.id)
      if (!r.success) return setError(r.error)
      router.refresh()
    })
  }

  function alternar<T>(lista: T[], valor: T): T[] {
    return lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]
  }

  return (
    <section id="descuentos" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs scroll-mt-20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Tag className="h-4 w-4 text-emerald-600" />
            Descuentos para presupuestar
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
            Se aplican solos en la calculadora HD, uno sobre otro, y bajan el precio al cliente. Los que tienen fecha de fin
            dejan de valer en los presupuestos 2 días antes; cuando terminan llega un aviso a la campana.
          </p>
        </div>
        {puedeAdministrar && !borrador && (
          <button
            type="button"
            onClick={() => {
              setError(null)
              setBorrador(VACIO)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" /> Nuevo descuento
          </button>
        )}
      </div>

      {descuentos.length === 0 && !borrador && <p className="mt-4 text-xs text-slate-400">No hay descuentos cargados.</p>}

      {descuentos.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-400">
                <th className="py-2 pr-3">Descuento</th>
                <th className="py-2 pr-3 text-right">%</th>
                <th className="py-2 pr-3">A qué se aplica</th>
                <th className="py-2 pr-3">Vigencia</th>
                <th className="py-2 pr-3">Estado</th>
                {puedeAdministrar && <th className="py-2" />}
              </tr>
            </thead>
            <tbody>
              {descuentos.map((d) => {
                const vigente = descuentoVigente(d, hoy)
                const vencido = Boolean(d.hasta && hoy > ultimoDiaPresupuesto(d.hasta))
                return (
                  <tr key={d.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3 font-bold text-slate-800">{d.nombre}</td>
                    <td className="py-2 pr-3 text-right font-mono font-bold">{d.porcentaje}%</td>
                    <td className="py-2 pr-3 text-slate-600">{alcance(d)}</td>
                    <td className="py-2 pr-3 text-slate-600">
                      {!d.desde && !d.hasta
                        ? "Siempre"
                        : `${d.desde ? fechaAR(d.desde) : "…"} al ${d.hasta ? fechaAR(d.hasta) : "…"}`}
                      {d.hasta && (
                        <span className="block text-[11px] text-slate-400">
                          En presupuestos hasta el {fechaAR(ultimoDiaPresupuesto(d.hasta))}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {vigente ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-700">Se aplica</span>
                      ) : vencido ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-700">Terminó</span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-600">Todavía no empezó</span>
                      )}
                    </td>
                    {puedeAdministrar && (
                      <td className="py-2 text-right whitespace-nowrap">
                        <button type="button" onClick={() => editar(d)} className="p-1 text-slate-400 hover:text-slate-700" title="Editar">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => quitar(d)} disabled={pendiente} className="p-1 text-slate-400 hover:text-rose-600" title="Sacar">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {borrador && (
        <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-slate-800">{borrador.id ? "Editar descuento" : "Nuevo descuento"}</h3>
            <button type="button" onClick={() => setBorrador(null)} className="text-slate-400 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="sm:col-span-2 text-xs font-bold text-slate-700">
              Nombre
              <input
                value={borrador.nombre}
                onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })}
                placeholder="Ej: Promoción Roller Black Out y Screen"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
              />
            </label>
            <label className="text-xs font-bold text-slate-700">
              Porcentaje
              <input
                value={borrador.porcentaje}
                inputMode="decimal"
                onChange={(e) => setBorrador({ ...borrador, porcentaje: e.target.value })}
                placeholder="15"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
              />
            </label>
<div />
            <label className="text-xs font-bold text-slate-700">
              Desde
              <input
                type="date"
                value={borrador.desde}
                onChange={(e) => setBorrador({ ...borrador, desde: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
              />
            </label>
            <label className="text-xs font-bold text-slate-700">
              Hasta
              <input
                type="date"
                value={borrador.hasta}
                onChange={(e) => setBorrador({ ...borrador, hasta: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
              />
            </label>
            <p className="sm:col-span-2 self-end text-[11px] text-slate-500">
              Sin fechas = vale siempre.
              {borrador.hasta && ` En los presupuestos se aplica hasta el ${fechaAR(ultimoDiaPresupuesto(borrador.hasta))}.`}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700">Cortinas <span className="font-normal text-slate-400">(ninguna = todas las cortinas HD)</span></p>
            <div className="mt-1 flex flex-wrap gap-3">
              {(Object.keys(FAMILIAS_DESCUENTO_HD) as FamiliaConNombre[]).map((k) => (
                <label key={k} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={borrador.familias.includes(k)}
                    onChange={() => setBorrador({ ...borrador, familias: alternar(borrador.familias, k as FamiliaDescuentoHD) })}
                  />
                  {FAMILIAS_DESCUENTO_HD[k]}
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700">Tipos de tela <span className="font-normal text-slate-400">(ninguno = todos)</span></p>
            <div className="mt-1 flex flex-wrap gap-3">
              {Object.entries(TIPOS_TELA_HD).map(([k, v]) => (
                <label key={k} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={borrador.tiposTela.includes(k as TipoTelaHD)}
                    onChange={() => setBorrador({ ...borrador, tiposTela: alternar(borrador.tiposTela, k as TipoTelaHD) })}
                  />
                  {v}
                </label>
              ))}
            </div>
          </div>

          {telas.length > 0 && (
            <div>
              <p className="text-xs font-bold text-slate-700">Telas puntuales <span className="font-normal text-slate-400">(ninguna = todas)</span></p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {telas.map((t) => {
                  const activa = borrador.telas.includes(t)
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBorrador({ ...borrador, telas: alternar(borrador.telas, t) })}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        activa ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-slate-600 hover:border-slate-400"
                      }`}
                    >
                      {t}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBorrador(null)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100">
              Cancelar
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={pendiente}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {pendiente ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      )}
      {error && !borrador && <p className="mt-3 text-xs font-semibold text-rose-600">{error}</p>}
    </section>
  )
}
