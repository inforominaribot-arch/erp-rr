// Módulo: Agenda & Instalación
// Schemas de validación Zod end-to-end

import { z } from "zod"

import { TIPOS_TRABAJO, VALORES_MOTIVO } from "./lib/trabajos"

const horaRegex = /^([01]\d|2[0-3]):([0-5]\d)$/

export const agendarInstalacionSchema = z.object({
  comandaId: z.string().uuid({ message: "La comanda seleccionada no es válida" }),
  fecha: z.string().min(1, { message: "Debe ingresar una fecha de instalación" }),
  horaInicio: z
    .string()
    .regex(horaRegex, { message: "Hora de inicio inválida (formato HH:MM)" })
    .optional()
    .or(z.literal("")),
  horaFin: z
    .string()
    .regex(horaRegex, { message: "Hora de fin inválida (formato HH:MM)" })
    .optional()
    .or(z.literal("")),
  notas: z.string().max(5000, { message: "Las notas no pueden superar 5000 caracteres" }).optional().nullable(),
  // Color en el calendario: rojo (urgente / adelantada) o verde (normal)
  urgente: z.boolean().optional(),
})

export const reprogramarInstalacionSchema = z.object({
  id: z.string().uuid({ message: "ID de instalación inválido" }),
  fecha: z.string().min(1, { message: "Debe ingresar una fecha de instalación" }),
  horaInicio: z
    .string()
    .regex(horaRegex, { message: "Hora de inicio inválida (formato HH:MM)" })
    .optional()
    .or(z.literal("")),
  horaFin: z
    .string()
    .regex(horaRegex, { message: "Hora de fin inválida (formato HH:MM)" })
    .optional()
    .or(z.literal("")),
  notas: z.string().max(5000, { message: "Las notas no pueden superar 5000 caracteres" }).optional().nullable(),
  // Color en el calendario: rojo (urgente / adelantada) o verde (normal)
  urgente: z.boolean().optional(),
})

export const bloqueoAgendaSchema = z.object({
  usuarioId: z.string().uuid().optional().nullable().or(z.literal("")),
  fecha: z.string().min(1, { message: "Debe indicar la fecha del bloqueo" }),
  horaInicio: z.string().regex(horaRegex, { message: "Hora de inicio inválida (formato HH:MM)" }),
  horaFin: z.string().regex(horaRegex, { message: "Hora de fin inválida (formato HH:MM)" }),
  motivo: z.string().min(3, { message: "El motivo debe tener al menos 3 caracteres (ej. 'Turno médico')" }),
}).refine(
  (data) => {
    if (data.horaInicio && data.horaFin) {
      return data.horaInicio < data.horaFin
    }
    return true
  },
  {
    message: "La hora de inicio debe ser anterior a la hora de fin",
    path: ["horaFin"],
  }
)

export const completarInstalacionSchema = z.object({
  id: z.string().uuid({ message: "ID de instalación inválido" }),
  observacionesFinales: z.string().max(1000).optional().nullable(),
})

export const cancelarInstalacionSchema = z.object({
  id: z.string().uuid({ message: "ID de instalación inválido" }),
  motivo: z.string().max(500).optional().nullable(),
})

export const toggleMaterialesListosSchema = z.object({
  id: z.string().uuid({ message: "ID de instalación inválido" }),
  materialesListos: z.boolean(),
})

const horaOpcional = z
  .string()
  .regex(horaRegex, { message: "Horario inválido (formato HH:MM)" })
  .optional()
  .or(z.literal(""))
const diaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Elegí el día" })

export const volverATentativaSchema = z.object({
  instalacionId: z.string().uuid({ message: "ID de instalación inválido" }),
  fecha: diaSchema,
  /** Cortinas que estaban colocadas y hay que terminar */
  faltanIds: z.array(z.string().uuid()).max(200),
  /** Cortinas a rehacer, con el motivo (se cuentan los errores) */
  rehacer: z
    .array(
      z
        .object({
          itemId: z.string().uuid(),
          motivo: z.enum(VALORES_MOTIVO, { message: "Elegí por qué hay que rehacer la cortina" }),
          detalle: z.string().trim().max(300).optional(),
        })
        .refine((r) => r.motivo !== "OTRO" || Boolean(r.detalle), {
          message: "Escribí el motivo por el que hay que rehacer la cortina",
        })
    )
    .max(200),
})

export const cambiarDiaTentativoSchema = z.object({
  comandaId: z.string().uuid({ message: "Elegí la comanda" }),
  fecha: diaSchema,
})

export const trabajoSchema = z
  .object({
    id: z.string().uuid().optional(),
    clienteId: z.string().uuid({ message: "Elegí el cliente" }),
    tipo: z.enum(TIPOS_TRABAJO, { message: "Elegí qué trabajo es" }),
    descripcion: z
      .string()
      .trim()
      .min(3, { message: "Escribí qué hay que hacer" })
      .max(1000, { message: "La descripción no puede superar 1000 caracteres" }),
    fecha: diaSchema,
    horaInicio: horaOpcional,
    horaFin: horaOpcional,
    /** verde = normal · rojo = urgente · gris = tentativa (sin horario) */
    color: z.enum(["verde", "rojo", "gris"]),
  })
  .refine((t) => t.color === "gris" || !t.horaInicio || !t.horaFin || t.horaInicio < t.horaFin, {
    message: "La hora de inicio debe ser anterior a la de fin",
  })

export type VolverATentativaInput = z.infer<typeof volverATentativaSchema>
export type TrabajoInput = z.infer<typeof trabajoSchema>
export type AgendarInstalacionInput = z.infer<typeof agendarInstalacionSchema>
export type ReprogramarInstalacionInput = z.infer<typeof reprogramarInstalacionSchema>
export type BloqueoAgendaInput = z.infer<typeof bloqueoAgendaSchema>
export type CompletarInstalacionInput = z.infer<typeof completarInstalacionSchema>
export type CancelarInstalacionInput = z.infer<typeof cancelarInstalacionSchema>
