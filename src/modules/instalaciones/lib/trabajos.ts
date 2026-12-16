// Módulo: Agenda & Instalación
// Opciones de los trabajos sin comanda y de los motivos para rehacer una cortina.
// Sin imports de servidor: lo usan las pantallas y las acciones.

export const TIPOS_TRABAJO = [
  "Arreglo",
  "Tapizado",
  "Reinstalación",
  "Retiro",
  "Continuar instalación",
  "Otro",
] as const
export type TipoTrabajo = (typeof TIPOS_TRABAJO)[number]

export const MOTIVOS_REHACER = [
  { valor: "MALA_MEDICION", nombre: "Mala medición" },
  { valor: "OTRA_TELA", nombre: "Era otra tela" },
  { valor: "OTRO_COLOR", nombre: "Era otro color" },
  { valor: "ERROR_CONFECCION", nombre: "Error de confección" },
  { valor: "OTRO", nombre: "Otro motivo" },
] as const
export type MotivoRehacer = (typeof MOTIVOS_REHACER)[number]["valor"]
export const VALORES_MOTIVO = MOTIVOS_REHACER.map((m) => m.valor) as [MotivoRehacer, ...MotivoRehacer[]]

export const nombreMotivo = (valor: string) => MOTIVOS_REHACER.find((m) => m.valor === valor)?.nombre ?? valor
