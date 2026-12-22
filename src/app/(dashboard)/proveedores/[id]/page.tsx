// Módulo: Proveedores & Compras
// Página de Ficha Completa del Proveedor (/proveedores/[id])

import { notFound } from "next/navigation"
import { tienePermisoModuloProveedores } from "@/modules/proveedores/lib/auth"
import {
  obtenerProveedorPorId,
  obtenerCatalogoProductosParaCompras,
  obtenerListaPreciosProveedor,
  obtenerResumenTablasMedida,
  obtenerPreciosPlanilla,
  obtenerDescuentosProveedor,
} from "@/modules/proveedores/queries"
import { asegurarPlanillaReciente } from "@/modules/proveedores/lib/sincronizar-planilla"
import { obtenerListaArchivoProveedor } from "@/modules/proveedores/lib/listas-telas/aplicar-lista"
import { ProveedorDetalleView } from "@/modules/proveedores/components/proveedor-detalle-view"
import { ShieldAlert } from "lucide-react"

export const dynamic = "force-dynamic"

interface ProveedorDetallePageProps {
  params: Promise<{
    id: string
  }>
}

export async function generateMetadata({ params }: ProveedorDetallePageProps) {
  const { id } = await params
  const res = await obtenerProveedorPorId(id, true)
  if (!res) return { title: "Proveedor no encontrado — ERP RR" }
  return {
    title: `${res.proveedor.nombre} — Proveedores ERP RR`,
    description: `Ficha de proveedor, catálogo provisto e historial de compras de ${res.proveedor.nombre}`,
  }
}

export default async function ProveedorDetallePage({
  params,
}: ProveedorDetallePageProps) {
  const { id } = await params

  const auth = await tienePermisoModuloProveedores("lectura")

  if (!auth.permitido) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 mb-4">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Acceso Restringido</h2>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          {auth.error ||
            "Tu rol de usuario no tiene permisos para acceder al módulo de Proveedores y Compras."}
        </p>
      </div>
    )
  }

  // Planilla de Google Sheets del proveedor: si la copia tiene más de unas horas, se vuelve a bajar
  if (auth.puedeVerCostos) await asegurarPlanillaReciente(id)

  const [detalle, catalogoProductos, listaPrecios, tablasMedida, preciosPlanilla, listaArchivo, descuentos] = await Promise.all([
    obtenerProveedorPorId(id, !auth.puedeVerCostos),
    obtenerCatalogoProductosParaCompras(),
    // La lista de precios y las tablas por medida son costos: solo para quien puede verlos
    auth.puedeVerCostos ? obtenerListaPreciosProveedor(id) : Promise.resolve([]),
    auth.puedeVerCostos ? obtenerResumenTablasMedida(id) : Promise.resolve([]),
    auth.puedeVerCostos ? obtenerPreciosPlanilla(id) : Promise.resolve([]),
    auth.puedeVerCostos
      ? obtenerListaArchivoProveedor(id).catch((err) => {
          console.error("Error al obtener la lista por archivo del proveedor:", err)
          return null
        })
      : Promise.resolve(null),
    auth.puedeVerCostos ? obtenerDescuentosProveedor(id) : Promise.resolve([]),
  ])

  if (!detalle) {
    notFound()
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <ProveedorDetalleView
        proveedor={detalle.proveedor}
        productosProvistos={detalle.productosProvistos}
        ordenesCompra={detalle.ordenesCompra}
        catalogoProductos={catalogoProductos}
        listaPrecios={listaPrecios}
        tablasMedida={tablasMedida}
        preciosPlanilla={preciosPlanilla}
        listaArchivo={listaArchivo}
        descuentos={descuentos}
        puedeVerCostos={auth.puedeVerCostos}
        puedeAdministrar={auth.puedeAdministrar}
        puedeEmitirOrden={auth.puedeEmitirOrden}
        puedeRecibir={auth.puedeRecibir}
      />
    </div>
  )
}
