// Módulo: Presupuestos
// Telas que lleva un presupuesto y cuántos metros, tal como los calculó la calculadora
// (en las tradicionales con los 10 cm de confección; en los toldos con paños y pollerita).
// Roller, bandas, mosquiteros y demás se piden hechos a proveedor: no usan tela del stock.

import { capasConTela, metrosDeTela } from "./tradicional"
import { leerCalculoPrecio } from "./lista-precios-rs"
import { claveStockTienda, claveStockToldo, coincideTela, normalizarColor } from "@/modules/stock/lib/telas-stock"

export interface ItemConTela {
  ancho: unknown
  alto: unknown
  cantidad: number
  capa: string | null
  descripcion: string
  ambiente: string | null
  caracteristicas: unknown
  calculoPrecio: unknown
  itemMedicion?: { caracteristicas: unknown } | null
}

export interface NecesidadTela {
  /** Identifica la fila (tela + color) */
  id: string
  /** Clave para buscarla en el stock (null = tela escrita a mano, no está en las listas) */
  clave: string | null
  nombre: string
  color: string | null
  metros: number
  cortinas: string[]
}

export interface ProductoTela {
  id: string
  nombre: string
  telaClave: string | null
  telaColor: string | null
  stockActual: number
}

/** Fila para el modal de aceptación */
export interface TelaADescontar extends NecesidadTela {
  /** Producto que coincide en tela y color (null = elegir a mano o no descontar) */
  productoId: string | null
  /** La tela está en stock pero en otro color, o falta el color */
  hayEnOtroColor: boolean
}

export interface InformeTelas {
  telas: TelaADescontar[]
  productos: ProductoTela[]
  /** Metros que este presupuesto ya descontó, por producto */
  yaDescontado: Record<string, number>
  /** Ya estaba aceptado y nunca descontó (los anteriores a esta función): no se descuenta solo */
  aceptadoSinDescontar: boolean
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Color de la medición: el campo color, o lo que sigue al nombre de la tela ("GASA TENCEL HUESO" → "hueso"). */
function colorDeMedicion(it: ItemConTela, capa: "gaza" | "bo", clave: string | null | undefined): string | null {
  const carac = (it.caracteristicas ?? it.itemMedicion?.caracteristicas) as
    | Record<string, { nombreTela?: string | null; colorTela?: string | null } | undefined>
    | null
    | undefined
  const config = carac?.[capa]
  if (config?.colorTela?.trim()) return config.colorTela.trim()
  const nombre = normalizarColor(config?.nombreTela)
  const base = normalizarColor(clave)
  return base && nombre.startsWith(`${base} `) ? nombre.slice(base.length + 1) : null
}

/** Metros del renglón "Tela" del desglose de un toldo ("8,4 m × $32.289 · …"). */
function metrosDelDesglose(detalle: string): number {
  const m = detalle.match(/^([\d.]+(?:,\d+)?) m ×/)
  return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : 0
}

export function telasDePresupuesto(items: ItemConTela[]): NecesidadTela[] {
  const porTela = new Map<string, NecesidadTela>()
  const sumar = (clave: string | null, nombre: string, color: string | null, metros: number, it: ItemConTela) => {
    if (!(metros > 0)) return
    const id = `${clave ?? `MANO:${nombre.trim().toLowerCase()}`}|${normalizarColor(color)}`
    const actual = porTela.get(id) ?? { id, clave, nombre, color, metros: 0, cortinas: [] }
    actual.metros = r2(actual.metros + metros)
    const donde = `${it.ambiente ? `${it.ambiente} – ` : ""}${it.descripcion}`
    if (!actual.cortinas.includes(donde)) actual.cortinas.push(donde)
    porTela.set(id, actual)
  }

  for (const it of items) {
    const calc = leerCalculoPrecio(it.calculoPrecio)
    if (!calc) continue
    const cantidad = Math.max(1, it.cantidad || 1)

    if (calc.metodo === "TRADICIONAL" && calc.tradicional) {
      // Se terminó cotizando como roller o Hunter Douglas: no lleva esa tela
      if (calc.formulaDirecta && calc.formulaDirecta.tipo !== "DIRECTO_MG") continue
      for (const { capa, tela } of capasConTela(calc.tradicional)) {
        if (!tela.nombre?.trim()) continue
        const config = capa === "Blackout" || (capa === "Tela" && it.capa === "BO") ? "bo" : "gaza"
        sumar(
          tela.clave ? claveStockTienda(tela.clave) : null,
          tela.nombre.trim(),
          tela.color?.trim() || colorDeMedicion(it, config, tela.clave),
          metrosDeTela(calc.tradicional, tela, Number(it.ancho) || 0, Number(it.alto) || 0) * cantidad,
          it
        )
      }
    } else if (calc.metodo.startsWith("PT_")) {
      const toldo = calc.entrada.toldo as 
        | { tela?: string; tipoTela?: string; lineaTela?: string; colorTela?: string }
        | undefined
      const renglon = calc.desglose.find((d) => d.concepto === "Tela")
      if (!toldo?.tela || !toldo.tipoTela || !renglon) continue
      sumar(
        claveStockToldo(
          { tela: toldo.tela, tipoTela: toldo.tipoTela, lineaTela: toldo.lineaTela },
          calc.opciones.anchoTela
        ),
        `${toldo.tela} ${toldo.tipoTela}`,
        toldo.colorTela?.trim() || null,
        metrosDelDesglose(renglon.detalle) * cantidad,
        it
      )
    }
  }
  return [...porTela.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
}

/** Busca cada tela en el stock: coincide sola solo si es la misma tela y el mismo color. */
export function cruzarConStock(necesidades: NecesidadTela[], productos: ProductoTela[]): TelaADescontar[] {
  return necesidades.map((n) => {
    const iguales = productos.filter((p) => coincideTela(p, n.clave, n.color))
    // Dos rollos cargados de la misma tela y color: el que más tiene
    const elegido = iguales.sort((a, b) => b.stockActual - a.stockActual)[0]
    return {
      ...n,
      productoId: elegido?.id ?? null,
      hayEnOtroColor: !elegido && n.clave !== null && productos.some((p) => p.telaClave === n.clave),
    }
  })
}
