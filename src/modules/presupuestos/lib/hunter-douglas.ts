// Módulo: Presupuestos
// Precio en USD de las cortinas Hunter Douglas con la lista Sunset (sin el cotizador de HD).
//
//  - Telas y láminas van por m²: área = ancho × alto redondeada a 2 decimales, mínimo 1 m² (mínimo facturable de HD).
//  - Enrollables y Dúo: + accionamiento por metro de ancho (mínimo 0,6 m). En enrollables manuales se propone el tubo
//    más barato que entra en la grilla de HD; en motorizados, el tubo apto motor según las medidas máximas de la pág. 8.
//  - Solo tela ("Paño fijo" en HD): tela × área, sin accionamiento, + 10 %.
//  - Celulares: + 2 % Top Down / + 4 % Top Down - Bottom Up; Duolite suma las dos telas.
//  - Verticales: Sólo bandas − 20 %, Sólo riel por metro de ancho, de techo + 85 %.
//  - Paneles: tela + accionamiento (vías / paños) por metro de ancho. Rieles Scorpio y extensible: por metro lineal.
//  - Motores, emisores y opcionales: por unidad, se suman a mano.
//  - Descuentos (2 % Sunset y los que se cargan a mano con fechas): uno sobre otro, redondeando a 2 decimales
//    como HD. Bajan el precio al cliente. En los presupuestos dejan de valer 2 días antes de la fecha de fin.
//    Los de una familia se aplican a la cortina (tela, accionamiento y opcionales); los de "Motorización", a los
//    motores y emisores; los de "Todas", a todo.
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

// ─── Familias de productos HD ────────────────────────────────────────────────

export type FamiliaHD =
  | "ENROLLABLE"
  | "DUO"
  | "ALUMINIO"
  | "MADERA"
  | "CELULAR"
  | "VERTICAL"
  | "PANEL"
  | "RIEL_SCORPIO"
  | "RIEL_EXTENSIBLE"

export const FAMILIAS_HD: Record<FamiliaHD, string> = {
  ENROLLABLE: "Enrollable (roller)",
  DUO: "Enrollable Dúo",
  ALUMINIO: "Aluminio",
  MADERA: "Madera",
  CELULAR: "Celulares",
  VERTICAL: "Verticales",
  PANEL: "Paneles",
  RIEL_SCORPIO: "Riel Scorpio",
  RIEL_EXTENSIBLE: "Riel extensible",
}

/** A qué se puede aplicar un descuento: las familias, la motorización o todo */
export type FamiliaDescuentoHD = FamiliaHD | "MOTORIZACION" | "TODAS"
export const FAMILIAS_DESCUENTO_HD: Record<Exclude<FamiliaDescuentoHD, "TODAS">, string> = {
  ...FAMILIAS_HD,
  MOTORIZACION: "Motorización (motores y emisores)",
}

/** familia guardada: "TODAS" o una lista separada por comas (ej: "ALUMINIO,VERTICAL") */
export function familiasDeDescuento(familia: string): FamiliaDescuentoHD[] {
  if (!familia || familia === "TODAS") return []
  return familia.split(",").map((f) => f.trim()).filter(Boolean) as FamiliaDescuentoHD[]
}

interface IConfigFamilia {
  /** Secciones de la lista con las telas / láminas (por m²) */
  telas: string[]
  /** Sección con los accionamientos / rieles por metro (la elección es parte de la cortina) */
  accionamientos?: string
  /** Secciones con motores y opcionales que se suman por unidad */
  extras: string[]
  /** Texto de la etiqueta del selector de tela */
  etiquetaTela: string
}

export const CONFIG_FAMILIAS_HD: Record<FamiliaHD, IConfigFamilia> = {
  ENROLLABLE: {
    telas: [SECCION_TELAS_HD],
    extras: ["Enrollables – Motorización", "Enrollables – Opcionales"],
    etiquetaTela: "Tela",
  },
  DUO: {
    telas: ["Dúo – Telas"],
    accionamientos: "Dúo – Accionamientos",
    extras: ["Enrollables – Motorización", "Dúo – Opcionales"],
    etiquetaTela: "Tela",
  },
  ALUMINIO: {
    telas: ["Aluminio – Láminas"],
    extras: ["Aluminio y madera – Motorización", "Aluminio y madera – Opcionales"],
    etiquetaTela: "Lámina",
  },
  MADERA: {
    telas: ["Madera – Láminas"],
    extras: ["Aluminio y madera – Motorización", "Aluminio y madera – Opcionales"],
    etiquetaTela: "Lámina",
  },
  CELULAR: { telas: ["Celulares – Telas"], extras: ["Celulares – Opcionales"], etiquetaTela: "Tela" },
  VERTICAL: {
    telas: ["Verticales – Telas"],
    accionamientos: "Verticales – Riel",
    extras: ["Verticales – Motorización"],
    etiquetaTela: "Tela de las bandas",
  },
  PANEL: {
    telas: ["Paneles – Telas"],
    accionamientos: "Paneles – Accionamientos",
    extras: [],
    etiquetaTela: "Tela",
  },
  RIEL_SCORPIO: { telas: [], accionamientos: "Riel Scorpio", extras: ["Riel Scorpio – Motorización"], etiquetaTela: "" },
  RIEL_EXTENSIBLE: { telas: [], accionamientos: "Riel extensible", extras: [], etiquetaTela: "" },
}

/** Opciones de cada familia (casillas de la calculadora) */
export type OpcionHD =
  | "soloTela"
  | "estampada"
  | "motorizada"
  | "topDown"
  | "topDownBottomUp"
  | "duolite"
  | "soloBandas"
  | "soloRiel"
  | "techo"

export const OPCIONES_FAMILIA_HD: Record<FamiliaHD, { id: OpcionHD; texto: string }[]> = {
  ENROLLABLE: [
    { id: "soloTela", texto: "Solo tela (+10 %)" },
    { id: "estampada", texto: "Estampada" },
    { id: "motorizada", texto: "Motorizada (tubo apto motor)" },
  ],
  DUO: [{ id: "soloTela", texto: "Solo tela (+10 %)" }],
  ALUMINIO: [{ id: "motorizada", texto: "Motorizada" }],
  MADERA: [{ id: "motorizada", texto: "Motorizada" }],
  CELULAR: [
    { id: "topDown", texto: "Top Down (+2 %)" },
    { id: "topDownBottomUp", texto: "Top Down - Bottom Up (+4 %)" },
    { id: "duolite", texto: "Duolite (dos telas)" },
  ],
  VERTICAL: [
    { id: "soloBandas", texto: "Sólo bandas (−20 %)" },
    { id: "soloRiel", texto: "Sólo riel" },
    { id: "techo", texto: "Vertical de techo (+85 %)" },
  ],
  PANEL: [],
  RIEL_SCORPIO: [],
  RIEL_EXTENSIBLE: [],
}

/** Familia que corresponde a la fila (descripción y tipo de cortina de la medición) */
export function sugerirFamiliaHD(descripcion: string, tipoMedicion?: string | null): FamiliaHD {
  const t = normalizarTexto(`${tipoMedicion ?? ""} ${descripcion}`)
  if (/alumin/.test(t)) return "ALUMINIO"
  if (/madera|eco piano/.test(t)) return "MADERA"
  if (/vertical|bandas/.test(t)) return "VERTICAL"
  if (/\bduo\b/.test(t)) return "DUO"
  if (/celular|panal/.test(t)) return "CELULAR"
  if (/panel/.test(t)) return "PANEL"
  if (/scorpio/.test(t)) return "RIEL_SCORPIO"
  if (/extensible/.test(t)) return "RIEL_EXTENSIBLE"
  return "ENROLLABLE"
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

// ─── Datos de cada tela de enrollable (anexo de la lista: grupo de grilla, tipo, ancho de rollo) ───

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

/** Tipo (ícono de la lista) de las telas de las otras familias */
const TIPOS_OTRAS_TELAS: Record<string, TipoTelaHD> = {
  "phoenix": "DECORATIVA", "delta": "DECORATIVA", "hydra": "DECORATIVA", "mystique": "DECORATIVA",
  "10 classic": "DECORATIVA", "20 elite": "DECORATIVA", "20 sheer": "DECORATIVA", "10 classic simplicity": "DECORATIVA",
  "10 classic eclipse": "BLACK_OUT", "20 elite eclipse": "BLACK_OUT", "10 classic eclipse simplicity": "BLACK_OUT",
  "adi": "DECORATIVA", "roma": "DECORATIVA", "lisboa": "DECORATIVA", "sunscreen py": "SCREEN",
  "berlin": "BLACK_OUT", "tango": "BLACK_OUT", "trama 5%": "SCREEN", "yuma 5 plus": "SCREEN",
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

/** Datos de la tela de enrollable (si es una tela nueva que no está acá: se deduce lo que se pueda del nombre) */
export function datosTelaHD(nombre: string): IDatoTela | null {
  const n = normalizarTexto(nombre)
  if (DATOS_TELAS[n]) return DATOS_TELAS[n]
  if (/\bbo\b/.test(n)) return { grupo: "PESADA", tipo: "BLACK_OUT" }
  return null
}

export function tipoTelaHD(nombre: string): TipoTelaHD | null {
  const n = normalizarTexto(nombre)
  return TIPOS_OTRAS_TELAS[n] ?? datosTelaHD(nombre)?.tipo ?? null
}

// ─── Lista ───────────────────────────────────────────────────────────────────

export interface ITelaHD {
  id: string
  nombre: string
  precio: number
  precioEstampada: number | null
}

/** Telas / láminas de una familia (por defecto, las de enrollables) */
export function telasDeLista(lista: IItemListaHD[], familia: FamiliaHD = "ENROLLABLE"): ITelaHD[] {
  const secciones = CONFIG_FAMILIAS_HD[familia].telas
  const estampadas = new Map(
    lista.filter((i) => i.seccion === SECCION_TELAS_ESTAMPADAS_HD).map((i) => [normalizarTexto(i.descripcion), i.precio])
  )
  return lista
    .filter((i) => secciones.includes(i.seccion))
    .map((i) => ({
      id: i.id,
      nombre: i.descripcion,
      precio: i.precio,
      precioEstampada: familia === "ENROLLABLE" ? estampadas.get(normalizarTexto(i.descripcion)) ?? null : null,
    }))
}

/** Accionamientos / rieles por metro de la familia (Dúo, verticales, paneles, rieles) */
export function accionamientosDeFamilia(lista: IItemListaHD[], familia: FamiliaHD): IItemListaHD[] {
  const seccion = CONFIG_FAMILIAS_HD[familia].accionamientos
  return seccion ? lista.filter((i) => i.seccion === seccion && i.unidad === "ml") : []
}

/** Motores, emisores y opcionales que se pueden sumar (por unidad) */
export function extrasDeFamilia(lista: IItemListaHD[], familia: FamiliaHD): IItemListaHD[] {
  const cfg = CONFIG_FAMILIAS_HD[familia]
  return lista.filter(
    (i) => cfg.extras.includes(i.seccion) || (cfg.accionamientos === i.seccion && i.unidad !== "ml")
  )
}

/** Precio por metro de cada tubo (SW33 y R38 comparten precio en la lista: "SW33 - R38") */
export function preciosTubos(lista: IItemListaHD[], motorizada = false): Partial<Record<TuboHD, number>> {
  const out: Partial<Record<TuboHD, number>> = {}
  for (const it of lista.filter((i) => i.seccion === SECCION_ACCIONAMIENTOS_HD)) {
    const d = normalizarTexto(it.descripcion)
    const esMotor = d.includes("motor")
    for (const t of TUBOS_HD) {
      if (!d.split(" ").includes(t.toLowerCase())) continue
      // Motorizada: BM38 y BL52 "apto motor"; S85 y S115 son los mismos tubos
      if (motorizada ? esMotor || t === "S85" || t === "S115" : !esMotor) out[t] = it.precio
    }
  }
  return out
}

/** Busca la tela de la lista que corresponde al nombre de la medición (ej: "SEVILLA GRIS CLARO" → Sevilla) */
export function buscarTelaHD<T extends { nombre: string }>(nombreMedicion: string | null | undefined, telas: T[]): T | null {
  if (!nombreMedicion) return null
  const n = normalizarTexto(nombreMedicion)
  const palabras = new Set(n.split(" "))
  // Yuma de enrollables: Nova / Plus y la apertura (1 o 3-5 %)
  if (palabras.has("yuma") && telas.some((t) => normalizarTexto(t.nombre) === "yuma 3 y 5 plus")) {
    const nova = palabras.has("nova")
    const uno = /\b1\s*%?(\s|$)/.test(n) && !/\b(3|5)\s*%?/.test(n)
    const buscado = nova ? (uno ? "yuma nova 1" : "yuma nova 3 y 5") : uno ? "yuma 1 plus" : "yuma 3 y 5 plus"
    return telas.find((t) => normalizarTexto(t.nombre) === buscado) ?? null
  }
  let mejor: T | null = null
  let puntaje = 0
  for (const t of telas) {
    const tn = normalizarTexto(t.nombre).replace("polo polo max", "polo").replace("16 mm 16 mm dvh", "16 mm")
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

/** Lámina de la lista para el tipo de lámina de la medición de aluminio */
export function laminaDeMedicion(tipoLamina: string | null | undefined): string | null {
  if (tipoLamina === "16 mm") return "16 mm - 16 mm DVH"
  if (tipoLamina === "25 mm") return "25 mm"
  if (tipoLamina === "Perforado") return "25 mm perforada"
  return null
}

// ─── Grillas y medidas ───────────────────────────────────────────────────────

/** Tubos manuales que entran para esa tela y medida (en mm), del más barato al más caro */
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

/** Enrollables motorizados: medidas mínimas y máximas de la pág. 8 [anchoMin, anchoMax, altoMin, altoMax] */
const LIMITES_MOTOR: Partial<Record<TuboHD, [number, number, number, number]>> = {
  BM38: [800, 2400, 400, 5000],
  BL52: [700, 3400, 400, 5400],
  S85: [800, 4800, 400, 8000],
  S115: [800, 5800, 400, 8000],
}

function tubosMotorPosibles(anchoMm: number, altoMm: number, precios: Partial<Record<TuboHD, number>>): TuboHD[] {
  return (Object.keys(LIMITES_MOTOR) as TuboHD[])
    .filter((t) => {
      const l = LIMITES_MOTOR[t] as [number, number, number, number]
      return precios[t] !== undefined && anchoMm >= l[0] && anchoMm <= l[1] && altoMm >= l[2] && altoMm <= l[3]
    })
    .sort((x, y) => (precios[x] ?? 0) - (precios[y] ?? 0))
}

type Rango = [number, number, number, number] // anchoMin, anchoMax, altoMin, altoMax (mm)

/** Medidas mínimas y máximas de la pág. 9 para las otras familias */
function rangoFamilia(familia: FamiliaHD, tela: string | null, acc: string | null, op: Partial<Record<OpcionHD, boolean>>): Rango | null {
  const n = tela ? normalizarTexto(tela) : ""
  const a = acc ? normalizarTexto(acc) : ""
  switch (familia) {
    case "DUO":
      if (a.includes("bm29")) return [600, 2000, 400, 3000]
      if (a.includes("pocket")) return [600, 2400, 400, 2700]
      return [600, 2400, 400, 3000]
    case "ALUMINIO":
      if (n.startsWith("50")) return op.motorizada ? [800, 3000, 600, 5000] : [500, 3000, 310, 3500]
      if (n.includes("perforada")) return [200, 3300, 200, 3000]
      if (n.startsWith("25")) return [200, 3300, 200, 3400]
      if (n.startsWith("16")) return [200, 2700, 200, 3400]
      return null
    case "MADERA":
      return op.motorizada ? [750, 2700, 500, 3200] : [400, 2700, 500, 3200]
    case "CELULAR":
      if (n.includes("simplicity")) return [450, 1520, 450, 1820]
      if (op.duolite) return [600, 1800, 600, 2440]
      if (op.topDownBottomUp) return [600, 1800, 600, 2740]
      if (op.topDown) return [600, 2740, 600, 3600]
      return [400, 4400, 400, 3600]
    case "VERTICAL":
      return op.techo ? [500, 4500, 350, 2000] : [400, 5800, 350, 4100]
    case "PANEL": {
      const anchos: Record<string, [number, number]> = {
        "2 vias 2 panos": [800, 2200], "2 vias 4 panos": [1401, 4200], "3 vias 3 panos": [1001, 3200],
        "3 vias 6 panos": [2001, 5500], "4 vias 4 panos": [1401, 4200], "4 vias 8 panos": [2601, 5500],
        "5 vias 5 panos": [1601, 5200], "5 vias 10 panos": [3201, 5500],
      }
      const r = anchos[a]
      return r ? [r[0], r[1], 600, 3500] : null
    }
    default:
      return null
  }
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
  const familias = familiasDeDescuento(desc.familia)
  if (familias.length > 0 && !familias.includes(familia)) return false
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

export interface ExtraElegidoHD {
  id: string
  cantidad: number
}

export interface ParamsCortinaHD {
  familia?: FamiliaHD
  ancho: number
  alto: number
  tela: string | null
  /** Segunda tela (celulares Duolite) */
  tela2?: string | null
  opciones?: Partial<Record<OpcionHD, boolean>>
  /** Enrollables: tubo elegido a mano (null = el más barato que entra) */
  tubo?: TuboHD | null
  /** Dúo, verticales, paneles y rieles: accionamiento / riel elegido (descripción; null = el más barato que entra) */
  accionamiento?: string | null
  extras?: ExtraElegidoHD[]
  lista: IItemListaHD[]
  descuentos: IDescuentoHD[]
  hoy?: string
  // Compatibilidad (antes eran campos sueltos)
  estampada?: boolean
  soloTela?: boolean
}

export interface DescuentoAplicadoHD {
  nombre: string
  porcentaje: number
  /** Último día que vale para presupuestar (null = siempre) */
  valeHasta: string | null
  /** A qué se aplicó: la cortina, los motores o ambos */
  sobre?: "CORTINA" | "MOTORES" | "TODO"
}

export interface LineaCalculoHD {
  texto: string
  usd: number
  motor?: boolean
}

export interface ResultadoCortinaHD {
  /** USD final (con descuentos y recargos); null si falta algo */
  usd: number | null
  /** Suma de lista antes de descuentos (cortina + extras) */
  usdLista: number
  lineas: LineaCalculoHD[]
  area: number
  areaCobrada: number
  anchoCobrado: number
  precioTela: number
  tubo: TuboHD | null
  precioTubo: number
  posibles: TuboHD[]
  /** Dúo, verticales, paneles y rieles */
  accionamiento: string | null
  accionamientosPosibles: string[]
  descuentos: DescuentoAplicadoHD[]
  /** Fecha hasta la que vale el precio por los descuentos con vencimiento */
  valeHasta: string | null
  avisos: string[]
  formula: string
}

const r2 = (x: number) => Math.round(x * 100) / 100
const m2 = (x: number) => x.toFixed(2)

function encadenar(usd: number, descuentos: IDescuentoHD[]): number {
  let v = usd
  for (const d of descuentos) v = r2(v * (1 - d.porcentaje / 100))
  return v
}

export function calcularCortinaHD(p: ParamsCortinaHD): ResultadoCortinaHD {
  const familia = p.familia ?? "ENROLLABLE"
  const op: Partial<Record<OpcionHD, boolean>> = {
    ...(p.opciones ?? {}),
    ...(p.soloTela !== undefined && p.opciones?.soloTela === undefined ? { soloTela: p.soloTela } : {}),
    ...(p.estampada !== undefined && p.opciones?.estampada === undefined ? { estampada: p.estampada } : {}),
  }
  const avisos: string[] = []
  const lineas: LineaCalculoHD[] = []
  const area = r2(p.ancho * p.alto)
  const areaCobrada = Math.max(1, area)
  const anchoMm = Math.round(p.ancho * 1000)
  const altoMm = Math.round(p.alto * 1000)
  const cfg = CONFIG_FAMILIAS_HD[familia]
  const telas = telasDeLista(p.lista, familia)
  const usaTela = cfg.telas.length > 0 && !(familia === "VERTICAL" && op.soloRiel)
  const tela = p.tela ? telas.find((t) => normalizarTexto(t.nombre) === normalizarTexto(p.tela as string)) ?? null : null

  let anchoCobrado = p.ancho
  let precioTela = 0
  let tubo: TuboHD | null = null
  let precioTubo = 0
  let posibles: TuboHD[] = []
  let accionamiento: string | null = null
  let accionamientosPosibles: string[] = []

  const vacio = (): ResultadoCortinaHD => ({
    usd: null, usdLista: 0, lineas, area, areaCobrada, anchoCobrado, precioTela, tubo, precioTubo, posibles,
    accionamiento, accionamientosPosibles, descuentos: [], valeHasta: null, avisos, formula: "",
  })

  // 1) Tela / lámina
  if (usaTela) {
    if (!tela) {
      avisos.push(p.tela ? `"${p.tela}" no está en la lista HD de ${FAMILIAS_HD[familia]}.` : `Elegí la ${cfg.etiquetaTela.toLowerCase()}.`)
      return vacio()
    }
    precioTela = tela.precio
    if (op.estampada) {
      if (tela.precioEstampada == null) avisos.push(`${tela.nombre} no tiene precio para estampada: se usa el común.`)
      else precioTela = tela.precioEstampada
    }
    if (area < 1) avisos.push(`Área ${area.toFixed(2)} m²: se cobra el mínimo de 1 m².`)
    let costoTela = r2(precioTela * areaCobrada)
    let textoTela = `${cfg.etiquetaTela} ${tela.nombre} ${precioTela} × ${m2(areaCobrada)} m²`
    if (familia === "CELULAR" && op.duolite) {
      const t2 = p.tela2 ? telas.find((t) => normalizarTexto(t.nombre) === normalizarTexto(p.tela2 as string)) ?? null : null
      if (!t2) {
        avisos.push("Duolite: elegí la segunda tela.")
        return vacio()
      }
      costoTela = r2((precioTela + t2.precio) * areaCobrada)
      textoTela = `Duolite ${tela.nombre} ${precioTela} + ${t2.nombre} ${t2.precio} × ${m2(areaCobrada)} m²`
    }
    lineas.push({ texto: textoTela, usd: costoTela })
  }

  // 2) Accionamiento / riel
  if (familia === "ENROLLABLE" && !op.soloTela) {
    const datos = datosTelaHD(tela?.nombre ?? "")
    const precios = preciosTubos(p.lista, Boolean(op.motorizada))
    anchoCobrado = Math.max(ANCHO_MINIMO_HD, p.ancho)
    if (p.ancho < ANCHO_MINIMO_HD) avisos.push("Ancho menor a 0,6 m: el accionamiento se cobra por 0,6 m.")
    if (op.motorizada) {
      posibles = tubosMotorPosibles(anchoMm, altoMm, precios)
      if (posibles.length === 0) avisos.push("La medida no entra en ningún tubo motorizado (pág. 8 de la lista).")
      else avisos.push("Motorizada: el tubo se propone por las medidas máximas; confirmá en la grilla motorizada del anexo.")
    } else if (datos) {
      posibles = tubosPosibles(datos.grupo, anchoMm, altoMm, precios, datos.tubos)
      if (posibles.length === 0) avisos.push("La medida no entra en ningún accionamiento manual de la grilla (fuera de rango).")
    } else {
      avisos.push(`No sé en qué grilla va "${tela?.nombre}": elegí el accionamiento a mano.`)
    }
    tubo = p.tubo ?? posibles[0] ?? null
    if (p.tubo && !posibles.includes(p.tubo)) avisos.push(`${p.tubo} no entra para esta medida.`)
    if (!tubo) return vacio()
    precioTubo = precios[tubo] ?? 0
    if (!precioTubo) avisos.push(`${tubo}${op.motorizada ? " apto motor" : ""} no tiene precio en la lista.`)
    lineas.push({
      texto: `Accionamiento ${tubo}${op.motorizada ? " apto motor" : ""} ${precioTubo} × ${m2(anchoCobrado)} m`,
      usd: r2(precioTubo * anchoCobrado),
    })
    // Ancho del rollo
    if (datos?.anchoRollo && anchoMm > datos.anchoRollo) {
      if (datos.rota === false) avisos.push(`Supera el ancho del rollo (${datos.anchoRollo} mm) y ${tela?.nombre} no se puede rotar.`)
      else if (typeof datos.rota === "object" && datos.rota[tubo] && altoMm > (datos.rota[tubo] as number))
        avisos.push(`Tela rotada (pasa el ancho del rollo): alto máximo ${datos.rota[tubo]} mm con ${tubo}.`)
      else avisos.push(`Pasa el ancho del rollo (${datos.anchoRollo} mm): la tela va rotada.`)
    }
    if (datos?.nota) avisos.push(datos.nota)
  } else if (cfg.accionamientos && !(familia === "DUO" && op.soloTela) && !(familia === "VERTICAL" && !op.soloRiel)) {
    const opciones = accionamientosDeFamilia(p.lista, familia)
    const entra = (d: string) => {
      const r = rangoFamilia(familia, tela?.nombre ?? null, d, op)
      return !r || (anchoMm >= r[0] && anchoMm <= r[1] && altoMm >= r[2] && altoMm <= r[3])
    }
    accionamientosPosibles = opciones.filter((o) => entra(o.descripcion)).sort((a, b) => a.precio - b.precio).map((o) => o.descripcion)
    const elegido =
      (p.accionamiento && opciones.find((o) => o.descripcion === p.accionamiento)) ||
      opciones.find((o) => o.descripcion === accionamientosPosibles[0]) ||
      (opciones.length === 1 ? opciones[0] : null)
    if (!elegido) {
      avisos.push(familia === "RIEL_SCORPIO" ? "Elegí el riel." : "Elegí el accionamiento.")
      return vacio()
    }
    accionamiento = elegido.descripcion
    if (familia !== "RIEL_SCORPIO" && familia !== "VERTICAL" && p.accionamiento && !accionamientosPosibles.includes(p.accionamiento))
      avisos.push(`${p.accionamiento} no entra para esta medida (pág. 9 de la lista).`)
    anchoCobrado = familia === "DUO" ? Math.max(ANCHO_MINIMO_HD, p.ancho) : p.ancho
    lineas.push({
      texto: `${familia === "RIEL_SCORPIO" || familia === "RIEL_EXTENSIBLE" || familia === "VERTICAL" ? "" : "Accionamiento "}${elegido.descripcion} ${elegido.precio} × ${m2(anchoCobrado)} m`,
      usd: r2(elegido.precio * anchoCobrado),
    })
  }

  // 3) Medidas de la familia y recargos
  const rango = rangoFamilia(familia, tela?.nombre ?? null, accionamiento, op)
  if (rango && familia !== "PANEL" && familia !== "DUO") {
    if (anchoMm < rango[0] || anchoMm > rango[1] || altoMm < rango[2] || altoMm > rango[3])
      avisos.push(`Fuera de medida para HD: ancho ${rango[0]}–${rango[1]} mm, alto ${rango[2]}–${rango[3]} mm (pág. 9).`)
  }
  if (familia === "ENROLLABLE" && p.alto > p.ancho * 4) avisos.push("El alto supera 4 veces el ancho (relación 1:4): HD no la fabrica.")
  if (familia === "DUO" && p.alto > p.ancho * 2) avisos.push("Dúo: el alto no puede superar dos veces el ancho (relación 1:2).")
  if (familia === "ENROLLABLE" && op.estampada && (anchoMm > 3000 || altoMm > 3000)) avisos.push("Las telas estampadas llegan hasta 3000 × 3000 mm.")

  let cortina = r2(lineas.reduce((s, l) => s + l.usd, 0))
  const recargo = (texto: string, factor: number) => {
    const nuevo = r2(cortina * factor)
    lineas.push({ texto, usd: r2(nuevo - cortina) })
    cortina = nuevo
  }
  if (familia === "CELULAR" && op.topDownBottomUp) recargo("Recargo Top Down - Bottom Up 4 %", 1.04)
  else if (familia === "CELULAR" && op.topDown) recargo("Recargo Top Down 2 %", 1.02)
  if (familia === "VERTICAL" && op.soloBandas && !op.soloRiel) recargo("Sólo bandas −20 %", 0.8)
  if (familia === "VERTICAL" && op.techo) recargo("Vertical de techo +85 %", 1.85)

  // 4) Extras (motores, emisores, opcionales) por unidad
  const disponibles = extrasDeFamilia(p.lista, familia)
  let opcionales = 0
  let motores = 0
  for (const e of p.extras ?? []) {
    const it = disponibles.find((d) => d.id === e.id) ?? p.lista.find((d) => d.id === e.id)
    if (!it || !(e.cantidad > 0)) continue
    const usd = r2(it.precio * e.cantidad)
    const esMotor = /motoriz/i.test(it.seccion)
    lineas.push({ texto: `${e.cantidad} × ${it.descripcion} ${it.precio}${it.unidad === "ml" ? "/m" : ""}`, usd, motor: esMotor })
    if (esMotor) motores = r2(motores + usd)
    else opcionales = r2(opcionales + usd)
  }
  cortina = r2(cortina + opcionales)
  const usdLista = r2(cortina + motores)

  // 5) Descuentos
  const hoy = p.hoy ?? fechaLocal()
  const vigentes = p.descuentos
    .filter((d) => descuentoVigente(d, hoy))
    // Primero los que tienen fechas (promociones), después los fijos (2 % Sunset)
    .sort((a, b) => Number(!a.hasta) - Number(!b.hasta))
  const nombreTela = tela?.nombre ?? null
  const paraCortina = vigentes.filter((d) => descuentoAplica(d, familia, nombreTela))
  const paraMotores = vigentes.filter(
    (d) => d.tiposTela.length === 0 && d.telas.length === 0 && descuentoAplica(d, "MOTORIZACION", null)
  )
  let usd = encadenar(cortina, paraCortina)
  if (op.soloTela) usd = r2(usd * (1 + RECARGO_SOLO_TELA_HD))
  usd = r2(usd + encadenar(motores, paraMotores))

  const todos = [...new Set([...paraCortina, ...(motores > 0 ? paraMotores : [])])]
  const descuentos: DescuentoAplicadoHD[] = todos.map((d) => {
    const c = paraCortina.includes(d)
    const m = motores > 0 && paraMotores.includes(d)
    return {
      nombre: d.nombre,
      porcentaje: d.porcentaje,
      valeHasta: d.hasta ? ultimoDiaPresupuesto(d.hasta) : null,
      sobre: c && m ? "TODO" : m ? "MOTORES" : "CORTINA",
    }
  })
  const fechas = descuentos.map((d) => d.valeHasta).filter((f): f is string => Boolean(f)).sort()
  const valeHasta = fechas[0] ?? null

  let formula = `U$S (${lineas.map((l) => l.texto).join(" + ")}) = ${usdLista.toFixed(2)}`
  for (const d of descuentos) formula += ` − ${d.porcentaje}% ${d.nombre}${d.sobre === "MOTORES" ? " (motores)" : ""}`
  if (op.soloTela) formula += " + 10% solo tela"
  if (descuentos.length > 0 || op.soloTela) formula += ` = U$S ${usd.toFixed(2)}`

  return {
    usd, usdLista, lineas, area, areaCobrada, anchoCobrado, precioTela, tubo, precioTubo, posibles,
    accionamiento, accionamientosPosibles, descuentos, valeHasta, avisos, formula,
  }
}
