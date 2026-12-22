"use client"

// Archivos de una abertura en la web: ver y, si se puede editar, agregar o quitar.
// En el celular, "Agregar" abre la galería (ahí están los videos de los lentes), la cámara o el grabador.

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Paperclip, Plus } from "lucide-react"
import { borrarArchivoMedicion, confirmarArchivoSubido, pedirSubidaArchivo } from "../actions-archivos"
import {
  ACEPTA_ARCHIVOS,
  MAX_BYTES_ARCHIVO,
  subirConLinkFirmado,
  textoLimiteArchivo,
  tipoArchivo,
  type IArchivoMedicion,
} from "../lib/archivos-tipos"
import { GaleriaArchivos, type IArchivoGaleria } from "./galeria-archivos"

export function ArchivosAbertura({
  itemMedicionId,
  archivos: iniciales,
  puedeEditar,
  compacto = false,
}: {
  itemMedicionId: string
  archivos: IArchivoMedicion[]
  puedeEditar: boolean
  /** Sin título ni borde (para la comanda) */
  compacto?: boolean
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [archivos, setArchivos] = useState(iniciales)
  const [subiendo, setSubiendo] = useState<IArchivoGaleria[]>([])
  const [error, setError] = useState<string | null>(null)

  // Si el servidor trae otra lista (otra persona subió algo), se toma esa
  const [firma, setFirma] = useState(iniciales.map((a) => a.id).join(","))
  const firmaNueva = iniciales.map((a) => a.id).join(",")
  if (firmaNueva !== firma) {
    setFirma(firmaNueva)
    setArchivos(iniciales)
  }

  async function subir(file: File) {
    const clave = `subiendo-${Date.now()}-${file.name}`
    if (file.size > MAX_BYTES_ARCHIVO) {
      setError(textoLimiteArchivo(file.size))
      return
    }
    const provisorio: IArchivoGaleria = {
      clave,
      nombre: file.name,
      tipo: tipoArchivo(file.type, file.name),
      url: null,
      tamano: file.size,
      progreso: 0,
    }
    setSubiendo((p) => [...p, provisorio])
    const actualizar = (pct: number) =>
      setSubiendo((p) => p.map((x) => (x.clave === clave ? { ...x, progreso: pct } : x)))
    try {
      const sub = await pedirSubidaArchivo({ itemMedicionId, nombre: file.name, tamano: file.size })
      if (!sub.success) throw new Error(sub.error)
      await subirConLinkFirmado(sub.data.urlFirmada, file, actualizar)
      const conf = await confirmarArchivoSubido({
        itemMedicionId,
        ruta: sub.data.ruta,
        nombre: file.name,
        mime: file.type || null,
        tamano: file.size,
      })
      if (!conf.success) throw new Error(conf.error)
      setArchivos((p) => [...p, conf.data])
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el archivo")
    } finally {
      setSubiendo((p) => p.filter((x) => x.clave !== clave))
    }
  }

  async function onElegir(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    const files = Array.from(e.target.files ?? [])
    e.target.value = ""
    for (const f of files) await subir(f)
    router.refresh()
  }

  async function eliminar(a: IArchivoGaleria) {
    if (!confirm(`¿Quitar "${a.nombre}" de la abertura? Se borra del ERP.`)) return
    setError(null)
    const res = await borrarArchivoMedicion(a.clave)
    if (!res.success) {
      setError(res.error)
      return
    }
    setArchivos((p) => p.filter((x) => x.id !== a.clave))
    router.refresh()
  }

  if (!puedeEditar && archivos.length === 0) return null

  const galeria: IArchivoGaleria[] = [
    ...archivos.map((a) => ({ clave: a.id, nombre: a.nombre, tipo: a.tipo, url: a.url, tamano: a.tamano })),
    ...subiendo,
  ]

  return (
    <div className={compacto ? "space-y-1.5" : "rounded-xl border border-slate-200 bg-white p-2.5 space-y-2"}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <Paperclip className="h-3.5 w-3.5" />
          Videos, fotos y audios{archivos.length > 0 ? ` (${archivos.length})` : ""}
        </span>
        {puedeEditar && (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar
            </button>
            <input ref={inputRef} type="file" accept={ACEPTA_ARCHIVOS} multiple className="hidden" onChange={onElegir} />
          </>
        )}
      </div>
      <GaleriaArchivos archivos={galeria} onEliminar={puedeEditar ? eliminar : undefined} />
      {error && <p className="text-[11px] font-semibold text-red-600">{error}</p>}
    </div>
  )
}
