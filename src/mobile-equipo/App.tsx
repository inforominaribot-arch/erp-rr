// App del celular de Taller e Instalación ("RR Equipo").
// Instalación: ve Instalaciones (calendario) y Comandas; solo marca qué cortinas instaló.
// Taller: ve además Producción y marca cada cortina lista (se fabrica) o llegó (proveedor).
// Todo lo demás es solo lectura. Siempre con internet: no guarda nada para después.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import type { IDatosEquipo, IEventoEquipo } from "@/modules/equipo/types"
import { supabase } from "./servicios/supabase"
import { ErrorSesion, MODO_DEMO, marcarInstalacion, marcarProduccion, marcarTrabajo, obtenerDatos } from "./servicios/api"
import { Calendario } from "./pantallas/Calendario"
import { FichaTrabajo } from "./pantallas/FichaTrabajo"
import { MarcarInstalacion } from "./pantallas/MarcarInstalacion"
import { FichaProduccion, ListaProduccion } from "./pantallas/Produccion"
import { ListaComandas, ListaInstalaciones } from "./pantallas/Listas"
import { ComandaTrabajo } from "./pantallas/ComandaTrabajo"
import { CartelSemana } from "./pantallas/CartelSemana"
import { Ingreso } from "./pantallas/Ingreso"
import { Boton, hoyDia, numeroComanda } from "./pantallas/ui"

type Pestana = "produccion" | "calendario" | "instalaciones" | "comandas"
type Pantalla =
  | { tipo: "evento"; id: string }
  | { tipo: "marcar"; id: string }
  | { tipo: "comanda"; id: string }
  | { tipo: "ficha"; comandaId: string }

/** Cada cuánto se vuelven a pedir los datos con la app a la vista */
const INTERVALO_MS = 2 * 60_000

export function App() {
  const [sesion, setSesion] = useState<"cargando" | "afuera" | "adentro">(MODO_DEMO ? "adentro" : "cargando")
  const [mensajeIngreso, setMensajeIngreso] = useState<string | null>(null)
  const [datos, setDatos] = useState<IDatosEquipo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actualizando, setActualizando] = useState(false)
  const [pestana, setPestana] = useState<Pestana | null>(null)
  const [pila, setPila] = useState<Pantalla[]>([])
  const [cartelVisto, setCartelVisto] = useState(false)
  const [diaSel, setDiaSel] = useState(hoyDia())
  const [aviso, setAviso] = useState<string | null>(null)
  const [marcando, setMarcando] = useState<string | null>(null)
  const contenido = useRef<HTMLDivElement>(null)

  // ── Sesión ──
  useEffect(() => {
    if (MODO_DEMO) return
    supabase.auth.getSession().then(({ data }) => setSesion(data.session ? "adentro" : "afuera"))
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSesion(s ? "adentro" : "afuera")
      if (!s) {
        setDatos(null)
        setPila([])
        setPestana(null)
        setCartelVisto(false)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const manejarError = useCallback((e: unknown) => {
    if (e instanceof ErrorSesion) {
      setMensajeIngreso(e.message)
      void supabase.auth.signOut()
      return
    }
    setError(e instanceof Error ? e.message : "Algo salió mal.")
  }, [])

  // ── Datos ──
  const actualizar = useCallback(async () => {
    setActualizando(true)
    try {
      const d = await obtenerDatos()
      setDatos(d)
      setError(null)
      setPestana((p) => p ?? (d.usuario.puedeProduccion ? "produccion" : "calendario"))
    } catch (e) {
      manejarError(e)
    } finally {
      setActualizando(false)
    }
  }, [manejarError])

  useEffect(() => {
    if (sesion !== "adentro") return
    const primera = setTimeout(() => void actualizar(), 0)
    const siSeVe = () => {
      if (!document.hidden) void actualizar()
    }
    const intervalo = setInterval(siSeVe, INTERVALO_MS)
    document.addEventListener("visibilitychange", siSeVe)
    return () => {
      clearTimeout(primera)
      clearInterval(intervalo)
      document.removeEventListener("visibilitychange", siSeVe)
    }
  }, [sesion, actualizar])

  // ── Navegación: el botón "atrás" del celular vuelve a la pantalla anterior ──
  useEffect(() => {
    const alVolver = () => setPila((p) => p.slice(0, -1))
    window.addEventListener("popstate", alVolver)
    return () => window.removeEventListener("popstate", alVolver)
  }, [])
  const ir = (p: Pantalla) => {
    window.history.pushState({ pantalla: pila.length + 1 }, "")
    setPila((prev) => [...prev, p])
    contenido.current?.scrollTo(0, 0)
  }
  const volver = () => window.history.back()
  const cambiarPestana = (p: Pestana) => {
    if (pila.length) window.history.go(-pila.length)
    setPila([])
    setPestana(p)
    contenido.current?.scrollTo(0, 0)
  }

  const mostrarAviso = (texto: string) => {
    setAviso(texto)
    setTimeout(() => setAviso((a) => (a === texto ? null : a)), 3500)
  }

  // ── Marcas ──
  async function marcarCortina(itemId: string, listo: boolean) {
    setMarcando(itemId)
    try {
      const { comandaLista } = await marcarProduccion(itemId, listo)
      // Se ve al instante; después se trae todo de nuevo del ERP
      setDatos((d) =>
        d && {
          ...d,
          produccion: d.produccion.map((f) => ({
            ...f,
            cortinas: f.cortinas.map((x) => (x.id === itemId ? { ...x, listo } : x)),
          })),
        }
      )
      mostrarAviso(comandaLista && listo ? "✔ ¡Todas listas! Se avisó a Administración." : listo ? "✔ Marcada" : "Desmarcada")
      void actualizar()
    } catch (e) {
      manejarError(e)
      mostrarAviso("No se pudo guardar. Probá de nuevo.")
    } finally {
      setMarcando(null)
    }
  }

  async function guardarInstalacion(evento: IEventoEquipo, itemIds: string[], comentario: string) {
    try {
      const res = await marcarInstalacion(evento.id, itemIds, comentario)
      await actualizar()
      volver()
      mostrarAviso(
        res.estado === "COMPLETADA" ? "✔ Guardado: instalación completa" : "✔ Guardado en parte. Se avisó a Administración."
      )
    } catch (e) {
      manejarError(e)
      alert(e instanceof Error ? e.message : "No se pudo guardar.")
    }
  }

  async function guardarTrabajoHecho(evento: IEventoEquipo, comentario: string) {
    try {
      await marcarTrabajo(evento.id, comentario)
      await actualizar()
      volver()
      mostrarAviso("✔ Guardado: trabajo terminado")
    } catch (e) {
      manejarError(e)
      alert(e instanceof Error ? e.message : "No se pudo guardar.")
    }
  }

  async function salir() {
    if (!confirm("¿Cerrar la sesión en este celular?")) return
    await supabase.auth.signOut()
  }

  // ── Pantallas ──
  if (sesion === "cargando") return <p className="p-6 text-center text-slate-500">Cargando…</p>
  if (sesion === "afuera") return <Ingreso mensaje={mensajeIngreso} />
  if (!datos || !pestana) {
    return (
      <div className="p-6 text-center">
        {error ? (
          <>
            <p className="font-bold text-red-700">{error}</p>
            <Boton onClick={actualizar} disabled={actualizando}>
              {actualizando ? "Probando…" : "Probar de nuevo"}
            </Boton>
          </>
        ) : (
          <p className="text-slate-500">Trayendo los datos…</p>
        )}
      </div>
    )
  }

  const { usuario, eventos } = datos
  const tope = pila[pila.length - 1]
  const evento = (id: string) => eventos.find((e) => e.id === id)
  let titulo = ""
  let subtitulo = ""
  let cuerpo: ReactNode = null

  if (tope?.tipo === "evento" || tope?.tipo === "marcar") {
    const e = evento(tope.id)
    if (!e) cuerpo = <p className="p-4 text-slate-500">Este trabajo ya no está en la lista.</p>
    else if (tope.tipo === "evento") {
      titulo = e.cliente.nombre
      subtitulo = "Datos del trabajo"
      cuerpo = (
        <FichaTrabajo
          evento={e}
          usuario={usuario}
          onVerComanda={() => ir({ tipo: "comanda", id: e.comandaId })}
          onMarcar={() => ir({ tipo: "marcar", id: e.id })}
          onTrabajoHecho={(com) => guardarTrabajoHecho(e, com)}
        />
      )
    } else {
      titulo = "Marcar instalación"
      subtitulo = e.cliente.nombre
      cuerpo = <MarcarInstalacion evento={e} onGuardar={(ids, com) => guardarInstalacion(e, ids, com)} />
    }
  } else if (tope?.tipo === "comanda") {
    const c = datos.comandas.find((x) => x.id === tope.id)
    titulo = "Comanda de trabajo"
    subtitulo = c ? `${numeroComanda(c.numero)} · ${c.cliente}` : ""
    cuerpo = <ComandaTrabajo comandaId={tope.id} onError={manejarError} />
  } else if (tope?.tipo === "ficha") {
    const f = datos.produccion.find((x) => x.comandaId === tope.comandaId)
    titulo = f?.cliente ?? "Producción"
    subtitulo = f ? `Producción · ${numeroComanda(f.comandaNumero)}` : ""
    cuerpo = f ? (
      <FichaProduccion
        ficha={f}
        marcando={marcando}
        onMarcar={marcarCortina}
        onVerComanda={() => ir({ tipo: "comanda", id: f.comandaId })}
      />
    ) : (
      <p className="p-4 text-slate-500">Esta comanda ya no está en Producción.</p>
    )
  } else if (pestana === "produccion") {
    titulo = "Producción"
    subtitulo = "Una ficha por cliente"
    cuerpo = <ListaProduccion fichas={datos.produccion} onAbrir={(f) => ir({ tipo: "ficha", comandaId: f.comandaId })} />
  } else if (pestana === "calendario") {
    titulo = "Calendario"
    subtitulo = "Instalaciones"
    cuerpo = (
      <Calendario eventos={eventos} diaSeleccionado={diaSel} onElegirDia={setDiaSel} onAbrir={(e) => ir({ tipo: "evento", id: e.id })} />
    )
  } else if (pestana === "instalaciones") {
    titulo = "Instalaciones"
    subtitulo = "Agendadas y por agendar"
    cuerpo = <ListaInstalaciones eventos={eventos} onAbrir={(e) => ir({ tipo: "evento", id: e.id })} />
  } else {
    titulo = "Comandas"
    subtitulo = "Comandas de trabajo"
    cuerpo = <ListaComandas comandas={datos.comandas} onAbrir={(id) => ir({ tipo: "comanda", id })} />
  }

  const pestanas: Array<[Pestana, string, string]> = [
    ...(usuario.puedeProduccion ? ([["produccion", "🧵", "Producción"]] as Array<[Pestana, string, string]>) : []),
    ["calendario", "📅", "Calendario"],
    ["instalaciones", "🔧", "Instalac."],
    ["comandas", "📋", "Comandas"],
  ]
  // El cartel de la semana es para quien instala (no para Administración, que ve el ERP)
  const verCartel = !cartelVisto && usuario.rol === "INSTALACION"

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex min-h-16 items-center gap-2.5 bg-indigo-700 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        {tope && (
          <button type="button" onClick={volver} aria-label="Volver" className="h-12 w-12 flex-none rounded-xl bg-white/20 text-2xl">
            ←
          </button>
        )}
        <h1 className="min-w-0 flex-1 text-[21px] font-extrabold leading-tight">
          <span className="block truncate">{titulo}</span>
          {subtitulo && <small className="block truncate text-[15px] font-medium opacity-85">{subtitulo}</small>}
        </h1>
        {!tope && (
          <>
            <button
              type="button"
              onClick={actualizar}
              aria-label="Actualizar"
              className={`h-12 w-12 flex-none rounded-xl bg-white/20 text-xl ${actualizando ? "animate-spin" : ""}`}
            >
              ⟳
            </button>
            <button type="button" onClick={salir} className="h-12 flex-none rounded-xl bg-white/20 px-3 text-[15px] font-bold">
              Salir
            </button>
          </>
        )}
      </header>

      {error && (
        <div className="bg-red-50 px-4 py-2 text-[15px] font-bold text-red-700">
          {error}{" "}
          <button type="button" className="underline" onClick={actualizar}>
            Reintentar
          </button>
        </div>
      )}

      <div ref={contenido} className="flex-1 overflow-y-auto p-3.5">
        {cuerpo}
      </div>

      <nav className="flex border-t border-slate-300 bg-white pb-[env(safe-area-inset-bottom)]">
        {pestanas.map(([clave, icono, texto]) => (
          <button
            key={clave}
            type="button"
            onClick={() => cambiarPestana(clave)}
            className={`flex flex-1 flex-col items-center gap-0.5 px-0.5 pb-3 pt-2.5 text-[15px] font-bold ${
              pestana === clave && !tope ? "bg-indigo-50 text-indigo-700" : "text-slate-600"
            }`}
          >
            <span className="text-2xl">{icono}</span>
            {texto}
          </button>
        ))}
      </nav>

      {aviso && (
        <div role="status" className="absolute inset-x-3 bottom-24 z-30 rounded-2xl bg-green-700 px-4 py-3.5 font-extrabold text-white shadow-xl">
          {aviso}
        </div>
      )}

      {verCartel && (
        <CartelSemana
          eventos={eventos}
          onCerrar={() => setCartelVisto(true)}
          onAbrir={(e) => {
            setCartelVisto(true)
            setPestana("calendario")
            setDiaSel(e.fecha)
            ir({ tipo: "evento", id: e.id })
          }}
        />
      )}
    </div>
  )
}
