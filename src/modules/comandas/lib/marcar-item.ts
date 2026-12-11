// Módulo: Comandas & Producción
// Marcar una cortina de la comanda como lista (se fabrica) o llegada (de proveedor).
// Lo usan Producción del ERP y la app del celular del taller. Sin control de permisos: lo hace quien llama.

import type { EstadoComanda } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { asegurarPedidosItems, recalcularEstadoComanda } from "./pedidos-proveedor"

export interface ResultadoMarcarItem {
  id: string
  comandaId: string
  completado: boolean
  comandaEstado: EstadoComanda
}

/** Si no se pasa el valor, alterna. Devuelve null si el ítem no existe. */
export async function marcarItemComanda(itemId: string, valor?: boolean): Promise<ResultadoMarcarItem | null> {
  const item = await prisma.itemComanda.findUnique({
    where: { id: itemId },
    select: { id: true, tipo: true, completado: true, comandaId: true, comanda: { select: { estado: true } } },
  })
  if (!item) return null

  const nuevoCompletado = valor !== undefined ? valor : !item.completado

  return prisma.$transaction(async (tx) => {
    if (item.tipo === "PEDIR_PROVEEDOR") {
      // En cortinas de proveedor "listo" = todas sus capas recibidas
      await asegurarPedidosItems(tx, [itemId])
      await tx.pedidoProveedorItem.updateMany({
        where: { itemComandaId: itemId },
        data: nuevoCompletado
          ? { estado: "PEDIDO_RECIBIDO", fechaRecibido: new Date() }
          : { estado: "PEDIDO_REALIZADO", fechaRecibido: null },
      })
    }
    await tx.itemComanda.update({ where: { id: itemId }, data: { completado: nuevoCompletado } })

    const comandaEstado = (await recalcularEstadoComanda(tx, item.comandaId)) ?? item.comanda.estado
    return { id: itemId, comandaId: item.comandaId, completado: nuevoCompletado, comandaEstado }
  })
}
