// Módulo: Presupuestos
// Orden de ambientes y cortinas del presupuesto (solo en la web, al editar).
// El orden de las filas del formulario es el que se guarda (creadoEn escalonado) y el que se ve en el
// presupuesto: los ambientes, en el orden en que aparecen; dentro de cada uno, sus cortinas.
// Una "cortina" (bloque) son todas las filas que se mueven juntas: las capas, paños y alternativas
// de la misma abertura de la medición, o las filas de una misma capa con alternativas.

interface FilaOrdenable {
  ambiente?: string | null
  itemMedicionId?: string | null
  grupoAlternativa?: string | null
}

const nombreAmbiente = (it: FilaOrdenable) => it.ambiente || "General"

const claveBloque = (it: FilaOrdenable, idx: number) =>
  it.itemMedicionId ? `m:${it.itemMedicionId}` : it.grupoAlternativa ? `g:${it.grupoAlternativa}` : `f:${idx}`

interface Bloque<T> {
  clave: string
  filas: T[]
  /** Índice (en el arreglo original) de la primera fila */
  primero: number
}

interface AmbienteOrden<T> {
  nombre: string
  bloques: Bloque<T>[]
}

/** Ambientes en orden de aparición, con sus cortinas (bloques) en orden de aparición. */
export function estructuraOrden<T extends FilaOrdenable>(items: T[]): AmbienteOrden<T>[] {
  const ambientes: AmbienteOrden<T>[] = []
  const porBloque = new Map<string, Bloque<T>>()
  items.forEach((it, idx) => {
    const clave = claveBloque(it, idx)
    const existente = porBloque.get(clave)
    if (existente) {
      existente.filas.push(it)
      return
    }
    const bloque: Bloque<T> = { clave, filas: [it], primero: idx }
    porBloque.set(clave, bloque)
    const nombre = nombreAmbiente(it)
    const amb = ambientes.find((a) => a.nombre === nombre)
    if (amb) amb.bloques.push(bloque)
    else ambientes.push({ nombre, bloques: [bloque] })
  })
  return ambientes
}

const aplanar = <T,>(ambientes: AmbienteOrden<T>[]): T[] => ambientes.flatMap((a) => a.bloques.flatMap((b) => b.filas))

const intercambiar = <T,>(lista: T[], i: number, j: number) => {
  if (i < 0 || j < 0 || i >= lista.length || j >= lista.length) return false
  ;[lista[i], lista[j]] = [lista[j], lista[i]]
  return true
}

/** Sube (-1) o baja (+1) el ambiente entero con todas sus cortinas. */
export function moverAmbiente<T extends FilaOrdenable>(items: T[], nombre: string, dir: -1 | 1): T[] {
  const ambientes = estructuraOrden(items)
  const i = ambientes.findIndex((a) => a.nombre === nombre)
  if (i === -1 || !intercambiar(ambientes, i, i + dir)) return items
  return aplanar(ambientes)
}

/** Sube (-1) o baja (+1) la cortina de la fila idx dentro de su ambiente. */
export function moverCortina<T extends FilaOrdenable>(items: T[], idx: number, dir: -1 | 1): T[] {
  const ambientes = estructuraOrden(items)
  for (const amb of ambientes) {
    const i = amb.bloques.findIndex((b) => b.filas.includes(items[idx]))
    if (i === -1) continue
    if (!intercambiar(amb.bloques, i, i + dir)) return items
    return aplanar(ambientes)
  }
  return items
}

/** Datos para dibujar los botones: posición del ambiente y de la cortina de cada fila. */
export function posicionesOrden<T extends FilaOrdenable>(items: T[]) {
  const ambientes = estructuraOrden(items)
  const porFila = new Map<
    number,
    { ambiente: string; ambIdx: number; cantAmb: number; bloqueIdx: number; cantBloques: number; esPrimeraDelBloque: boolean }
  >()
  ambientes.forEach((amb, ambIdx) => {
    amb.bloques.forEach((b, bloqueIdx) => {
      b.filas.forEach((f) => {
        const idx = items.indexOf(f)
        porFila.set(idx, {
          ambiente: amb.nombre,
          ambIdx,
          cantAmb: ambientes.length,
          bloqueIdx,
          cantBloques: amb.bloques.length,
          esPrimeraDelBloque: idx === b.primero,
        })
      })
    })
  })
  return porFila
}
