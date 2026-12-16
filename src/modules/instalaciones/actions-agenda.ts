"use server"

// Módulo: Agenda & Instalación
// Volver a tentativa (gris), cortinas a rehacer y trabajos sin comanda.

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import type { ActionResponse } from "@/types"
import { tienePermisoModuloInstalaciones } from "./lib/auth"
import { marcarTrabajoHecho } from "./lib/marcar-trabajo"
import { nombreMotivo } from "./lib/trabajos"
import {
  cambiarDiaTentativoSchema,
  trabajoSchema,
  volverATentativaSchema,
  type TrabajoInput,
  type VolverATentativaInput,
} from "./schemas"

function refrescarAgenda() {
  revalidatePath("/instalaciones")
  revalidatePath("/instalaciones/[id]", "page")
  revalidatePath("/instalaciones/taller")
  revalidatePath("/instalaciones/rehechas")
}

const hoyCorto = () =>
  new Date().toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  })

/**
 * Deja la colocación otra vez en gris: con día, sin horario y sin confirmar.
 * Si ya estaba instalada (entera o en parte) se indica qué cortinas faltan o hay que rehacer;
 * las demás siguen marcadas como colocadas. Cada cortina a rehacer queda registrada con su motivo.
 */
export async function volverATentativa(input: VolverATentativaInput): Promise<ActionResponse<{ id: string }>> {
  try {
    const auth = await tienePermisoModuloInstalaciones("agendar")
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }

    const val = volverATentativaSchema.safeParse(input)
    if (!val.success) return { success: false, error: val.error.issues[0].message }
    const { instalacionId, fecha, faltanIds, rehacer } = val.data

    const inst = await prisma.instalacion.findUnique({
      where: { id: instalacionId },
      include: {
        comanda: {
          include: {
            items: { select: { id: true, descripcion: true, ambiente: true, instalado: true } },
            presupuesto: { select: { cliente: { select: { id: true, nombre: true, estado: true } } } },
          },
        },
      },
    })
    if (!inst) return { success: false, error: "La instalación no existe." }
    if (inst.estado === "CANCELADA") return { success: false, error: "Esta instalación está cancelada." }

    const { comanda } = inst
    const cliente = comanda.presupuesto.cliente
    const items = new Map(comanda.items.map((i) => [i.id, i]))
    const pendientes = new Set([...faltanIds, ...rehacer.map((r) => r.itemId)])
    if ([...pendientes].some((id) => !items.has(id))) {
      return { success: false, error: "Una de las cortinas ya no está en la comanda. Actualizá la página." }
    }
    const quedaAlgo = comanda.items.some((i) => !i.instalado || pendientes.has(i.id))
    if (comanda.items.length > 0 && !quedaAlgo) {
      return { success: false, error: "Está todo colocado: marcá qué cortina falta terminar o hay que rehacer." }
    }

    const nombreCortina = (id: string) => {
      const i = items.get(id)!
      return `${i.ambiente ? `[${i.ambiente}] ` : ""}${i.descripcion}`
    }
    const anotaciones = rehacer.map(
      (r) =>
        `[Rehacer ${hoyCorto()}] ${nombreCortina(r.itemId)}: ${nombreMotivo(r.motivo).toLowerCase()}${r.detalle ? ` (${r.detalle})` : ""}`
    )

    await prisma.$transaction(async (tx) => {
      await tx.instalacion.update({
        where: { id: inst.id },
        data: {
          estado: "TENTATIVA",
          fecha: new Date(fecha),
          horaInicio: null,
          horaFin: null,
          urgente: false,
          materialesListos: false,
          notas: [inst.notas, ...anotaciones].filter(Boolean).join("\n\n") || null,
        },
      })
      if (pendientes.size > 0) {
        await tx.itemComanda.updateMany({
          where: { id: { in: [...pendientes] }, comandaId: comanda.id },
          data: { instalado: false, instaladoEn: null },
        })
      }
      if (comanda.estado === "INSTALADO") {
        await tx.comanda.update({ where: { id: comanda.id }, data: { estado: "LISTO_PARA_INSTALAR" } })
      }
      if (cliente.estado === "INSTALADO") {
        await tx.cliente.update({ where: { id: cliente.id }, data: { estado: "EN_PRODUCCION" } })
      }
      if (rehacer.length > 0) {
        await tx.cortinaRehecha.createMany({
          data: rehacer.map((r) => ({
            comandaId: comanda.id,
            comandaNumero: comanda.numero,
            itemComandaId: r.itemId,
            clienteNombre: cliente.nombre,
            descripcion: nombreCortina(r.itemId),
            motivo: r.motivo,
            detalle: r.detalle || null,
            registradoPor: auth.nombreUsuario ?? null,
          })),
        })
      }
    })

    refrescarAgenda()
    revalidatePath("/comandas")
    revalidatePath("/clientes")
    return { success: true, data: { id: inst.id } }
  } catch (error) {
    console.error("Error al volver a tentativa:", error)
    return { success: false, error: "No se pudo volver a tentativa. Probá de nuevo." }
  }
}

/** Mueve de día una comanda que está en gris, sin agendarla. */
export async function cambiarDiaTentativo(input: { comandaId: string; fecha: string }): Promise<ActionResponse<void>> {
  try {
    const auth = await tienePermisoModuloInstalaciones("agendar")
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }

    const val = cambiarDiaTentativoSchema.safeParse(input)
    if (!val.success) return { success: false, error: val.error.issues[0].message }
    const { comandaId } = val.data
    const fecha = new Date(val.data.fecha)

    const comanda = await prisma.comanda.findUnique({
      where: { id: comandaId },
      select: { instalacion: { select: { id: true, estado: true } } },
    })
    if (!comanda) return { success: false, error: "La comanda no existe." }
    const inst = comanda.instalacion
    if (inst?.estado === "TENTATIVA") {
      await prisma.instalacion.update({ where: { id: inst.id }, data: { fecha } })
    } else if (!inst || inst.estado === "CANCELADA") {
      await prisma.comanda.update({ where: { id: comandaId }, data: { fechaEntrega: fecha } })
    } else {
      return { success: false, error: "Esta comanda ya está agendada: usá \"Volver a gris\" desde el calendario." }
    }

    refrescarAgenda()
    revalidatePath("/comandas")
    return { success: true, data: undefined }
  } catch (error) {
    console.error("Error al cambiar el día tentativo:", error)
    return { success: false, error: "No se pudo cambiar el día. Probá de nuevo." }
  }
}

/** Borra un registro de cortina rehecha cargado por error (no toca la instalación). */
export async function eliminarCortinaRehecha(id: string): Promise<ActionResponse<void>> {
  try {
    const auth = await tienePermisoModuloInstalaciones("agendar")
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    await prisma.cortinaRehecha.deleteMany({ where: { id } })
    revalidatePath("/instalaciones/rehechas")
    return { success: true, data: undefined }
  } catch (error) {
    console.error("Error al borrar el registro:", error)
    return { success: false, error: "No se pudo borrar el registro." }
  }
}

/** Crea o modifica un trabajo sin comanda. En gris (tentativa) va sin horario. */
export async function guardarTrabajo(input: TrabajoInput): Promise<ActionResponse<{ id: string }>> {
  try {
    const auth = await tienePermisoModuloInstalaciones("agendar")
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }

    const val = trabajoSchema.safeParse(input)
    if (!val.success) return { success: false, error: val.error.issues[0].message }
    const { id, clienteId, tipo, descripcion, fecha, horaInicio, horaFin, color } = val.data

    const cliente = await prisma.cliente.findUnique({ where: { id: clienteId }, select: { id: true } })
    if (!cliente) return { success: false, error: "El cliente elegido ya no existe." }

    const tentativa = color === "gris"
    const data = {
      clienteId,
      tipo,
      descripcion,
      fecha: new Date(fecha),
      horaInicio: tentativa ? null : horaInicio || null,
      horaFin: tentativa ? null : horaFin || null,
      estado: tentativa ? ("TENTATIVA" as const) : ("PROGRAMADA" as const),
      urgente: color === "rojo",
    }
    const trabajo = id
      ? await prisma.trabajoInstalacion.update({ where: { id }, data, select: { id: true } })
      : await prisma.trabajoInstalacion.create({ data, select: { id: true } })

    refrescarAgenda()
    return { success: true, data: trabajo }
  } catch (error) {
    console.error("Error al guardar el trabajo:", error)
    return { success: false, error: "No se pudo guardar el trabajo. Probá de nuevo." }
  }
}

export async function completarTrabajo(id: string): Promise<ActionResponse<void>> {
  try {
    const auth = await tienePermisoModuloInstalaciones("completar")
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    const res = await marcarTrabajoHecho(id)
    if (!res.ok) return { success: false, error: res.error }
    refrescarAgenda()
    return { success: true, data: undefined }
  } catch (error) {
    console.error("Error al completar el trabajo:", error)
    return { success: false, error: "No se pudo marcar como hecho. Probá de nuevo." }
  }
}

/** Saca el trabajo de la agenda (queda guardado como cancelado). */
export async function cancelarTrabajo(id: string): Promise<ActionResponse<void>> {
  try {
    const auth = await tienePermisoModuloInstalaciones("agendar")
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    await prisma.trabajoInstalacion.update({ where: { id }, data: { estado: "CANCELADA" } })
    refrescarAgenda()
    return { success: true, data: undefined }
  } catch (error) {
    console.error("Error al cancelar el trabajo:", error)
    return { success: false, error: "No se pudo quitar el trabajo. Probá de nuevo." }
  }
}
