// Módulo: Asistente
// Más consultas de SOLO LECTURA: pedidos a proveedores, detalle de presupuestos, seguimiento comercial,
// mediciones, telas a pedir, ventas, arquitectos, historial de stock y medidas modificadas.

import { prisma } from "@/lib/prisma"
import { calcularDemora } from "@/modules/comandas/lib/pedidos-proveedor"
import { obtenerTelasAPedirComanda } from "@/modules/comandas/lib/telas-a-pedir"
import { obtenerAvisosMedidaModificada } from "@/modules/metricas/queries"
import { obtenerMedicionesPendientesPresupuesto } from "@/modules/presupuestos/queries"

type Args = Record<string, unknown>
const num = (d: unknown) => (d === null || d === undefined ? null : Number(d))
const fecha = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null)
const contiene = (t: string) => ({ contains: t.trim(), mode: "insensitive" as const })
const texto = (a: Args, k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "")
const entero = (a: Args, k: string) => (typeof a[k] === "number" ? Math.trunc(a[k] as number) : undefined)
const DIA = 86_400_000

export const DECLARACIONES_EXTRA = [
  {
    name: "pedidos_proveedor",
    description:
      "Cortinas pedidas o por pedir a los proveedores (Rollershade, MagicRoll, Hunter Douglas…): por pedir, esperando llegada o demoradas. Se puede filtrar por proveedor, cliente o estado.",
    parameters: {
      type: "OBJECT",
      properties: {
        estado: { type: "STRING", enum: ["POR_PEDIR", "ESPERANDO", "DEMORADOS", "RECIBIDOS"] },
        proveedor: { type: "STRING" },
        cliente: { type: "STRING" },
      },
    },
  },
  {
    name: "detalle_presupuesto",
    description:
      "Detalle de un presupuesto: cortinas por ambiente con medidas, cantidad, precio, alternativas y qué aceptó el cliente. Por número o por nombre del cliente (el último).",
    parameters: {
      type: "OBJECT",
      properties: { numero: { type: "INTEGER" }, cliente: { type: "STRING" } },
    },
  },
  {
    name: "seguimiento_comercial",
    description:
      "A quién hay que llamar: presupuestos enviados sin respuesta hace más de N días, presupuestos por vencer o vencidos y mediciones que todavía no se presupuestaron.",
    parameters: {
      type: "OBJECT",
      properties: { diasSinRespuesta: { type: "INTEGER", description: "Por defecto 7" } },
    },
  },
  {
    name: "mediciones_cliente",
    description: "Mediciones tomadas en la obra de un cliente: ambientes, cortinas, medidas, tela y observaciones.",
    parameters: { type: "OBJECT", properties: { cliente: { type: "STRING" } }, required: ["cliente"] },
  },
  {
    name: "telas_a_pedir",
    description:
      "Telas de las cortinas tradicionales que hay que comprar a las tiendas (Alhambra, Bia Brem, Sirota) para las comandas en curso: metros y dónde está más barata. Opcional: número de comanda o cliente.",
    parameters: { type: "OBJECT", properties: { comanda: { type: "INTEGER" }, cliente: { type: "STRING" } } },
  },
  {
    name: "ventas_periodo",
    description:
      "Ventas entre dos fechas (YYYY-MM-DD): presupuestos hechos, aceptados, rechazados, total aceptado, tasa de aceptación y ventas por arquitecto.",
    parameters: {
      type: "OBJECT",
      properties: { desde: { type: "STRING" }, hasta: { type: "STRING" } },
      required: ["desde", "hasta"],
    },
  },
  {
    name: "arquitectos",
    description: "Arquitectos y los clientes que trajeron, con el estado de cada cliente y su último presupuesto.",
    parameters: { type: "OBJECT", properties: { nombre: { type: "STRING" } } },
  },
  {
    name: "historial_stock",
    description: "Movimientos de stock de un insumo (ingresos, egresos y ajustes) con fecha, cantidad y motivo.",
    parameters: {
      type: "OBJECT",
      properties: { producto: { type: "STRING" }, dias: { type: "INTEGER", description: "Últimos N días (por defecto 60)" } },
      required: ["producto"],
    },
  },
  {
    name: "medidas_modificadas",
    description: "Presupuestos con cortinas cuya medida cambió en la medición después de presupuestar (hay que revisar precio y comanda).",
    parameters: { type: "OBJECT", properties: {} },
  },
]

// 1. Pedidos a proveedores
async function pedidosProveedor(a: Args) {
  const estado = texto(a, "estado")
  const prov = texto(a, "proveedor")
  const cli = texto(a, "cliente")
  const pedidos = await prisma.pedidoProveedorItem.findMany({
    where: {
      estado:
        estado === "RECIBIDOS"
          ? "PEDIDO_RECIBIDO"
          : estado === "POR_PEDIR"
            ? "PENDIENTE_PEDIDO"
            : estado === "ESPERANDO" || estado === "DEMORADOS"
              ? "PEDIDO_REALIZADO"
              : { in: ["PENDIENTE_PEDIDO", "PEDIDO_REALIZADO"] },
      ...(prov ? { proveedor: { nombre: contiene(prov) } } : {}),
      itemComanda: {
        tipo: "PEDIR_PROVEEDOR",
        comanda: {
          ...(estado === "RECIBIDOS" ? {} : { estado: { not: "INSTALADO" as const } }),
          ...(cli ? { presupuesto: { cliente: { nombre: contiene(cli) } } } : {}),
        },
      },
    },
    orderBy: [{ fechaPedido: "asc" }, { creadoEn: "asc" }],
    take: 200,
    include: {
      proveedor: { select: { nombre: true, diasEntrega: true } },
      itemComanda: {
        select: {
          descripcion: true,
          ambiente: true,
          comanda: { select: { id: true, numero: true, presupuesto: { select: { cliente: { select: { nombre: true } } } } } },
        },
      },
    },
  })
  const filas = pedidos
    .map((p) => {
      const d = calcularDemora(p.estado, p.fechaPedido, p.proveedor?.diasEntrega)
      return {
        estado: p.estado === "PENDIENTE_PEDIDO" ? "Por pedir" : p.estado === "PEDIDO_REALIZADO" ? (d.demorado ? "Demorado" : "Esperando") : "Recibido",
        proveedor: p.proveedor?.nombre ?? p.marca ?? "sin asignar",
        capa: p.capa,
        cliente: p.itemComanda.comanda.presupuesto.cliente.nombre,
        comanda: p.itemComanda.comanda.numero,
        cortina: [p.itemComanda.ambiente, p.itemComanda.descripcion].filter(Boolean).join(" – "),
        pedido: fecha(p.fechaPedido),
        diasDesdePedido: d.diasTranscurridos,
        llegadaEsperada: fecha(d.fechaEsperada),
        recibido: fecha(p.fechaRecibido),
        link: `/comandas/${p.itemComanda.comanda.id}`,
      }
    })
    .filter((f) => estado !== "DEMORADOS" || f.estado === "Demorado")
  const resumen: Record<string, number> = {}
  for (const f of filas) resumen[f.estado] = (resumen[f.estado] ?? 0) + 1
  return { resumen, pedidos: filas.slice(0, 40), total: filas.length, link: "/produccion" }
}

// 2. Detalle de un presupuesto
async function detallePresupuesto(a: Args) {
  const n = entero(a, "numero")
  const cli = texto(a, "cliente")
  if (n === undefined && !cli) return { error: "Pasá el número de presupuesto o el cliente" }
  const p = await prisma.presupuesto.findFirst({
    where: n !== undefined ? { numero: n } : { cliente: { nombre: contiene(cli) } },
    orderBy: { creadoEn: "desc" },
    include: { cliente: { select: { nombre: true } }, items: { orderBy: { creadoEn: "asc" } }, comanda: { select: { numero: true, estado: true } } },
  })
  if (!p) return { error: "No encontré ese presupuesto" }
  const porAmbiente: Record<string, unknown[]> = {}
  for (const it of p.items) {
    const amb = it.ambiente || "General"
    ;(porAmbiente[amb] ??= []).push({
      cortina: it.descripcion,
      opcion: it.grupoAlternativa ? `${it.nombreOpcion || "Opción"}${it.esOpcionPrincipal ? " (principal)" : " (alternativa)"}` : null,
      medidas: Number(it.ancho) > 0 ? `${Number(it.ancho)} × ${Number(it.alto)} m` : null,
      cantidad: it.cantidad,
      precioUnitario: num(it.precioUnitario),
      subtotal: num(it.subtotal),
      aceptada: p.estado.startsWith("ACEPTADO") ? it.aceptado : undefined,
    })
  }
  return {
    numero: p.numero,
    cliente: p.cliente.nombre,
    estado: p.estado,
    fecha: fecha(p.creadoEn),
    validezDias: p.validezDias,
    subtotal: num(p.subtotal),
    descuentoPorc: num(p.descuento),
    total: num(p.total),
    notas: p.notas,
    comanda: p.comanda,
    ambientes: porAmbiente,
    link: `/presupuestos/${p.id}`,
  }
}

// 3. Seguimiento comercial
async function seguimientoComercial(a: Args) {
  const dias = Math.max(1, entero(a, "diasSinRespuesta") ?? 7)
  const ahora = Date.now()
  const [enviados, borradores, mediciones] = await Promise.all([
    prisma.presupuesto.findMany({
      where: { estado: "ENVIADO" },
      orderBy: { actualizadoEn: "asc" },
      take: 100,
      include: { cliente: { select: { nombre: true, telefono: true } } },
    }),
    prisma.presupuesto.count({ where: { estado: "BORRADOR" } }),
    obtenerMedicionesPendientesPresupuesto().catch(() => []),
  ])
  const sinRespuesta = []
  const porVencer = []
  const vencidos = []
  for (const p of enviados) {
    const diasEnviado = Math.floor((ahora - p.actualizadoEn.getTime()) / DIA)
    const vence = p.creadoEn.getTime() + p.validezDias * DIA
    const diasParaVencer = Math.ceil((vence - ahora) / DIA)
    const fila = {
      numero: p.numero,
      cliente: p.cliente.nombre,
      telefono: p.cliente.telefono,
      total: num(p.total),
      diasDesdeUltimoCambio: diasEnviado,
      vence: fecha(new Date(vence)),
      link: `/presupuestos/${p.id}`,
    }
    if (diasParaVencer < 0) vencidos.push(fila)
    else if (diasParaVencer <= 3) porVencer.push(fila)
    if (diasEnviado >= dias) sinRespuesta.push(fila)
  }
  return {
    enviadosSinRespuesta: { dias, presupuestos: sinRespuesta.slice(0, 25) },
    porVencerEn3Dias: porVencer.slice(0, 25),
    vencidosSinRespuesta: vencidos.slice(0, 25),
    borradoresSinEnviar: borradores,
    medicionesSinPresupuestar: mediciones.slice(0, 25).map((m) => ({
      cliente: m.clienteNombre,
      telefono: m.clienteTelefono,
      fecha: fecha(new Date(m.creadoEn)),
      cortinas: m.totalCortinas,
      ambientes: m.ambientesNombres,
      link: `/presupuestos/nuevo?medicionId=${m.medicionId}`,
    })),
  }
}

/** Resumen corto de la especificación de una cortina medida */
function resumenCortina(c: unknown): Record<string, unknown> {
  if (!c || typeof c !== "object") return {}
  const k = c as Record<string, unknown>
  const capa = (x: unknown) => {
    if (!x || typeof x !== "object") return null
    const o = x as Record<string, unknown>
    if (o.activa === false) return null
    return [o.nombreTela, o.colorTela].filter(Boolean).join(" ") || "sí"
  }
  return {
    tipo: k.tipo ?? null,
    marca: k.marca ?? null,
    gasa: capa(k.gaza),
    blackout: capa(k.bo),
    sistema: k.sistema ?? null,
    sujecion: k.sujecion ?? null,
  }
}

// 4. Mediciones de un cliente
async function medicionesCliente(a: Args) {
  const cli = texto(a, "cliente")
  if (!cli) return { error: "Falta el cliente" }
  const mediciones = await prisma.medicion.findMany({
    where: { cliente: { nombre: contiene(cli) } },
    orderBy: { creadoEn: "desc" },
    take: 3,
    include: {
      cliente: { select: { id: true, nombre: true } },
      usuario: { select: { nombre: true } },
      ambientes: { orderBy: { orden: "asc" }, include: { items: { orderBy: { creadoEn: "asc" } } } },
    },
  })
  if (mediciones.length === 0) return { error: "No hay mediciones para ese cliente" }
  return {
    mediciones: mediciones.map((m) => ({
      cliente: m.cliente.nombre,
      fecha: fecha(m.creadoEn),
      tomadaPor: m.usuario.nombre,
      observaciones: m.observaciones,
      link: `/mediciones/${m.id}`,
      ambientes: m.ambientes.map((amb) => ({
        ambiente: amb.nombre,
        cortinas: amb.items.map((it) => ({
          cortina: it.descripcion,
          medidas: `${Number(it.ancho)} × ${Number(it.alto)} m`,
          cantidad: it.cantidad,
          ...resumenCortina(it.caracteristicas),
          observaciones: it.observaciones,
        })),
      })),
    })),
  }
}

// 5. Telas a pedir a las tiendas
async function telasAPedir(a: Args) {
  const n = entero(a, "comanda")
  const cli = texto(a, "cliente")
  const comandas = await prisma.comanda.findMany({
    where: {
      ...(n !== undefined ? { numero: n } : { estado: { in: ["PENDIENTE", "EN_PRODUCCION", "ESPERANDO_PROVEEDOR"] } }),
      ...(cli ? { presupuesto: { cliente: { nombre: contiene(cli) } } } : {}),
    },
    orderBy: { creadoEn: "asc" },
    take: 40,
    select: { id: true, numero: true, estado: true, presupuesto: { select: { cliente: { select: { nombre: true } } } } },
  })
  // De a varias comandas a la vez (una por una tarda demasiado)
  const telasPorComanda: Awaited<ReturnType<typeof obtenerTelasAPedirComanda>>[] = []
  for (let i = 0; i < comandas.length; i += 8) {
    telasPorComanda.push(...(await Promise.all(comandas.slice(i, i + 8).map((c) => obtenerTelasAPedirComanda(c.id)))))
  }
  const resultado = []
  for (const [i, c] of comandas.entries()) {
    const telas = telasPorComanda[i]
    if (telas.length === 0) continue
    resultado.push({
      comanda: c.numero,
      cliente: c.presupuesto.cliente.nombre,
      estado: c.estado,
      link: `/comandas/${c.id}`,
      telas: telas.map((t) => ({
        tela: t.tela,
        capas: t.capas,
        metros: t.metros,
        presupuestadaEn: t.presupuestada?.proveedor ?? null,
        masBarataEn: t.masBarata ? `${t.masBarata.proveedor} ($${t.masBarata.precio})` : null,
      })),
    })
  }
  return { comandas: resultado, aclaracion: "Metros con los 10 cm de confección incluidos." }
}

// 6. Ventas del período
async function ventasPeriodo(a: Args) {
  const desde = new Date(`${texto(a, "desde")}T00:00:00-03:00`)
  const hasta = new Date(`${texto(a, "hasta")}T23:59:59-03:00`)
  if (Number.isNaN(desde.getTime()) || Number.isNaN(hasta.getTime())) return { error: "Fechas inválidas (usar YYYY-MM-DD)" }
  const [hechos, aceptados] = await Promise.all([
    prisma.presupuesto.groupBy({ by: ["estado"], where: { creadoEn: { gte: desde, lte: hasta } }, _count: true, _sum: { total: true } }),
    prisma.presupuesto.findMany({
      where: { estado: { in: ["ACEPTADO_TOTAL", "ACEPTADO_PARCIAL"] }, fechaAceptacion: { gte: desde, lte: hasta } },
      select: { total: true, cliente: { select: { arquitectos: { select: { nombre: true } } } } },
    }),
  ])
  const porEstado = Object.fromEntries(hechos.map((h) => [h.estado, { cantidad: h._count, total: num(h._sum.total) }]))
  const cantidadHechos = hechos.reduce((s, h) => s + h._count, 0)
  const cerrados = hechos.filter((h) => h.estado !== "BORRADOR" && h.estado !== "ENVIADO").reduce((s, h) => s + h._count, 0)
  const aceptadosHechos = hechos.filter((h) => h.estado.startsWith("ACEPTADO")).reduce((s, h) => s + h._count, 0)
  const porArquitecto: Record<string, { cantidad: number; total: number }> = {}
  for (const p of aceptados) {
    const nombres = p.cliente.arquitectos.length ? p.cliente.arquitectos.map((x) => x.nombre) : ["Sin arquitecto"]
    for (const nombre of nombres) {
      const r = (porArquitecto[nombre] ??= { cantidad: 0, total: 0 })
      r.cantidad++
      r.total += Number(p.total)
    }
  }
  return {
    aceptadosEnElPeriodo: { cantidad: aceptados.length, total: aceptados.reduce((s, p) => s + Number(p.total), 0) },
    presupuestosHechosEnElPeriodo: { cantidad: cantidadHechos, porEstado },
    tasaAceptacion: cerrados > 0 ? `${Math.round((aceptadosHechos / cerrados) * 100)}% de los ya respondidos` : null,
    porArquitecto,
    aclaracion: "Total = total del presupuesto (en aceptación parcial, el total guardado).",
  }
}

// 7. Arquitectos
async function arquitectos(a: Args) {
  const n = texto(a, "nombre")
  const lista = await prisma.arquitecto.findMany({
    where: n ? { nombre: contiene(n) } : {},
    orderBy: { nombre: "asc" },
    take: n ? 5 : 40,
    include: {
      clientes: {
        orderBy: { actualizadoEn: "desc" },
        take: 30,
        select: {
          nombre: true,
          estado: true,
          presupuestos: { orderBy: { creadoEn: "desc" }, take: 1, select: { numero: true, estado: true, total: true } },
        },
      },
    },
  })
  return {
    arquitectos: lista.map((x) => ({
      nombre: x.nombre,
      telefono: x.telefono,
      cantidadClientes: x.clientes.length,
      clientes: x.clientes.map((c) => ({
        cliente: c.nombre,
        estado: c.estado,
        ultimoPresupuesto: c.presupuestos[0]
          ? { numero: c.presupuestos[0].numero, estado: c.presupuestos[0].estado, total: num(c.presupuestos[0].total) }
          : null,
      })),
    })),
    link: "/arquitectos",
  }
}

// 8. Historial de stock
async function historialStock(a: Args) {
  const t = texto(a, "producto")
  if (!t) return { error: "Falta el insumo" }
  const dias = Math.max(1, entero(a, "dias") ?? 60)
  const productos = await prisma.producto.findMany({
    where: { OR: [{ nombre: contiene(t) }, { codigo: contiene(t) }] },
    take: 3,
    include: {
      movimientos: { where: { creadoEn: { gte: new Date(Date.now() - dias * DIA) } }, orderBy: { creadoEn: "desc" }, take: 30 },
    },
  })
  if (productos.length === 0) return { error: "No encontré ese insumo" }
  return {
    dias,
    productos: productos.map((p) => ({
      nombre: p.nombre,
      stockActual: num(p.stockActual),
      unidad: p.unidadMedida,
      movimientos: p.movimientos.map((m) => ({
        fecha: fecha(m.creadoEn),
        tipo: m.tipo,
        cantidad: num(m.cantidad),
        antes: num(m.stockAnterior),
        despues: num(m.stockNuevo),
        motivo: m.motivo,
        origen: m.referenciaTipo,
      })),
    })),
    link: "/stock",
  }
}

// 9. Medidas modificadas
async function medidasModificadas() {
  const avisos = await obtenerAvisosMedidaModificada()
  return { presupuestos: avisos.slice(0, 30) }
}

export const EJECUTORES_EXTRA: Record<string, (a: Args) => Promise<unknown>> = {
  pedidos_proveedor: pedidosProveedor,
  detalle_presupuesto: detallePresupuesto,
  seguimiento_comercial: seguimientoComercial,
  mediciones_cliente: medicionesCliente,
  telas_a_pedir: telasAPedir,
  ventas_periodo: ventasPeriodo,
  arquitectos,
  historial_stock: historialStock,
  medidas_modificadas: medidasModificadas,
}
