// Módulo: Stock & Inventario
// Vínculo entre una tela del stock y la tela de las listas con las que se presupuesta.
// El producto guarda la clave de la tela (telaClave) y el color (telaColor): solo se descuenta sola
// la que coincide en las dos cosas. Sin imports de servidor: lo usan también las pantallas.

import {
  TIPOS_TELA_ACRILICA,
  TIPOS_TELA_MEDIA_SOMBRA,
  TIPOS_TELA_VINILICA,
  coloresDeTela,
  type TelaToldo,
} from "@/modules/mediciones/lib/toldos"
import { claveTela, type ITelaTradicional } from "@/modules/presupuestos/lib/tradicional"

export interface ITelaVinculable {
  clave: string
  nombre: string
  /** De dónde sale: "Alhambra / Sirota", "Toldos"… */
  origen: string
  /** Colores de la lista, si los tiene (las tiendas de telas no los detallan) */
  colores: string[]
}

/** Tela de las tiendas (Alhambra, Bia Brem, Sirota): la misma tela en dos tiendas es una sola. */
export const claveStockTienda = (clave: string) => `TIENDA:${clave}`

const LINEAS_MUAARI = ["Muaari Lisas", "Muaari Rayadas"]
/** El microperforado es la única que viene en más de un ancho */
const ANCHOS_MICROPERFORADO = [1.5, 3, 3.1]

const fmtAncho = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 2 })

/**
 * Tela de toldo: el rollo se distingue por el ancho. En las acrílicas va en el tipo (x1,20 / x1,53 / x2),
 * salvo las Muaari, que vienen en un solo ancho sea cual sea el tipo elegido.
 */
export function claveStockToldo(
  toldo: { tela: string; tipoTela: string; lineaTela?: string | null },
  anchoTela: number | null | undefined
): string {
  const tipo =
    toldo.lineaTela && LINEAS_MUAARI.includes(toldo.lineaTela)
      ? toldo.lineaTela
      : toldo.tipoTela === "Microperforado"
      ? `Microperforado x${anchoTela ?? "?"}`
      : toldo.tipoTela
  return `TOLDO:${toldo.tela}|${tipo}`
}

/** Todas las telas a las que se puede vincular un producto: las de las tiendas y las de los toldos. */
export function catalogoTelasStock(tiendas: ITelaTradicional[]): ITelaVinculable[] {
  const toldos: ITelaVinculable[] = []
  const agregar = (tela: TelaToldo, tipoTela: string, nombre: string, lineaTela?: string, ancho?: number) =>
    toldos.push({
      clave: claveStockToldo({ tela, tipoTela, lineaTela }, ancho),
      nombre,
      origen: "Toldos",
      colores: coloresDeTela(tela, tipoTela)
        .filter((c) => (tela !== "Acrílica" ? true : lineaTela ? c.linea === lineaTela : !LINEAS_MUAARI.includes(c.linea)))
        .map((c) => c.nombre),
    })
  for (const t of TIPOS_TELA_ACRILICA) agregar("Acrílica", t, `Acrílica Sauleda ${t}`)
  for (const l of LINEAS_MUAARI) agregar("Acrílica", TIPOS_TELA_ACRILICA[0], `Acrílica ${l}`, l)
  for (const t of TIPOS_TELA_VINILICA) {
    if (t === "Microperforado") {
      for (const a of ANCHOS_MICROPERFORADO) agregar("Vinílica", t, `Vinílica Microperforado x${fmtAncho(a)}`, undefined, a)
    } else agregar("Vinílica", t, `Vinílica ${t}`)
  }
  for (const t of TIPOS_TELA_MEDIA_SOMBRA) agregar("Media sombra", t, `Media sombra ${t}`)
  return [
    ...tiendas.map((t) => ({
      clave: claveStockTienda(t.clave),
      nombre: t.nombre,
      origen: [...new Set(t.opciones.map((o) => o.proveedor))].join(" / "),
      colores: [],
    })),
    ...toldos,
  ]
}

/** Color para comparar: sin tildes, mayúsculas, medidas ("x 2,80 mts") ni espacios de más. */
export function normalizarColor(color: string | null | undefined): string {
  return claveTela((color || "").replace(/\bx\s*\d+([.,]\d+)?\s*(m|mts?|metros?)?\b\.?/gi, " "))
}

/** ¿Es la misma tela en el mismo color? (sin color cargado no se descuenta sola) */
export function coincideTela(
  producto: { telaClave: string | null; telaColor: string | null },
  clave: string | null,
  color: string | null
): boolean {
  if (!clave || producto.telaClave !== clave) return false
  const c = normalizarColor(color)
  return c !== "" && c === normalizarColor(producto.telaColor)
}
