// Lo que se abre al tocar un trabajo del calendario: datos del cliente, cortinas y la comanda de trabajo.

import { useState } from "react"
import type { IEventoEquipo, IUsuarioEquipo } from "@/modules/equipo/types"
import { Boton, Chip, Tarjeta, colorEvento, etiquetaEvento, fechaLarga, horario, mayuscula, textoCortina } from "./ui"

interface Props {
  evento: IEventoEquipo
  usuario: IUsuarioEquipo
  onVerComanda: () => void
  onMarcar: () => void
  /** Trabajo sin comanda terminado */
  onTrabajoHecho: (comentario: string) => Promise<void>
}

export function FichaTrabajo({ evento, usuario, onVerComanda, onMarcar, onTrabajoHecho }: Props) {
  const [comentario, setComentario] = useState("")
  const [guardando, setGuardando] = useState(false)
  const color = colorEvento(evento)
  const c = evento.cliente
  const direccion = [c.direccion, c.localidad].filter(Boolean).join(", ")
  const todasListas = evento.cortinas.every((x) => x.listo)
  const faltan = evento.cortinas.filter((x) => !x.instalado).length
  const puedeMarcar =
    usuario.puedeInstalar && evento.tipo === "INSTALACION" && (evento.estado === "PROGRAMADA" || evento.estado === "PARCIAL")

  const puedeCerrarTrabajo = usuario.puedeInstalar && evento.trabajo !== null && evento.estado === "PROGRAMADA"

  async function trabajoHecho() {
    if (!confirm("¿El trabajo quedó terminado?")) return
    setGuardando(true)
    await onTrabajoHecho(comentario)
    setGuardando(false)
  }

  return (
    <div>
      <Tarjeta franja={color}>
        <Chip color={color}>{etiquetaEvento(evento)}</Chip>
        <div className="mt-2 text-[22px] font-black leading-tight">{mayuscula(fechaLarga(evento.fecha))}</div>
        <div className="text-slate-600">
          {horario(evento)}
          {evento.vuelta && <b> · Vuelta por lo que faltó</b>}
        </div>
        {evento.trabajo && <div className="mt-2 text-xl font-extrabold">🔧 {evento.trabajo}</div>}
        {evento.estado === "TENTATIVA" && (
          <p className="mt-2 text-slate-600">Todavía no está confirmada: el día es estimado. Administración la confirma.</p>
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
          <b>{evento.trabajo ? "Qué hay que hacer:" : "Notas:"}</b> <span className="whitespace-pre-line">{evento.notas}</span>
        </Tarjeta>
      )}

      {!evento.trabajo && (
      <>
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
      </>
      )}
      {puedeCerrarTrabajo && (
        <>
          <label className="block font-bold">
            ¿Algo para avisar? (opcional)
            <textarea
              rows={3}
              maxLength={1000}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white p-3 font-normal"
            />
          </label>
          <Boton variante="verde" disabled={guardando} onClick={trabajoHecho}>
            {guardando ? "Guardando…" : "✔ Marcar como hecho"}
          </Boton>
        </>
      )}
      {puedeMarcar && (
        <Boton variante="verde" onClick={onMarcar}>
          ✔ Marcar instalación{faltan < evento.cortinas.length ? ` (faltan ${faltan})` : ""}
        </Boton>
      )}
      <div className="h-4" />
    </div>
  )
}
