// Módulo: Proveedores & Compras
// Descuentos del proveedor (ej: promociones de Hunter Douglas): aviso en la campana cuando dejan de valer.

import { prisma } from "@/lib/prisma"
import { fechaLocal, ultimoDiaPresupuesto } from "@/modules/presupuestos/lib/hunter-douglas"

/**
 * Descuentos con fecha de fin que ya no valen para presupuestar (2 días antes del fin) y todavía no se avisaron:
 * se deja un aviso en la campana pidiendo revisarlos. Se llama al consultar las notificaciones (y en el cron diario).
 */
export async function avisarDescuentosVencidos(): Promise<number> {
  const candidatos = await prisma.descuentoProveedor.findMany({
    where: { activo: true, hasta: { not: null }, avisoVencidoEn: null },
    include: { proveedor: { select: { nombre: true } } },
  })
  const hoy = fechaLocal()
  const vencidos = candidatos.filter((d) => d.hasta && hoy > ultimoDiaPresupuesto(d.hasta.toISOString().slice(0, 10)))
  let avisados = 0
  for (const d of vencidos) {
    const hasta = (d.hasta as Date).toISOString().slice(0, 10).split("-").reverse().join("/")
    // Se marca primero: si dos pestañas consultan a la vez, solo una deja el aviso
    const marcado = await prisma.descuentoProveedor.updateMany({
      where: { id: d.id, avisoVencidoEn: null },
      data: { avisoVencidoEn: new Date() },
    })
    if (marcado.count === 0) continue
    await prisma.notificacionTablet.create({
      data: {
        tipo: "DESCUENTO_VENCIDO",
        mensaje: `Terminó el descuento "${d.nombre}" (${Number(d.porcentaje)}%) de ${d.proveedor.nombre} (vence el ${hasta}): ya no se aplica en los presupuestos. Revisalo o cargá el nuevo.`,
      },
    })
    avisados++
  }
  return avisados
}
