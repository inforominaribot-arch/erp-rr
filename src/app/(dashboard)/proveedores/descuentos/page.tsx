// Módulo: Proveedores & Compras
// /proveedores/descuentos: lleva a los descuentos del proveedor Hunter Douglas (desde el aviso de la campana).

import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export default async function DescuentosProveedorPage() {
  const proveedor = await prisma.proveedor.findFirst({
    where: { activo: true, marcas: { has: "HD" } },
    orderBy: { nombre: "asc" },
    select: { id: true },
  })
  redirect(proveedor ? `/proveedores/${proveedor.id}#descuentos` : "/proveedores")
}
