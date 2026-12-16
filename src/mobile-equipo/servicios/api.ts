// Pedidos al ERP (/api/equipo/*) con el token del usuario que entró.
// En desarrollo, con ?demo en la dirección, usa datos inventados y no toca la base.

import type { IComandaDetalle } from "@/modules/comandas/types"
import type { IDatosEquipo, RolEquipo } from "@/modules/equipo/types"
import { supabase } from "./supabase"
import * as demo from "./demo"

// erp-rr.vercel.app es de otra empresa: el ERP está publicado en rr-erp-rr-57d6.vercel.app
const ERP_URL = (import.meta.env.VITE_ERP_URL || "https://rr-erp-rr-57d6.vercel.app").replace(/\/+$/, "")
const SEGUNDOS_ESPERA = 20

const parametros = new URLSearchParams(window.location.search)
/** Solo en desarrollo: datos de prueba sin conexión al ERP */
export const MODO_DEMO = import.meta.env.DEV && parametros.has("demo")
/** Solo en desarrollo: ver la app como otro rol (el ERP lo respeta solo en desarrollo) */
const ROL_PRUEBA = import.meta.env.DEV ? (parametros.get("rol") as RolEquipo | null) : null

export class ErrorSesion extends Error {}

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new ErrorSesion("Tenés que volver a entrar.")

  const corte = new AbortController()
  const espera = setTimeout(() => corte.abort(), SEGUNDOS_ESPERA * 1000)
  try {
    const resp = await fetch(`${ERP_URL}${ruta}`, {
      ...init,
      signal: corte.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(ROL_PRUEBA ? { "x-rol-prueba": ROL_PRUEBA } : {}),
      },
    })
    const json = await resp.json().catch(() => null)
    if (resp.status === 401) throw new ErrorSesion(json?.error || "Tenés que volver a entrar.")
    if (!resp.ok || !json?.success) throw new Error(json?.error || "No se pudo conectar con el sistema.")
    return json as T
  } catch (e) {
    if (e instanceof ErrorSesion) throw e
    if (e instanceof Error && e.name === "AbortError") throw new Error("El sistema tardó demasiado. Probá de nuevo.")
    if (e instanceof Error && e.message !== "Failed to fetch") throw e
    throw new Error("Sin conexión. Revisá internet y probá de nuevo.")
  } finally {
    clearTimeout(espera)
  }
}

export async function obtenerDatos(): Promise<IDatosEquipo> {
  if (MODO_DEMO) return demo.datos(ROL_PRUEBA ?? "TALLER")
  const { usuario, eventos, comandas, produccion } = await pedir<IDatosEquipo>("/api/equipo/datos")
  return { usuario, eventos, comandas, produccion }
}

export async function obtenerComanda(id: string): Promise<IComandaDetalle> {
  if (MODO_DEMO) return demo.comanda(id)
  const { comanda } = await pedir<{ comanda: IComandaDetalle }>(`/api/equipo/comanda?id=${encodeURIComponent(id)}`)
  return comanda
}

/** Taller: cortina lista (se fabrica) o llegó (proveedor). Devuelve si la comanda quedó toda lista. */
export async function marcarProduccion(itemId: string, listo: boolean): Promise<{ comandaLista: boolean }> {
  if (MODO_DEMO) return demo.marcarProduccion(itemId, listo)
  const { comandaLista } = await pedir<{ comandaLista: boolean }>("/api/equipo/produccion", {
    method: "POST",
    body: JSON.stringify({ itemId, listo }),
  })
  return { comandaLista }
}

/** Trabajo sin comanda (arreglo, tapizado…) terminado */
export async function marcarTrabajo(trabajoId: string, comentario: string): Promise<void> {
  if (MODO_DEMO) return demo.marcarTrabajo(trabajoId)
  await pedir("/api/equipo/trabajo", {
    method: "POST",
    body: JSON.stringify({ trabajoId, comentario: comentario.trim() || null }),
  })
}

/** Instalador: cortinas colocadas en esta visita */
export async function marcarInstalacion(
  instalacionId: string,
  itemIds: string[],
  comentario: string
): Promise<{ estado: "PARCIAL" | "COMPLETADA"; faltan: number }> {
  if (MODO_DEMO) return demo.marcarInstalacion(instalacionId, itemIds)
  const { estado, faltan } = await pedir<{ estado: "PARCIAL" | "COMPLETADA"; faltan: number }>("/api/equipo/instalacion", {
    method: "POST",
    body: JSON.stringify({ instalacionId, itemIds, comentario: comentario.trim() || null }),
  })
  return { estado, faltan }
}
