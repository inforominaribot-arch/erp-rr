// Módulo: Presupuestos
// Consultas de solo lectura con Prisma y serialización Decimal -> number

import { armarCatalogoTelas, type ITelaTradicional } from "./lib/tradicional"
import {
  esFormatoListaTelas,
  recargoDeTela,
  textoClienteTela,
} from "@/modules/proveedores/lib/listas-telas/parsear-listas"
import { prisma } from "@/lib/prisma"
import type { Prisma, ItemPresupuesto, Presupuesto, Cliente, Comanda } from "@prisma/client"
import { asegurarPlanillaReciente } from "@/modules/proveedores/lib/sincronizar-planilla"
import type { IPrecioInsumoPT } from "./lib/toldo-pergola"
import { VALORES_DEFECTO_PRECIOS } from "./lib/calculadora-precios"
import type { IDatosHD, IDescuentoHD } from "./lib/hunter-douglas"
import type { FiltrosPresupuestoInput } from "./schemas"
import { serializarAvisoMedida } from "@/modules/mediciones/types"
import type { ICaracteristicasItem } from "@/modules/mediciones/types"
import { leerCalculoPrecio, type ICeldaPrecioMedida, type IItemListaCalculo } from "./lib/lista-precios-rs"
import type {
  IPresupuesto,
  IItemPresupuesto,
  IPresupuestoDetalle,
  IMetricasPresupuestos,
  IMedicionPendientePresupuesto,
} from "./types"

type PresupuestoConRelaciones = Presupuesto & {
  cliente?: Cliente | null
  items?: ItemConMedicion[]
  comanda?: Pick<Comanda, "id" | "numero" | "estado"> | null
}

// ─── Helpers de Serialización (Decimal -> number) ────────────────────────────

type ItemConMedicion = ItemPresupuesto & {
  itemMedicion?: {
    descripcion: string
    ancho: Prisma.Decimal
    alto: Prisma.Decimal
    cantidad: number
    caracteristicas: Prisma.JsonValue
  } | null
}

function serializarItemPresupuesto(item: ItemConMedicion): IItemPresupuesto {
  return {
    id: item.id,
    presupuestoId: item.presupuestoId,
    itemMedicionId: item.itemMedicionId || null,
    descripcion: item.descripcion,
    ambiente: item.ambiente || "General",
    ancho: Number(item.ancho),
    alto: Number(item.alto),
    cantidad: item.cantidad,
    precioUnitario: Number(item.precioUnitario),
    subtotal: Number(item.subtotal),
    aceptado: Boolean(item.aceptado),
    caracteristicas: (item.caracteristicas as unknown as ICaracteristicasItem) || null,
    grupoAlternativa: item.grupoAlternativa || null,
    nombreOpcion: item.nombreOpcion || null,
    esOpcionPrincipal: item.esOpcionPrincipal ?? true,
    capa: item.capa || null,
    indiceCortina: item.indiceCortina ?? null,
    tipoFila: item.tipoFila || null,
    calculoPrecio: leerCalculoPrecio(item.calculoPrecio),
    ...(item.itemMedicion
      ? {
          itemMedicion: {
            descripcion: item.itemMedicion.descripcion,
            ancho: Number(item.itemMedicion.ancho),
            alto: Number(item.itemMedicion.alto),
            cantidad: item.itemMedicion.cantidad,
            caracteristicas: item.itemMedicion.caracteristicas ?? null,
          },
        }
      : {}),
    avisoMedida: serializarAvisoMedida(item.medidaAnterior, item.medidaModificadaEn),
    creadoEn: item.creadoEn,
  }
}

function serializarPresupuesto(p: PresupuestoConRelaciones): IPresupuesto {
  return {
    id: p.id,
    clienteId: p.clienteId,
    numero: p.numero,
    estado: p.estado,
    subtotal: Number(p.subtotal),
    descuento: Number(p.descuento),
    total: Number(p.total),
    notas: p.notas || null,
    validezDias: p.validezDias || 14,
    fechaAceptacion: p.fechaAceptacion ?? null,
    creadoEn: p.creadoEn,
    actualizadoEn: p.actualizadoEn,
    cliente: p.cliente
      ? {
          id: p.cliente.id,
          nombre: p.cliente.nombre,
          telefono: p.cliente.telefono || null,
          email: p.cliente.email || null,
          direccion: p.cliente.direccion || null,
          localidad: p.cliente.localidad || null,
          estado: p.cliente.estado,
        }
      : undefined,
    items: (p.items || []).map(serializarItemPresupuesto),
    comanda: p.comanda
      ? {
          id: p.comanda.id,
          numero: p.comanda.numero,
          estado: p.comanda.estado,
        }
      : null,
  }
}

// ─── Listado Paginado y Filtrado ─────────────────────────────────────────────

export async function obtenerPresupuestos(
  filtros: Partial<FiltrosPresupuestoInput> = {}
) {
  const busqueda = filtros.busqueda?.trim() || ""
  const estado = filtros.estado || "TODOS"
  const clienteId = filtros.clienteId
  const pagina = filtros.pagina || 1
  const porPagina = filtros.porPagina || 50
  const skip = (pagina - 1) * porPagina

  // Si la búsqueda contiene número ej #PRE-0004 o 4
  let numeroBusqueda: number | null = null
  const limpioNum = busqueda.replace(/#?PRE-?/i, "").trim()
  if (limpioNum && /^\d+$/.test(limpioNum)) {
    numeroBusqueda = parseInt(limpioNum, 10)
  }

  const where: Prisma.PresupuestoWhereInput = {
    ...(clienteId && { clienteId }),
    ...(estado !== "TODOS" && { estado }),
    ...(busqueda && {
      OR: [
        ...(numeroBusqueda !== null ? [{ numero: numeroBusqueda }] : []),
        {
          cliente: {
            nombre: { contains: busqueda, mode: "insensitive" },
          },
        },
        {
          cliente: {
            telefono: { contains: busqueda, mode: "insensitive" },
          },
        },
        {
          cliente: {
            localidad: { contains: busqueda, mode: "insensitive" },
          },
        },
        {
          notas: { contains: busqueda, mode: "insensitive" },
        },
      ],
    }),
  }

  const [presupuestosRaw, total] = await Promise.all([
    prisma.presupuesto.findMany({
      where,
      skip,
      take: porPagina,
      orderBy: { creadoEn: "desc" },
      include: {
        cliente: true,
        items: {
          orderBy: { creadoEn: "asc" },
        },
        comanda: {
          select: { id: true, numero: true, estado: true },
        },
      },
    }),
    prisma.presupuesto.count({ where }),
  ])

  const presupuestos = presupuestosRaw.map(serializarPresupuesto)

  return {
    presupuestos,
    total,
    paginas: Math.ceil(total / porPagina),
    paginaActual: pagina,
  }
}

// ─── Detalle Completo de Presupuesto por ID ──────────────────────────────────

export async function obtenerPresupuestoPorId(
  id: string
): Promise<IPresupuestoDetalle | null> {
  const p = await prisma.presupuesto.findUnique({
    where: { id },
    include: {
      cliente: true,
      items: {
        orderBy: { creadoEn: "asc" },
        include: {
          itemMedicion: {
            select: { descripcion: true, ancho: true, alto: true, cantidad: true, caracteristicas: true },
          },
        },
      },
      comanda: {
        select: { id: true, numero: true, estado: true },
      },
    },
  })

  if (!p) return null
  return serializarPresupuesto(p) as IPresupuestoDetalle
}

// ─── Métricas Rápidas del Módulo ─────────────────────────────────────────────

export async function obtenerMetricasPresupuestos(): Promise<IMetricasPresupuestos> {
  const [
    totalPresupuestos,
    borradores,
    enviados,
    aceptadosTotal,
    aceptadosParcial,
    rechazados,
    montosRaw,
  ] = await Promise.all([
    prisma.presupuesto.count(),
    prisma.presupuesto.count({ where: { estado: "BORRADOR" } }),
    prisma.presupuesto.count({ where: { estado: "ENVIADO" } }),
    prisma.presupuesto.count({ where: { estado: "ACEPTADO_TOTAL" } }),
    prisma.presupuesto.count({ where: { estado: "ACEPTADO_PARCIAL" } }),
    prisma.presupuesto.count({ where: { estado: "RECHAZADO" } }),
    prisma.presupuesto.findMany({
      select: {
        estado: true,
        total: true,
      },
    }),
  ])

  const aceptados = aceptadosTotal + aceptadosParcial

  let montoTotalPresupuestado = 0
  let montoTotalAceptado = 0

  for (const item of montosRaw) {
    const totalNum = Number(item.total) || 0
    montoTotalPresupuestado += totalNum
    if (
      item.estado === "ACEPTADO_TOTAL" ||
      item.estado === "ACEPTADO_PARCIAL"
    ) {
      montoTotalAceptado += totalNum
    }
  }

  const tasaConversion =
    totalPresupuestos > 0
      ? Math.round((aceptados / totalPresupuestos) * 100)
      : 0

  return {
    totalPresupuestos,
    borradores,
    enviados,
    aceptados,
    rechazados,
    montoTotalPresupuestado,
    montoTotalAceptado,
    tasaConversion,
  }
}

// ─── Lista de Clientes para el Selector ──────────────────────────────────────

export async function obtenerClientesParaPresupuesto() {
  const clientes = await prisma.cliente.findMany({
    orderBy: { nombre: "asc" },
    select: {
      id: true,
      nombre: true,
      telefono: true,
      email: true,
      direccion: true,
      localidad: true,
      estado: true,
      _count: {
        select: {
          mediciones: true,
          presupuestos: true,
        },
      },
    },
  })

  return clientes
}

// ─── Mediciones de Clientes Pendientes de Presupuestar ───────────────────────

/** Medición que todavía no se usó en ningún presupuesto */
const MEDICION_SIN_PRESUPUESTO = {
  ambientes: { none: { items: { some: { itemsPresupuesto: { some: {} } } } } },
} satisfies Prisma.MedicionWhereInput

export async function obtenerMedicionesPendientesPresupuesto(): Promise<
  IMedicionPendientePresupuesto[]
> {
  const clientes = await prisma.cliente.findMany({
    where: {
      estado: "MEDICION_TOMADA",
      mediciones: {
        some: MEDICION_SIN_PRESUPUESTO,
      },
    },
    orderBy: { actualizadoEn: "desc" },
    include: {
      mediciones: {
        // Solo las que todavía no están en ningún presupuesto (editar una ya presupuestada no la vuelve a pedir)
        where: MEDICION_SIN_PRESUPUESTO,
        orderBy: { creadoEn: "desc" },
        include: {
          ambientes: {
            orderBy: { orden: "asc" },
            include: {
              items: true,
            },
          },
        },
      },
    },
  })

  const lista: IMedicionPendientePresupuesto[] = []

  for (const c of clientes) {
    for (const m of c.mediciones) {
      let totalCortinas = 0
      const ambientesNombres: string[] = []

      for (const amb of m.ambientes) {
        ambientesNombres.push(amb.nombre)
        for (const item of amb.items) {
          totalCortinas += item.cantidad || 1
        }
      }

      lista.push({
        medicionId: m.id,
        clienteId: c.id,
        clienteNombre: c.nombre,
        clienteTelefono: c.telefono,
        clienteDireccion: c.direccion,
        clienteLocalidad: c.localidad,
        creadoEn: m.creadoEn,
        totalAmbientes: m.ambientes.length,
        totalCortinas,
        ambientesNombres,
        observaciones: m.observaciones,
      })
    }
  }

  return lista
}

export async function obtenerConteoMedicionesPendientes(): Promise<number> {
  const conteo = await prisma.medicion.count({
    where: {
      ...MEDICION_SIN_PRESUPUESTO,
      cliente: {
        estado: "MEDICION_TOMADA",
      },
    },
  })
  return conteo
}


// ─── Lista de precios RS para calcular el presupuesto ────────────────────────

/** Ítems activos de la lista del proveedor de la marca RS (Rollershade). */
export async function obtenerListaCalculoRS(): Promise<IItemListaCalculo[]> {
  try {
    const proveedor = await prisma.proveedor.findFirst({
      where: { activo: true, marcas: { has: "RS" }, listaPrecios: { some: { activo: true } } },
      orderBy: { nombre: "asc" },
      select: { id: true },
    })
    if (!proveedor) return []
    const items = await prisma.listaPrecioItem.findMany({
      where: { proveedorId: proveedor.id, activo: true },
      orderBy: [{ orden: "asc" }, { descripcion: "asc" }],
    })
    return items.map((it) => ({
      id: it.id,
      categoria: it.categoria,
      seccion: it.seccion,
      descripcion: it.descripcion,
      colores: it.colores,
      unidad: it.unidad,
      precio: Number(it.precio),
      vendemos: it.vendemos,
    }))
  } catch (error) {
    console.error("Error al obtener la lista de precios RS:", error)
    return []
  }
}

/** Tablas por medida activas del proveedor de la marca MG (MagicRoll), con precios. */
export async function obtenerTablaMedidaMG(): Promise<ICeldaPrecioMedida[]> {
  try {
    const celdas = await prisma.precioMedidaItem.findMany({
      where: { activo: true, proveedor: { activo: true, marcas: { has: "MG" } } },
    })
    return celdas.map((c) => ({
      id: c.id,
      modelo: c.modelo,
      tabla: c.tabla,
      cajon: c.cajon,
      anchoDesde: c.anchoDesde,
      anchoHasta: c.anchoHasta,
      altoDesde: c.altoDesde,
      altoHasta: c.altoHasta,
      precio: Number(c.precio),
    }))
  } catch (error) {
    console.error("Error al obtener las tablas por medida MG:", error)
    return []
  }
}


// ─── Insumos de toldos PRINTEMPS (planilla de Google Sheets del proveedor) ───

/**
 * Precios vigentes de la planilla del proveedor de la marca PT (PRINTEMPS) para calcular toldos.
 * Si la copia tiene más de unas horas, se vuelve a bajar antes.
 */
export async function obtenerPreciosInsumosPT(): Promise<IPrecioInsumoPT[]> {
  try {
    const proveedor = await prisma.proveedor.findFirst({
      where: { activo: true, marcas: { has: "PT" }, planillaPreciosUrl: { not: null } },
      orderBy: { nombre: "asc" },
      select: { id: true },
    })
    if (!proveedor) return []
    await asegurarPlanillaReciente(proveedor.id)
    const items = await prisma.precioPlanillaItem.findMany({
      where: { proveedorId: proveedor.id, activo: true },
      orderBy: { orden: "asc" },
      select: { descripcion: true, precio: true },
    })
    return items.map((it) => ({ descripcion: it.descripcion, precio: Number(it.precio) }))
  } catch (error) {
    console.error("Error al obtener los precios de insumos PRINTEMPS:", error)
    return []
  }
}

/**
 * Telas de las listas de las tiendas (Alhambra, Bia Brem, Sirota) para las cortinas tradicionales,
 * con el recargo de cada proveedor y agrupadas por nombre (la más cara primero).
 */
export async function obtenerTelasTradicional(): Promise<ITelaTradicional[]> {
  try {
    const items = await prisma.listaTelaItem.findMany({
      where: { activo: true, proveedor: { activo: true, formatoListaTelas: { not: null } } },
      include: { proveedor: { select: { nombre: true, formatoListaTelas: true } } },
      orderBy: [{ proveedorId: "asc" }, { orden: "asc" }],
    })
    return armarCatalogoTelas(
      items.flatMap((it) => {
        const formato = it.proveedor.formatoListaTelas
        if (!esFormatoListaTelas(formato)) return []
        const precioLista = Number(it.precio)
        return [
          {
            id: it.id,
            proveedor: it.proveedor.nombre,
            nombre: it.nombre,
            descripcion: it.descripcion,
            ancho: it.ancho !== null ? Number(it.ancho) : null,
            precioLista,
            precio: Math.round(precioLista * recargoDeTela(formato, it.nombre)),
            textoCliente: textoClienteTela(formato, it.nombre, it.rubro),
          },
        ]
      })
    )
  } catch (error) {
    console.error("Error al obtener las telas de tradicionales:", error)
    return []
  }
}

export const CLAVE_COTIZACION_HD = "cotizacion_usd_hd"

/** Cotización del dólar de Hunter Douglas: la última que se cargó en la calculadora. */
export async function obtenerCotizacionHD(): Promise<number> {
  try {
    const fila = await prisma.configuracion.findUnique({ where: { clave: CLAVE_COTIZACION_HD } })
    const valor = Number(fila?.valor)
    return Number.isFinite(valor) && valor > 0 ? valor : VALORES_DEFECTO_PRECIOS.cotizacionUsdHD
  } catch {
    return VALORES_DEFECTO_PRECIOS.cotizacionUsdHD
  }
}

// ─── Hunter Douglas: lista Sunset y descuentos ───────────────────────────────


const fechaISO = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null)

/** Descuento guardado → como lo usa el cálculo (las fechas son @db.Date: se leen en UTC) */
export function serializarDescuentoHD(d: {
  id: string
  nombre: string
  porcentaje: Prisma.Decimal | number
  familia: string
  tiposTela: string[]
  telas: string[]
  desde: Date | null
  hasta: Date | null
  activo: boolean
}): IDescuentoHD {
  return {
    id: d.id,
    nombre: d.nombre,
    porcentaje: Number(d.porcentaje),
    familia: d.familia,
    tiposTela: d.tiposTela,
    telas: d.telas,
    desde: fechaISO(d.desde),
    hasta: fechaISO(d.hasta),
    activo: d.activo,
  }
}

/** Lista HD (enrollables) y descuentos activos del proveedor de la marca HD, para la calculadora. */
export async function obtenerDatosHD(): Promise<IDatosHD> {
  try {
    const proveedor = await prisma.proveedor.findFirst({
      where: { activo: true, marcas: { has: "HD" } },
      orderBy: { nombre: "asc" },
      select: { id: true },
    })
    if (!proveedor) return { lista: [], descuentos: [], vigencia: null }
    const [items, descuentos] = await Promise.all([
      prisma.listaPrecioItem.findMany({
        where: { proveedorId: proveedor.id, activo: true },
        orderBy: [{ orden: "asc" }, { descripcion: "asc" }],
        select: { id: true, seccion: true, descripcion: true, unidad: true, precio: true, vigencia: true },
      }),
      prisma.descuentoProveedor.findMany({
        where: { proveedorId: proveedor.id, activo: true },
        orderBy: { creadoEn: "asc" },
      }),
    ])
    return {
      lista: items.map((i) => ({ id: i.id, seccion: i.seccion, descripcion: i.descripcion, unidad: i.unidad, precio: Number(i.precio) })),
      descuentos: descuentos.map(serializarDescuentoHD),
      vigencia: items.find((i) => i.vigencia)?.vigencia ?? null,
    }
  } catch (error) {
    console.error("Error al obtener la lista HD:", error)
    return { lista: [], descuentos: [], vigencia: null }
  }
}
