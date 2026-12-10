// Módulo: Proveedores
// Actualiza la lista de cortinas roller de Rollershade (sistemas, accesorios, motores, telas, bandas verticales)
// desde el PDF del proveedor ("LISTA ROLLER ...pdf"). La lista de accesorios de rieles es otra (aplicarAccesoriosRS).
//
// No agrega ni borra ítems: empareja cada ítem cargado con un renglón del PDF por las palabras de su descripción
// (y colores), respetando el orden de la lista, y le cambia el precio. Lo que no se encuentra, o cambia demasiado,
// se muestra para revisarlo a mano. El PDF lo lee el navegador; acá llega el texto de cada página.
// Primero se revisa (sin guardar) y después se confirma con el mismo archivo.

import { prisma } from "@/lib/prisma"
import type { IRevisionListaMedida, IRevisionTablaMedida } from "./tablas-medida-pdf"

/** Categorías de la lista roller (RIELES_BARRALES es la lista de accesorios, que se sube aparte). */
export const CATEGORIAS_LISTA_ROLLER = [
  "SISTEMA",
  "ACCESORIO",
  "MOTORIZACION",
  "RIEL_MOTORIZADO",
  "TELA",
  "BANDAS_VERTICALES",
  "SERVICIO",
] as const

const VARIACION_MIN = -0.2
const VARIACION_MAX = 0.6
/** Parecido mínimo entre la descripción cargada y el renglón del PDF (0 a 1) */
const PARECIDO_MIN = 0.6

const PALABRAS_VACIAS = new Set(["p", "con", "de", "del", "para", "y", "la", "el", "los", "las", "bv", "nuevo", "producto"])

function palabras(s: string): Set<string> {
  const t = s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9%]+/)
    .filter((w) => w && !PALABRAS_VACIAS.has(w) && (w.length > 1 || /\d/.test(w)))
  return new Set(t)
}

/** ¿Difieren en a lo sumo una letra? (errores de tipeo del proveedor: "Geralona" / "Garalona") */
function casiIgual(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}

/** Parecido = palabras en común / palabras del texto más corto (los nombres del PDF a veces son más cortos). */
function parecido(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  let comunes = 0
  for (const w of a) {
    if (b.has(w)) comunes++
    else if (w.length >= 5 && !/\d/.test(w) && [...b].some((x) => x.length >= 5 && casiIgual(w, x))) comunes += 0.9
  }
  return comunes / Math.min(a.size, b.size)
}

/** "$25,500" / "$25.500" / "11300" → 25500 */
function leerImporte(s: string): number | null {
  const t = s.replace(/[$\s]/g, "")
  if (/^\d{1,3}(,\d{3})+$/.test(t)) return Number(t.replace(/,/g, ""))
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ""))
  if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."))
  if (/^\d{3,}$/.test(t)) return Number(t)
  return null
}

interface IRenglonPdf {
  texto: string
  precio: number
}

const RE_CON_PRECIO = /^(.*?)\s{2,}(?:(?:ml|m2|u|uni|par|un)\s{2,})?(\$\s*[\d.,]+|\d{1,3}(?:[.,]\d{3})+|\d{4,})$/i
const RE_SOLO_PRECIO = /^(?:(?:ml|m2|u|uni|par|un)\s+)?\$\s*[\d.,]+$/i

/** Renglones del PDF que tienen precio (si el precio quedó solo en el renglón siguiente, se juntan). */
function renglonesConPrecio(paginas: string[][]): IRenglonPdf[] {
  const res: IRenglonPdf[] = []
  let anterior: string | null = null
  for (const r of paginas.flat()) {
    const t = r.trim()
    if (RE_SOLO_PRECIO.test(t) && anterior) {
      const precio = leerImporte(t.replace(/^(?:ml|m2|u|uni|par|un)\s+/i, ""))
      if (precio) res.push({ texto: anterior, precio })
      anterior = null
      continue
    }
    const m = t.match(RE_CON_PRECIO)
    const precio = m ? leerImporte(m[2]) : null
    if (m && precio && precio >= 100) {
      res.push({ texto: m[1].trim(), precio })
      anterior = null
    } else anterior = t
  }
  return res
}

interface IItemCargado {
  id: string
  seccion: string
  descripcion: string
  colores: string | null
  precio: number
}

/**
 * Empareja ítems cargados con renglones del PDF respetando el orden de ambos (alineación de secuencias):
 * así "Control Remoto 1 Canal" de Tube no se confunde con el de Somfy.
 */
function emparejar(items: IItemCargado[], renglones: IRenglonPdf[]): (number | null)[] {
  const pi = items.map((it) => palabras(`${it.descripcion} ${it.colores ?? ""}`))
  const pr = renglones.map((r) => palabras(r.texto))
  const n = items.length
  const m = renglones.length
  const sim = (i: number, j: number) => {
    const s = parecido(pi[i], pr[j])
    return s >= PARECIDO_MIN ? s : -1
  }
  // puntaje[i][j] = mejor suma emparejando items[i..] con renglones[j..]
  const puntaje = Array.from({ length: n + 1 }, () => new Float64Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const s = sim(i, j)
      puntaje[i][j] = Math.max(puntaje[i + 1][j], puntaje[i][j + 1], s > 0 ? s + puntaje[i + 1][j + 1] : -Infinity)
    }
  }
  const res: (number | null)[] = new Array(n).fill(null)
  let i = 0
  let j = 0
  while (i < n && j < m) {
    const s = sim(i, j)
    if (s > 0 && Math.abs(puntaje[i][j] - (s + puntaje[i + 1][j + 1])) < 1e-9) {
      res[i] = j
      i++
      j++
    } else if (puntaje[i][j] === puntaje[i + 1][j]) i++
    else j++
  }
  return res
}

const fmt = (n: number) => "$" + n.toLocaleString("es-AR")

async function revisar(proveedorId: string, paginas: string[][]) {
  const cargados = await prisma.listaPrecioItem.findMany({
    where: { proveedorId, activo: true, categoria: { in: [...CATEGORIAS_LISTA_ROLLER] } },
    orderBy: [{ orden: "asc" }, { creadoEn: "asc" }],
  })
  if (cargados.length === 0) throw new Error("Este proveedor no tiene una lista roller cargada.")
  const items: IItemCargado[] = cargados.map((c) => ({
    id: c.id,
    seccion: c.seccion,
    descripcion: c.descripcion,
    colores: c.colores,
    precio: Number(c.precio),
  }))
  const renglones = renglonesConPrecio(paginas)
  const pares = emparejar(items, renglones)
  if (pares.filter((p) => p !== null).length < items.length / 3) {
    throw new Error("El PDF no se parece a la lista roller cargada. ¿Es la lista de cortinas roller de este proveedor?")
  }

  const grupos: IRevisionTablaMedida[] = []
  const aCambiar: { id: string; precio: number }[] = []
  for (const it of items) {
    let g = grupos.find((x) => x.tabla === it.seccion)
    if (!g) {
      g = { tabla: it.seccion, nombreModelo: it.seccion, celdas: 0, cambian: 0, promedio: 0, minimo: 0, maximo: 0, ok: true, problema: null, aviso: null, detalles: [] }
      grupos.push(g)
    }
    g.celdas++
  }
  const variaciones = new Map<string, number[]>()
  items.forEach((it, k) => {
    const g = grupos.find((x) => x.tabla === it.seccion)!
    const j = pares[k]
    if (j === null) {
      g.detalles!.push(`"${it.descripcion}": no lo encontré en el PDF. Queda con el precio que tiene.`)
      return
    }
    const nuevo = renglones[j].precio
    const v = nuevo / it.precio - 1
    if (v < VARIACION_MIN || v > VARIACION_MAX) {
      g.detalles!.push(
        `"${it.descripcion}": ${fmt(it.precio)} → ${fmt(nuevo)} (${v >= 0 ? "+" : ""}${Math.round(v * 100)}%). Cambia demasiado: no se carga, revisalo a mano.`
      )
      return
    }
    variaciones.set(it.seccion, [...(variaciones.get(it.seccion) ?? []), v])
    if (nuevo !== it.precio) {
      g.cambian++
      aCambiar.push({ id: it.id, precio: nuevo })
    }
  })
  for (const g of grupos) {
    const v = variaciones.get(g.tabla) ?? []
    if (v.length > 0) {
      g.promedio = v.reduce((a, b) => a + b, 0) / v.length
      g.minimo = Math.min(...v)
      g.maximo = Math.max(...v)
    }
    g.ok = v.length > 0
    if (!g.ok) g.problema = "Ningún ítem de esta sección se pudo actualizar."
  }

  // Renglones del PDF que no corresponden a ningún ítem cargado (productos nuevos): solo se avisan
  const usados = new Set(pares.filter((p): p is number => p !== null))
  const sinUsar = renglones.filter((_, j) => !usados.has(j))
  if (sinUsar.length > 0) {
    grupos.push({
      tabla: "Productos nuevos en el PDF",
      nombreModelo: "Productos nuevos en el PDF",
      celdas: sinUsar.length,
      cambian: 0,
      promedio: 0,
      minimo: 0,
      maximo: 0,
      ok: true,
      problema: null,
      aviso: "No están en la lista cargada: no se agregan (si los vendemos, hay que cargarlos a mano).",
      detalles: sinUsar.map((r) => `${r.texto} — ${fmt(r.precio)}`),
    })
  }

  const revision: IRevisionListaMedida = { vigencia: null, tablas: grupos, celdasACambiar: aCambiar.length }
  return { revision, aCambiar }
}

export async function revisarListaRollerPdf(proveedorId: string, paginas: string[][]): Promise<IRevisionListaMedida> {
  return (await revisar(proveedorId, paginas)).revision
}

export async function aplicarListaRollerPdf(
  proveedorId: string,
  paginas: string[][],
  vigencia: string
): Promise<IRevisionListaMedida> {
  const { revision, aCambiar } = await revisar(proveedorId, paginas)
  await prisma.$transaction([
    ...aCambiar.map((c) => prisma.listaPrecioItem.update({ where: { id: c.id }, data: { precio: c.precio } })),
    prisma.listaPrecioItem.updateMany({
      where: { proveedorId, activo: true, categoria: { in: [...CATEGORIAS_LISTA_ROLLER] } },
      data: { vigencia },
    }),
  ])
  return { ...revision, vigencia }
}
