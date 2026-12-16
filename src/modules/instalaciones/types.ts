// Módulo: Agenda & Instalación
// Tipos TypeScript de dominio

import type { EstadoInstalacion, Rol } from "@/types"

export type { EstadoInstalacion }

export interface IInstalador {
  id: string
  nombre: string
  email: string
  rol: Rol
  activo?: boolean
}

export interface IBloqueoAgenda {
  id: string
  usuarioId: string | null
  usuario?: IInstalador | null
  fecha: string // ISO string YYYY-MM-DD
  horaInicio: string // "10:00"
  horaFin: string // "12:00"
  motivo: string
  creadoEn?: string
}

export interface IItemComandaInstalacion {
  id: string
  descripcion: string
  ambiente: string | null
  ancho: number
  alto: number
  cantidad: number
  tipo: string
  caracteristicas?: Record<string, unknown> | null
  observaciones?: string | null
  completado: boolean
  /** La marcó el instalador como colocada (puede quedar una parte para otra visita) */
  instalado: boolean
}

export interface IClienteInstalacion {
  id: string
  nombre: string
  telefono: string | null
  direccion: string | null
  localidad: string | null
  email?: string | null
  notas?: string | null
}

export interface IComandaInstalacion {
  id: string
  numero: number
  estado: string
  notas?: string | null
  fechaEntrega?: string | null
  cliente: IClienteInstalacion
  items: IItemComandaInstalacion[]
}

export interface IInstalacion {
  id: string
  comandaId: string
  fecha: string // ISO date
  horaInicio: string | null
  horaFin: string | null
  estado: EstadoInstalacion
  notas: string | null
  materialesListos: boolean
  /** Color en el calendario: rojo (urgente / adelantada) o verde (normal) */
  urgente: boolean
  creadoEn: string
  actualizadoEn: string
  comanda: IComandaInstalacion
  instaladores: Array<{
    id: string
    usuarioId: string
    usuario: IInstalador
  }>
}

export interface IComandaPendienteAgenda {
  id: string
  numero: number
  estado: string
  notas: string | null
  /** Si volvió a gris: lo que ya estaba anotado en la instalación */
  notasInstalacion: string | null
  fechaEntrega: string | null
  cliente: {
    id: string
    nombre: string
    telefono: string | null
    direccion: string | null
    localidad: string | null
  }
  totalItems: number
  itemsListos: number
  items: Array<{
    id: string
    descripcion: string
    ambiente: string | null
    ancho: number
    alto: number
    cantidad: number
    instalado: boolean
  }>
}

/** Trabajo sin comanda asociado a un cliente (arreglo, tapizado, reinstalación…) */
export interface ITrabajoAgenda {
  id: string
  tipo: string
  descripcion: string
  fecha: string
  horaInicio: string | null
  horaFin: string | null
  estado: EstadoInstalacion
  urgente: boolean
  notas: string | null
  cliente: IClienteInstalacion
}

/** Registro de una cortina que hubo que rehacer */
export interface ICortinaRehecha {
  id: string
  comandaNumero: number
  clienteNombre: string
  descripcion: string
  motivo: string
  detalle: string | null
  registradoPor: string | null
  creadoEn: string
}

export interface FiltrosInstalaciones {
  fechaDesde?: string
  fechaHasta?: string
  instaladorId?: string
  estado?: EstadoInstalacion | "TODOS"
  busqueda?: string
}

export interface MetricasInstalaciones {
  totalMes: number
  hoy: number
  manana: number
  materialesPendientesManana: number
  completadasMes: number
  bloqueosSemana: number
}

// Formateador de fechas para vistas (el día se guarda a las 00:00 UTC)
export function formatearFechaAgenda(fechaStr: string | Date): string {
  const d = typeof fechaStr === "string" ? new Date(fechaStr) : fechaStr
  return d.toLocaleDateString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
}

export function formatearFechaCompleta(fechaStr: string | Date): string {
  const d = typeof fechaStr === "string" ? new Date(fechaStr) : fechaStr
  return d.toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}

export function formatearHorario(horaInicio?: string | null, horaFin?: string | null): string {
  if (!horaInicio && !horaFin) return "Horario a convenir"
  if (horaInicio && !horaFin) return `${horaInicio} hs`
  return `${horaInicio} a ${horaFin} hs`
}
