// Módulo: App del equipo (celular de Taller e Instalación)
// Tipos que comparten la API /api/equipo/* y la app. Sin imports de servidor: la app los usa tal cual.

export type RolEquipo = "ADMIN_GENERAL" | "ADMINISTRACION" | "TALLER" | "INSTALACION"

export interface IUsuarioEquipo {
  nombre: string
  rol: RolEquipo
  /** Puede marcar "listo" / "llegó" en Producción */
  puedeProduccion: boolean
  /** Puede marcar las cortinas instaladas */
  puedeInstalar: boolean
}

/** Qué puede marcar cada rol (Administración puede todo) */
export function permisosDeRol(nombre: string, rol: RolEquipo): IUsuarioEquipo {
  const admin = rol === "ADMIN_GENERAL" || rol === "ADMINISTRACION"
  return {
    nombre,
    rol,
    puedeProduccion: admin || rol === "TALLER",
    puedeInstalar: admin || rol === "INSTALACION",
  }
}

export interface ICortinaEquipo {
  id: string
  descripcion: string
  ambiente: string | null
  ancho: number
  alto: number
  /** Cortinas reales (paños / tramos), no aberturas */
  cantidad: number
  tipo: "FABRICAR" | "PEDIR_PROVEEDOR"
  /** Marca del proveedor (si es de proveedor) */
  marca: string | null
  /** Taller: lista (se fabrica) o llegó (proveedor) */
  listo: boolean
  instalado: boolean
}

export interface IClienteEquipo {
  nombre: string
  telefono: string | null
  direccion: string | null
  localidad: string | null
}

/**
 * Un trabajo en el calendario:
 *  - INSTALACION: agendada por Administración (verde normal / rojo urgente)
 *  - TENTATIVA: comanda sin agendar, o que volvió a gris
 *  - TRABAJO: sin comanda (arreglo, tapizado, reinstalación…); también puede estar tentativo
 */
export interface IEventoEquipo {
  /** id de la instalación (de la comanda si es tentativa, del trabajo si no tiene comanda) */
  id: string
  tipo: "INSTALACION" | "TENTATIVA" | "TRABAJO"
  /** Qué trabajo es ("Arreglo", "Tapizado"…), si no tiene comanda */
  trabajo: string | null
  /** Vacío si es un trabajo sin comanda */
  comandaId: string
  comandaNumero: number
  /** "AAAA-MM-DD" */
  fecha: string
  horaInicio: string | null
  horaFin: string | null
  estado: "PROGRAMADA" | "PARCIAL" | "COMPLETADA" | "TENTATIVA"
  urgente: boolean
  /** Vuelta por lo que faltó en una visita anterior */
  vuelta: boolean
  cliente: IClienteEquipo
  /** Notas de la instalación (acceso a obra) y de la comanda */
  notas: string | null
  cortinas: ICortinaEquipo[]
}

export interface IComandaResumenEquipo {
  id: string
  numero: number
  cliente: string
  fechaEntrega: string | null
  estado: string
  cortinas: number
}

/** Ficha de Producción: un cliente (comanda) con todas sus cortinas */
export interface IFichaProduccion {
  comandaId: string
  comandaNumero: number
  cliente: string
  fechaEntrega: string | null
  urgente: boolean
  cortinas: ICortinaEquipo[]
}

export interface IDatosEquipo {
  usuario: IUsuarioEquipo
  eventos: IEventoEquipo[]
  comandas: IComandaResumenEquipo[]
  produccion: IFichaProduccion[]
}

export type RespuestaApi<T> = ({ success: true } & T) | { success: false; error: string }
