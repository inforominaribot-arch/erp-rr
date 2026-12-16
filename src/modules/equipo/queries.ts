// Módulo: App del equipo
// Lo que baja la app del celular: calendario de instalaciones, comandas y fichas de Producción (solo lectura).

import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { cantidadDeCortinas } from "@/modules/mediciones/lib/cortinas-fisicas"
import type { ICaracteristicasItem } from "@/modules/mediciones/types"
import { fechaEntregaDesdeAceptacion } from "@/modules/comandas/lib/fecha-entrega"
import type {
  ICortinaEquipo,
  IComandaResumenEquipo,
  IDatosEquipo,
  IEventoEquipo,
  IFichaProduccion,
  IUsuarioEquipo,
} from "./types"

/** Instalaciones ya hechas que se siguen mostrando en el calendario */
const DIAS_HACIA_ATRAS = 60

const INCLUDE_COMANDA = {
  presupuesto: { select: { fechaAceptacion: true, cliente: true } },
  items: {
    orderBy: [{ ambiente: "asc" }, { creadoEn: "asc" }, { descripcion: "asc" }, { id: "asc" }],
    include: { pedidos: { select: { marca: true } } },
  },
  instalacion: true,
} satisfies Prisma.ComandaInclude

type ComandaCompleta = Prisma.ComandaGetPayload<{ include: typeof INCLUDE_COMANDA }>

const dia = (d: Date) => d.toISOString().slice(0, 10)

function cortinas(c: ComandaCompleta): ICortinaEquipo[] {
  return c.items.map((i) => ({
    id: i.id,
    descripcion: i.descripcion,
    ambiente: i.ambiente,
    ancho: Number(i.ancho),
    alto: Number(i.alto),
    cantidad: cantidadDeCortinas(
      i.caracteristicas as unknown as ICaracteristicasItem,
      Number(i.ancho),
      Number(i.alto),
      i.cantidad
    ),
    tipo: i.tipo,
    marca: i.pedidos.find((p) => p.marca)?.marca ?? null,
    listo: i.completado,
    instalado: i.instalado,
  }))
}

function fechaEntrega(c: ComandaCompleta): Date {
  return c.fechaEntrega ?? fechaEntregaDesdeAceptacion(c.presupuesto.fechaAceptacion ?? c.creadoEn)
}

function evento(c: ComandaCompleta): IEventoEquipo {
  const cli = c.presupuesto.cliente
  const inst = c.instalacion && c.instalacion.estado !== "CANCELADA" ? c.instalacion : null
  const tentativa = !inst || inst.estado === "TENTATIVA"
  const lista = cortinas(c)
  const notas = [inst?.notas, c.notas].filter(Boolean).join("\n\n") || null
  return {
    id: inst?.id ?? c.id,
    tipo: tentativa ? "TENTATIVA" : "INSTALACION",
    trabajo: null,
    comandaId: c.id,
    comandaNumero: c.numero,
    fecha: dia(inst ? inst.fecha : fechaEntrega(c)),
    horaInicio: inst?.horaInicio ?? null,
    horaFin: inst?.horaFin ?? null,
    estado: inst ? (inst.estado as IEventoEquipo["estado"]) : "TENTATIVA",
    urgente: inst?.urgente ?? false,
    vuelta: Boolean(inst && (inst.estado === "PROGRAMADA" || tentativa) && lista.some((x) => x.instalado)),
    cliente: { nombre: cli.nombre, telefono: cli.telefono, direccion: cli.direccion, localidad: cli.localidad },
    notas,
    cortinas: lista,
  }
}

type TrabajoConCliente = Prisma.TrabajoInstalacionGetPayload<{ include: { cliente: true } }>

function eventoTrabajo(t: TrabajoConCliente): IEventoEquipo {
  const { nombre, telefono, direccion, localidad } = t.cliente
  return {
    id: t.id,
    tipo: "TRABAJO",
    trabajo: t.tipo,
    comandaId: "",
    comandaNumero: 0,
    fecha: dia(t.fecha),
    horaInicio: t.horaInicio,
    horaFin: t.horaFin,
    estado: t.estado as IEventoEquipo["estado"],
    urgente: t.urgente,
    vuelta: false,
    cliente: { nombre, telefono, direccion, localidad },
    // El tipo va también acá: la versión anterior de la app solo muestra las notas
    notas: [`${t.tipo}: ${t.descripcion}`, t.notas].filter(Boolean).join("\n\n"),
    cortinas: [],
  }
}

export async function obtenerDatosEquipo(usuario: IUsuarioEquipo): Promise<IDatosEquipo> {
  const desde = new Date()
  desde.setDate(desde.getDate() - DIAS_HACIA_ATRAS)

  // Comandas en curso (sin instalar) y las instaladas hace poco
  const comandas = await prisma.comanda.findMany({
    where: {
      OR: [
        { estado: { not: "INSTALADO" } },
        { instalacion: { fecha: { gte: desde } } },
      ],
    },
    include: INCLUDE_COMANDA,
    orderBy: { numero: "desc" },
  })

  const trabajos = await prisma.trabajoInstalacion.findMany({
    where: {
      estado: { not: "CANCELADA" },
      OR: [{ estado: { not: "COMPLETADA" } }, { fecha: { gte: desde } }],
    },
    include: { cliente: true },
  })

  const eventosComandas = comandas
    .filter((c) => c.estado !== "INSTALADO" || (c.instalacion && c.instalacion.estado === "COMPLETADA"))
    .map(evento)
  const eventos = [...eventosComandas, ...trabajos.map(eventoTrabajo)]
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.horaInicio ?? "").localeCompare(b.horaInicio ?? ""))

  const resumen: IComandaResumenEquipo[] = comandas.map((c) => ({
    id: c.id,
    numero: c.numero,
    cliente: c.presupuesto.cliente.nombre,
    fechaEntrega: dia(fechaEntrega(c)),
    estado: c.estado,
    cortinas: cortinas(c).filter((x) => x.ancho > 0).reduce((s, x) => s + x.cantidad, 0),
  }))

  const produccion: IFichaProduccion[] = comandas
    .filter((c) => c.estado !== "INSTALADO")
    .map((c) => ({
      comandaId: c.id,
      comandaNumero: c.numero,
      cliente: c.presupuesto.cliente.nombre,
      fechaEntrega: dia(fechaEntrega(c)),
      urgente: Boolean(c.instalacion?.urgente && c.instalacion.estado !== "CANCELADA"),
      cortinas: cortinas(c),
    }))
    .sort((a, b) => Number(b.urgente) - Number(a.urgente) || (a.fechaEntrega ?? "").localeCompare(b.fechaEntrega ?? ""))

  // Producción solo la ve quien la puede marcar (Taller y Administración)
  return { usuario, eventos, comandas: resumen, produccion: usuario.puedeProduccion ? produccion : [] }
}
