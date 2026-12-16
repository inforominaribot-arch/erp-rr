// Módulo: Presupuestos
// Descuento de telas del stock al aceptar un presupuesto (y devolución si deja de estar aceptado).
// Los movimientos quedan con referencia PRESUPUESTO: de ahí sale cuánto descontó cada uno, así
// volver a aceptarlo con otras cortinas solo mueve la diferencia y nunca descuenta dos veces.

import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { cruzarConStock, telasDePresupuesto, type InformeTelas, type ItemConTela } from "./telas-presupuesto"

type Tx = Prisma.TransactionClient

export const REFERENCIA_PRESUPUESTO = "PRESUPUESTO"

export interface DescuentoTela {
  productoId: string
  metros: number
}

/** Insumos que también se miden por metro y no son tela */
const NO_ES_TELA = /^\s*(riel|barral|caño|z[oó]calo|cadena|perfil|tapa|cinta|cord[oó]n|soga)/i

const r2 = (n: number) => Math.round(n * 100) / 100
const estaAceptado = (estado: string) => estado === "ACEPTADO_TOTAL" || estado === "ACEPTADO_PARCIAL"

async function movimientosPrevios(tx: Tx, presupuestoId: string) {
  const movs = await tx.movimientoStock.findMany({
    where: { referenciaTipo: REFERENCIA_PRESUPUESTO, referenciaId: presupuestoId },
    select: { productoId: true, tipo: true, cantidad: true },
  })
  const neto = new Map<string, number>()
  for (const m of movs) {
    const signo = m.tipo === "EGRESO" ? 1 : -1
    neto.set(m.productoId, r2((neto.get(m.productoId) ?? 0) + signo * Number(m.cantidad)))
  }
  return { neto, hubo: movs.length > 0 }
}

export async function informeTelas(
  presupuesto: { id: string; estado: string },
  items: ItemConTela[],
  tx: Tx = prisma
): Promise<InformeTelas> {
  const [productosDb, previos] = await Promise.all([
    tx.producto.findMany({
      where: { activo: true, unidadMedida: "metro" },
      select: { id: true, nombre: true, telaClave: true, telaColor: true, stockActual: true },
      orderBy: { nombre: "asc" },
    }),
    movimientosPrevios(tx, presupuesto.id),
  ])
  const productos = productosDb
    .filter((p) => p.telaClave || !NO_ES_TELA.test(p.nombre))
    .map((p) => ({ ...p, stockActual: Number(p.stockActual) }))
  return {
    telas: cruzarConStock(telasDePresupuesto(items), productos),
    productos,
    yaDescontado: Object.fromEntries([...previos.neto].filter(([, m]) => m > 0)),
    aceptadoSinDescontar: estaAceptado(presupuesto.estado) && !previos.hubo,
  }
}

/** Lo que se descuenta solo, sin que nadie lo revise: las telas que coinciden en tela y color. */
export function descuentosAutomaticos(informe: InformeTelas): DescuentoTela[] {
  if (informe.aceptadoSinDescontar) return []
  return informe.telas.flatMap((t) => (t.productoId ? [{ productoId: t.productoId, metros: t.metros }] : []))
}

/**
 * Descuentos que corresponden después de editar un presupuesto que ya estaba aceptado: se corre solo la
 * diferencia de las telas que coinciden, sin tocar lo que se había elegido a mano al aceptarlo.
 */
export function descuentosTrasEditar(antes: InformeTelas, despues: InformeTelas): DescuentoTela[] {
  const metros = new Map(Object.entries(antes.yaDescontado))
  const sumar = (informe: InformeTelas, signo: number) => {
    for (const t of informe.telas) {
      if (t.productoId) metros.set(t.productoId, (metros.get(t.productoId) ?? 0) + signo * t.metros)
    }
  }
  sumar(antes, -1)
  sumar(despues, 1)
  return [...metros].filter(([, m]) => r2(m) > 0).map(([productoId, m]) => ({ productoId, metros: r2(m) }))
}

/**
 * Deja descontado del stock exactamente lo indicado (vacío = devuelve todo).
 * El stock puede quedar en negativo: es lo que falta comprar.
 * Tiene que correr después de actualizar el presupuesto en la misma transacción (esa fila queda bloqueada
 * y dos aceptaciones a la vez no se pisan).
 */
export async function sincronizarDescuentoTelas(
  tx: Tx,
  presupuesto: { id: string; numero: number; clienteNombre: string },
  descuentos: DescuentoTela[]
): Promise<void> {
  const { neto } = await movimientosPrevios(tx, presupuesto.id)
  const pedido = new Map<string, number>()
  for (const d of descuentos) pedido.set(d.productoId, r2((pedido.get(d.productoId) ?? 0) + d.metros))

  // Siempre en el mismo orden: dos transacciones nunca se traban entre sí
  const ids = [...new Set([...neto.keys(), ...pedido.keys()])].sort()
  for (const productoId of ids) {
    const diferencia = r2((pedido.get(productoId) ?? 0) - (neto.get(productoId) ?? 0))
    if (diferencia === 0) continue
    const prod = await tx.producto.update({
      where: { id: productoId },
      data: { stockActual: { decrement: diferencia } },
      select: { stockActual: true },
    })
    const stockNuevo = Number(prod.stockActual)
    const quien = `Presupuesto #PRE-${String(presupuesto.numero).padStart(4, "0")} (${presupuesto.clienteNombre})`
    await tx.movimientoStock.create({
      data: {
        productoId,
        tipo: diferencia > 0 ? "EGRESO" : "INGRESO",
        cantidad: Math.abs(diferencia),
        stockAnterior: r2(stockNuevo + diferencia),
        stockNuevo,
        motivo: diferencia > 0 ? `${quien}: tela descontada al aceptar` : `${quien}: devolución de tela`,
        referenciaTipo: REFERENCIA_PRESUPUESTO,
        referenciaId: presupuesto.id,
      },
    })
  }
}
