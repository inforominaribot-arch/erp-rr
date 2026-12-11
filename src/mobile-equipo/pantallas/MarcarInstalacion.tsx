// El instalador toca cada cortina que quedó colocada y guarda.
// Todas → instalación completa. Algunas → en parte, y Administración agenda la vuelta.

import { useState } from "react"
import type { IEventoEquipo } from "@/modules/equipo/types"
import { Boton, textoCortina } from "./ui"

interface Props {
  evento: IEventoEquipo
  onGuardar: (itemIds: string[], comentario: string) => Promise<void>
}

export function MarcarInstalacion({ evento, onGuardar }: Props) {
  const [tildadas, setTildadas] = useState<Set<string>>(new Set())
  const [comentario, setComentario] = useState("")
  const [guardando, setGuardando] = useState(false)

  const pendientes = evento.cortinas.filter((x) => !x.instalado)
  const faltaran = pendientes.length - tildadas.size
  const completa = faltaran === 0

  const tildar = (id: string) =>
    setTildadas((prev) => {
      const nuevo = new Set(prev)
      if (nuevo.has(id)) nuevo.delete(id)
      else nuevo.add(id)
      return nuevo
    })

  async function guardar() {
    if (tildadas.size === 0) {
      alert("Tocá al menos una cortina.")
      return
    }
    const pregunta = completa
      ? "¿Se instalaron TODAS las cortinas?"
      : `Quedan ${faltaran} cortina(s) sin instalar. ¿Guardar como instalación en parte?`
    if (!confirm(pregunta)) return
    setGuardando(true)
    try {
      await onGuardar([...tildadas], comentario)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div>
      <p className="mx-1 mb-3">
        Tocá cada cortina que <b>quedó instalada</b>:
      </p>
      {evento.cortinas.map((x) => {
        const ya = x.instalado
        const on = ya || tildadas.has(x.id)
        return (
          <button
            key={x.id}
            type="button"
            disabled={ya}
            onClick={() => tildar(x.id)}
            className={`mb-2.5 flex w-full items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left ${
              on ? "border-green-700 bg-green-50" : "border-slate-300 bg-white"
            } ${ya ? "opacity-75" : ""}`}
          >
            <span
              className={`flex h-9 w-9 flex-none items-center justify-center rounded-xl border-[3px] text-2xl text-white ${
                on ? "border-green-700 bg-green-700" : "border-slate-500"
              }`}
            >
              {on ? "✓" : ""}
            </span>
            <span>
              <b className="block">{x.descripcion}</b>
              <span className="text-slate-600">
                {textoCortina(x)}
                {ya ? " · ya instalada antes" : ""}
              </span>
            </span>
          </button>
        )
      })}

      <label className="mx-1 mb-1.5 mt-4 block font-bold" htmlFor="comentario">
        Comentario (opcional)
      </label>
      <textarea
        id="comentario"
        rows={3}
        maxLength={1000}
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        placeholder="Ej.: faltó el soporte del baño"
        className="w-full rounded-xl border-2 border-slate-300 p-2.5"
      />

      <p className="mx-1 mt-3 text-slate-600">
        {tildadas.size === 0 ? (
          "Todavía no tocaste ninguna."
        ) : completa ? (
          <>
            Están todas: queda como <b>instalación completa</b>.
          </>
        ) : (
          <>
            Faltan <b>{faltaran}</b>: queda <b>instalada en parte</b> y Administración agenda la vuelta.
          </>
        )}
      </p>
      <Boton variante="verde" onClick={guardar} disabled={guardando}>
        {guardando ? "Guardando…" : "Guardar"}
      </Boton>
      <div className="h-4" />
    </div>
  )
}
