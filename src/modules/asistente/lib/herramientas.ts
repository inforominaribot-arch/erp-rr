// Módulo: Asistente
// Herramientas de SOLO LECTURA que puede usar el asistente (Gemini function calling).
// Ninguna escribe en la base: el asistente consulta y explica, los cambios los hace la persona.

import { prisma } from "@/lib/prisma"
import type { Prisma } from "@prisma/client"
import { buscarPresupuestosPorTela } from "./buscar-por-tela"
import { DECLARACIONES_EXTRA, EJECUTORES_EXTRA } from "./herramientas-extra"

const LIMITE = 15
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d))
const fecha = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null)
const contiene = (texto: string) => ({ contains: texto.trim(), mode: "insensitive" as const })

/** Declaraciones para Gemini (formato OpenAPI reducido) */
export const DECLARACIONES = [
  {
    name: "buscar_productos",
    description: "Busca insumos/productos del stock por nombre o código. Devuelve existencia, stock mínimo y unidad.",
    parameters: {
      type: "OBJECT",
      properties: { texto: { type: "STRING", description: "Parte del nombre o código (ej: 'riel', 'blackout')" } },
      required: ["texto"],
    },
  },
  {
    name: "productos_bajo_minimo",
    description: "Lista los insumos activos con stock en o por debajo del mínimo.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "buscar_clientes",
    description: "Busca clientes por nombre, teléfono, dirección o localidad. Incluye estado y sus últimos presupuestos.",
    parameters: {
      type: "OBJECT",
      properties: { texto: { type: "STRING" } },
      required: ["texto"],
    },
  },
  {
    name: "buscar_presupuestos",
    description: "Busca presupuestos por número, por nombre del cliente y/o por estado. Sin filtros devuelve los últimos.",
    parameters: {
      type: "OBJECT",
      properties: {
        numero: { type: "INTEGER" },
        cliente: { type: "STRING" },
        estado: { type: "STRING", enum: ["BORRADOR", "ENVIADO", "ACEPTADO_TOTAL", "ACEPTADO_PARCIAL", "RECHAZADO"] },
      },
    },
  },
  {
    name: "buscar_comandas",
    description: "Busca comandas (órdenes de trabajo) por número, cliente y/o estado, con su fecha de entrega e instalación.",
    parameters: {
      type: "OBJECT",
      properties: {
        numero: { type: "INTEGER" },
        cliente: { type: "STRING" },
        estado: {
          type: "STRING",
          enum: ["PENDIENTE", "EN_PRODUCCION", "ESPERANDO_PROVEEDOR", "LISTO_PARA_INSTALAR", "INSTALADO"],
        },
      },
    },
  },
  {
    name: "agenda",
    description: "Visitas e instalaciones programadas entre dos fechas (YYYY-MM-DD).",
    parameters: {
      type: "OBJECT",
      properties: { desde: { type: "STRING" }, hasta: { type: "STRING" } },
      required: ["desde", "hasta"],
    },
  },
  {
    name: "buscar_precio_lista",
    description:
      "Busca un artículo en las listas de precios de los proveedores (Rollershade, planilla de PRINTEMPS, telas de Alhambra, Bia Brem y Sirota). Devuelve el precio de lista del proveedor (sin recargos).",
    parameters: {
      type: "OBJECT",
      properties: { texto: { type: "STRING" } },
      required: ["texto"],
    },
  },
  {
    name: "presupuestos_por_tela",
    description:
      "Presupuestos que llevan una tela (ej: 'Borgo Lino', 'lino', 'voile'). Busca en las telas de cada cortina (medición y calculadora) y tolera errores de tipeo. Pasá la frase tal como la dijo la persona. Devuelve las telas encontradas con su nombre real y cada presupuesto con sus cortinas.",
    parameters: {
      type: "OBJECT",
      properties: { tela: { type: "STRING", description: "Nombre o parte del nombre de la tela" } },
      required: ["tela"],
    },
  },
  ...DECLARACIONES_EXTRA,
]

type Args = Record<string, unknown>
const texto = (a: Args, k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "")
const entero = (a: Args, k: string) => (typeof a[k] === "number" ? Math.trunc(a[k] as number) : undefined)

async function buscarProductos(a: Args) {
  const t = texto(a, "texto")
  if (!t) return { error: "Falta el texto a buscar" }
  const productos = await prisma.producto.findMany({
    where: { activo: true, OR: [{ nombre: contiene(t) }, { codigo: contiene(t) }, { descripcion: contiene(t) }] },
    take: LIMITE,
    orderBy: { nombre: "asc" },
  })
  return {
    productos: productos.map((p) => ({
      codigo: p.codigo,
      nombre: p.nombre,
      stock: num(p.stockActual),
      minimo: num(p.stockMinimo),
      unidad: p.unidadMedida,
    })),
    link: "/stock",
  }
}

async function productosBajoMinimo() {
  const productos = await prisma.producto.findMany({ where: { activo: true }, orderBy: { nombre: "asc" } })
  return {
    productos: productos
      .filter((p) => Number(p.stockActual) <= Number(p.stockMinimo) && Number(p.stockMinimo) > 0)
      .slice(0, 40)
      .map((p) => ({ nombre: p.nombre, stock: num(p.stockActual), minimo: num(p.stockMinimo), unidad: p.unidadMedida })),
    link: "/stock",
  }
}

async function buscarClientes(a: Args) {
  const t = texto(a, "texto")
  if (!t) return { error: "Falta el texto a buscar" }
  const clientes = await prisma.cliente.findMany({
    where: {
      OR: [{ nombre: contiene(t) }, { telefono: contiene(t) }, { direccion: contiene(t) }, { localidad: contiene(t) }],
    },
    take: 10,
    orderBy: { actualizadoEn: "desc" },
    include: {
      presupuestos: {
        orderBy: { creadoEn: "desc" },
        take: 5,
        select: { numero: true, estado: true, total: true, creadoEn: true, comanda: { select: { numero: true, estado: true } } },
      },
      visitas: { where: { fecha: { gte: new Date() } }, orderBy: { fecha: "asc" }, take: 2, select: { fecha: true, horaInicio: true, tipoVisita: true } },
    },
  })
  return {
    clientes: clientes.map((c) => ({
      nombre: c.nombre,
      telefono: c.telefono,
      direccion: [c.direccion, c.localidad].filter(Boolean).join(", "),
      estado: c.estado,
      link: `/clientes/${c.id}`,
      presupuestos: c.presupuestos.map((p) => ({
        numero: p.numero,
        estado: p.estado,
        total: num(p.total),
        fecha: fecha(p.creadoEn),
        comanda: p.comanda ? { numero: p.comanda.numero, estado: p.comanda.estado } : null,
      })),
      proximasVisitas: c.visitas.map((v) => ({ fecha: fecha(v.fecha), hora: v.horaInicio, tipo: v.tipoVisita })),
    })),
  }
}

async function buscarPresupuestos(a: Args) {
  const where: Prisma.PresupuestoWhereInput = {}
  const n = entero(a, "numero")
  if (n !== undefined) where.numero = n
  const c = texto(a, "cliente")
  if (c) where.cliente = { nombre: contiene(c) }
  const e = texto(a, "estado")
  if (e) where.estado = e as Prisma.PresupuestoWhereInput["estado"]
  const presupuestos = await prisma.presupuesto.findMany({
    where,
    take: LIMITE,
    orderBy: { creadoEn: "desc" },
    include: {
      cliente: { select: { nombre: true } },
      comanda: { select: { numero: true, estado: true } },
      _count: { select: { items: true } },
    },
  })
  return {
    presupuestos: presupuestos.map((p) => ({
      numero: p.numero,
      cliente: p.cliente.nombre,
      estado: p.estado,
      total: num(p.total),
      descuentoPorc: num(p.descuento),
      fecha: fecha(p.creadoEn),
      filas: p._count.items,
      comanda: p.comanda ? { numero: p.comanda.numero, estado: p.comanda.estado } : null,
      link: `/presupuestos/${p.id}`,
    })),
  }
}

async function buscarComandas(a: Args) {
  const where: Prisma.ComandaWhereInput = {}
  const n = entero(a, "numero")
  if (n !== undefined) where.numero = n
  const c = texto(a, "cliente")
  if (c) where.presupuesto = { cliente: { nombre: contiene(c) } }
  const e = texto(a, "estado")
  if (e) where.estado = e as Prisma.ComandaWhereInput["estado"]
  const comandas = await prisma.comanda.findMany({
    where,
    take: LIMITE,
    orderBy: { creadoEn: "desc" },
    include: {
      presupuesto: { select: { numero: true, cliente: { select: { nombre: true } } } },
      instalacion: { select: { fecha: true, horaInicio: true, estado: true } },
    },
  })
  return {
    comandas: comandas.map((cm) => ({
      numero: cm.numero,
      cliente: cm.presupuesto.cliente.nombre,
      presupuesto: cm.presupuesto.numero,
      estado: cm.estado,
      entrega: fecha(cm.fechaEntrega),
      instalacion: cm.instalacion
        ? { fecha: fecha(cm.instalacion.fecha), hora: cm.instalacion.horaInicio, estado: cm.instalacion.estado }
        : null,
      link: `/comandas/${cm.id}`,
    })),
  }
}

async function agenda(a: Args) {
  const desde = new Date(`${texto(a, "desde")}T00:00:00`)
  const hasta = new Date(`${texto(a, "hasta")}T23:59:59`)
  if (Number.isNaN(desde.getTime()) || Number.isNaN(hasta.getTime())) return { error: "Fechas inválidas (usar YYYY-MM-DD)" }
  const [visitas, instalaciones] = await Promise.all([
    prisma.visita.findMany({
      where: { fecha: { gte: desde, lte: hasta }, estado: { not: "CANCELADA" } },
      orderBy: [{ fecha: "asc" }, { horaInicio: "asc" }],
      take: 40,
      include: { cliente: { select: { nombre: true } } },
    }),
    prisma.instalacion.findMany({
      where: { fecha: { gte: desde, lte: hasta } },
      orderBy: { fecha: "asc" },
      take: 40,
      include: { comanda: { select: { numero: true, presupuesto: { select: { cliente: { select: { nombre: true } } } } } } },
    }),
  ])
  return {
    visitas: visitas.map((v) => ({
      fecha: fecha(v.fecha),
      hora: `${v.horaInicio}–${v.horaFin}`,
      cliente: v.cliente.nombre,
      tipo: v.tipoVisita,
      estado: v.estado,
      direccion: v.direccion,
    })),
    instalaciones: instalaciones.map((i) => ({
      fecha: fecha(i.fecha),
      hora: i.horaInicio,
      cliente: i.comanda.presupuesto.cliente.nombre,
      comanda: i.comanda.numero,
      estado: i.estado,
    })),
    links: { visitas: "/visitas", instalaciones: "/instalaciones" },
  }
}

async function buscarPrecioLista(a: Args) {
  const t = texto(a, "texto")
  if (!t) return { error: "Falta el texto a buscar" }
  const [lista, planilla, telas] = await Promise.all([
    prisma.listaPrecioItem.findMany({
      where: { activo: true, OR: [{ descripcion: contiene(t) }, { seccion: contiene(t) }] },
      take: LIMITE,
      include: { proveedor: { select: { nombre: true } } },
    }),
    prisma.precioPlanillaItem.findMany({
      where: { activo: true, OR: [{ descripcion: contiene(t) }, { seccion: contiene(t) }] },
      take: LIMITE,
      include: { proveedor: { select: { nombre: true } } },
    }),
    prisma.listaTelaItem.findMany({
      where: { activo: true, OR: [{ nombre: contiene(t) }, { rubro: contiene(t) }] },
      take: LIMITE,
      include: { proveedor: { select: { nombre: true } } },
    }),
  ])
  return {
    aclaracion: "Precios de lista del proveedor, sin los recargos que se aplican al presupuestar.",
    articulos: [
      ...lista.map((i) => ({
        proveedor: i.proveedor.nombre,
        seccion: i.seccion,
        articulo: i.descripcion,
        unidad: i.unidad,
        precio: num(i.precio),
        vigencia: i.vigencia,
      })),
      ...planilla.map((i) => ({ proveedor: i.proveedor.nombre, seccion: i.seccion, articulo: i.descripcion, precio: num(i.precio) })),
      ...telas.map((i) => ({
        proveedor: i.proveedor.nombre,
        seccion: i.rubro,
        articulo: i.nombre,
        anchoRollo: num(i.ancho),
        precio: num(i.precio),
      })),
    ].slice(0, 30),
  }
}

const EJECUTORES: Record<string, (a: Args) => Promise<unknown>> = {
  buscar_productos: buscarProductos,
  productos_bajo_minimo: productosBajoMinimo,
  buscar_clientes: buscarClientes,
  buscar_presupuestos: buscarPresupuestos,
  buscar_comandas: buscarComandas,
  agenda,
  buscar_precio_lista: buscarPrecioLista,
  presupuestos_por_tela: (a) => buscarPresupuestosPorTela(texto(a, "tela")),
  ...EJECUTORES_EXTRA,
}

export async function ejecutarHerramienta(nombre: string, args: Args): Promise<unknown> {
  const fn = EJECUTORES[nombre]
  if (!fn) return { error: `Herramienta desconocida: ${nombre}` }
  try {
    return await fn(args ?? {})
  } catch (error) {
    console.error(`Asistente: error en ${nombre}`, error)
    return { error: "No se pudo consultar la base en este momento" }
  }
}
