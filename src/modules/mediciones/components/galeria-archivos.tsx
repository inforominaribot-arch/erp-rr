"use client"

// Miniaturas de los archivos de una abertura (video, foto, audio). Al tocar uno se abre grande.
// La usan la web (medición y comanda) y la tablet.

import { useState } from "react"
import { FileQuestion, Film, Image as ImageIcon, Loader2, Mic, Trash2, X, CloudOff } from "lucide-react"
import { fmtTamano, type TipoArchivoMedicion } from "../lib/archivos-tipos"

export interface IArchivoGaleria {
  clave: string
  nombre: string
  tipo: TipoArchivoMedicion
  url: string | null
  tamano: number
  /** Tablet: todavía no se subió al ERP */
  pendiente?: boolean
  /** 0-100 mientras se sube */
  progreso?: number | null
}

const ICONO: Record<TipoArchivoMedicion, typeof Film> = {
  VIDEO: Film,
  FOTO: ImageIcon,
  AUDIO: Mic,
  OTRO: FileQuestion,
}

export function GaleriaArchivos({
  archivos,
  onEliminar,
  grande = false,
}: {
  archivos: IArchivoGaleria[]
  onEliminar?: (a: IArchivoGaleria) => void
  /** Miniaturas más grandes (tablet) */
  grande?: boolean
}) {
  const [abierto, setAbierto] = useState<IArchivoGaleria | null>(null)
  if (archivos.length === 0) return null
  const lado = grande ? "h-24 w-24" : "h-16 w-16"

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {archivos.map((a) => {
          const Icono = ICONO[a.tipo] ?? FileQuestion
          return (
            <div key={a.clave} className="relative">
              <button
                type="button"
                onClick={() => a.url && setAbierto(a)}
                title={`${a.nombre}${a.tamano ? ` · ${fmtTamano(a.tamano)}` : ""}`}
                className={`${lado} relative overflow-hidden rounded-lg border border-slate-300 bg-slate-100 flex items-center justify-center`}
              >
                {a.tipo === "FOTO" && a.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt={a.nombre} className="h-full w-full object-cover" />
                ) : a.tipo === "VIDEO" && a.url ? (
                  <>
                    <video src={`${a.url}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                    <Film className="absolute bottom-1 left-1 h-4 w-4 text-white drop-shadow" />
                  </>
                ) : (
                  <Icono className="h-6 w-6 text-slate-500" />
                )}
                {a.progreso != null && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 text-[10px] font-bold text-white">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {a.progreso}%
                  </span>
                )}
                {a.pendiente && a.progreso == null && (
                  <span
                    className="absolute top-0.5 left-0.5 rounded bg-amber-500 p-0.5 text-white"
                    title="Se sube al ERP en la próxima sincronización"
                  >
                    <CloudOff className="h-3 w-3" />
                  </span>
                )}
              </button>
              {onEliminar && a.progreso == null && (
                <button
                  type="button"
                  onClick={() => onEliminar(a)}
                  className="absolute -top-1.5 -right-1.5 rounded-full bg-white border border-slate-300 p-0.5 text-red-600 shadow-sm hover:bg-red-50"
                  title="Quitar archivo"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {abierto?.url && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setAbierto(null)}
        >
          <div className="relative max-h-full max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setAbierto(null)}
              className="absolute -top-10 right-0 rounded-full bg-white/90 p-1.5 text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
            {abierto.tipo === "FOTO" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={abierto.url} alt={abierto.nombre} className="mx-auto max-h-[85vh] rounded-lg object-contain" />
            ) : abierto.tipo === "VIDEO" ? (
              <video src={abierto.url} controls autoPlay playsInline className="mx-auto max-h-[85vh] w-full rounded-lg bg-black" />
            ) : abierto.tipo === "AUDIO" ? (
              <div className="rounded-xl bg-white p-6">
                <p className="mb-3 text-sm font-bold text-slate-900">{abierto.nombre}</p>
                <audio src={abierto.url} controls autoPlay className="w-full" />
              </div>
            ) : (
              <div className="rounded-xl bg-white p-6 text-center">
                <a href={abierto.url} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-indigo-700 underline">
                  Abrir {abierto.nombre}
                </a>
              </div>
            )}
            <p className="mt-2 text-center text-xs text-white/80">
              {abierto.nombre}
              {abierto.tamano ? ` · ${fmtTamano(abierto.tamano)}` : ""}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
