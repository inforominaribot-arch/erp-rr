"use client"

// Campana de la barra superior: avisa lo que llegó desde la tablet y desde la app del celular de Taller e Instalación.
// Consulta cada minuto mientras la pestaña está a la vista. Los avisos que piden agendar algo
// (cliente listo para instalar, instalación en parte) además salen unos segundos debajo de la campana.

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, Tablet, CheckCircle2, CircleDashed, Tag, X } from "lucide-react"

interface IAviso {
  id: string
  tipo: string
  mensaje: string
  medicionId: string | null
  clienteId: string | null
  arquitectoId: string | null
  leida: boolean
  creadoEn: string
}

const INTERVALO_MS = 60_000
const SEGUNDOS_EMERGENTE = 8

/** Avisos de la app del celular: salen unos segundos debajo de la campana y llevan a Instalaciones */
const TIPOS_EMERGENTES = ["COMANDA_LISTA", "INSTALACION_PARCIAL", "INSTALACION_COMPLETA"]
/** Los avisos que ya salieron en esta compu (para no repetirlos al recargar) */
const CLAVE_MOSTRADOS = "rr-avisos-emergentes-vistos"
/** Solo salen los avisos recientes: uno viejo sin leer queda en la lista, sin popup */
const MINUTOS_RECIENTE = 30

function leerMostrados(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_MOSTRADOS) || "[]")
  } catch {
    return []
  }
}

const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })

export function NotificacionesCampana() {
  const router = useRouter()
  const [abierta, setAbierta] = useState(false)
  const [avisos, setAvisos] = useState<IAviso[]>([])
  const [noLeidas, setNoLeidas] = useState(0)
  const [emergente, setEmergente] = useState<IAviso | null>(null)
  const contenedor = useRef<HTMLDivElement>(null)

  // Mostrar unos segundos el aviso nuevo de la app (el más reciente que todavía no salió)
  const mostrarEmergentes = useCallback((lista: IAviso[]) => {
    const vistos = leerMostrados()
    const limite = Date.now() - MINUTOS_RECIENTE * 60_000
    const nuevos = lista.filter(
      (a) =>
        !a.leida &&
        TIPOS_EMERGENTES.includes(a.tipo) &&
        new Date(a.creadoEn).getTime() > limite &&
        !vistos.includes(`${a.id}:${a.creadoEn}`)
    )
    if (nuevos.length === 0) return
    localStorage.setItem(
      CLAVE_MOSTRADOS,
      JSON.stringify([...nuevos.map((a) => `${a.id}:${a.creadoEn}`), ...vistos].slice(0, 100))
    )
    setEmergente(nuevos[0])
  }, [])

  useEffect(() => {
    if (!emergente) return
    const t = setTimeout(() => setEmergente(null), SEGUNDOS_EMERGENTE * 1000)
    return () => clearTimeout(t)
  }, [emergente])

  const consultar = useCallback(async () => {
    try {
      const resp = await fetch("/api/notificaciones", { cache: "no-store" })
      if (!resp.ok) return
      const data = await resp.json()
      if (data.success) {
        setAvisos(data.avisos)
        setNoLeidas(data.noLeidas)
        mostrarEmergentes(data.avisos)
      }
    } catch {
      // Sin conexión: se vuelve a intentar en la próxima consulta
    }
  }, [mostrarEmergentes])

  useEffect(() => {
    const consultarSiSeVe = () => {
      if (!document.hidden) consultar()
    }
    consultarSiSeVe()
    const intervalo = setInterval(consultarSiSeVe, INTERVALO_MS)
    document.addEventListener("visibilitychange", consultarSiSeVe)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener("visibilitychange", consultarSiSeVe)
    }
  }, [consultar])

  // Cerrar al tocar afuera
  useEffect(() => {
    if (!abierta) return
    const alTocar = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierta(false)
    }
    document.addEventListener("mousedown", alTocar)
    return () => document.removeEventListener("mousedown", alTocar)
  }, [abierta])

  async function marcar(cuerpo: { id: string } | { todas: true }) {
    await fetch("/api/notificaciones", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    }).catch(() => null)
    await consultar()
  }

  function abrirAviso(aviso: IAviso) {
    setAbierta(false)
    setEmergente(null)
    if (!aviso.leida) void marcar({ id: aviso.id })
    if (TIPOS_EMERGENTES.includes(aviso.tipo)) router.push("/instalaciones")
    else if (aviso.tipo === "DESCUENTO_VENCIDO") router.push("/proveedores/descuentos")
    else if (aviso.medicionId) router.push(`/mediciones/${aviso.medicionId}`)
    else if (aviso.clienteId) router.push(`/clientes/${aviso.clienteId}`)
    else if (aviso.arquitectoId && aviso.tipo !== "ARQUITECTO_BORRADO") router.push(`/arquitectos/${aviso.arquitectoId}`)
  }

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        onClick={() => setAbierta((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 active:scale-95 transition-transform"
        aria-label={noLeidas > 0 ? `Notificaciones: ${noLeidas} sin leer` : "Notificaciones"}
        title="Avisos de la tablet y del celular"
      >
        <Bell className="h-4 w-4" />
        {noLeidas > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {noLeidas > 99 ? "99+" : noLeidas}
          </span>
        )}
      </button>

      {emergente && !abierta && (
        <div
          role="status"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] animate-in fade-in slide-in-from-top-2 duration-300"
        >
          <div className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 border-l-2 border-t-2 border-emerald-500 bg-white" />
          <div className="flex items-start gap-2.5 rounded-xl border-2 border-emerald-500 bg-white p-3 shadow-xl">
            <button type="button" onClick={() => abrirAviso(emergente)} className="flex min-w-0 flex-1 items-start gap-2.5 text-left">
              <IconoAviso tipo={emergente.tipo} leida={false} grande />
              <span className="min-w-0">
                <span className="block text-[11px] font-black uppercase tracking-wide text-emerald-700">
                  {emergente.tipo === "COMANDA_LISTA"
                    ? "Listo para instalar"
                    : emergente.tipo === "INSTALACION_PARCIAL"
                    ? "Instalación en parte"
                    : "Instalación completa"}
                </span>
                <span className="block text-sm font-bold text-slate-900">{emergente.mensaje}</span>
                <span className="block text-[11px] text-slate-500">Tocá para ir al calendario de instalaciones</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setEmergente(null)}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Cerrar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {abierta && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
            <span className="text-xs font-bold text-slate-900">Avisos de la tablet y del celular</span>
            {noLeidas > 0 && (
              <button
                type="button"
                onClick={() => marcar({ todas: true })}
                className="text-[11px] font-bold text-indigo-600 hover:underline"
              >
                Marcar todo como leído
              </button>
            )}
          </div>
          {avisos.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500">Todavía no hay avisos.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {avisos.map((aviso) => (
                <li key={aviso.id}>
                  <button
                    type="button"
                    onClick={() => abrirAviso(aviso)}
                    className={`flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-slate-50 ${
                      aviso.leida ? "" : "bg-indigo-50/60"
                    }`}
                  >
                    <IconoAviso tipo={aviso.tipo} leida={aviso.leida} />
                    <span className="min-w-0">
                      <span className={`block text-xs text-slate-900 ${aviso.leida ? "font-medium" : "font-bold"}`}>
                        {aviso.mensaje}
                      </span>
                      <span className="block text-[10px] text-slate-500">{fechaCorta(aviso.creadoEn)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function IconoAviso({ tipo, leida, grande = false }: { tipo: string; leida: boolean; grande?: boolean }) {
  const tam = grande ? "h-5 w-5" : "h-3.5 w-3.5"
  if (tipo === "COMANDA_LISTA" || tipo === "INSTALACION_COMPLETA") {
    return <CheckCircle2 className={`mt-0.5 ${tam} shrink-0 ${leida ? "text-slate-400" : "text-emerald-600"}`} />
  }
  if (tipo === "DESCUENTO_VENCIDO") {
    return <Tag className={`mt-0.5 ${tam} shrink-0 ${leida ? "text-slate-400" : "text-rose-600"}`} />
  }
  if (tipo === "INSTALACION_PARCIAL") {
    return <CircleDashed className={`mt-0.5 ${tam} shrink-0 ${leida ? "text-slate-400" : "text-amber-600"}`} />
  }
  return <Tablet className={`mt-0.5 ${tam} shrink-0 ${leida ? "text-slate-400" : "text-indigo-600"}`} />
}
