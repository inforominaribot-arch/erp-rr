// Lo primero que ve el instalador al abrir la app: sus instalaciones de los próximos 7 días.

import type { IEventoEquipo } from "@/modules/equipo/types"
import { Boton, Chip, Tarjeta, aDia, aFecha, colorEvento, fechaCorta, fechaLarga, horario, hoyDia, mayuscula } from "./ui"

interface Props {
  eventos: IEventoEquipo[]
  onCerrar: () => void
  onAbrir: (e: IEventoEquipo) => void
}

export function CartelSemana({ eventos, onCerrar, onAbrir }: Props) {
  const hoy = hoyDia()
  const fin = aFecha(hoy)
  fin.setDate(fin.getDate() + 6)
  const hasta = aDia(fin)
  const lista = eventos.filter(
    (e) => (e.estado === "PROGRAMADA" || e.estado === "PARCIAL") && e.fecha >= hoy && e.fecha <= hasta
  )

  return (
    <div className="absolute inset-0 z-20 flex items-end bg-slate-900/55">
      <div className="max-h-[88%] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
        <h2 className="text-[23px] font-black leading-tight">📅 Tus instalaciones de esta semana</h2>
        <p className="mb-3 text-slate-600">
          Del {fechaCorta(hoy)} al {fechaCorta(hasta)}
        </p>
        {lista.length === 0 && <p className="mb-2">No tenés instalaciones agendadas esta semana.</p>}
        {lista.map((e) => (
          <Tarjeta key={e.id} franja={colorEvento(e)} onClick={() => onAbrir(e)}>
            <div className="flex items-center justify-between">
              <b className="text-lg">{e.fecha === hoy ? "HOY" : mayuscula(fechaLarga(e.fecha))}</b>
              {e.urgente && <Chip color="rojo">Urgente</Chip>}
            </div>
            <div className="mt-1 text-[19px] font-extrabold">{e.cliente.nombre}</div>
            {e.trabajo && <div className="font-bold">🔧 {e.trabajo}</div>}
            <div className="text-slate-600">
              {horario(e)}
              {e.cliente.localidad ? ` · ${e.cliente.localidad}` : ""}
              {e.vuelta ? " · Vuelta" : ""}
            </div>
          </Tarjeta>
        ))}
        <Boton onClick={onCerrar}>Entendido</Boton>
      </div>
    </div>
  )
}
