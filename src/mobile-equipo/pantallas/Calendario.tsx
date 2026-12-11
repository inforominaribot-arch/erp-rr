// Calendario de instalaciones: gris tentativa, verde confirmada, rojo urgente, ámbar instalada en parte.
// Tocando un día se ven sus trabajos; tocando un trabajo se abre la ficha del cliente.

import { useState } from "react"
import type { IEventoEquipo } from "@/modules/equipo/types"
import { CLASES_PUNTO, Seccion, Vacio, aDia, aFecha, colorEvento, fechaLarga, hoyDia, mayuscula, nombreMes } from "./ui"
import { TarjetaEvento } from "./TarjetaEvento"

interface Props {
  eventos: IEventoEquipo[]
  onAbrir: (e: IEventoEquipo) => void
  diaSeleccionado: string
  onElegirDia: (dia: string) => void
}

export function Calendario({ eventos, onAbrir, diaSeleccionado, onElegirDia }: Props) {
  const [mes, setMes] = useState(() => {
    const f = aFecha(diaSeleccionado)
    return new Date(f.getFullYear(), f.getMonth(), 1)
  })
  const hoy = hoyDia()

  // Grilla de 6 semanas que empieza el lunes
  const inicio = new Date(mes)
  inicio.setDate(1 - ((mes.getDay() + 6) % 7))
  const dias = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio)
    d.setDate(inicio.getDate() + i)
    return d
  })
  const delDia = eventos.filter((e) => e.fecha === diaSeleccionado)

  const cambiarMes = (delta: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1))

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Mes anterior" onClick={() => cambiarMes(-1)} className="h-12 w-14 rounded-xl border border-slate-300 bg-white text-2xl">
          ‹
        </button>
        <b className="text-[21px]">
          {mayuscula(nombreMes(mes.getMonth()))} {mes.getFullYear()}
        </b>
        <button type="button" aria-label="Mes siguiente" onClick={() => cambiarMes(1)} className="h-12 w-14 rounded-xl border border-slate-300 bg-white text-2xl">
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 rounded-2xl border border-slate-300 bg-white p-1.5">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <div key={i} className="py-1 text-center text-sm font-extrabold text-slate-500">
            {d}
          </div>
        ))}
        {dias.map((d) => {
          const dia = aDia(d)
          const evs = eventos.filter((e) => e.fecha === dia)
          const otroMes = d.getMonth() !== mes.getMonth()
          return (
            <button
              key={dia}
              type="button"
              onClick={() => onElegirDia(dia)}
              className={`min-h-[52px] rounded-xl px-0.5 py-1 text-center text-[17px] font-bold ${otroMes ? "text-slate-300" : ""} ${
                dia === diaSeleccionado ? "bg-indigo-100" : ""
              } ${dia === hoy ? "outline-3 outline-indigo-700" : ""}`}
            >
              {d.getDate()}
              <span className="mt-1 flex flex-wrap justify-center gap-0.5">
                {evs.slice(0, 4).map((e) => (
                  <i key={e.id} className={`h-2.5 w-2.5 rounded-full ${CLASES_PUNTO[colorEvento(e)]}`} />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mx-1 mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-slate-600">
        <Leyenda color="bg-slate-400" texto="Tentativa" />
        <Leyenda color="bg-green-700" texto="Confirmada" />
        <Leyenda color="bg-red-700" texto="Urgente" />
        <Leyenda color="bg-amber-500" texto="En parte" />
      </div>

      <Seccion>{mayuscula(fechaLarga(diaSeleccionado))}</Seccion>
      {delDia.length ? delDia.map((e) => <TarjetaEvento key={e.id} evento={e} onClick={() => onAbrir(e)} />) : <Vacio>No hay nada este día.</Vacio>}
    </div>
  )
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i className={`h-3 w-3 rounded-full ${color}`} />
      {texto}
    </span>
  )
}
