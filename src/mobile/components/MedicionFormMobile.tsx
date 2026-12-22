import React, { useEffect, useRef, useState } from "react"
import { ClienteSelectorMobile } from "./ClienteSelectorMobile"
import { ArchivosMedicionMobile } from "./ArchivosMedicionMobile"
import { AmbienteManager } from "@/modules/mediciones/components/ambiente-manager"
import {
  guardarMedicionLocal,
  obtenerCeldasMosquiteroLocales,
  obtenerTelasLocales,
  obtenerTelasTradicionalLocales,
} from "../services/storage-service"
import type { ICeldaMosquitero } from "@/modules/mediciones/lib/mosquiteros"
import type { IMedicionOffline, ITelaMedicion } from "@/modules/mediciones/types"
import { TelasListaProvider } from "@/modules/mediciones/components/selector-tela-lista"
import type { IClienteCache } from "@/modules/mediciones/lib/offline-storage"
import { ArrowLeft, Save, CheckCircle2, AlertCircle, FileText, Sparkles } from "lucide-react"

interface MedicionFormMobileProps {
  medicionExistente?: IMedicionOffline | null
  onVolver: () => void
  onGuardadoExitoso: () => void
}

export function MedicionFormMobile({
  medicionExistente,
  onVolver,
  onGuardadoExitoso,
}: MedicionFormMobileProps) {
  const [cliente, setCliente] = useState<IClienteCache | null>(
    medicionExistente
      ? {
          id: medicionExistente.clienteId,
          nombre: medicionExistente.clienteNombre,
          telefono: medicionExistente.clienteTelefono,
          direccion: medicionExistente.clienteDireccion,
          localidad: medicionExistente.clienteLocalidad,
        }
      : null
  )

  // Telas de la lista bajadas en la última sincronización (selector de tela en capas RS)
  const [telas, setTelas] = useState<ITelaMedicion[]>([])
  const [celdasMosquitero, setCeldasMosquitero] = useState<ICeldaMosquitero[]>([])
  const [telasTradicional, setTelasTradicional] = useState<string[]>([])
  useEffect(() => {
    obtenerTelasLocales().then(setTelas)
    obtenerCeldasMosquiteroLocales().then(setCeldasMosquitero)
    obtenerTelasTradicionalLocales().then(setTelasTradicional)
  }, [])

  const [ambientes, setAmbientes] = useState<any[]>(
    medicionExistente?.ambientes?.length
      ? medicionExistente.ambientes.map((a) => ({
          id: a.id,
          idLocal: a.idLocal,
          nombre: a.nombre,
          orden: a.orden,
          items: a.items || [],
        }))
      : [
          {
            idLocal: "amb_1",
            nombre: "Living",
            orden: 0,
            items: [],
          },
        ]
  )

  const [observaciones, setObservaciones] = useState<string>(
    medicionExistente?.observaciones || ""
  )
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  // Guardado automático: misma medición local en cada guardado; aviso chico que se va solo
  const idLocalRef = useRef(medicionExistente?.idLocal || `med_off_${Date.now()}`)
  const [avisoAuto, setAvisoAuto] = useState<string | null>(null)
  const timerAviso = useRef<ReturnType<typeof setTimeout> | null>(null)

  const contarCortinas = (lista: any[]) => lista.reduce((acc, amb) => acc + (amb.items?.length || 0), 0)
  const totalCortinas = contarCortinas(ambientes)

  function armarPayload(cliente: IClienteCache, ambientes: any[], observaciones: string): IMedicionOffline {
    return {
      idLocal: idLocalRef.current,
      idServidor: medicionExistente?.idServidor,
      clienteId: cliente.id,
      clienteNombre: cliente.nombre,
      clienteTelefono: cliente.telefono || null,
      clienteDireccion: cliente.direccion || null,
      clienteLocalidad: cliente.localidad || null,
      observaciones: observaciones.trim() || null,
      sincronizado: false,
      guardadoEn: new Date().toISOString(),
      actualizadoEnServidor: medicionExistente?.actualizadoEnServidor ?? null,
      bloqueada: medicionExistente?.bloqueada ?? false,
      errorSync: null,
      ambientes: ambientes
        .filter((a) => a.items && a.items.length > 0)
        .map((amb, aIdx) => ({
          id: amb.id || null,
          idLocal: amb.idLocal || amb.id || `amb_off_${aIdx}`,
          nombre: amb.nombre,
          orden: amb.orden ?? aIdx,
          items: amb.items.map((it: any, iIdx: number) => ({
            id: it.id || null,
            idLocal: it.idLocal || it.id || `item_off_${iIdx}`,
            descripcion: it.descripcion,
            ancho: Number(it.ancho),
            alto: Number(it.alto),
            cantidad: Number(it.cantidad || 1),
            caracteristicas: it.caracteristicas,
            observaciones: it.observaciones || null,
          })),
        })),
    }
  }

  /** Se guarda sola en la tablet cada vez que cambian las cortinas o los ambientes. */
  async function autoguardar(nuevos: any[]) {
    if (!cliente || contarCortinas(nuevos) === 0) return
    try {
      await guardarMedicionLocal(armarPayload(cliente, nuevos, observaciones))
      const hora = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false })
      setAvisoAuto(`Guardado ${hora}`)
    } catch {
      setAvisoAuto("No se pudo guardar")
    }
    if (timerAviso.current) clearTimeout(timerAviso.current)
    timerAviso.current = setTimeout(() => setAvisoAuto(null), 2500)
  }

  const cambiarAmbientes = (nuevos: any[]) => {
    setAmbientes(nuevos)
    autoguardar(nuevos)
  }

  const handleGuardar = async () => {
    setError(null)

    if (!cliente) {
      setError("Debes seleccionar o crear un cliente antes de guardar.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }

    if (totalCortinas === 0) {
      setError("Debes relevar al menos una cortina en algún ambiente.")
      return
    }

    const payload = armarPayload(cliente, ambientes, observaciones)

    try {
      await guardarMedicionLocal(payload)
      setGuardado(true)
      setTimeout(() => {
        onGuardadoExitoso()
      }, 600)
    } catch (err: any) {
      setError("Error al guardar en el almacenamiento local de la tablet.")
    }
  }

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">
      {/* Barra de cabecera */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <button
          type="button"
          onClick={onVolver}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 font-semibold text-sm px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al Listado
        </button>

        <div className="text-right">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {medicionExistente ? "Editar Medición" : "Nueva Medición en Obra"}
          </h2>
          <p className="text-xs text-slate-500">
            {totalCortinas} {totalCortinas === 1 ? "cortina relevada" : "cortinas relevadas"}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {guardado && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-800 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>¡Medición guardada en la tablet con éxito!</span>
        </div>
      )}

      {/* Aviso chico del guardado automático (abajo a la izquierda, no tapa nada) */}
      {avisoAuto && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-50 flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[10px] font-semibold text-white">
          <CheckCircle2 className="h-3 w-3" />
          {avisoAuto}
        </div>
      )}

      {/* Paso 1: Selección de Cliente */}
      <ClienteSelectorMobile
        clienteSeleccionado={cliente}
        onSeleccionarCliente={setCliente}
      />

      {/* Paso 2: Ambientes y Cortinas */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
        {!cliente && totalCortinas > 0 && (
          <p className="text-[11px] font-semibold text-amber-700">
            Elegí el cliente para que la medición se guarde automáticamente.
          </p>
        )}
        <TelasListaProvider telas={telas} celdasMosquitero={celdasMosquitero} telasTradicional={telasTradicional}>
          <AmbienteManager
            ambientes={ambientes}
            onAmbientesChange={cambiarAmbientes}
            bloquearAltasBajas={Boolean(medicionExistente?.bloqueada)}
          />
        </TelasListaProvider>
      </div>

      {/* Videos, fotos y audios de cada abertura (se suben al sincronizar) */}
      <ArchivosMedicionMobile
        medicionIdLocal={idLocalRef.current}
        medicionIdServidor={medicionExistente?.idServidor ?? null}
        ambientes={ambientes}
      />

      {/* Paso 3: Observaciones Generales */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-2">
        <label className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <FileText className="w-4 h-4 text-slate-500" />
          Observaciones Generales de la Obra
        </label>
        <textarea
          rows={3}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          placeholder="Detalles de colocación, andamios, accesos, notas para el taller..."
          className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
        />
      </div>

      {/* Botón de Guardado Flotante / Inferior */}
      <div className="pt-4 pb-8 flex items-center justify-end gap-3 border-t border-slate-200">
        <button
          type="button"
          onClick={onVolver}
          className="px-5 py-3 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors min-h-[48px]"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={handleGuardar}
          className="flex items-center gap-2 px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-base font-bold shadow-lg shadow-indigo-200 transition-all hover:scale-[1.01] active:scale-[0.99] min-h-[48px]"
        >
          <Save className="w-5 h-5" />
          Guardar Medición en Tablet
        </button>
      </div>
    </div>
  )
}
