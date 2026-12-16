import type { IEventoEquipo } from "@/modules/equipo/types"
import { Chip, Tarjeta, colorEvento, etiquetaEvento, horario } from "./ui"

/** Un trabajo del calendario o de la lista de instalaciones. Tocándolo se abre la ficha del cliente. */
export function TarjetaEvento({ evento, onClick, conFecha }: { evento: IEventoEquipo; onClick: () => void; conFecha?: string }) {
  const color = colorEvento(evento)
  const c = evento.cliente
  return (
    <Tarjeta franja={color} onClick={onClick}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xl font-extrabold leading-tight">{c.nombre}</h3>
        <Chip color={color}>{etiquetaEvento(evento)}</Chip>
      </div>
      {evento.trabajo && <div className="mt-1 font-bold">🔧 {evento.trabajo}</div>}
      {conFecha && <div className="mt-1 font-bold">{conFecha}</div>}
      <div className="text-slate-600">
        {horario(evento)}
        {evento.vuelta ? " · Vuelta" : ""}
      </div>
      {(c.direccion || c.localidad) && (
        <div className="text-slate-600">📍 {[c.direccion, c.localidad].filter(Boolean).join(", ")}</div>
      )}
      <div className="mt-1.5 font-extrabold text-indigo-700">Tocá para ver el detalle ›</div>
    </Tarjeta>
  )
}
