// Tablet: videos, fotos y audios de cada abertura de la medición.
// Se guardan en la tablet y se suben al ERP al sincronizar. Si hay internet, también se ven los que
// ya están en el ERP (subidos desde la web o desde la tablet).

import { useEffect, useMemo, useState } from "react"
import { Paperclip, Plus } from "lucide-react"
import { GaleriaArchivos, type IArchivoGaleria } from "@/modules/mediciones/components/galeria-archivos"
import {
  ACEPTA_ARCHIVOS,
  MAX_BYTES_ARCHIVO,
  textoLimiteArchivo,
  tipoArchivo,
} from "@/modules/mediciones/lib/archivos-tipos"
import { eliminarArchivoLocal, obtenerArchivosLocales, type IArchivoLocal } from "../services/storage-service"
import {
  agregarArchivoTablet,
  borrarArchivoServidor,
  obtenerArchivosServidor,
  type IArchivoServidorTablet,
} from "../services/archivos-service"

interface ItemTablet {
  id?: string | null
  idLocal?: string
  descripcion?: string
}

interface Props {
  medicionIdLocal: string
  medicionIdServidor?: string | null
  ambientes: Array<{ nombre: string; items: ItemTablet[] }>
}

const claveItem = (it: ItemTablet, aIdx: number, iIdx: number) => it.idLocal || it.id || `item_${aIdx}_${iIdx}`

export function ArchivosMedicionMobile({ medicionIdLocal, medicionIdServidor, ambientes }: Props) {
  const [locales, setLocales] = useState<IArchivoLocal[]>([])
  const [servidor, setServidor] = useState<IArchivoServidorTablet[]>([])
  const [sinConexion, setSinConexion] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    obtenerArchivosLocales(medicionIdLocal).then(setLocales)
  }, [medicionIdLocal])

  useEffect(() => {
    let vigente = true
    obtenerArchivosServidor({ idLocal: medicionIdLocal, idServidor: medicionIdServidor })
      .then((a) => vigente && setServidor(a))
      .catch(() => vigente && setSinConexion(true))
    return () => {
      vigente = false
    }
  }, [medicionIdLocal, medicionIdServidor])

  // Vistas previas de los archivos guardados en la tablet
  const urlsLocales = useMemo(() => new Map(locales.map((a) => [a.id, URL.createObjectURL(a.blob)])), [locales])
  useEffect(() => () => urlsLocales.forEach((u) => URL.revokeObjectURL(u)), [urlsLocales])

  const items = ambientes.flatMap((amb, aIdx) =>
    (amb.items || []).map((it, iIdx) => ({ amb: amb.nombre, it, clave: claveItem(it, aIdx, iIdx) }))
  )
  if (items.length === 0) return null

  async function agregar(it: ItemTablet, clave: string, files: FileList | null) {
    setError(null)
    for (const f of Array.from(files ?? [])) {
      if (f.size > MAX_BYTES_ARCHIVO) {
        setError(textoLimiteArchivo(f.size))
        continue
      }
      try {
        await agregarArchivoTablet({ medicionIdLocal, itemId: it.id || null, itemIdLocal: clave, archivo: f })
      } catch {
        setError("No se pudo guardar el archivo en la tablet (¿falta espacio?).")
      }
    }
    setLocales(await obtenerArchivosLocales(medicionIdLocal))
  }

  async function quitar(a: IArchivoGaleria) {
    if (a.pendiente) {
      if (!confirm(`¿Quitar "${a.nombre}"? Todavía no se subió al ERP.`)) return
      await eliminarArchivoLocal(a.clave)
      setLocales(await obtenerArchivosLocales(medicionIdLocal))
      return
    }
    if (!confirm(`¿Borrar "${a.nombre}" del ERP?`)) return
    try {
      await borrarArchivoServidor(a.clave)
      setServidor((p) => p.filter((x) => x.id !== a.clave))
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo borrar (¿hay internet?)")
    }
  }

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-3">
      <div>
        <label className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Paperclip className="w-4 h-4 text-slate-500" />
          Videos, fotos y audios por abertura
        </label>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Se guardan en la tablet y se suben al ERP al sincronizar (máximo 50 MB cada uno).
          {sinConexion && " Sin internet: solo se ven los que están en la tablet."}
        </p>
      </div>

      <div className="divide-y divide-slate-100">
        {items.map(({ amb, it, clave }) => {
          const pendientes: IArchivoGaleria[] = locales
            .filter((a) => a.itemIdLocal === clave || (a.itemId && a.itemId === it.id))
            .map((a) => ({
              clave: a.id,
              nombre: a.nombre,
              tipo: tipoArchivo(a.mime, a.nombre),
              url: urlsLocales.get(a.id) ?? null,
              tamano: a.tamano,
              pendiente: true,
            }))
          const enErp: IArchivoGaleria[] = servidor
            .filter((a) => (it.id && a.itemMedicionId === it.id) || (a.itemIdLocal && a.itemIdLocal === clave))
            .map((a) => ({ clave: a.id, nombre: a.nombre, tipo: a.tipo, url: a.url, tamano: a.tamano }))
          const todos = [...enErp, ...pendientes]
          const inputId = `archivo-${clave}`
          return (
            <div key={clave} className="py-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-slate-800">
                  <span className="text-slate-400">{amb} · </span>
                  {it.descripcion || "Abertura"}
                </span>
                <label
                  htmlFor={inputId}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 min-h-[40px] cursor-pointer active:bg-indigo-100"
                >
                  <Plus className="h-4 w-4" />
                  Agregar
                </label>
                <input
                  id={inputId}
                  type="file"
                  accept={ACEPTA_ARCHIVOS}
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files
                    agregar(it, clave, files).finally(() => (e.target.value = ""))
                  }}
                />
              </div>
              {todos.length > 0 && <GaleriaArchivos archivos={todos} onEliminar={quitar} grande />}
            </div>
          )
        })}
      </div>
      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
    </div>
  )
}
