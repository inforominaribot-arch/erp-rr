"use client"

// Módulo: Agenda & Instalación
// Agrega o modifica un trabajo sin comanda (arreglo, tapizado, reinstalación…) para un cliente.
// El cliente tiene que estar cargado; si no está, se crea acá mismo.

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, UserPlus, Wrench, X } from "lucide-react"
import { crearCliente } from "@/modules/clientes/actions"
import type { IClienteInstalacion, ITrabajoAgenda } from "../types"
import { guardarTrabajo } from "../actions-agenda"
import { TIPOS_TRABAJO, type TipoTrabajo } from "../lib/trabajos"

interface Props {
  clientes: IClienteInstalacion[]
  trabajo?: ITrabajoAgenda | null
  onCerrar: () => void
}

type Color = "verde" | "rojo" | "gris"

const COLORES: Array<{ valor: Color; texto: string; punto: string; activo: string }> = [
  { valor: "verde", texto: "Verde · normal", punto: "bg-emerald-500", activo: "border-emerald-500 bg-emerald-50 text-emerald-800" },
  { valor: "rojo", texto: "Rojo · urgente", punto: "bg-red-500", activo: "border-red-500 bg-red-50 text-red-800" },
  { valor: "gris", texto: "Gris · tentativa", punto: "bg-slate-400", activo: "border-slate-500 bg-slate-100 text-slate-800" },
]

const CAMPOS_CLIENTE = [
  ["nombre", "Nombre y apellido", 120],
  ["telefono", "Teléfono", 30],
  ["direccion", "Dirección", 200],
  ["localidad", "Localidad", 100],
] as const

const CAMPO = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900"
const sinTildes = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

export function TrabajoModal({ clientes, trabajo, onCerrar }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [cliente, setCliente] = useState<IClienteInstalacion | null>(trabajo?.cliente ?? null)
  const [busqueda, setBusqueda] = useState("")
  const [creando, setCreando] = useState(false)
  const [nuevo, setNuevo] = useState({ nombre: "", telefono: "", direccion: "", localidad: "" })

  const [tipo, setTipo] = useState<TipoTrabajo | "">((trabajo?.tipo as TipoTrabajo) ?? "")
  const [descripcion, setDescripcion] = useState(trabajo?.descripcion ?? "")
  const [fecha, setFecha] = useState(trabajo?.fecha.split("T")[0] ?? "")
  const [color, setColor] = useState<Color>(
    !trabajo ? "verde" : trabajo.estado === "TENTATIVA" ? "gris" : trabajo.urgente ? "rojo" : "verde"
  )
  const [horaInicio, setHoraInicio] = useState(trabajo?.horaInicio ?? "")
  const [horaFin, setHoraFin] = useState(trabajo?.horaFin ?? "")

  const encontrados = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    if (!q) return []
    return clientes.filter((c) => sinTildes(`${c.nombre} ${c.telefono ?? ""}`).includes(q)).slice(0, 20)
  }, [busqueda, clientes])

  const guardar = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!cliente && !creando) return setError("Elegí el cliente (o cargalo como nuevo).")
    if (!cliente && nuevo.nombre.trim().length < 2) return setError("Poné el nombre del cliente nuevo.")
    if (!tipo) return setError("Elegí qué trabajo es.")
    if (descripcion.trim().length < 3) return setError("Escribí qué hay que hacer.")
    if (color !== "gris" && horaInicio && horaFin && horaInicio >= horaFin) {
      return setError("La hora de inicio debe ser anterior a la de fin.")
    }

    startTransition(async () => {
      let elegido = cliente
      if (!elegido) {
        const creado = await crearCliente(nuevo)
        if (!creado.success) return setError(creado.error)
        elegido = creado.data
        // Si falla lo que sigue, el cliente ya quedó creado: no se vuelve a crear al reintentar
        setCliente(elegido)
        setCreando(false)
      }
      const res = await guardarTrabajo({
        id: trabajo?.id,
        clienteId: elegido.id,
        tipo,
        descripcion,
        fecha,
        horaInicio: color === "gris" ? "" : horaInicio,
        horaFin: color === "gris" ? "" : horaFin,
        color,
      })
      if (!res.success) return setError(res.error)
      router.refresh()
      onCerrar()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-600">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{trabajo ? "Modificar trabajo" : "Trabajo sin comanda"}</h2>
              <p className="text-xs text-slate-500">Arreglos, tapizados, reinstalaciones y otros</p>
            </div>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-slate-700">Cliente</p>
              {cliente ? (
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/50 px-3 py-2">
                  <div className="text-sm">
                    <p className="font-bold text-slate-900">{cliente.nombre}</p>
                    <p className="text-xs text-slate-500">
                      {[cliente.telefono, cliente.direccion, cliente.localidad].filter(Boolean).join(" · ") || "Sin datos de contacto"}
                    </p>
                  </div>
                  <button type="button" onClick={() => setCliente(null)} className="text-xs font-bold text-indigo-600 hover:underline">
                    Cambiar
                  </button>
                </div>
              ) : creando ? (
                <div className="mt-1 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">Cliente nuevo</span>
                    <button type="button" onClick={() => setCreando(false)} className="font-bold text-indigo-600 hover:underline">
                      Buscar uno cargado
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {CAMPOS_CLIENTE.map(([campo, texto, max]) => (
                      <label key={campo} className="text-xs font-semibold text-slate-700">
                        {texto}
                        <input
                          type={campo === "telefono" ? "tel" : "text"}
                          maxLength={max}
                          value={nuevo[campo]}
                          onChange={(e) => setNuevo((p) => ({ ...p, [campo]: e.target.value }))}
                          className={CAMPO}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <input
                    type="text"
                    aria-label="Buscar cliente"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return
                      e.preventDefault()
                      if (encontrados[0]) setCliente(encontrados[0])
                    }}
                    placeholder="Buscar por nombre o teléfono"
                    className={CAMPO}
                  />
                  {busqueda.trim() !== "" && (
                    <ul className="mt-1 max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                      {encontrados.map((c) => (
                        <li key={c.id}>
                          <button type="button" onClick={() => setCliente(c)} className="block w-full px-3 py-2 text-left hover:bg-indigo-50">
                            <span className="block text-sm font-bold text-slate-900">{c.nombre}</span>
                            <span className="block text-[11px] text-slate-500">
                              {[c.telefono, c.direccion, c.localidad].filter(Boolean).join(" · ")}
                            </span>
                          </button>
                        </li>
                      ))}
                      {encontrados.length === 0 && <li className="px-3 py-2 text-xs text-slate-500">No hay ningún cliente con ese nombre.</li>}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setNuevo((p) => ({ ...p, nombre: p.nombre || busqueda.trim() }))
                      setCreando(true)
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Cargar cliente nuevo
                  </button>
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700">¿Qué trabajo es?</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {TIPOS_TRABAJO.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tipo === t}
                    onClick={() => setTipo(t)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      tipo === t ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              ¿Qué hay que hacer?
              <textarea
                rows={3}
                maxLength={1000}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Ej.: cambiar la cadena del roller del living"
                className={CAMPO}
              />
            </label>

            <div>
              <p className="text-xs font-semibold text-slate-700">Color en el calendario</p>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {COLORES.map((c) => (
                  <button
                    key={c.valor}
                    type="button"
                    aria-pressed={color === c.valor}
                    onClick={() => setColor(c.valor)}
                    className={`flex items-center justify-center gap-2 rounded-lg border-2 px-2 py-2 text-xs font-bold ${
                      color === c.valor ? c.activo : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`h-3 w-3 shrink-0 rounded-full ${c.punto}`} />
                    {c.texto}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-slate-700">
                Día
                <input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} />
              </label>
              {color !== "gris" && (
                <>
                  <label className="text-xs font-semibold text-slate-700">
                    Desde (opcional)
                    <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} className={CAMPO} />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">
                    Hasta (opcional)
                    <input type="time" value={horaFin} onChange={(e) => setHoraFin(e.target.value)} className={CAMPO} />
                  </label>
                </>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 p-4">
            <button type="button" onClick={onCerrar} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isPending ? "Guardando..." : trabajo ? "Guardar cambios" : "Agregar a la agenda"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
