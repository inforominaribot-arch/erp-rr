// Lo que se abre al tocar un trabajo del calendario: datos del cliente, cortinas y la comanda de trabajo.

import type { IEventoEquipo, IUsuarioEquipo } from "@/modules/equipo/types"
import { Boton, Chip, Tarjeta, colorEvento, etiquetaEvento, fechaLarga, horario, mayuscula, textoCortina } from "./ui"

interface Props {
  evento: IEventoEquipo
  usuario: IUsuarioEquipo
  onVerComanda: () => void
  onMarcar: () => void
}

export function FichaTrabajo({ evento, usuario, onVerComanda, onMarcar }: Props) {
  const color = colorEvento(evento)
  const c = evento.cliente
  const direccion = [c.direccion, c.localidad].filter(Boolean).join(", ")
  const todasListas = evento.cortinas.every((x) => x.listo)
  const faltan = evento.cortinas.filter((x) => !x.instalado).length
  const puedeMarcar =
    usuario.puedeInstalar && evento.tipo === "INSTALACION" && (evento.estado === "PROGRAMADA" || evento.estado === "PARCIAL")

  return (
    <div>
      <Tarjeta franja={color}>
        <Chip color={color}>{etiquetaEvento(evento)}</Chip>
        <div className="mt-2 text-[22px] font-black leading-tight">{mayuscula(fechaLarga(evento.fecha))}</div>
        <div className="text-slate-600">
          {horario(evento)}
          {evento.vuelta && <b> · Vuelta por lo que faltó</b>}
        </div>
        {evento.tipo === "TENTATIVA" && (
          <p className="mt-2 text-slate-600">Todavía no está agendada: es la fecha de entrega estimada. Administración la confirma.</p>
        )}
      </Tarjeta>

      <Tarjeta>
        <div className="text-slate-500">Cliente</div>
        <div className="text-[22px] font-black leading-tight">{c.nombre}</div>
        {direccion && <div className="mt-2">📍 {direccion}</div>}
        {c.telefono && <div className="mt-1">📞 {c.telefono}</div>}
        <div className="flex gap-2.5">
          {c.telefono && (
            <a
              href={`tel:${c.telefono.replace(/[^\d+]/g, "")}`}
              className="mt-3 flex-1 rounded-2xl border-2 border-indigo-700 bg-white py-3.5 text-center text-lg font-extrabold text-indigo-700"
            >
              📞 Llamar
            </a>
          )}
          {direccion && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex-1 rounded-2xl border-2 border-indigo-700 bg-white py-3.5 text-center text-lg font-extrabold text-indigo-700"
            >
              🗺️ Cómo llegar
            </a>
          )}
        </div>
      </Tarjeta>

      {evento.notas && (
        <Tarjeta className="!border-amber-300 !bg-amber-50">
          <b>Notas:</b> <span className="whitespace-pre-line">{evento.notas}</span>
        </Tarjeta>
      )}

      <Tarjeta>
        <div className="flex items-center justify-between">
          <b>Cortinas ({evento.cortinas.length})</b>
          <Chip color={todasListas ? "verde" : "ambar"}>{todasListas ? "Todo listo" : "En producción"}</Chip>
        </div>
        {evento.cortinas.map((x) => (
          <div key={x.id} className="flex items-center gap-2.5 border-t border-slate-200 py-3 first-of-type:mt-2">
            <div className="flex-1">
              <b className="block">{x.descripcion}</b>
              <span className="text-slate-600">{textoCortina(x)}</span>
            </div>
            {x.instalado ? (
              <Chip color="verde">Instalada</Chip>
            ) : x.listo ? (
              <Chip color="marca">{x.tipo === "FABRICAR" ? "Lista" : "Llegó"}</Chip>
            ) : (
              <Chip color="gris">Falta</Chip>
            )}
          </div>
        ))}
      </Tarjeta>

      <Boton onClick={onVerComanda}>📋 Ver comanda de trabajo</Boton>
      {puedeMarcar && (
        <Boton variante="verde" onClick={onMarcar}>
          ✔ Marcar instalación{faltan < evento.cortinas.length ? ` (faltan ${faltan})` : ""}
        </Boton>
      )}
      <div className="h-4" />
    </div>
  )
}
