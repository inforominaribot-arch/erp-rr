// Datos inventados para ver la app en desarrollo (?demo) sin conectarse al ERP ni tocar la base.

import type { IComandaDetalle, IItemComanda } from "@/modules/comandas/types"
import type { ICaracteristicasItem } from "@/modules/mediciones/types"
import { permisosDeRol, type ICortinaEquipo, type IDatosEquipo, type IEventoEquipo, type RolEquipo } from "@/modules/equipo/types"

const diaRel = (dias: number) => {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  const dd = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`
}

const c = (
  id: string,
  descripcion: string,
  ambiente: string,
  ancho: number,
  alto: number,
  cantidad: number,
  tipo: "FABRICAR" | "PEDIR_PROVEEDOR",
  listo: boolean,
  instalado = false,
  marca: string | null = null
): ICortinaEquipo => ({ id, descripcion, ambiente, ancho, alto, cantidad, tipo, marca, listo, instalado })

const eventos: IEventoEquipo[] = [
  {
    id: "t-lopez", tipo: "TRABAJO", trabajo: "Arreglo", comandaId: "", comandaNumero: 0, fecha: diaRel(1),
    horaInicio: "14:00", horaFin: null, estado: "PROGRAMADA", urgente: false, vuelta: false,
    cliente: { nombre: "Marta López", telefono: "11 5555-0707", direccion: "San Martín 950", localidad: "San Miguel" },
    notas: "Arreglo: cambiar la cadena del roller del living.",
    cortinas: [],
  },
  {
    id: "i-perez", tipo: "INSTALACION", trabajo: null, comandaId: "c-perez", comandaNumero: 139, fecha: diaRel(0),
    horaInicio: "10:00", horaFin: "13:00", estado: "PROGRAMADA", urgente: true, vuelta: false,
    cliente: { nombre: "Laura Pérez", telefono: "11 5555-0202", direccion: "Calle Las Rosas 455", localidad: "Pilar" },
    notas: "Se muda en unos días: la pidió adelantada.",
    cortinas: [
      c("p1", "Tradicional Gaza", "Comedor", 3.1, 2.5, 2, "FABRICAR", true),
      c("p2", "Roller Sunscreen", "Comedor", 1.5, 2.2, 2, "PEDIR_PROVEEDOR", true, false, "MG"),
      c("p3", "Roller Black Out", "Cuarto chico", 1.0, 1.6, 1, "PEDIR_PROVEEDOR", true, false, "MG"),
    ],
  },
  {
    id: "i-gomez", tipo: "INSTALACION", trabajo: null, comandaId: "c-gomez", comandaNumero: 142, fecha: diaRel(3),
    horaInicio: "09:00", horaFin: "12:00", estado: "PROGRAMADA", urgente: false, vuelta: false,
    cliente: { nombre: "Familia Gómez", telefono: "11 5555-0101", direccion: "Av. Los Álamos 1234", localidad: "Bella Vista" },
    notas: "Portero: llamar antes de subir. Piso 3.",
    cortinas: [
      c("g1", "Tradicional Gaza + Black Out", "Living", 2.4, 2.6, 2, "FABRICAR", true),
      c("g2", "Roller Black Out", "Dormitorio", 1.6, 2.1, 1, "PEDIR_PROVEEDOR", true, false, "RS"),
      c("g3", "Roller Screen 5%", "Dormitorio", 1.2, 2.1, 1, "PEDIR_PROVEEDOR", true, false, "RS"),
    ],
  },
  {
    id: "i-benitez", tipo: "INSTALACION", trabajo: null, comandaId: "c-benitez", comandaNumero: 136, fecha: diaRel(5),
    horaInicio: "15:00", horaFin: "16:00", estado: "PROGRAMADA", urgente: false, vuelta: true,
    cliente: { nombre: "Carla Benítez", telefono: "11 5555-0505", direccion: "Belgrano 2100", localidad: "San Isidro" },
    notas: "Vuelta: falta el roller del baño.",
    cortinas: [
      c("b1", "Tradicional Gaza", "Living", 3.5, 2.6, 2, "FABRICAR", true, true),
      c("b2", "Roller PVC", "Baño", 0.8, 1.2, 1, "PEDIR_PROVEEDOR", true, false, "MG"),
    ],
  },
  {
    id: "c-martinez", tipo: "TENTATIVA", trabajo: null, comandaId: "c-martinez", comandaNumero: 145, fecha: diaRel(7),
    horaInicio: null, horaFin: null, estado: "TENTATIVA", urgente: false, vuelta: false,
    cliente: { nombre: "Estudio Martínez", telefono: "11 5555-0303", direccion: "Paraná 880, of. 4", localidad: "Martínez" },
    notas: null,
    cortinas: [
      c("m1", "Tradicional Black Out", "Recepción", 2.0, 2.4, 2, "FABRICAR", true),
      c("m2", "Tradicional Gaza", "Recepción", 2.0, 2.4, 2, "FABRICAR", false),
      c("m3", "Roller Screen 5%", "Sala de reuniones", 2.8, 2.3, 3, "PEDIR_PROVEEDOR", false, false, "RS"),
    ],
  },
  {
    id: "c-rossi", tipo: "TENTATIVA", trabajo: null, comandaId: "c-rossi", comandaNumero: 147, fecha: diaRel(12),
    horaInicio: null, horaFin: null, estado: "TENTATIVA", urgente: false, vuelta: false,
    cliente: { nombre: "Familia Rossi", telefono: "11 5555-0404", direccion: "Los Ceibos 77", localidad: "Tigre" },
    notas: null,
    cortinas: [
      c("r1", "Roller Doble (Día y Noche)", "Living", 2.2, 2.4, 1, "PEDIR_PROVEEDOR", false, false, "RS"),
      c("r2", "Tradicional Gaza + Black Out", "Dormitorio", 1.8, 2.5, 2, "FABRICAR", false),
      c("r3", "Tapizado de almohadones", "Varios", 0, 0, 4, "FABRICAR", false),
    ],
  },
  {
    id: "i-sanchez", tipo: "INSTALACION", trabajo: null, comandaId: "c-sanchez", comandaNumero: 131, fecha: diaRel(-6),
    horaInicio: "09:00", horaFin: "11:00", estado: "COMPLETADA", urgente: false, vuelta: false,
    cliente: { nombre: "Hugo Sánchez", telefono: "11 5555-0606", direccion: "Rivadavia 300", localidad: "Olivos" },
    notas: null,
    cortinas: [c("s1", "Roller Black Out", "Living", 2.0, 2.2, 2, "PEDIR_PROVEEDOR", true, true, "RS")],
  },
]

export function datos(rol: RolEquipo): IDatosEquipo {
  const usuario = permisosDeRol("Usuario de prueba", rol)
  const enCurso = eventos.filter((e) => e.comandaId && e.estado !== "COMPLETADA")
  return structuredClone({
    usuario,
    eventos,
    comandas: eventos.filter((e) => e.comandaId).map((e) => ({
      id: e.comandaId,
      numero: e.comandaNumero,
      cliente: e.cliente.nombre,
      fechaEntrega: e.fecha,
      estado: e.estado === "COMPLETADA" ? "INSTALADO" : e.cortinas.every((x) => x.listo) ? "LISTO_PARA_INSTALAR" : "EN_PRODUCCION",
      cortinas: e.cortinas.filter((x) => x.ancho > 0).reduce((s, x) => s + x.cantidad, 0),
    })),
    produccion: usuario.puedeProduccion
      ? enCurso.map((e) => ({
          comandaId: e.comandaId,
          comandaNumero: e.comandaNumero,
          cliente: e.cliente.nombre,
          fechaEntrega: e.fecha,
          urgente: e.urgente,
          cortinas: e.cortinas,
        }))
      : [],
  })
}

export async function marcarProduccion(itemId: string, listo: boolean) {
  const ev = eventos.find((e) => e.cortinas.some((x) => x.id === itemId))
  ev?.cortinas.forEach((x) => {
    if (x.id === itemId) x.listo = listo
  })
  return { comandaLista: Boolean(ev?.cortinas.every((x) => x.listo)) }
}

export async function marcarInstalacion(instalacionId: string, itemIds: string[]) {
  const ev = eventos.find((e) => e.id === instalacionId)
  if (!ev) throw new Error("No existe")
  ev.cortinas.forEach((x) => {
    if (itemIds.includes(x.id)) x.instalado = true
  })
  const faltan = ev.cortinas.filter((x) => !x.instalado).length
  ev.estado = faltan ? "PARCIAL" : "COMPLETADA"
  return { estado: ev.estado as "PARCIAL" | "COMPLETADA", faltan }
}

export async function marcarTrabajo(trabajoId: string) {
  const ev = eventos.find((e) => e.id === trabajoId)
  if (!ev) throw new Error("No existe")
  ev.estado = "COMPLETADA"
}

/** Comanda de trabajo armada con las cortinas de prueba (para ver el formato del ERP) */
export async function comanda(id: string): Promise<IComandaDetalle> {
  const ev = eventos.find((e) => e.comandaId === id) ?? eventos[0]
  const items: IItemComanda[] = ev.cortinas.map((x) => {
    const capas = x.descripcion.toLowerCase()
    const caracteristicas = (
      x.ancho > 0
        ? capas.includes("roller")
          ? { tipo: "Roller", bo: { activa: true, ancho: x.ancho, alto: x.alto }, formatoBO: "Roller", marca: x.marca }
          : {
              tipo: "Tradicional",
              sistema: "Riel",
              gaza: capas.includes("gaza") ? { activa: true, ancho: x.ancho, alto: x.alto, panos: 2 } : undefined,
              bo: capas.includes("black") ? { activa: true, ancho: x.ancho, alto: x.alto, tramos: 2 } : undefined,
            }
        : null
    ) as unknown as ICaracteristicasItem | null
    return {
      id: x.id, comandaId: id, productoId: null, descripcion: x.descripcion, ambiente: x.ambiente,
      ancho: x.ancho, alto: x.alto, cantidad: x.ancho > 0 ? 1 : x.cantidad, tipo: x.tipo, caracteristicas,
      observaciones: null, completado: x.listo, avisoMedida: null, pedidos: [], creadoEn: new Date(),
    }
  })
  return {
    id, presupuestoId: "pre", numero: ev.comandaNumero, estado: "EN_PRODUCCION", notas: ev.notas,
    fechaEntrega: new Date(ev.fecha), creadoEn: new Date(), actualizadoEn: new Date(),
    presupuesto: {
      id: "pre", numero: 300 + ev.comandaNumero, estado: "ACEPTADO_TOTAL", total: 0, validezDias: 15,
      cliente: {
        id: "cli", nombre: ev.cliente.nombre, telefono: ev.cliente.telefono, email: null,
        direccion: ev.cliente.direccion, localidad: ev.cliente.localidad, notas: null, estado: "EN_PRODUCCION",
      },
    },
    items,
  } as IComandaDetalle
}
