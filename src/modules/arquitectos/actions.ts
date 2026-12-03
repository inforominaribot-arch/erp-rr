"use server"

// Módulo: Arquitectos
// Alta, edición y baja de arquitectos desde el ERP. Al borrar uno, sus clientes quedan sin ese arquitecto.

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { tienePermisoModuloClientes } from "@/lib/auth"
import type { ActionResponse } from "@/types"
import { z } from "zod"
import { arquitectoSchema, datosArquitecto, type ArquitectoInput } from "./schemas"

const revalidar = (id?: string) => {
  revalidatePath("/arquitectos")
  revalidatePath("/clientes")
  if (id) revalidatePath(`/arquitectos/${id}`)
}

export async function crearArquitecto(input: ArquitectoInput): Promise<ActionResponse<{ id: string; nombre: string }>> {
  try {
    const auth = await tienePermisoModuloClientes()
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    const v = arquitectoSchema.safeParse(input)
    if (!v.success) return { success: false, error: v.error.issues.map((e) => e.message).join(", ") }

    const creado = await prisma.arquitecto.create({ data: datosArquitecto(v.data), select: { id: true, nombre: true } })
    revalidar(creado.id)
    return { success: true, data: creado }
  } catch (error) {
    console.error("Error al crear el arquitecto:", error)
    return { success: false, error: "No se pudo crear el arquitecto." }
  }
}

export async function actualizarArquitecto(id: string, input: ArquitectoInput): Promise<ActionResponse<void>> {
  try {
    const auth = await tienePermisoModuloClientes()
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    const v = arquitectoSchema.safeParse(input)
    if (!v.success) return { success: false, error: v.error.issues.map((e) => e.message).join(", ") }

    const existe = await prisma.arquitecto.findUnique({ where: { id }, select: { id: true } })
    if (!existe) return { success: false, error: "El arquitecto no existe." }
    await prisma.arquitecto.update({ where: { id }, data: datosArquitecto(v.data) })
    revalidar(id)
    return { success: true, data: undefined }
  } catch (error) {
    console.error("Error al actualizar el arquitecto:", error)
    return { success: false, error: "No se pudo guardar el arquitecto." }
  }
}

/** Borra el arquitecto. Sus clientes no se borran: quedan sin ese arquitecto. */
export async function eliminarArquitecto(id: string): Promise<ActionResponse<{ clientesDesvinculados: number }>> {
  try {
    const auth = await tienePermisoModuloClientes()
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    const existe = await prisma.arquitecto.findUnique({
      where: { id },
      select: { id: true, _count: { select: { clientes: true } } },
    })
    if (!existe) return { success: false, error: "El arquitecto no existe." }
    await prisma.arquitecto.delete({ where: { id } })
    revalidar()
    return { success: true, data: { clientesDesvinculados: existe._count.clientes } }
  } catch (error) {
    console.error("Error al eliminar el arquitecto:", error)
    return { success: false, error: "No se pudo eliminar el arquitecto." }
  }
}

const clienteIdsSchema = z.array(z.string().uuid("Cliente inválido")).min(1, "Elegí al menos un cliente").max(1000)

/**
 * Agrega clientes al arquitecto. Si un cliente tenía otro arquitecto, se cambia a este
 * (la confirmación del cambio se pide en pantalla antes de llegar acá).
 */
export async function asignarClientesArquitecto(
  arquitectoId: string,
  clienteIds: string[]
): Promise<ActionResponse<{ agregados: number; cambiados: number }>> {
  try {
    const auth = await tienePermisoModuloClientes()
    if (!auth.permitido) return { success: false, error: auth.error || "No autorizado" }
    const v = clienteIdsSchema.safeParse([...new Set(clienteIds)])
    if (!v.success) return { success: false, error: v.error.issues.map((e) => e.message).join(", ") }

    const arquitecto = await prisma.arquitecto.findUnique({ where: { id: arquitectoId }, select: { id: true } })
    if (!arquitecto) return { success: false, error: "El arquitecto no existe." }

    const clientes = await prisma.cliente.findMany({
      where: { id: { in: v.data } },
      select: { id: true, arquitectos: { select: { id: true } } },
    })
    if (clientes.length !== v.data.length) return { success: false, error: "Algún cliente ya no existe. Recargá la página." }

    const cambiados = clientes.filter((c) => c.arquitectos.some((a) => a.id !== arquitectoId)).length
    await prisma.$transaction(
      clientes.map((c) =>
        prisma.cliente.update({ where: { id: c.id }, data: { arquitectos: { set: [{ id: arquitectoId }] } } })
      )
    )
    revalidar(arquitectoId)
    for (const c of clientes) {
      for (const a of c.arquitectos) if (a.id !== arquitectoId) revalidatePath(`/arquitectos/${a.id}`)
    }
    return { success: true, data: { agregados: clientes.length, cambiados } }
  } catch (error) {
    console.error("Error al asignar clientes al arquitecto:", error)
    return { success: false, error: "No se pudieron agregar los clientes." }
  }
}
