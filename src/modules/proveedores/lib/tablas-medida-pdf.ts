// Módulo: Proveedores
// Actualiza las tablas de precios por medida (ancho × alto, ej: MagicRoll) desde el PDF de la lista nueva.
//
// No adivina tablas nuevas: toma las tablas que ya están cargadas (cada una sabe de qué página salió,
// "Pág. 13") y busca en esa página del PDF los renglones de precios. Cada fila de la tabla cargada tiene
// que tener la misma cantidad de precios que el renglón del PDF; si no coincide, esa tabla no se toca.
// El PDF lo lee el navegador (puede pesar más de lo que acepta el servidor) y acá llega el texto de cada página.
// Primero se revisa (sin guardar) y después se confirma con el mismo archivo.

import { prisma } from "@/lib/prisma"

/** Una suba o baja fuera de este rango se toma como un número mal leído: la tabla no se carga. */
const VARIACION_MIN = -0.2
const VARIACION_MAX = 0.6

export interface IRevisionTablaMedida {
  tabla: string
  nombreModelo: string
  celdas: number
  cambian: number
  /** Variación promedio / mínima / máxima de precio (0,04 = +4%) */
  promedio: number
  minimo: number
  maximo: number
  ok: boolean
  problema: string | null
  aviso: string | null
  /** Renglones puntuales para revisar a mano (lista roller) */
  detalles?: string[]
}

export interface IRevisionListaMedida {
  vigencia: string | null
  tablas: IRevisionTablaMedida[]
  celdasACambiar: number
}

interface ICeldaNueva {
  id: string
  precio: number
}

const RE_PRECIO = /\d{1,3}(?:\.\d{3})+/g

/** Renglones de precios de una página: los que traen importes con punto de miles ("140.566"). */
function renglonesDePrecios(renglones: string[]): number[][] {
  return renglones
    .map((r) => (r.match(RE_PRECIO) ?? []).map((s) => Number(s.replace(/\./g, ""))))
    .filter((f) => f.length > 0 && f.some((v) => v >= 10000))
}

function vigenciaDelPdf(paginas: string[][]): string | null {
  for (const r of paginas.flat().slice(0, 400)) {
    const m = r.match(/LISTA DE PRECIOS DE N[º°o]\s*([\d/]+)\s*-\s*(.+?\d{4})/i)
    if (m) return `Lista N° ${m[1]} — ${m[2].trim()}`
  }
  return null
}

async function revisar(proveedorId: string, paginas: string[][]) {
  const celdas = await prisma.precioMedidaItem.findMany({
    where: { proveedorId, activo: true },
    orderBy: [{ altoDesde: "asc" }, { anchoDesde: "asc" }],
  })
  if (celdas.length === 0) throw new Error("Este proveedor no tiene tablas por medida cargadas.")

  const vigencia = vigenciaDelPdf(paginas)

  // Tablas cargadas: "Pág. 13" → filas (por alto) con sus celdas ordenadas por ancho
  const porTabla = new Map<string, typeof celdas>()
  for (const c of celdas) porTabla.set(c.tabla, [...(porTabla.get(c.tabla) ?? []), c])

  const tablas: IRevisionTablaMedida[] = []
  const aCambiar: ICeldaNueva[] = []

  const ordenadas = [...porTabla.entries()].sort(
    (a, b) => (parseInt(a[0].replace(/\D/g, "")) || 0) - (parseInt(b[0].replace(/\D/g, "")) || 0)
  )
  for (const [tabla, lista] of ordenadas) {
    const filasMap = new Map<number, typeof lista>()
    for (const c of lista) filasMap.set(c.altoDesde, [...(filasMap.get(c.altoDesde) ?? []), c])
    const filas = [...filasMap.entries()].sort((a, b) => a[0] - b[0]).map(([, f]) => f)

    const base: IRevisionTablaMedida = {
      tabla,
      nombreModelo: lista[0].nombreModelo,
      celdas: lista.length,
      cambian: 0,
      promedio: 0,
      minimo: 0,
      maximo: 0,
      ok: false,
      problema: null,
      aviso: null,
    }
    const nroPagina = parseInt(tabla.replace(/\D/g, ""))
    const renglones = renglonesDePrecios(paginas[nroPagina - 1] ?? [])
    if (renglones.length < filas.length) {
      tablas.push({
        ...base,
        problema: `En la página ${nroPagina} del PDF hay ${renglones.length} renglones de precios y la tabla tiene ${filas.length} filas. ¿Cambió el orden de las páginas?`,
      })
      continue
    }

    // Si la página trae más renglones que la tabla (ej: agregaron medidas), se busca el tramo que coincide
    // en cantidad de precios por fila y con la variación más pareja (una lista nueva sube todo más o menos
    // igual; si las filas quedan corridas, la variación salta de una medida a otra).
    let mejor: { desde: number; diferencia: number } | null = null
    for (let o = 0; o + filas.length <= renglones.length; o++) {
      if (!filas.every((f, i) => f.length === renglones[o + i].length)) continue
      const logs = filas.flatMap((f, i) => f.map((c, j) => Math.log(renglones[o + i][j] / Number(c.precio))))
      const media = logs.reduce((a, b) => a + b, 0) / logs.length
      const dispersion = logs.reduce((a, b) => a + (b - media) ** 2, 0) / logs.length
      if (!mejor || dispersion < mejor.diferencia) mejor = { desde: o, diferencia: dispersion }
    }
    if (!mejor) {
      tablas.push({
        ...base,
        problema: `Las filas de la página ${nroPagina} no tienen la misma cantidad de medidas que la tabla cargada (cambió la tabla).`,
      })
      continue
    }

    const variaciones: number[] = []
    const cambios: ICeldaNueva[] = []
    filas.forEach((f, i) =>
      f.forEach((c, j) => {
        const nuevo = renglones[mejor.desde + i][j]
        const anterior = Number(c.precio)
        variaciones.push(nuevo / anterior - 1)
        if (nuevo !== anterior) cambios.push({ id: c.id, precio: nuevo })
      })
    )
    const minimo = Math.min(...variaciones)
    const maximo = Math.max(...variaciones)
    const fuera = minimo < VARIACION_MIN || maximo > VARIACION_MAX
    const sobran = renglones.length - filas.length
    tablas.push({
      ...base,
      cambian: cambios.length,
      promedio: variaciones.reduce((a, b) => a + b, 0) / variaciones.length,
      minimo,
      maximo,
      ok: !fuera,
      problema: fuera
        ? `Hay precios que cambian demasiado (de ${(minimo * 100).toFixed(0)}% a ${(maximo * 100).toFixed(0)}%): puede ser un número mal leído. Esta tabla no se carga.`
        : null,
      aviso:
        sobran > 0
          ? `La página trae ${sobran} fila${sobran === 1 ? "" : "s"} de medidas que no está${sobran === 1 ? "" : "n"} en la tabla cargada: no se agrega${sobran === 1 ? "" : "n"}.`
          : null,
    })
    if (!fuera) aCambiar.push(...cambios)
  }

  if (!tablas.some((t) => t.ok)) {
    throw new Error("No encontré ninguna tabla de precios que coincida con las cargadas. ¿Es la lista de precios de este proveedor?")
  }
  return { revision: { vigencia, tablas, celdasACambiar: aCambiar.length } satisfies IRevisionListaMedida, aCambiar }
}

/** Lee el PDF y devuelve qué cambiaría en cada tabla, sin guardar nada. */
export async function revisarListaMedidaPdf(proveedorId: string, paginas: string[][]): Promise<IRevisionListaMedida> {
  return (await revisar(proveedorId, paginas)).revision
}

/** Vuelve a leer el PDF y guarda los precios de las tablas que coinciden. */
export async function aplicarListaMedidaPdf(proveedorId: string, paginas: string[][]): Promise<IRevisionListaMedida> {
  const { revision, aCambiar } = await revisar(proveedorId, paginas)
  const tablasOk = revision.tablas.filter((t) => t.ok).map((t) => t.tabla)

  // Una sola consulta para todas las celdas (son cientos: de a una tarda demasiado)
  if (aCambiar.length > 0) {
    await prisma.$executeRaw`
      UPDATE precios_por_medida AS p
      SET precio = v.precio, actualizado_en = now()
      FROM (SELECT unnest(${aCambiar.map((c) => c.id)}::text[]) AS id, unnest(${aCambiar.map((c) => c.precio)}::numeric[]) AS precio) AS v
      WHERE p.id = v.id`
  }
  if (revision.vigencia) {
    await prisma.precioMedidaItem.updateMany({
      where: { proveedorId, activo: true, tabla: { in: tablasOk } },
      data: { vigencia: revision.vigencia },
    })
  }
  return revision
}
