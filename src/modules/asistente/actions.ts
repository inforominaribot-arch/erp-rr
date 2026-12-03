"use server"

// Módulo: Asistente
// Chat de ayuda para administración con Gemini: responde dónde está cada cosa, cómo se hace algo
// y consulta datos con herramientas de solo lectura.

import { obtenerUsuarioActual } from "@/lib/auth"
import type { ActionResponse } from "@/types"
import { instruccionesAsistente } from "./lib/guia"
import { DECLARACIONES, ejecutarHerramienta } from "./lib/herramientas"

export interface MensajeAsistente {
  rol: "usuario" | "asistente"
  texto: string
}

const MODELOS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3-flash-preview"]
const MAX_VUELTAS_HERRAMIENTAS = 6
const MAX_MENSAJES = 20
const MAX_LARGO_MENSAJE = 2000

interface ParteGemini {
  text?: string
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string }
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string }
  thought?: boolean
}
interface ContenidoGemini {
  role: "user" | "model"
  parts: ParteGemini[]
}

const ROLES_PERMITIDOS = ["ADMIN_GENERAL", "ADMINISTRACION"]

async function llamarGemini(apiKey: string, cuerpo: unknown): Promise<ContenidoGemini> {
  let ultimoError = ""
  for (const modelo of MODELOS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(cuerpo),
      }
    )
    if (!res.ok) {
      ultimoError = `${modelo}: ${res.status} ${(await res.text()).slice(0, 300)}`
      continue
    }
    const json = await res.json()
    const contenido = json?.candidates?.[0]?.content as ContenidoGemini | undefined
    if (contenido?.parts?.length) return { role: "model", parts: contenido.parts }
    ultimoError = `${modelo}: respuesta vacía`
  }
  throw new Error(ultimoError || "Gemini no respondió")
}

export async function preguntarAsistente(
  historial: MensajeAsistente[]
): Promise<ActionResponse<{ respuesta: string }>> {
  try {
    const usuario = await obtenerUsuarioActual()
    const enDesarrollo = process.env.NODE_ENV === "development"
    if (!usuario && !enDesarrollo) return { success: false, error: "No autenticado" }
    if (usuario && !ROLES_PERMITIDOS.includes(usuario.rol)) {
      return { success: false, error: "El asistente es solo para administración" }
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
    if (!apiKey) return { success: false, error: "Falta configurar GEMINI_API_KEY" }

    const mensajes = historial
      .filter((m) => m.texto?.trim())
      .slice(-MAX_MENSAJES)
      .map<ContenidoGemini>((m) => ({
        role: m.rol === "usuario" ? "user" : "model",
        parts: [{ text: m.texto.slice(0, MAX_LARGO_MENSAJE) }],
      }))
    if (mensajes.length === 0 || mensajes[mensajes.length - 1].role !== "user") {
      return { success: false, error: "No hay pregunta" }
    }

    const hoy = new Date().toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "America/Argentina/Buenos_Aires",
    })
    const sistema = instruccionesAsistente(usuario?.nombre ?? "administración", hoy)

    const contenidos = [...mensajes]
    for (let vuelta = 0; vuelta <= MAX_VUELTAS_HERRAMIENTAS; vuelta++) {
      const respuesta = await llamarGemini(apiKey, {
        systemInstruction: { parts: [{ text: sistema }] },
        contents: contenidos,
        tools: vuelta < MAX_VUELTAS_HERRAMIENTAS ? [{ functionDeclarations: DECLARACIONES }] : undefined,
        generationConfig: { temperature: 0.2 },
      })
      const llamadas = respuesta.parts.filter((p) => p.functionCall)
      if (llamadas.length === 0) {
        const texto = respuesta.parts
          .filter((p) => p.text && !p.thought)
          .map((p) => p.text)
          .join("")
          .trim()
        return { success: true, data: { respuesta: texto || "No encontré una respuesta. ¿Podés preguntarlo de otra forma?" } }
      }
      // Se devuelve el turno del modelo tal cual (incluye las firmas de razonamiento que pide Gemini)
      contenidos.push(respuesta)
      const resultados = await Promise.all(
        llamadas.map(async (p) => ({
          functionResponse: {
            ...(p.functionCall!.id ? { id: p.functionCall!.id } : {}),
            name: p.functionCall!.name,
            response: { resultado: await ejecutarHerramienta(p.functionCall!.name, p.functionCall!.args ?? {}) },
          },
        }))
      )
      contenidos.push({ role: "user", parts: resultados })
    }
    return { success: true, data: { respuesta: "La consulta quedó muy larga. ¿Podés hacerla más concreta?" } }
  } catch (error) {
    console.error("Error del asistente:", error)
    return { success: false, error: "El asistente no pudo responder ahora. Probá de nuevo en un rato." }
  }
}
