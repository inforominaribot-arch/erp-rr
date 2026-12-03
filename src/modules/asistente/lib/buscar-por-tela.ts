// Módulo: Asistente
// Presupuestos que llevan una tela: busca el nombre en cada cortina (descripción, opción, especificación
// del presupuesto, la de la medición y lo elegido en la calculadora). Tolera errores de tipeo
// ("bogo" encuentra "Borgo") y no cuenta palabras genéricas como "gasa" o "blackout".

import { prisma } from "@/lib/prisma"

const GENERICAS = new Set([
  "gasa", "gaza", "blackout", "black", "out", "bo", "tela", "telas", "tradicional", "roller", "cortina", "cortinas",
  "de", "del", "la", "el", "los", "las", "con", "y", "en", "que", "presupuesto", "presupuestos",
])
/** Claves del JSON donde va el nombre o color de una tela */
const CLAVE_TELA = /tela|^nombre$|color/i

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()

function distancia(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let previo = fila[0]
    fila[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = fila[j]
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, previo + (a[i - 1] === b[j - 1] ? 0 : 1))
      previo = tmp
    }
  }
  return fila[b.length]
}

/** ¿La palabra buscada está en el texto (tal cual o con un error de tipeo)? */
function coincide(palabra: string, textoNorm: string): boolean {
  if (textoNorm.includes(palabra)) return true
  if (palabra.length < 4) return false
  return textoNorm.split(/[^a-z0-9]+/).some((t) => t.length >= 3 && Math.abs(t.length - palabra.length) <= 1 && distancia(t, palabra) <= 1)
}

/** Nombres y colores de tela que hay en un JSON (medición o cálculo) */
function telasDelJson(valor: unknown, salida: Set<string>, clave = "") {
  if (typeof valor === "string") {
    if (CLAVE_TELA.test(clave) && valor.trim().length >= 3) salida.add(valor.trim())
  } else if (Array.isArray(valor)) {
    valor.forEach((v) => telasDelJson(v, salida, clave))
  } else if (valor && typeof valor === "object") {
    for (const [k, v] of Object.entries(valor)) telasDelJson(v, salida, k)
  }
}

export async function buscarPresupuestosPorTela(consulta: string) {
  const palabras = [...new Set(norm(consulta).split(/[^a-z0-9]+/).filter((p) => p.length >= 2))]
  const significativas = palabras.filter((p) => !GENERICAS.has(p))
  const buscar = significativas.length > 0 ? significativas : palabras
  if (buscar.length === 0) return { error: "Falta el nombre de la tela" }

  const items = await prisma.itemPresupuesto.findMany({
    where: { OR: [{ tipoFila: null }, { tipoFila: { notIn: ["CONTROL", "CARGADOR", "LIBRE"] } }] },
    orderBy: { creadoEn: "desc" },
    take: 5000,
    select: {
      descripcion: true,
      ambiente: true,
      nombreOpcion: true,
      esOpcionPrincipal: true,
      aceptado: true,
      caracteristicas: true,
      calculoPrecio: true,
      itemMedicion: { select: { caracteristicas: true } },
      presupuesto: { select: { id: true, numero: true, estado: true, creadoEn: true, cliente: { select: { nombre: true } } } },
    },
  })

  // Puntaje de cada cortina: cuántas palabras de la búsqueda aparecen en sus telas
  const evaluadas = items.map((it) => {
    const telas = new Set<string>()
    telasDelJson(it.caracteristicas, telas)
    telasDelJson(it.itemMedicion?.caracteristicas, telas)
    telasDelJson(it.calculoPrecio, telas)
    const textos = [...telas, it.nombreOpcion ?? "", it.descripcion]
    const coincidentes = textos.filter((t) => buscar.some((p) => coincide(p, norm(t))))
    const puntaje = buscar.filter((p) => textos.some((t) => coincide(p, norm(t)))).length
    return { it, puntaje, telas: coincidentes.filter((t) => telas.has(t)) }
  })
  const mejor = Math.max(0, ...evaluadas.map((e) => e.puntaje))
  if (mejor === 0) return { presupuestos: [], aviso: "No hay cortinas presupuestadas con esa tela." }

  const porPresupuesto = new Map<string, {
    numero: number
    cliente: string
    estado: string
    fecha: string
    link: string
    cortinas: { ambiente: string | null; cortina: string; opcion: string | null; telas: string[] }[]
  }>()
  const telasEncontradas = new Set<string>()
  for (const { it, puntaje, telas } of evaluadas) {
    if (puntaje < mejor) continue
    telas.forEach((t) => telasEncontradas.add(t))
    const p = it.presupuesto
    const grupo =
      porPresupuesto.get(p.id) ??
      {
        numero: p.numero,
        cliente: p.cliente.nombre,
        estado: p.estado,
        fecha: p.creadoEn.toISOString().slice(0, 10),
        link: `/presupuestos/${p.id}`,
        cortinas: [],
      }
    if (grupo.cortinas.length < 8) {
      grupo.cortinas.push({
        ambiente: it.ambiente,
        cortina: it.descripcion,
        opcion: it.esOpcionPrincipal ? null : it.nombreOpcion,
        telas,
      })
    }
    porPresupuesto.set(p.id, grupo)
  }

  return {
    busqueda: { palabrasUsadas: buscar, palabrasIgnoradas: palabras.filter((p) => !buscar.includes(p)) },
    telasEncontradas: [...telasEncontradas].slice(0, 15),
    coincidencia: mejor === buscar.length ? "todas las palabras" : `${mejor} de ${buscar.length} palabras`,
    presupuestos: [...porPresupuesto.values()].slice(0, 25),
  }
}
