// Módulo: Presupuestos
// Precio en USD de un enrollable Hunter Douglas con la lista Sunset (sin el cotizador de HD).
//
//  - Área = ancho × alto redondeada a 2 decimales, mínimo 1 m² (mínimo facturable de HD).
//  - USD de lista = tela × área + accionamiento × ancho (el accionamiento va por metro, ancho mínimo 0,6 m).
//  - Solo tela ("Paño fijo" en HD): tela × área, sin accionamiento, + 10 %.
//  - Descuentos (2 % Sunset y los que se cargan a mano con fechas): uno sobre otro, redondeando a 2 decimales
//    como HD. Bajan el precio al cliente. En los presupuestos dejan de valer 2 días antes de la fecha de fin.
//  - Accionamiento: el más barato que entra en la grilla de HD según la tela, el ancho y el alto (se puede cambiar).
// Después sigue la fórmula de siempre: USD × 1,21 × 1,5 × cotización + instalación (calcularHunterDouglas).

import { GRILLAS_HD, TUBOS_HD, type GrupoTelaHD, type TuboHD } from "./hd-grillas"

export type { GrupoTelaHD, TuboHD }
export { TUBOS_HD }

export const SECCION_TELAS_HD = "Enrollables – Telas"
export const SECCION_TELAS_ESTAMPADAS_HD = "Enrollables – Telas estampadas"
export const SECCION_ACCIONAMIENTOS_HD = "Enrollables – Accionamientos"
export const RECARGO_SOLO_TELA_HD = 0.1
export const ANCHO_MINIMO_HD = 0.6
export const DIAS_CORTE_DESCUENTO = 2

export type TipoTelaHD = "BLACK_OUT" | "SCREEN" | "DECORATIVA" | "ESPECIAL"
export const TIPOS_TELA_HD: Record<TipoTelaHD, string> = {
  BLACK_OUT: "Black Out",
  SCREEN: "Screen",
  DECORATIVA: "Decorativa",
  ESPECIAL: "Especiales",
}

export type FamiliaDescuentoHD = "TODAS" | "ENROLLABLE"
export const FAMILIAS_DESCUENTO_HD: Record<FamiliaDescuentoHD, string> = {
  TODAS: "Todas las cortinas HD",
  ENROLLABLE: "Enrollables (roller)",
}

/** Ítem de la lista HD (de la tabla de listas de precios del proveedor) */
export interface IItemListaHD {
  id: string
  seccion: string
  descripcion: string
  unidad: string
  precio: number
}

/** Descuento del proveedor, como lo necesita el cálculo (fechas "AAAA-MM-DD") */
export interface IDescuentoHD {
  id: string
  nombre: string
  porcentaje: number
  familia: string
  tiposTela: string[]
  telas: string[]
  desde: string | null
  hasta: string | null
  activo: boolean
}

/** Lo que necesita la calculadora: lista HD, descuentos activos y de qué mes es la lista */
export interface IDatosHD {
  lista: IItemListaHD[]
  descuentos: IDescuentoHD[]
  vigencia: string | null
}

// ─── Datos de cada tela (anexo de la lista: grupo de grilla, tipo, ancho de rollo) ─────────────

interface IDatoTela {
  grupo: GrupoTelaHD
  tipo: TipoTelaHD
  /** Ancho máximo del rollo en mm (sin dato: no se avisa) */
  anchoRollo?: number
  /** Al pasar el ancho del rollo: false = no rota · true = rota sin límite · objeto = alto máximo rotada por tubo */
  rota?: boolean | Partial<Record<TuboHD, number>>
  /** Solo estos tubos (ej: Raíces BO) */
  tubos?: TuboHD[]
  nota?: string
}

const ROTA_ALTOS: Partial<Record<TuboHD, number>> = {
  SW33: 2650, SW38: 2650, R38: 2650, BM29: 2700, BM38: 2650, BL52: 2600, S85: 2450, S115: 2350,
}

/** Clave: nombre de la tela en la lista, normalizado */
const DATOS_TELAS: Record<string, IDatoTela> = {
  "rio": { grupo: "LIVIANA", tipo: "DECORATIVA", anchoRollo: 3000, rota: ROTA_ALTOS },
  "inca": { grupo: "LIVIANA", tipo: "DECORATIVA", anchoRollo: 3000, rota: false },
  "cuyo": { grupo: "LIVIANA", tipo: "DECORATIVA", anchoRollo: 2950, rota: false },
  "granada": { grupo: "LIVIANA", tipo: "DECORATIVA", anchoRollo: 2950, rota: false },
  "haya": { grupo: "LIVIANA", tipo: "DECORATIVA", anchoRollo: 2400, rota: false },
  "sevilla": { grupo: "LIVIANA", tipo: "DECORATIVA", anchoRollo: 2800, rota: false },
  "raices": { grupo: "PESADA", tipo: "DECORATIVA", anchoRollo: 3000, rota: false },
  "duna": { grupo: "PESADA", tipo: "DECORATIVA", anchoRollo: 3100, rota: false },
  "perla": { grupo: "PESADA", tipo: "BLACK_OUT", anchoRollo: 3000, rota: ROTA_ALTOS },
  "inca bo": { grupo: "PESADA", tipo: "BLACK_OUT", anchoRollo: 2400, rota: false },
  "mora bo": { grupo: "PESADA", tipo: "BLACK_OUT", anchoRollo: 3000, rota: ROTA_ALTOS },
  "luna": { grupo: "PESADA", tipo: "BLACK_OUT", anchoRollo: 3000, rota: false },
  "polo polo max": {
    grupo: "SOLDABLE", tipo: "BLACK_OUT", anchoRollo: 3000, rota: true,
    nota: "Polo hasta 2500 mm de ancho; de 2501 a 3000 mm se pide Polo Max.",
  },
  "raices bo": { grupo: "SOLDABLE", tipo: "BLACK_OUT", anchoRollo: 2500, rota: false, tubos: ["BM29", "BM38", "BL52"] },
  "yuma 1 plus": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3000, rota: true },
  "yuma 3 y 5 plus": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3000, rota: true },
  "yuma nova 1": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3000, rota: true },
  "yuma nova 3 y 5": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3000, rota: true },
  "panama 1 plus": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3200, rota: true },
  "panama 5 plus": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3200, rota: true },
  "panama 10 plus": { grupo: "SOLDABLE", tipo: "SCREEN", anchoRollo: 3200, rota: true },
  "valencia 5%": { grupo: "SOLDABLE", tipo: "SCREEN" },
  "valencia 12%": { grupo: "SOLDABLE", tipo: "SCREEN" },
  "dim out": { grupo: "SOLDABLE", tipo: "ESPECIAL" },
  "malaga bo": { grupo: "SOLDABLE", tipo: "BLACK_OUT" },
}

export function normalizarTexto(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bb\.\s*o\.?/g, " bo ")
    .replace(/[^a-z0-9%]+/g, " ")
    .trim()
}

/** Datos de la tela de la lista (si es una tela nueva que no está acá: se deduce lo que se pueda del nombre) */
export function datosTelaHD(nombre: string): IDatoTela | null {
  const n = normalizarTexto(nombre)
  if (DATOS_TELAS[n]) return DATOS_TELAS[n]
  if (/\bbo\b/.test(n)) return { grupo: "PESADA", tipo: "BLACK_OUT" }
  return null
}

export function tipoTelaHD(nombre: string): TipoTelaHD | null {
  return datosTelaHD(nombre)?.tipo ?? null
}

// ─── Lista ───────────────────────────────────────────────────────────────────

export interface ITelaHD {
  nombre: string
  precio: number
  precioEstampada: number | null
}

export function telasDeLista(lista: IItemListaHD[]): ITelaHD[] {
  const estampadas = new Map(
    lista.filter((i) => i.seccion === SECCION_TELAS_ESTAMPADAS_HD).map((i) => [normalizarTexto(i.descripcion), i.precio])
  )
  return lista
    .filter((i) => i.seccion === SECCION_TELAS_HD)
    .map((i) => ({ nombre: i.descripcion, precio: i.precio, precioEstampada: estampadas.get(normalizarTexto(i.descripcion)) ?? null }))
}

/** Precio por metro de cada tubo (SW33 y R38 comparten precio en la lista: "SW33 - R38") */
export function preciosTubos(lista: IItemListaHD[]): Partial<Record<TuboHD, number>> {
  const out: Partial<Record<TuboHD, number>> = {}
  for (const it of lista.filter((i) => i.seccion === SECCION_ACCIONAMIENTOS_HD)) {
    const d = normalizarTexto(it.descripcion)
    if (d.includes("motor")) continue
    for (const t of TUBOS_HD) {
      if (d.split(" ").includes(t.toLowerCase())) out[t] = it.precio
    }
  }
  return out
}

/** Busca la tela de la lista que corresponde al nombre de la medición (ej: "SEVILLA GRIS CLARO" → Sevilla) */
export function buscarTelaHD(nombreMedicion: string | null | undefined, telas: ITelaHD[]): ITelaHD | null {
  if (!nombreMedicion) return null
  const n = normalizarTexto(nombreMedicion)
  const palabras = new Set(n.split(" "))
  // Yuma: Nova / Plus y la apertura (1 o 3-5 %)
  if (palabras.has("yuma")) {
    const nova = palabras.has("nova")
    const uno = /\b1\s*%?(\s|$)/.test(n) && !/\b(3|5)\s*%?/.test(n)
    const buscado = nova ? (uno ? "yuma nova 1" : "yuma nova 3 y 5") : uno ? "yuma 1 plus" : "yuma 3 y 5 plus"
    return telas.find((t) => normalizarTexto(t.nombre) === buscado) ?? null
  }
  let mejor: ITelaHD | null = null
  let puntaje = 0
  for (const t of telas) {
    const tn = normalizarTexto(t.nombre).replace("polo polo max", "polo")
    const tokens = tn.split(" ")
    if (!tokens.every((tok) => palabras.has(tok))) continue
    // Raíces sin "BO" no es Raíces BO (y al revés): gana la que más palabras coincide
    if (tokens.length > puntaje) {
      mejor = t
      puntaje = tokens.length
    }
  }
  return mejor
}

// ─── Grillas ─────────────────────────────────────────────────────────────────

/** Tubos que entran para esa tela y medida (en mm), del más barato al más caro */
export function tubosPosibles(
  grupo: GrupoTelaHD,
  anchoMm: number,
  altoMm: number,
  precios: Partial<Record<TuboHD, number>>,
  soloTubos?: TuboHD[]
): TuboHD[] {
  const a = Math.max(anchoMm, 600)
  const h = Math.max(altoMm, 400)
  const grilla = GRILLAS_HD[grupo]
  return TUBOS_HD.filter((t) => {
    if (soloTubos && !soloTubos.includes(t)) return false
    if (precios[t] === undefined) return false
    return (grilla[t] ?? []).some(([hd, hh, ad, ah]) => h >= hd && h <= hh && a >= ad && a <= ah)
  }).sort((x, y) => (precios[x] ?? 0) - (precios[y] ?? 0))
}

// ─── Descuentos ──────────────────────────────────────────────────────────────

export function fechaLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Último día en que el descuento vale para presupuestar (2 días antes del fin) */
export function ultimoDiaPresupuesto(hasta: string): string {
  const [y, m, d] = hasta.split("-").map(Number)
  return fechaLocal(new Date(y, m - 1, d - DIAS_CORTE_DESCUENTO))
}

export function descuentoVigente(desc: IDescuentoHD, hoy: string = fechaLocal()): boolean {
  if (!desc.activo) return false
  if (desc.desde && hoy < desc.desde) return false
  if (desc.hasta && hoy > ultimoDiaPresupuesto(desc.hasta)) return false
  return true
}

/** El descuento corresponde a esta cortina (familia, tipo de tela y telas puntuales) */
export function descuentoAplica(desc: IDescuentoHD, familia: FamiliaDescuentoHD, tela: string | null): boolean {
  if (desc.familia !== "TODAS" && desc.familia !== familia) return false
  if (desc.tiposTela.length > 0) {
    const tipo = tela ? tipoTelaHD(tela) : null
    if (!tipo || !desc.tiposTela.includes(tipo)) return false
  }
  if (desc.telas.length > 0) {
    if (!tela || !desc.telas.some((t) => normalizarTexto(t) === normalizarTexto(tela))) return false
  }
  return true
}

// ─── Cálculo ─────────────────────────────────────────────────────────────────

export interface ParamsCortinaHD {
  ancho: number
  alto: number
  tela: string | null
  estampada?: boolean
  soloTela?: boolean
  /** null = el más barato que entra */
  tubo?: TuboHD | null
  lista: IItemListaHD[]
  descuentos: IDescuentoHD[]
  hoy?: string
}

export interface DescuentoAplicadoHD {
  nombre: string
  porcentaje: number
  /** Último día que vale para presupuestar (null = siempre) */
  valeHasta: string | null
}

export interface ResultadoCortinaHD {
  /** USD final (con descuentos y recargo de solo tela); null si falta algo */
  usd: number | null
  usdLista: number
  area: number
  areaCobrada: number
  anchoCobrado: number
  precioTela: number
  tubo: TuboHD | null
  precioTubo: number
  posibles: TuboHD[]
  descuentos: DescuentoAplicadoHD[]
  /** Fecha hasta la que vale el precio por los descuentos con vencimiento */
  valeHasta: string | null
  avisos: string[]
  formula: string
}

const r2 = (x: number) => Math.round(x * 100) / 100

export function calcularCortinaHD(p: ParamsCortinaHD): ResultadoCortinaHD {
  const avisos: string[] = []
  const telas = telasDeLista(p.lista)
  const precios = preciosTubos(p.lista)
  const tela = p.tela ? telas.find((t) => normalizarTexto(t.nombre) === normalizarTexto(p.tela as string)) ?? null : null
  const area = r2(p.ancho * p.alto)
  const areaCobrada = Math.max(1, area)
  const anchoCobrado = Math.max(ANCHO_MINIMO_HD, p.ancho)
  const anchoMm = Math.round(p.ancho * 1000)
  const altoMm = Math.round(p.alto * 1000)

  const vacio: ResultadoCortinaHD = {
    usd: null, usdLista: 0, area, areaCobrada, anchoCobrado, precioTela: 0, tubo: null, precioTubo: 0,
    posibles: [], descuentos: [], valeHasta: null, avisos, formula: "",
  }
  if (!tela) {
    avisos.push(p.tela ? `La tela "${p.tela}" no está en la lista HD.` : "Elegí la tela.")
    return vacio
  }
  let precioTela = tela.precio
  if (p.estampada) {
    if (tela.precioEstampada == null) avisos.push(`${tela.nombre} no tiene precio para estampada: se usa el común.`)
    else precioTela = tela.precioEstampada
  }

  const datos = datosTelaHD(tela.nombre)
  if (area < 1) avisos.push(`Área ${area.toFixed(2)} m²: se cobra el mínimo de 1 m².`)
  if (p.alto > p.ancho * 4) avisos.push("El alto supera 4 veces el ancho (relación 1:4): HD no la fabrica.")
  if (datos?.nota) avisos.push(datos.nota)

  let tubo: TuboHD | null = null
  let precioTubo = 0
  let posibles: TuboHD[] = []
  if (!p.soloTela) {
    if (p.ancho < ANCHO_MINIMO_HD) avisos.push("Ancho menor a 0,6 m: el accionamiento se cobra por 0,6 m.")
    if (datos) {
      posibles = tubosPosibles(datos.grupo, anchoMm, altoMm, precios, datos.tubos)
      if (posibles.length === 0) avisos.push("La medida no entra en ningún accionamiento manual de la grilla (fuera de rango).")
    } else {
      avisos.push(`No sé en qué grilla va "${tela.nombre}": elegí el accionamiento a mano.`)
    }
    tubo = p.tubo ?? posibles[0] ?? null
    if (p.tubo && datos && !posibles.includes(p.tubo)) avisos.push(`${p.tubo} no entra en la grilla para esta medida.`)
    if (!tubo) return { ...vacio, precioTela, posibles }
    precioTubo = precios[tubo] ?? 0
    if (!precioTubo) avisos.push(`${tubo} no tiene precio en la lista.`)
  }

  // Ancho del rollo
  if (datos?.anchoRollo && anchoMm > datos.anchoRollo) {
    if (datos.rota === false) avisos.push(`Supera el ancho del rollo (${datos.anchoRollo} mm) y ${tela.nombre} no se puede rotar.`)
    else if (typeof datos.rota === "object" && tubo && datos.rota[tubo] && altoMm > (datos.rota[tubo] as number))
      avisos.push(`Tela rotada (pasa el ancho del rollo): alto máximo ${datos.rota[tubo]} mm con ${tubo}.`)
    else avisos.push(`Pasa el ancho del rollo (${datos.anchoRollo} mm): la tela va rotada.`)
  }
  if (p.estampada && (anchoMm > 3000 || altoMm > 3000)) avisos.push("Las telas estampadas llegan hasta 3000 × 3000 mm.")

  const costoTela = r2(precioTela * areaCobrada)
  const costoTubo = r2(precioTubo * anchoCobrado)
  const usdLista = r2(costoTela + costoTubo)

  const hoy = p.hoy ?? fechaLocal()
  const aplicados = p.descuentos
    .filter((d) => descuentoVigente(d, hoy) && descuentoAplica(d, "ENROLLABLE", tela.nombre))
    // Primero los que tienen fechas (promociones), después los fijos (2 % Sunset)
    .sort((a, b) => Number(!a.hasta) - Number(!b.hasta))
  let usd = usdLista
  for (const d of aplicados) usd = r2(usd * (1 - d.porcentaje / 100))
  if (p.soloTela) usd = r2(usd * (1 + RECARGO_SOLO_TELA_HD))
  const descuentos = aplicados.map((d) => ({
    nombre: d.nombre,
    porcentaje: d.porcentaje,
    valeHasta: d.hasta ? ultimoDiaPresupuesto(d.hasta) : null,
  }))
  const fechas = descuentos.map((d) => d.valeHasta).filter((f): f is string => Boolean(f)).sort()
  const valeHasta = fechas[0] ?? null

  const partes = [`${tela.nombre} ${precioTela} × ${areaCobrada.toFixed(2)} m²`]
  if (!p.soloTela && tubo) partes.push(`${tubo} ${precioTubo} × ${anchoCobrado.toFixed(2)} m`)
  let formula = `U$S (${partes.join(" + ")}) = ${usdLista.toFixed(2)}`
  for (const d of descuentos) formula += ` − ${d.porcentaje}% ${d.nombre}`
  if (p.soloTela) formula += " + 10% solo tela"
  if (descuentos.length > 0 || p.soloTela) formula += ` = U$S ${usd.toFixed(2)}`

  return {
    usd, usdLista, area, areaCobrada, anchoCobrado, precioTela, tubo, precioTubo, posibles,
    descuentos, valeHasta, avisos, formula,
  }
}
