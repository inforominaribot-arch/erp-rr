"use client"

import { Printer, ArrowLeft, Layers } from "lucide-react"
import type { IComandaDetalle, IItemComanda } from "../types"
import { CortinaDibujoDidactico } from "@/modules/mediciones/components/cortina-dibujo-didactico"
import {
  calcularArgollasGaza,
  calcularCantidadSoportes,
  determinarVarianteSoporte,
} from "@/modules/mediciones/types"
import { barralesDeCortina, textoRielesBarrales } from "@/modules/presupuestos/lib/explosion-materiales"
import { fmtMedida } from "@/lib/utils"
import { esPergola, etiquetaLugarFijacion } from "@/modules/mediciones/lib/toldos"
import { contarCortinas, detalleCapasComanda, textoDetalleCapa, llevaGanchos } from "../lib/detalle-capas"
import { GaleriaArchivos } from "@/modules/mediciones/components/galeria-archivos"

/** Videos, fotos y audios de la medición de la abertura: se ven en pantalla (ERP y app), no se imprimen */
function ArchivosEnPantalla({ item }: { item: IItemComanda }) {
  const archivos = item.archivos ?? []
  if (archivos.length === 0) return null
  return (
    <div className="no-print print:hidden mt-2 border-t border-slate-300 pt-2 space-y-1">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
        Videos, fotos y audios de la medición ({archivos.length})
      </p>
      <GaleriaArchivos
        archivos={archivos.map((a) => ({ clave: a.id, nombre: a.nombre, tipo: a.tipo, url: a.url, tamano: a.tamano }))}
      />
    </div>
  )
}

interface ComandaImprimibleProps {
  comanda: IComandaDetalle
  onVolver?: () => void
}

export function ComandaImprimible({
  comanda,
  onVolver,
}: ComandaImprimibleProps) {
  const numComanda = `#COM-${String(comanda.numero).padStart(4, "0")}`
  const numPresupuesto = `#PRE-${String(comanda.presupuesto.numero).padStart(
    4,
    "0"
  )}`

  const fechaEmision = new Date(comanda.creadoEn).toLocaleDateString("es-AR")
  const fechaEntrega = comanda.fechaEntrega
    ? new Date(comanda.fechaEntrega).toLocaleDateString("es-AR")
    : "A coordinar"

  // Ítems sin medida (tapizados, respaldos y otros trabajos): van al final, con un recuadro para dibujar a mano
  const itemsCortinas = comanda.items.filter((i) => Number(i.ancho) > 0)
  const itemsOtros = comanda.items.filter((i) => !(Number(i.ancho) > 0))

  // Cortinas reales (paños / tramos de cada abertura), no la cantidad de aberturas
  const totalItems = contarCortinas(itemsCortinas)
  const totalFabricar = contarCortinas(itemsCortinas.filter((i) => i.tipo === "FABRICAR"))
  const totalProveedor = contarCortinas(itemsCortinas.filter((i) => i.tipo === "PEDIR_PROVEEDOR"))

  return (
    <div className="w-full space-y-4">
      {/* Impresión A4: solo la hoja; cada cortina entera en una página */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page { size: A4 portrait; margin: 8mm 10mm; }
              html, body {
                background: #ffffff !important;
                height: auto !important;
                overflow: visible !important;
                print-color-adjust: exact !important;
                -webkit-print-color-adjust: exact !important;
              }
              .no-print, [class*="print:hidden"] { display: none !important; }
              .comanda-hoja { width: 100% !important; max-width: 100% !important; padding: 0 !important; }
              .comanda-tarjeta { break-inside: avoid !important; page-break-inside: avoid !important; }
              .comanda-ambiente { break-after: avoid !important; page-break-after: avoid !important; }
            }
          `,
        }}
      />

      {/* ── BARRA SUPERIOR DE ACCIONES (OCULTA AL IMPRIMIR) ── */}
      <div className="no-print print:hidden flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          {onVolver && (
            <button
              type="button"
              onClick={onVolver}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver a Gestión Digital
            </button>
          )}
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-500 font-medium">
            Vista Ficha de Comanda A4 para Taller
          </span>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition"
        >
          <Printer className="h-4 w-4" />
          Imprimir Ficha de Taller (A4)
        </button>
      </div>

      {/* ── HOJA A4 IMPRIMIBLE ── */}
      <div className="comanda-hoja mx-auto w-full max-w-[800px] bg-white p-8 border border-slate-500 shadow-sm print:m-0 print:max-w-none print:border-none print:p-0 print:shadow-none font-sans text-slate-900 text-xs">
        {/* Cabecera / Membrete */}
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
              ROMINA RIBOT
            </h1>
          </div>

          <div className="text-right">
            <div className="text-xs font-black text-slate-900 uppercase tracking-wider">
              COMANDA DE TALLER
            </div>
            <span className="inline-block rounded-md bg-slate-900 px-3 py-1 text-base font-black font-mono text-white mt-1">
              {numComanda}
            </span>
            <div className="text-[11px] text-slate-900 font-medium">
              Ref. Presupuesto: <strong>{numPresupuesto}</strong>
            </div>
          </div>
        </div>

        {/* Datos Principales (Cliente, Fechas, Resumen) */}
        <div className="grid grid-cols-2 gap-4 border-b border-slate-500 py-3 text-xs">
          {/* Cliente */}
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-900">
              Datos del Cliente
            </p>
            <span className="inline-block rounded-md bg-slate-900 px-3 py-1 text-sm font-black text-white uppercase tracking-wide">
              {comanda.presupuesto.cliente.nombre}
            </span>
            {comanda.presupuesto.cliente.telefono && (
              <p className="text-slate-900">
                Tel: <strong>{comanda.presupuesto.cliente.telefono}</strong>
              </p>
            )}
            {comanda.presupuesto.cliente.direccion && (
              <p className="text-slate-900">
                Dirección:{" "}
                <strong>
                  {comanda.presupuesto.cliente.direccion}
                  {comanda.presupuesto.cliente.localidad
                    ? `, ${comanda.presupuesto.cliente.localidad}`
                    : ""}
                </strong>
              </p>
            )}
          </div>

          {/* Fechas & Resumen Taller */}
          <div className="space-y-1 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-900">
              Plazos de Producción
            </p>
            <p className="text-slate-900">
              Emisión Comanda: <strong>{fechaEmision}</strong>
            </p>
            <p className="text-xs font-bold text-slate-900">
              Fecha de Entrega:{" "}
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700 border border-indigo-600">
                {fechaEntrega}
              </span>
            </p>
            <div className="pt-1 text-[11px] text-slate-900 flex items-center justify-end gap-3">
              <span>
                Total: <strong>{totalItems} cortinas</strong>
              </span>
              <span>
                Fabricar: <strong>{totalFabricar}</strong>
              </span>
              <span>
                Proveedor: <strong>{totalProveedor}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Observaciones generales de comanda si las hay */}
        {comanda.notas && (
          <div className="my-3 rounded-lg border border-amber-600 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
            <strong className="uppercase tracking-wider text-[10px] text-amber-800">
              Instrucciones Especiales de Taller:
            </strong>{" "}
            {comanda.notas}
          </div>
        )}

        {/* ── TODAS LAS CORTINAS (TALLER Y PROVEEDOR) EN TARJETAS GRANDES CON DIBUJO ── */}
        {totalItems > 0 && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-1">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                Cortinas de la Comanda ({totalItems})
              </h2>
            </div>

            {/* Agrupadas por Ambiente */}
            {(() => {
              const porAmbiente = itemsCortinas.reduce<Record<string, IItemComanda[]>>((acc, it) => {
                const amb = it.ambiente || "General"
                if (!acc[amb]) acc[amb] = []
                acc[amb].push(it)
                return acc
              }, {})

              return Object.entries(porAmbiente).map(([ambiente, itemsAmb]) => (
                <div key={ambiente} className="space-y-3">
                  {/* Encabezado de Ambiente */}
                  <div className="comanda-ambiente flex items-center justify-between bg-slate-100 border border-slate-800 px-3 py-1 rounded-md">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                      {itemsAmb.every((it) => !(Number(it.ancho) > 0)) ? ambiente : `📍 AMBIENTE: ${ambiente}`}
                    </span>
                    {itemsAmb.some((it) => Number(it.ancho) > 0) && (
                    <span className="text-[10px] font-bold text-slate-900">
                      {(() => {
                        const n = contarCortinas(itemsAmb)
                        return `${n} cortina${n !== 1 ? "s" : ""}`
                      })()}
                    </span>
                    )}
                  </div>

                  {/* Tarjetas de Cortinas del Ambiente (Layout de tu boceto) */}
                  <div className="space-y-3">
                    {itemsAmb.map((it, idx) => {
                      // Ítem sin medida (tapizado, respaldo): solo el texto y la cantidad, sin dibujo ni riel
                      if (!(Number(it.ancho) > 0)) {
                        return (
                          <div key={it.id} className="comanda-tarjeta break-inside-avoid border-2 border-slate-900 rounded-xl p-3.5 bg-white shadow-2xs">
                            <div className="flex items-start justify-between gap-3">
                              <span className="font-extrabold text-slate-950 text-sm whitespace-pre-line">
                                {idx + 1}. {it.descripcion}
                              </span>
                              <span className="shrink-0 text-[11px] font-black text-slate-900">Cant: {it.cantidad}</span>
                            </div>
                            {it.observaciones && <p className="mt-1 text-xs text-slate-900">{it.observaciones}</p>}
                          </div>
                        )
                      }
                      const c = it.caracteristicas
                      const tipo = c?.tipo || "Tradicional"
                      const esProveedor = it.tipo === "PEDIR_PROVEEDOR"
                      const tieneGaza = Boolean(c?.gaza?.activa)
                      const tieneBO = Boolean(c?.bo?.activa)
                      const anchoGaza = c?.gaza?.ancho || it.ancho
                      const altoGaza = c?.gaza?.alto || it.alto
                      const panosGaza = c?.gaza?.panos || 1
                      const anchosPanos = c?.gaza?.anchosPanos || []

                      const anchoBO = c?.bo?.ancho || it.ancho
                      const altoBO = c?.bo?.alto || it.alto
                      const tramosBO = c?.bo?.tramos || 1
                      const anchosTramos = c?.bo?.anchosTramos || []

                      const anchoEfectivo = tieneGaza ? anchoGaza : tieneBO ? anchoBO : it.ancho
                      // Las argollas van solo en barral (en riel van ganchos): cada barral (Gasa y B.O.) lleva las
                      // suyas y 2 terminales. Sin sistema (el cliente ya tiene el barral): solo lo que se cobró.
                      const cobradosSinSistema = c?.accesoriosSinSistema
                      const barrales = esProveedor ? [] : barralesDeCortina(c, Number(it.ancho))
                      const argollasDe = (capa: "GAZA" | "BO") =>
                        barrales
                          .filter((b) => b.capa === capa && (!b.sinSistema || Boolean(cobradosSinSistema?.argollas)))
                          .reduce((s, b) => s + calcularArgollasGaza(b.ancho), 0)
                      const argollas = argollasDe("GAZA")
                      const argollasBO = argollasDe("BO")
                      const barralBO = barrales.some((b) => b.capa === "BO")
                      const terminales =
                        2 * barrales.filter((b) => !b.sinSistema || Boolean(cobradosSinSistema?.terminales)).length
                      const metrosDe = (capa: "Gasa" | "Blackout" | "Tela") =>
                        it.metrosTela?.find((m) => m.capa === capa)?.metros ?? 0
                      const metrosTelaInvertido = metrosDe("Tela")
                      const metrosGasa = metrosDe("Gasa") || (!tieneBO ? metrosTelaInvertido : 0)
                      const metrosBO = metrosDe("Blackout") || (!tieneGaza ? metrosTelaInvertido : 0)
                      const todoSinSistema =
                        Boolean(c?.sinSistemaGaza || c?.sinSistemaBO) &&
                        (!tieneGaza || Boolean(c?.sinSistemaGaza)) &&
                        (!tieneBO || c?.formatoBO === "Roller" || Boolean(c?.sinSistemaBO))
                      const mostrarSoportes = !todoSinSistema || Boolean(cobradosSinSistema?.soportes)
                      const cantidadSoportes = calcularCantidadSoportes(anchoEfectivo)
                      const varianteSoporte = determinarVarianteSoporte(tieneGaza, tieneBO, c?.formatoBO)
                      const detallesCapas = detalleCapasComanda(c)
                      // Cantidad y medida de rieles o barrales (cada capa lleva el suyo)
                      const textoMedidaSoporte =
                        textoRielesBarrales(c, Number(it.ancho), it.cantidad) ?? `Sistema: ${fmtMedida(it.ancho)}m`

                      return (
                        <div
                          key={it.id}
                          className={`comanda-tarjeta break-inside-avoid border-2 rounded-xl p-3.5 bg-white shadow-2xs ${
                            esProveedor ? "border-amber-600" : "border-slate-900"
                          }`}
                        >
                          <div className="grid grid-cols-12 gap-3.5 items-center">
                            {/* ── COLUMNA IZQUIERDA: DIBUJO DIDÁCTICO MUCHO MÁS GRANDE (~48%) ── */}
                            <div className="col-span-12 sm:col-span-6 border-b sm:border-b-0 sm:border-r border-slate-500 pb-2 sm:pb-0 sm:pr-3 flex flex-col items-center justify-center min-h-[175px] bg-slate-50/50 rounded-lg p-1.5">
                              <CortinaDibujoDidactico
                                ancho={Number(it.ancho)}
                                alto={Number(it.alto)}
                                caracteristicas={c}
                                modoCompacto={true}
                                medidasConfeccion={true}
                              />
                            </div>

                            {/* ── COLUMNA DERECHA: ESPECIFICACIONES TÉCNICAS & CASILLEROS (~52%) ── */}
                            <div className="col-span-12 sm:col-span-6 space-y-2 text-xs text-slate-900">
                              {/* Título de la Cortina y Medida de Riel/Barral */}
                              <div className="flex items-start justify-between border-b border-slate-500 pb-1.5">
                                <div>
                                  <span className="font-extrabold text-slate-950 text-sm block">
                                    {idx + 1}.{" "}
                                    {esPergola(c?.toldo) ? `${etiquetaLugarFijacion(c?.toldo)}: ${it.descripcion}` : it.descripcion}
                                  </span>
                                  {/* MEDIDA DE RIEL O BARRAL REMARCADA */}
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[11px] font-black text-slate-900">
                                      {textoMedidaSoporte}
                                    </span>
                                    <span className="text-[11px] font-black text-slate-900">
                                      Cant: {it.cantidad}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span
                                    className={`rounded px-2 py-0.5 text-[10px] font-black uppercase text-white ${
                                      esProveedor ? "bg-amber-600" : "bg-slate-900"
                                    }`}
                                  >
                                    {esProveedor ? "Proveedor" : "Taller"}
                                  </span>
                                  <span className="rounded bg-indigo-50 border border-indigo-600 px-2 py-0.5 text-[10px] font-black uppercase text-indigo-700">
                                    {tipo}
                                  </span>
                                </div>
                              </div>

                              {/* Proveedor por capa (marca y proveedor asignado) */}
                              {esProveedor && it.pedidos.length > 0 && (
                                <div className="rounded-md border border-amber-600 bg-amber-50 px-2 py-1 text-[10px] text-amber-950 space-y-0.5">
                                  {it.pedidos.map((p) => (
                                    <div key={p.id}>
                                      <strong>{p.etiqueta.replace("Gaza", "Gasa")}</strong>
                                      {p.marca ? ` (${p.marca})` : ""}: {p.proveedorNombre || "proveedor sin asignar"}
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Especificaciones de Sistema, Mandos y Soportes */}
                              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]">
                                <div>
                                  <span className="text-slate-900 font-medium">Sistema: </span>
                                  <strong>
                                    {tipo === "Tradicional"
                                      ? `${c?.sistema || "Riel"}${
                                          c?.sistema === "Barral"
                                            ? ` (${c?.colorBarral || "Negro"})`
                                            : ""
                                        }`
                                      : c?.perfileria || "Blanco"}
                                  </strong>
                                </div>

                                <div>
                                  <span className="text-slate-900 font-medium">Sujeción: </span>
                                  <strong>{c?.sujecion || "Pared"}</strong>
                                </div>

                                {c?.tipoSoporte && mostrarSoportes && (
                                  <div>
                                    <span className="text-slate-900 font-medium">Soportes: </span>
                                    <strong>
                                      {cantidadSoportes} {c.tipoSoporte} ({varianteSoporte})
                                    </strong>
                                  </div>
                                )}
                              </div>

                              {/* Caída, posición y mando de cada capa */}
                              {detallesCapas.length > 0 && (
                                <div className="space-y-0.5 text-[11px]">
                                  {detallesCapas.map((d) => (
                                    <div key={d.capa}>
                                      <strong>{d.capa}</strong>
                                      <span className="text-slate-900"> ({d.tipo}): </span>
                                      {textoDetalleCapa(d)}
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Ganchos: los cuenta y anota el taller */}
                              {llevaGanchos(c) && (
                                <div className="flex items-end gap-2 text-[11px] font-black text-slate-900">
                                  <span>GANCHOS:</span>
                                  <span className="flex-1 border-b-2 border-dotted border-slate-500 h-4 max-w-[140px]" />
                                </div>
                              )}

                              {/* Desglose de Confección de Telas */}
                              <div className="rounded-lg bg-slate-50 border border-slate-500 p-2 space-y-1 text-[11px]">
                                {/* Gaza */}
                                {tieneGaza && (
                                  <div className="border-b border-slate-500/80 pb-1">
                                    <div>
                                      <strong>GASA:</strong> {fmtMedida(anchoGaza)}m × {fmtMedida(altoGaza)}m
                                      {c?.gaza?.nombreTela ? ` • ${c.gaza.nombreTela}` : ""}
                                    </div>
                                    {metrosGasa > 0 && (
                                      <div className="text-[11px] font-black text-slate-950">
                                        Tela necesaria: {fmtMedida(metrosGasa)} m
                                      </div>
                                    )}
                                    <div className="text-[10px] text-slate-900 mt-0.5">
                                      Paños ({panosGaza}):{" "}
                                      {anchosPanos.length > 0
                                        ? anchosPanos.map((p, pIdx) => `P${pIdx + 1}: ${fmtMedida(p)}m`).join(" + ")
                                        : `${fmtMedida(anchoGaza / panosGaza)}m c/u`}
                                      {argollas > 0 && ` • ${argollas} argollas`}
                                    </div>
                                    {!barralBO && terminales > 0 && (
                                      <div className="text-[10px] text-slate-900 mt-0.5">
                                        Terminales: <strong>{terminales}</strong>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Blackout */}
                                {tieneBO && (
                                  <div className="pt-0.5">
                                    <div>
                                      <strong>BLACK OUT:</strong> {fmtMedida(anchoBO)}m × {fmtMedida(altoBO)}m
                                      {c?.bo?.nombreTela ? ` • ${c.bo.nombreTela}` : ""}
                                    </div>
                                    {metrosBO > 0 && (
                                      <div className="text-[11px] font-black text-slate-950">
                                        Tela necesaria: {fmtMedida(metrosBO)} m
                                      </div>
                                    )}
                                    <div className="text-[10px] text-slate-900 mt-0.5">
                                      Tramos ({tramosBO}):{" "}
                                      {anchosTramos.length > 0
                                        ? anchosTramos.map((t, tIdx) => `T${tIdx + 1}: ${fmtMedida(t)}m`).join(" + ")
                                        : `${fmtMedida(anchoBO / tramosBO)}m c/u`}
                                      {argollasBO > 0 && ` • ${argollasBO} argollas`}
                                    </div>
                                    {barralBO && terminales > 0 && (
                                      <div className="text-[10px] text-slate-900 mt-0.5">
                                        Terminales: <strong>{terminales}</strong>
                                        {barrales.length > 1 ? ` (2 por barral)` : ""}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Casilleros para tildar con lapicera en taller */}
                              <div className="pt-1 flex items-center justify-between border-t border-slate-500">
                                <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">
                                  {esProveedor ? "Control de Recepción:" : "Control de Fabricación:"}
                                </span>
                                <div className="flex items-center gap-4 text-[10px] font-bold text-slate-900">
                                  {(esProveedor
                                    ? ["Recibido", "Controlado", "Embalado"]
                                    : ["Corte", "Confección", "Control OK"]
                                  ).map((casilla) => (
                                    <div key={casilla} className="flex items-center gap-1.5">
                                      <div className="h-3.5 w-3.5 rounded border-2 border-slate-800 bg-white" />
                                      <span>{casilla}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                          <ArchivosEnPantalla item={it} />
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))
            })()}
          </div>
        )}

        {/* ── TAPIZADOS, RESPALDOS Y OTROS TRABAJOS: al final, con descripción y recuadro para dibujar ── */}
        {itemsOtros.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-1">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-900">
                Tapizados y otros trabajos ({itemsOtros.length})
              </h2>
            </div>
            {itemsOtros.map((it, idx) => (
              <div key={it.id} className="comanda-tarjeta break-inside-avoid py-2 bg-white">
                {it.ambiente && it.ambiente !== "General" && (
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-700">{it.ambiente}</p>
                )}
                <div className="flex items-start justify-between gap-3">
                  <span className="font-extrabold text-slate-950 text-sm whitespace-pre-line">
                    {idx + 1}. {it.descripcion}
                  </span>
                  <span className="shrink-0 text-[11px] font-black text-slate-900">Cant: {it.cantidad}</span>
                </div>
                {it.observaciones && <p className="mt-1 text-xs text-slate-900">{it.observaciones}</p>}
                {/* Espacio en blanco para dibujar a mano (sin recuadro), de 12 cm como mínimo */}
                <div className="mt-1.5" style={{ minHeight: "12cm" }}>
                  <span className="block pt-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Dibujo
                  </span>
                </div>
                <ArchivosEnPantalla item={it} />
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}
