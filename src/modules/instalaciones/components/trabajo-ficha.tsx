"use client"

// Módulo: Agenda & Instalación
// Ficha de un trabajo sin comanda: datos del cliente, qué hay que hacer y sus acciones.

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Edit, MapPin, Phone, Trash2, Wrench } from "lucide-react"
import type { ITrabajoAgenda } from "../types"
import { formatearFechaCompleta, formatearHorario } from "../types"
import { cancelarTrabajo, completarTrabajo } from "../actions-agenda"
import { InstalacionEstadoBadge } from "./instalacion-estado-badge"

interface Props {
  trabajo: ITrabajoAgenda
  puedeEditar: boolean
  puedeCompletar: boolean
  onEditar: (t: ITrabajoAgenda) => void
  /** Se llama cuando una acción terminó bien (para cerrar el cuadro) */
  onListo?: () => void
}

export function TrabajoFicha({ trabajo, puedeEditar, puedeCompletar, onEditar, onListo }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const { cliente } = trabajo
  const direccion = [cliente.direccion, cliente.localidad].filter(Boolean).join(", ")
  const hecho = trabajo.estado === "COMPLETADA"

  const ejecutar = (accion: typeof completarTrabajo, pregunta: string) => {
    if (!window.confirm(pregunta)) return
    setError(null)
    startTransition(async () => {
      const res = await accion(trabajo.id)
      if (!res.success) return setError(res.error)
      router.refresh()
      onListo?.()
    })
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">
          <Wrench className="h-3 w-3" /> {trabajo.tipo}
        </span>
        <InstalacionEstadoBadge estado={trabajo.estado} tamano="sm" />
        {trabajo.urgente && !hecho && (
          <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 font-bold text-red-700">Urgente</span>
        )}
      </div>
      <div>
        <h3 className="text-lg font-bold text-slate-900">{cliente.nombre}</h3>
        <p className="text-slate-500">
          {formatearFechaCompleta(trabajo.fecha)} ·{" "}
          {trabajo.estado === "TENTATIVA" ? "sin horario" : formatearHorario(trabajo.horaInicio, trabajo.horaFin)}
        </p>
      </div>
      <p className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">{trabajo.descripcion}</p>
      <div className="space-y-1 text-slate-700">
        <p className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-indigo-600" />
          {direccion ? (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`}
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              {direccion}
            </a>
          ) : (
            "Sin dirección"
          )}
        </p>
        <p className="flex items-center gap-2">
          <Phone className="h-4 w-4 shrink-0 text-emerald-600" />
          {cliente.telefono || "Sin teléfono"}
        </p>
      </div>
      {trabajo.notas && (
        <p className="whitespace-pre-wrap rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">{trabajo.notas}</p>
      )}
      {error && <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 font-semibold text-red-700">{error}</p>}

      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {puedeCompletar && !hecho && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => ejecutar(completarTrabajo, "¿El trabajo quedó hecho?")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" /> Marcar hecho
          </button>
        )}
        {puedeEditar && (
          <>
            <button
              type="button"
              onClick={() => onEditar(trabajo)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-bold text-slate-700 hover:bg-slate-50"
            >
              <Edit className="h-3.5 w-3.5" /> {hecho ? "Volver a agendar" : "Modificar / cambiar color"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => ejecutar(cancelarTrabajo, "¿Quitar este trabajo de la agenda?")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Quitar
            </button>
          </>
        )}
      </div>
    </div>
  )
}
