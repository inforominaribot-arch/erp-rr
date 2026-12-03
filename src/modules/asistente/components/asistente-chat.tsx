"use client"

// Módulo: Asistente
// Globito de ayuda abajo a la derecha: al tocarlo se abre el chat con el asistente (Gemini).

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react"
import Link from "next/link"
import { Bot, Loader2, MessageCircle, Send, Trash2, X } from "lucide-react"
import { preguntarAsistente, type MensajeAsistente } from "../actions"

const CLAVE_GUARDADO = "erp-asistente-chat"

/** Texto del asistente con links internos [texto](/ruta) y **negritas** */
function renderTexto(original: string): ReactNode[] {
  // Sin marcas de código ni cursivas sueltas (`texto`, *texto*)
  const texto = original.replace(/`([^`]+)`/g, "$1").replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1$2")
  const partes: ReactNode[] = []
  const regex = /\[([^\]]+)\]\((\/[^)\s]*)\)|\*\*([^*]+)\*\*/g
  let ultimo = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = regex.exec(texto))) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index))
    if (m[1]) {
      partes.push(
        <Link key={i++} href={m[2]} className="font-bold text-indigo-700 underline underline-offset-2">
          {m[1]}
        </Link>
      )
    } else {
      partes.push(<strong key={i++}>{m[3]}</strong>)
    }
    ultimo = m.index + m[0].length
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo))
  return partes
}

export function AsistenteChat() {
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState<MensajeAsistente[]>([])
  const [texto, setTexto] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pensando, startTransition] = useTransition()
  const finRef = useRef<HTMLDivElement>(null)

  // La conversación se conserva al cambiar de pantalla (en esta pestaña)
  useEffect(() => {
    try {
      const guardado = sessionStorage.getItem(CLAVE_GUARDADO)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (guardado) setMensajes(JSON.parse(guardado))
    } catch {}
  }, [])
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_GUARDADO, JSON.stringify(mensajes.slice(-30)))
    } catch {}
    finRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensajes, abierto])

  function enviar() {
    const pregunta = texto.trim()
    if (!pregunta || pensando) return
    const nuevos: MensajeAsistente[] = [...mensajes, { rol: "usuario", texto: pregunta }]
    setMensajes(nuevos)
    setTexto("")
    setError(null)
    startTransition(async () => {
      const res = await preguntarAsistente(nuevos)
      if (res.success) {
        setMensajes((prev) => [...prev, { rol: "asistente", texto: res.data.respuesta }])
      } else {
        setError(res.error || "No se pudo responder")
      }
    })
  }

  return (
    <div className="print:hidden">
      {abierto && (
        <div className="fixed bottom-20 right-3 z-50 flex h-[min(560px,calc(100vh-7rem))] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-indigo-600 px-4 py-3 text-white">
            <Bot className="h-5 w-5" />
            <div className="flex-1">
              <p className="text-sm font-bold leading-tight">Asistente</p>
              <p className="text-[11px] text-indigo-100">Preguntá dónde está algo, stock, clientes, presupuestos…</p>
            </div>
            {mensajes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMensajes([])
                  setError(null)
                }}
                title="Empezar de nuevo"
                className="rounded-lg p-1.5 hover:bg-indigo-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={() => setAbierto(false)} title="Cerrar" className="rounded-lg p-1.5 hover:bg-indigo-500">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-3 py-3 text-sm">
            {mensajes.length === 0 && (
              <div className="space-y-2 text-xs text-slate-500">
                <p>Por ejemplo:</p>
                {["¿Cuánto stock hay de riel?", "¿En qué estado está el presupuesto de Pérez?", "¿Qué instalaciones hay esta semana?", "¿Cómo agrego una alternativa a una cortina?"].map(
                  (ej) => (
                    <button
                      key={ej}
                      type="button"
                      onClick={() => setTexto(ej)}
                      className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-slate-700 hover:border-indigo-300"
                    >
                      {ej}
                    </button>
                  )
                )}
              </div>
            )}
            {mensajes.map((m, i) => (
              <div key={i} className={m.rol === "usuario" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 ${
                    m.rol === "usuario" ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {m.rol === "usuario" ? m.texto : renderTexto(m.texto)}
                </div>
              </div>
            ))}
            {pensando && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Buscando…
              </div>
            )}
            {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
            <div ref={finRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              enviar()
            }}
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-2"
          >
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  enviar()
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="Escribí tu pregunta…"
              className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!texto.trim() || pensando}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40"
              title="Enviar"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        title="Asistente"
        className="fixed bottom-4 right-4 z-50 inline-flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700"
      >
        {abierto ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  )
}
