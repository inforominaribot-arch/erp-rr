// Módulo: Stock & Inventario
// Nombre y código del insumo de Stock que corresponde a un renglón de remito
// (ej: "--1527 BRIGHTON [NATURAL]" → "Brighton Natural", código "1527-NATURAL").
// El stock es por color: cada color de una tela es un insumo aparte.

import type { IItemExtraidoRemito } from "../types"
import { claveTela } from "@/modules/presupuestos/lib/tradicional"
import { claveStockTienda, type ITelaVinculable } from "./telas-stock"

const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()

const titulo = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s(/-])([a-záéíóúñ])/g, (_, a: string, b: string) => a + b.toUpperCase())

/** "03 IVORY" → "Ivory" (el número de color queda en el código) */
export const colorSinNumero = (c: string) => c.replace(/^\s*\d+\s*[-.]?\s*/, "").trim()

export function nombreInsumoRemito(it: IItemExtraidoRemito): string {
  const base = (it.nombreArticulo || it.descripcionRemito || "").replace(/^[-\s]+/, "").trim()
  const color = it.color ? colorSinNumero(it.color) : ""
  const nombre = [base, color].filter(Boolean).join(" ")
  return titulo(nombre).slice(0, 120)
}

export function codigoInsumoRemito(it: IItemExtraidoRemito): string | null {
  const art = (it.codigoArticulo || "").replace(/[^\w]/g, "")
  if (!art) return null
  const color = (it.color || "").trim()
  return [art, color]
    .filter(Boolean)
    .join("-")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50)
}

/** Tela de las listas que se llama igual que el artículo del remito (si no hay una igual, se elige a mano). */
export function telaInsumoRemito(it: IItemExtraidoRemito, telas: ITelaVinculable[]) {
  const clave = claveStockTienda(claveTela(it.nombreArticulo))
  const tela = it.nombreArticulo ? telas.find((t) => t.clave === clave) : undefined
  if (!tela) return null
  return { telaClave: tela.clave, telaNombre: tela.nombre, telaColor: it.color ? titulo(colorSinNumero(it.color)) : "" }
}

export function unidadInsumoRemito(it: IItemExtraidoRemito): "unidad" | "metro" | "metro2" | "kg" {
  const u = normal(it.unidad || "")
  if (u.startsWith("metro2") || u === "m2") return "metro2"
  if (u.startsWith("m")) return "metro"
  if (u === "kg") return "kg"
  return "unidad"
}

/** Busca el insumo de Stock de un renglón: por código, por nombre, o el que sugirió la IA (si existe). */
export function buscarInsumoRemito<T extends { id: string; codigo: string | null; nombre: string }>(
  it: IItemExtraidoRemito,
  productos: T[]
): T | null {
  const codigo = codigoInsumoRemito(it)
  if (codigo) {
    const p = productos.find((x) => x.codigo?.toUpperCase() === codigo)
    if (p) return p
  }
  const nombre = normal(nombreInsumoRemito(it))
  const porNombre = productos.find((x) => normal(x.nombre) === nombre)
  if (porNombre) return porNombre
  return it.productoId ? (productos.find((x) => x.id === it.productoId) ?? null) : null
}
