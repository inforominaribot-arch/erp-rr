// Módulo: Agenda & Instalación
// El instalador marca desde el celular qué cortinas quedaron colocadas.
// Todas → instalación completa (cierra comanda y cliente, igual que "Completar" del ERP).
// Algunas → instalación PARCIAL: Administración agenda la vuelta por las que faltan.
// Sin control de permisos: lo hace quien llama.

import { prisma } from "@/lib/prisma"

export interface MarcarInstalacionInput {
  instalacionId: string
  /** Cortinas (ítems de la comanda) que se colocaron en esta visita */
  itemIds: string[]
  comentario?: string | null
}

export type ResultadoMarcarInstalacion =
  | { ok: true; estado: "PARCIAL" | "COMPLETADA"; faltan: number }
  | { ok: false; error: string }

const fechaCorta = (d: Date) =>
  d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })

export async function marcarCortinasInstaladas(input: MarcarInstalacionInput): Promise<ResultadoMarcarInstalacion> {
  const instalacion = await prisma.instalacion.findUnique({
    where: { id: input.instalacionId },
    include: {
      comanda: {
        include: {
          items: { select: { id: true, instalado: true } },
          presupuesto: { select: { cliente: { select: { id: true, nombre: true } } } },
        },
      },
    },
  })
  if (!instalacion) return { ok: false, error: "La instalación no existe." }
  if (instalacion.estado === "CANCELADA") return { ok: false, error: "La instalación fue cancelada." }
  if (instalacion.estado === "TENTATIVA") return { ok: false, error: "Todavía no está agendada: avisale a Administración." }
  if (instalacion.estado === "COMPLETADA") return { ok: false, error: "Esta instalación ya está completa." }

  const idsComanda = new Set(instalacion.comanda.items.map((i) => i.id))
  const nuevos = [...new Set(input.itemIds)].filter((id) => idsComanda.has(id))
  if (nuevos.length === 0) return { ok: false, error: "Marcá al menos una cortina." }

  const ahora = new Date()
  const yaInstalados = new Set(instalacion.comanda.items.filter((i) => i.instalado).map((i) => i.id))
  nuevos.forEach((id) => yaInstalados.add(id))
  const faltan = instalacion.comanda.items.length - yaInstalados.size
  const completa = faltan === 0
  const cliente = instalacion.comanda.presupuesto.cliente

  const comentario = input.comentario?.trim()
  const registro = `[Instalación ${fechaCorta(ahora)} · ${completa ? "completa" : `parcial, faltan ${faltan}`}]${comentario ? ` ${comentario}` : ""}`
  const notas = instalacion.notas ? `${instalacion.notas}\n\n${registro}` : registro

  await prisma.$transaction(async (tx) => {
    await tx.itemComanda.updateMany({
      where: { id: { in: nuevos }, instalado: false },
      data: { instalado: true, instaladoEn: ahora },
    })
    await tx.instalacion.update({
      where: { id: instalacion.id },
      data: { estado: completa ? "COMPLETADA" : "PARCIAL", notas },
    })
    if (completa) {
      await tx.comanda.update({ where: { id: instalacion.comandaId }, data: { estado: "INSTALADO" } })
      await tx.cliente.update({ where: { id: cliente.id }, data: { estado: "INSTALADO" } })
    }
    await tx.notificacionTablet.create({
      data: {
        tipo: completa ? "INSTALACION_COMPLETA" : "INSTALACION_PARCIAL",
        mensaje: completa
          ? `${cliente.nombre}: instalación completa`
          : `${cliente.nombre}: instalado en parte, faltan ${faltan} para agendar la vuelta`,
        clienteId: cliente.id,
      },
    })
  })

  return { ok: true, estado: completa ? "COMPLETADA" : "PARCIAL", faltan }
}
