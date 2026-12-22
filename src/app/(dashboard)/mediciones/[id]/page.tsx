import { notFound } from "next/navigation"
import { obtenerMedicionPorId } from "@/modules/mediciones/queries"
import { MedicionDetalle } from "@/modules/mediciones/components/medicion-detalle"
import { tienePermisoModuloMediciones } from "@/lib/auth"
import { archivosDeItems } from "@/modules/mediciones/lib/archivos-servidor"

export const dynamic = "force-dynamic"

export default async function MedicionDetallePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const [medicion, auth] = await Promise.all([
    obtenerMedicionPorId(id),
    tienePermisoModuloMediciones(true),
  ])

  if (!medicion) {
    notFound()
  }

  const archivos = await archivosDeItems(medicion.ambientes.flatMap((a) => a.items.map((it) => it.id)))

  const puedeEditar = auth.permitido
  const rolUsuario = auth.rol || "ADMIN_GENERAL"

  return (
    <div className="space-y-6">
      <MedicionDetalle
        medicion={medicion}
        rolUsuario={rolUsuario}
        puedeEditar={puedeEditar}
        archivosPorItem={Object.fromEntries(archivos)}
      />
    </div>
  )
}
