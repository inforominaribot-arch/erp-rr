// Página: /instalaciones/rehechas
// Conteo de cortinas que hubo que rehacer, por motivo

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { tienePermisoModuloInstalaciones } from "@/modules/instalaciones/lib/auth"
import { obtenerCortinasRehechas } from "@/modules/instalaciones/queries"
import { CortinasRehechasView } from "@/modules/instalaciones/components/cortinas-rehechas-view"

export const dynamic = "force-dynamic"

export default async function CortinasRehechasPage() {
  const auth = await tienePermisoModuloInstalaciones("agendar")
  if (!auth.permitido) {
    return <p className="p-6 text-sm text-slate-600">Solo Administración puede ver las cortinas rehechas.</p>
  }
  const registros = await obtenerCortinasRehechas()

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Link
          href="/instalaciones"
          aria-label="Volver a instalaciones"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cortinas rehechas</h1>
          <p className="text-sm text-slate-500">Cuántas hubo que rehacer y por qué error</p>
        </div>
      </div>
      <CortinasRehechasView registros={registros} />
    </div>
  )
}
