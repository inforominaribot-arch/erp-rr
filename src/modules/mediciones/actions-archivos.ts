"use server"

// Archivos de las aberturas desde la web: pedir el link de subida, registrar lo subido y borrar.

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { tienePermisoModuloMediciones } from "@/lib/auth"
import type { ActionResponse } from "@/types"
import type { IArchivoMedicion } from "./lib/archivos-tipos"
import {
  eliminarArchivo,
  iniciarSubidaArchivo,
  registrarArchivo,
  type ISubidaArchivo,
} from "./lib/archivos-servidor"

const iniciarSchema = z.object({
  itemMedicionId: z.string().min(1),
  nombre: z.string().min(1).max(300),
  tamano: z.number().int().min(0),
})

const confirmarSchema = z.object({
  itemMedicionId: z.string().min(1),
  ruta: z.string().min(1).max(400),
  nombre: z.string().min(1).max(300),
  mime: z.string().max(120).nullable().optional(),
  tamano: z.number().int().min(0),
})

const msg = (e: unknown, defecto: string) => (e instanceof Error && e.message ? e.message : defecto)

export async function pedirSubidaArchivo(input: z.infer<typeof iniciarSchema>): Promise<ActionResponse<ISubidaArchivo>> {
  const auth = await tienePermisoModuloMediciones(true)
  if (!auth.permitido) return { success: false, error: auth.error || "Sin permiso" }
  const datos = iniciarSchema.safeParse(input)
  if (!datos.success) return { success: false, error: "Datos del archivo inválidos" }
  try {
    return { success: true, data: await iniciarSubidaArchivo(datos.data) }
  } catch (e) {
    console.error("Error al preparar la subida:", e)
    return { success: false, error: msg(e, "No se pudo preparar la subida") }
  }
}

export async function confirmarArchivoSubido(
  input: z.infer<typeof confirmarSchema>
): Promise<ActionResponse<IArchivoMedicion>> {
  const auth = await tienePermisoModuloMediciones(true)
  if (!auth.permitido) return { success: false, error: auth.error || "Sin permiso" }
  const datos = confirmarSchema.safeParse(input)
  if (!datos.success) return { success: false, error: "Datos del archivo inválidos" }
  try {
    const archivo = await registrarArchivo({ ...datos.data, origen: "WEB", usuarioId: auth.usuarioId ?? null })
    revalidatePath("/mediciones")
    revalidatePath("/comandas")
    return { success: true, data: archivo }
  } catch (e) {
    console.error("Error al registrar el archivo:", e)
    return { success: false, error: msg(e, "No se pudo guardar el archivo") }
  }
}

export async function borrarArchivoMedicion(id: string): Promise<ActionResponse> {
  const auth = await tienePermisoModuloMediciones(true)
  if (!auth.permitido) return { success: false, error: auth.error || "Sin permiso" }
  if (!id || typeof id !== "string") return { success: false, error: "Archivo inválido" }
  try {
    await eliminarArchivo(id)
    revalidatePath("/mediciones")
    revalidatePath("/comandas")
    return { success: true, data: undefined }
  } catch (e) {
    console.error("Error al borrar el archivo:", e)
    return { success: false, error: msg(e, "No se pudo borrar el archivo") }
  }
}
