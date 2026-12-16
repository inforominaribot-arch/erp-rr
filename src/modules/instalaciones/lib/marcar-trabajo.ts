// Módulo: Agenda & Instalación
// Marca como hecho un trabajo sin comanda (desde el celular o el ERP). No cambia el estado del cliente.
// Sin control de permisos: lo hace quien llama.

import { prisma } from "@/lib/prisma"

const fechaCorta = (d: Date) =>
  d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })

export async function marcarTrabajoHecho(
  trabajoId: string,
  comentario?: string | null,
  opciones: { avisar?: boolean } = {}
): Promise<{ ok: true } | { ok: false; error: string }> {
  const trabajo = await prisma.trabajoInstalacion.findUnique({
    where: { id: trabajoId },
    include: { cliente: { select: { id: true, nombre: true } } },
  })
  if (!trabajo || trabajo.estado === "CANCELADA") return { ok: false, error: "Este trabajo ya no está en la agenda." }
  if (trabajo.estado === "COMPLETADA") return { ok: false, error: "Este trabajo ya estaba marcado como hecho." }

  const registro = `[Hecho ${fechaCorta(new Date())}]${comentario?.trim() ? ` ${comentario.trim()}` : ""}`
  await prisma.$transaction(async (tx) => {
    await tx.trabajoInstalacion.update({
      where: { id: trabajo.id },
      data: { estado: "COMPLETADA", notas: trabajo.notas ? `${trabajo.notas}\n\n${registro}` : registro },
    })
    if (opciones.avisar) {
      await tx.notificacionTablet.create({
        data: {
          tipo: "INSTALACION_COMPLETA",
          mensaje: `${trabajo.cliente.nombre}: ${trabajo.tipo.toLowerCase()} terminado`,
          clienteId: trabajo.cliente.id,
        },
      })
    }
  })
  return { ok: true }
}
