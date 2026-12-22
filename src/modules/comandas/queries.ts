// Módulo: Comandas & Producción
// Consultas de solo lectura a la base de datos mediante Prisma ORM

import { cantidadDeCortinas } from "@/modules/mediciones/lib/cortinas-fisicas"
import { prisma } from "@/lib/prisma"
import type { Prisma, Comanda, ItemComanda, Presupuesto, Cliente, PedidoProveedorItem } from "@prisma/client"
import { asegurarPedidosItems } from "./lib/pedidos-proveedor"
import type { FiltrosComandasInput, FiltrosProduccionInput } from "./schemas"
import type {
  IComandaConRelaciones,
  IComandaDetalle,
  IItemComanda,
  IItemProduccion,
  IMetricasComandas,
  IMetricasProduccion,
  IPresupuestoAceptadoResumen,
  IPedidoProveedor,
  IProveedorPedido,
} from "./types"
import type { ICaracteristicasItem } from "@/modules/mediciones/types"
import { serializarAvisoMedida } from "@/modules/mediciones/types"
import { unirFilasPorAbertura } from "@/modules/presupuestos/lib/filas-por-abertura"
import { leerCalculoPrecio } from "@/modules/presupuestos/lib/lista-precios-rs"
import { capasConTela, metrosDeTela } from "@/modules/presupuestos/lib/tradicional"
import { archivosDeItems } from "@/modules/mediciones/lib/archivos-servidor"

// ─── Helpers de Serialización ────────────────────────────────────────────────

type PedidoConProveedor = PedidoProveedorItem & {
  proveedor: { nombre: string; diasEntrega: number | null } | null
}

const ETIQUETA_CAPA: Record<string, string> = {
  GAZA: "Gaza",
  BO: "B.O.",
  GAZA_BO: "Gaza + B.O.",
  UNICA: "Cortina",
}

function serializarPedidos(
  pedidos: PedidoConProveedor[] | undefined,
  caracteristicas: unknown
): IPedidoProveedor[] {
  const esAluminio = (caracteristicas as { tipo?: string } | null)?.tipo === "Aluminio"
  const orden = ["GAZA", "GAZA_BO", "BO", "UNICA"]
  return (pedidos || [])
    .slice()
    .sort((a, b) => orden.indexOf(a.capa) - orden.indexOf(b.capa))
    .map((p) => ({
      id: p.id,
      capa: p.capa,
      etiqueta: esAluminio && p.capa === "BO" ? "Aluminio" : ETIQUETA_CAPA[p.capa] || p.capa,
      marca: p.marca,
      proveedorId: p.proveedorId,
      proveedorNombre: p.proveedor?.nombre ?? null,
      diasEntrega: p.proveedor?.diasEntrega ?? null,
      estado: p.estado,
      fechaPedido: p.fechaPedido?.toISOString() ?? null,
      fechaRecibido: p.fechaRecibido?.toISOString() ?? null,
      nota: p.nota,
    }))
}

const INCLUDE_PEDIDOS = {
  pedidos: { include: { proveedor: { select: { nombre: true, diasEntrega: true } } } },
} as const

function serializarItemComanda(
  item: ItemComanda & { pedidos?: PedidoConProveedor[] }
): IItemComanda {
  return {
    id: item.id,
    comandaId: item.comandaId,
    productoId: item.productoId,
    descripcion: item.descripcion,
    ambiente: item.ambiente,
    ancho: Number(item.ancho),
    alto: Number(item.alto),
    cantidad: cantidadDeCortinas(
      item.caracteristicas as unknown as ICaracteristicasItem,
      Number(item.ancho),
      Number(item.alto),
      item.cantidad
    ),
    tipo: item.tipo,
    caracteristicas: (item.caracteristicas as unknown as ICaracteristicasItem) || null,
    observaciones: item.observaciones,
    completado: item.completado,
    avisoMedida: serializarAvisoMedida(item.medidaAnterior, item.medidaModificadaEn),
    pedidos: serializarPedidos(item.pedidos, item.caracteristicas),
    itemMedicionId: item.itemMedicionId,
    creadoEn: item.creadoEn,
  }
}

/**
 * Metros de tela de cada abertura, por capa, tal como los usó la calculadora del presupuesto
 * (una cortina: no se multiplica por la cantidad). Las filas de una misma capa (paños) se suman.
 */
function metrosTelaPorAbertura(
  filas: Array<{
    itemMedicionId: string | null
    ancho: unknown
    alto: unknown
    aceptado: boolean
    esOpcionPrincipal: boolean
    calculoPrecio: unknown
  }>
): Map<string, NonNullable<IItemComanda["metrosTela"]>> {
  const res = new Map<string, NonNullable<IItemComanda["metrosTela"]>>()
  // Lo aceptado; si no hay nada marcado (presupuestos viejos), las opciones principales
  const elegidas = filas.some((f) => f.aceptado) ? filas.filter((f) => f.aceptado) : filas.filter((f) => f.esOpcionPrincipal)
  for (const f of elegidas) {
    if (!f.itemMedicionId) continue
    const calc = leerCalculoPrecio(f.calculoPrecio)
    if (calc?.metodo !== "TRADICIONAL" || !calc.tradicional) continue
    const lista = res.get(f.itemMedicionId) ?? []
    for (const { capa, tela } of capasConTela(calc.tradicional)) {
      const metros = metrosDeTela(calc.tradicional, tela, Number(f.ancho), Number(f.alto))
      if (!(metros > 0)) continue
      const actual = lista.find((x) => x.capa === capa)
      if (actual) actual.metros = Math.round((actual.metros + metros) * 100) / 100
      else lista.push({ capa, metros })
    }
    res.set(f.itemMedicionId, lista)
  }
  return res
}

// ─── 1. Obtener Comandas (Listado con Filtros) ───────────────────────────────

export async function obtenerComandas(filtros?: FiltrosComandasInput): Promise<{
  comandas: IComandaConRelaciones[]
  total: number
}> {
  try {
    const where: Prisma.ComandaWhereInput = {}

    // Filtro por estado
    if (filtros?.estado && filtros.estado !== "TODOS") {
      where.estado = filtros.estado as any
    }

    // Filtro por texto de búsqueda
    if (filtros?.busqueda && filtros.busqueda.trim() !== "") {
      const term = filtros.busqueda.trim()
      const termNum = parseInt(term, 10)

      where.OR = [
        {
          presupuesto: {
            cliente: {
              nombre: { contains: term, mode: "insensitive" },
            },
          },
        },
        {
          presupuesto: {
            cliente: {
              telefono: { contains: term, mode: "insensitive" },
            },
          },
        },
        {
          notas: { contains: term, mode: "insensitive" },
        },
        {
          items: {
            some: {
              OR: [
                { descripcion: { contains: term, mode: "insensitive" } },
                { ambiente: { contains: term, mode: "insensitive" } },
              ],
            },
          },
        },
        ...(!isNaN(termNum) ? [{ numero: termNum }] : []),
      ]
    }

    const total = await prisma.comanda.count({ where })

    const skip =
      filtros?.pagina && filtros?.porPagina
        ? (filtros.pagina - 1) * filtros.porPagina
        : 0
    const take = filtros?.porPagina ?? 50

    const comandasDb = await prisma.comanda.findMany({
      where,
      include: {
        presupuesto: {
          select: {
            id: true,
            numero: true,
            estado: true,
            total: true,
            cliente: {
              select: {
                id: true,
                nombre: true,
                telefono: true,
                email: true,
                direccion: true,
                localidad: true,
                estado: true,
              },
            },
          },
        },
        items: {
          select: {
            id: true,
            completado: true,
          },
        },
      },
      orderBy: { creadoEn: "desc" },
      skip,
      take,
    })

    const comandas: IComandaConRelaciones[] = comandasDb.map((c) => {
      const totalItems = c.items.length
      const completados = c.items.filter((i) => i.completado).length

      return {
        id: c.id,
        presupuestoId: c.presupuestoId,
        numero: c.numero,
        estado: c.estado,
        notas: c.notas,
        fechaEntrega: c.fechaEntrega,
        creadoEn: c.creadoEn,
        actualizadoEn: c.actualizadoEn,
        presupuesto: {
          id: c.presupuesto.id,
          numero: c.presupuesto.numero,
          estado: c.presupuesto.estado,
          total: Number(c.presupuesto.total),
          cliente: c.presupuesto.cliente,
        },
        _count: {
          items: totalItems,
        },
        itemsCompletadosCount: completados,
        itemsTotalCount: totalItems,
      }
    })

    return { comandas, total }
  } catch (error) {
    console.error("Error al obtener comandas:", error)
    return { comandas: [], total: 0 }
  }
}

// ─── 2. Obtener Detalle de Comanda por ID ────────────────────────────────────

export async function obtenerComandaPorId(
  id: string
): Promise<IComandaDetalle | null> {
  try {
    if (!id || typeof id !== "string") return null

    const sinPedidos = await prisma.itemComanda.findMany({
      where: { comandaId: id, tipo: "PEDIR_PROVEEDOR", pedidos: { none: {} } },
      select: { id: true },
    })
    if (sinPedidos.length > 0) {
      await prisma.$transaction(
        (tx) => asegurarPedidosItems(tx, sinPedidos.map((i) => i.id)),
        { timeout: 30000 }
      )
    }

    const c = await prisma.comanda.findUnique({
      where: { id },
      include: {
        presupuesto: {
          include: {
            cliente: true,
            items: {
              select: {
                itemMedicionId: true,
                ancho: true,
                alto: true,
                aceptado: true,
                esOpcionPrincipal: true,
                calculoPrecio: true,
              },
            },
          },
        },
        items: {
          orderBy: [{ ambiente: "asc" }, { creadoEn: "asc" }, { descripcion: "asc" }, { id: "asc" }],
          include: INCLUDE_PEDIDOS,
        },
        instalacion: {
          select: {
            id: true,
            fecha: true,
            estado: true,
          },
        },
        ordenesPedido: { orderBy: { creadoEn: "desc" } },
      },
    })

    if (!c) return null

    const metrosPorAbertura = metrosTelaPorAbertura(c.presupuesto.items)
    const archivos = await archivosDeItems(c.items.map((it) => it.itemMedicionId))

    return {
      id: c.id,
      presupuestoId: c.presupuestoId,
      numero: c.numero,
      estado: c.estado,
      notas: c.notas,
      fechaEntrega: c.fechaEntrega,
      creadoEn: c.creadoEn,
      actualizadoEn: c.actualizadoEn,
      presupuesto: {
        id: c.presupuesto.id,
        numero: c.presupuesto.numero,
        estado: c.presupuesto.estado,
        total: Number(c.presupuesto.total),
        validezDias: c.presupuesto.validezDias,
        cliente: {
          id: c.presupuesto.cliente.id,
          nombre: c.presupuesto.cliente.nombre,
          telefono: c.presupuesto.cliente.telefono,
          email: c.presupuesto.cliente.email,
          direccion: c.presupuesto.cliente.direccion,
          localidad: c.presupuesto.cliente.localidad,
          notas: c.presupuesto.cliente.notas,
          estado: c.presupuesto.cliente.estado,
        },
      },
      items: c.items.map((it) => ({
        ...serializarItemComanda(it),
        metrosTela: (it.itemMedicionId && metrosPorAbertura.get(it.itemMedicionId)) || [],
        archivos: (it.itemMedicionId && archivos.get(it.itemMedicionId)) || [],
      })),
      ordenesPedido: c.ordenesPedido.map((o) => ({
        id: o.id,
        marca: o.marca,
        numeroDia: o.numeroDia,
        creadoEn: o.creadoEn.toISOString(),
        detalle: o.detalle,
      })),
      instalacion: c.instalacion
        ? {
            id: c.instalacion.id,
            fecha: c.instalacion.fecha,
            estado: c.instalacion.estado,
          }
        : null,
    }
  } catch (error) {
    console.error("Error al obtener detalle de comanda:", error)
    return null
  }
}

// ─── 3. Obtener Métricas Generales de Comandas ───────────────────────────────

export async function obtenerMetricasComandas(): Promise<IMetricasComandas> {
  try {
    const [
      totalComandas,
      pendientes,
      enProduccion,
      esperandoProveedor,
      listasParaInstalar,
      instaladas,
      itemsFabricarPendientes,
      itemsProveedorPendientes,
    ] = await Promise.all([
      prisma.comanda.count(),
      prisma.comanda.count({ where: { estado: "PENDIENTE" } }),
      prisma.comanda.count({ where: { estado: "EN_PRODUCCION" } }),
      prisma.comanda.count({ where: { estado: "ESPERANDO_PROVEEDOR" } }),
      prisma.comanda.count({ where: { estado: "LISTO_PARA_INSTALAR" } }),
      prisma.comanda.count({ where: { estado: "INSTALADO" } }),
      prisma.itemComanda.count({
        where: {
          tipo: "FABRICAR",
          completado: false,
          comanda: { estado: { not: "INSTALADO" } },
        },
      }),
      prisma.itemComanda.count({
        where: {
          tipo: "PEDIR_PROVEEDOR",
          completado: false,
          comanda: { estado: { not: "INSTALADO" } },
        },
      }),
    ])

    return {
      totalComandas,
      pendientes,
      enProduccion,
      esperandoProveedor,
      listasParaInstalar,
      instaladas,
      itemsPendientesFabricar: itemsFabricarPendientes,
      itemsEsperandoProveedor: itemsProveedorPendientes,
    }
  } catch (error) {
    console.error("Error al obtener métricas de comandas:", error)
    return {
      totalComandas: 0,
      pendientes: 0,
      enProduccion: 0,
      esperandoProveedor: 0,
      listasParaInstalar: 0,
      instaladas: 0,
      itemsPendientesFabricar: 0,
      itemsEsperandoProveedor: 0,
    }
  }
}

// ─── 4. Obtener Métricas Operativas de Taller (Producción) ───────────────────

export async function obtenerMetricasProduccion(): Promise<IMetricasProduccion> {
  try {
    // Comandas activas en taller (no instaladas)
    const comandasActivas = await prisma.comanda.count({
      where: { estado: { not: "INSTALADO" } },
    })

    const itemsEnTaller = await prisma.itemComanda.findMany({
      where: {
        comanda: { estado: { not: "INSTALADO" } },
      },
      select: {
        id: true,
        tipo: true,
        completado: true,
      },
    })

    const totalItems = itemsEnTaller.length
    const itemsCompletados = itemsEnTaller.filter((i) => i.completado).length
    const itemsPendientes = totalItems - itemsCompletados
    const itemsFabricarPendientes = itemsEnTaller.filter(
      (i) => i.tipo === "FABRICAR" && !i.completado
    ).length
    const itemsProveedorPendientes = itemsEnTaller.filter(
      (i) => i.tipo === "PEDIR_PROVEEDOR" && !i.completado
    ).length
    const porcentajeCompletado =
      totalItems > 0 ? Math.round((itemsCompletados / totalItems) * 100) : 100

    return {
      totalItems,
      itemsPendientes,
      itemsCompletados,
      itemsFabricarPendientes,
      itemsProveedorPendientes,
      porcentajeCompletado,
      comandasActivas,
    }
  } catch (error) {
    console.error("Error al obtener métricas de producción:", error)
    return {
      totalItems: 0,
      itemsPendientes: 0,
      itemsCompletados: 0,
      itemsFabricarPendientes: 0,
      itemsProveedorPendientes: 0,
      porcentajeCompletado: 0,
      comandasActivas: 0,
    }
  }
}

// ─── 5. Obtener Ítems para el Tablero Visual de Taller (/produccion) ─────────

export async function obtenerItemsProduccion(
  filtros?: FiltrosProduccionInput
): Promise<IItemProduccion[]> {
  try {
    const where: Prisma.ItemComandaWhereInput = {
      comanda: { estado: { not: "INSTALADO" } },
    }

    if (filtros?.tipo && filtros.tipo !== "TODOS") {
      where.tipo = filtros.tipo as any
    }

    if (filtros?.estadoCompletado === "PENDIENTES") {
      where.completado = false
    } else if (filtros?.estadoCompletado === "COMPLETADOS") {
      where.completado = true
    }

    if (filtros?.busqueda && filtros.busqueda.trim() !== "") {
      const term = filtros.busqueda.trim()
      const termNum = parseInt(term, 10)

      where.OR = [
        { descripcion: { contains: term, mode: "insensitive" } },
        { ambiente: { contains: term, mode: "insensitive" } },
        {
          comanda: {
            presupuesto: {
              cliente: {
                nombre: { contains: term, mode: "insensitive" },
              },
            },
          },
        },
        ...(!isNaN(termNum) ? [{ comanda: { numero: termNum } }] : []),
      ]
    }

    // Asegurar que toda cortina de proveedor tenga sus pedidos por capa (datos anteriores)
    const sinPedidos = await prisma.itemComanda.findMany({
      where: { tipo: "PEDIR_PROVEEDOR", pedidos: { none: {} }, comanda: { estado: { not: "INSTALADO" } } },
      select: { id: true },
    })
    if (sinPedidos.length > 0) {
      await prisma.$transaction(
        (tx) => asegurarPedidosItems(tx, sinPedidos.map((i) => i.id)),
        { timeout: 30000 }
      )
    }

    const itemsDb = await prisma.itemComanda.findMany({
      where,
      include: {
        ...INCLUDE_PEDIDOS,
        comanda: {
          select: {
            id: true,
            numero: true,
            estado: true,
            fechaEntrega: true,
            presupuesto: {
              select: {
                cliente: {
                  select: {
                    id: true,
                    nombre: true,
                    telefono: true,
                    direccion: true,
                    localidad: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [
        { completado: "asc" },
        { comanda: { fechaEntrega: "asc" } },
        { creadoEn: "desc" },
        { id: "asc" },
      ],
    })

    return itemsDb.map((item) => ({
      id: item.id,
      comandaId: item.comanda.id,
      comandaNumero: item.comanda.numero,
      comandaEstado: item.comanda.estado,
      fechaEntrega: item.comanda.fechaEntrega,
      clienteId: item.comanda.presupuesto.cliente.id,
      clienteNombre: item.comanda.presupuesto.cliente.nombre,
      clienteTelefono: item.comanda.presupuesto.cliente.telefono,
      clienteDireccion: item.comanda.presupuesto.cliente.direccion,
      clienteLocalidad: item.comanda.presupuesto.cliente.localidad,
      ambiente: item.ambiente || "General",
      descripcion: item.descripcion,
      ancho: Number(item.ancho),
      alto: Number(item.alto),
      cantidad: cantidadDeCortinas(
        item.caracteristicas as unknown as ICaracteristicasItem,
        Number(item.ancho),
        Number(item.alto),
        item.cantidad
      ),
      tipo: item.tipo,
      completado: item.completado,
      caracteristicas: (item.caracteristicas as unknown as ICaracteristicasItem) || null,
      observaciones: item.observaciones,
      pedidos: serializarPedidos(item.pedidos, item.caracteristicas),
      creadoEn: item.creadoEn,
    }))
  } catch (error) {
    console.error("Error al obtener items de producción:", error)
    return []
  }
}

// ─── 6. Obtener Presupuestos Aceptados sin Comanda ───────────────────────────

export async function obtenerPresupuestosAceptadosSinComanda(): Promise<
  IPresupuestoAceptadoResumen[]
> {
  try {
    const presupuestos = await prisma.presupuesto.findMany({
      where: {
        estado: { in: ["ACEPTADO_TOTAL", "ACEPTADO_PARCIAL"] },
        comanda: null, // Solo los que aún no tienen comanda generada
      },
      include: {
        cliente: {
          select: {
            id: true,
            nombre: true,
            telefono: true,
            direccion: true,
            localidad: true,
          },
        },
        items: {
          include: {
            itemMedicion: {
              select: {
                descripcion: true,
                ancho: true,
                alto: true,
                cantidad: true,
                caracteristicas: true,
                observaciones: true,
              },
            },
          },
          orderBy: [{ ambiente: "asc" }, { creadoEn: "asc" }, { descripcion: "asc" }, { id: "asc" }],
        },
      },
      orderBy: { creadoEn: "desc" },
    })

    return presupuestos.map((p) => {
      // Filtrar ítems aceptados (opción elegida de cada cortina). En aceptación total
      // sin marcas previas se toman las opciones principales.
      const marcados = p.items.filter((it) => it.aceptado)
      const itemsAceptadosFiltrados =
        p.estado === "ACEPTADO_TOTAL" && marcados.length === 0
          ? p.items.filter((it) => it.esOpcionPrincipal)
          : marcados

      return {
        id: p.id,
        numero: p.numero,
        estado: p.estado,
        total: Number(p.total),
        creadoEn: p.creadoEn,
        fechaAceptacion: p.fechaAceptacion,
        cliente: p.cliente,
        // Por abertura (como queda en la comanda): se unen las cortinas físicas aceptadas
        itemsAceptados: unirFilasPorAbertura(itemsAceptadosFiltrados).map((ab) => {
          const it = ab.base
          return {
            id: it.id,
            itemMedicionId: it.itemMedicionId,
            descripcion:
              ab.filas.length > 1 || it.capa
                ? ab.descripcion
                : it.grupoAlternativa && it.nombreOpcion
                ? `${it.descripcion} (${it.nombreOpcion})`
                : it.descripcion,
            ambiente: it.ambiente || "General",
            ancho: ab.ancho,
            alto: ab.alto,
            cantidad: ab.cantidad,
            caracteristicas: (ab.caracteristicas as unknown as ICaracteristicasItem) || null,
          }
        }),
      }
    })
  } catch (error) {
    console.error("Error al obtener presupuestos aceptados sin comanda:", error)
    return []
  }
}

// ─── Proveedores para asignar a pedidos de cortinas ───────────────────────────

export async function obtenerProveedoresParaPedidos(): Promise<IProveedorPedido[]> {
  try {
    const provs = await prisma.proveedor.findMany({
      where: { activo: true },
      select: { id: true, nombre: true, marcas: true, diasEntrega: true, email: true, telefono: true },
      orderBy: { nombre: "asc" },
    })
    return provs
  } catch (error) {
    console.error("Error al obtener proveedores para pedidos:", error)
    return []
  }
}
