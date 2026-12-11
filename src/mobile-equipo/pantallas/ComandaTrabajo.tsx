// La comanda de trabajo: el mismo formato unificado que imprime el ERP (solo lectura).

import { useEffect, useState } from "react"
import type { IComandaDetalle } from "@/modules/comandas/types"
import { ComandaImprimible } from "@/modules/comandas/components/comanda-imprimible"
import { obtenerComanda } from "../servicios/api"
import { Boton } from "./ui"

export function ComandaTrabajo({ comandaId, onError }: { comandaId: string; onError: (e: unknown) => void }) {
  const [comanda, setComanda] = useState<IComandaDetalle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    obtenerComanda(comandaId)
      .then((c) => vigente && setComanda(c))
      .catch((e) => {
        if (!vigente) return
        setError(e instanceof Error ? e.message : "No se pudo abrir la comanda.")
        onError(e)
      })
    return () => {
      vigente = false
    }
  }, [comandaId, intento, onError])

  if (error) {
    return (
      <div className="p-2">
        <p className="text-red-700">{error}</p>
        <Boton
          onClick={() => {
            setError(null)
            setIntento((n) => n + 1)
          }}
        >
          Probar de nuevo
        </Boton>
      </div>
    )
  }
  if (!comanda) return <p className="p-4 text-center text-slate-500">Abriendo la comanda…</p>

  return (
    <div className="comanda-movil -mx-3.5">
      <ComandaImprimible comanda={comanda} />
      <p className="py-3 text-center text-slate-500">Solo lectura</p>
    </div>
  )
}
