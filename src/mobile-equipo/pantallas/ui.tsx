// Piezas comunes de la app: letra grande, botones grandes y los colores del calendario.

import type { ReactNode } from "react"
import type { ICortinaEquipo, IEventoEquipo } from "@/modules/equipo/types"

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

/** "AAAA-MM-DD" → fecha local */
export const aFecha = (dia: string) => {
  const [a, m, d] = dia.split("-").map(Number)
  return new Date(a, m - 1, d)
}
export const aDia = (f: Date) =>
  `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`
export const hoyDia = () => aDia(new Date())
export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const nombreMes = (m: number) => MESES[m]
export const fechaLarga = (dia: string) => {
  const f = aFecha(dia)
  return `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`
}
export const fechaCorta = (dia: string | null) => {
  if (!dia) return "—"
  const f = aFecha(dia)
  return `${f.getDate()}/${f.getMonth() + 1}`
}
export const medida = (n: number) => n.toFixed(2).replace(".", ",")
export const horario = (e: IEventoEquipo) =>
  e.estado === "TENTATIVA"
    ? "Fecha tentativa"
    : e.horaInicio
    ? `${e.horaInicio}${e.horaFin ? ` a ${e.horaFin}` : ""} hs`
    : "Horario a convenir"
export const numeroComanda = (n: number) => `#COM-${String(n).padStart(4, "0")}`
export const textoCortina = (x: ICortinaEquipo) =>
  [x.ambiente, x.ancho > 0 ? `${medida(x.ancho)} × ${medida(x.alto)} m` : null, x.cantidad > 1 ? `${x.cantidad} u.` : null]
    .filter(Boolean)
    .join(" · ")

export type ColorEvento = "gris" | "verde" | "rojo" | "ambar"

export function colorEvento(e: IEventoEquipo): ColorEvento {
  if (e.estado === "TENTATIVA") return "gris"
  if (e.estado === "PARCIAL") return "ambar"
  if (e.estado === "COMPLETADA") return "verde"
  return e.urgente ? "rojo" : "verde"
}

export function etiquetaEvento(e: IEventoEquipo): string {
  if (e.estado === "TENTATIVA") return "Tentativa"
  if (e.estado === "PARCIAL") return "Instalado en parte"
  if (e.estado === "COMPLETADA") return e.trabajo ? "✔ Hecho" : "✔ Instalado"
  return e.urgente ? "Urgente" : "Confirmada"
}

export const CLASES_CHIP: Record<ColorEvento | "marca", string> = {
  gris: "bg-slate-200 text-slate-700",
  verde: "bg-green-100 text-green-800",
  rojo: "bg-red-100 text-red-700",
  ambar: "bg-amber-100 text-amber-800",
  marca: "bg-indigo-50 text-indigo-700",
}
export const CLASES_FRANJA: Record<ColorEvento, string> = {
  gris: "border-l-slate-400",
  verde: "border-l-green-700",
  rojo: "border-l-red-700",
  ambar: "border-l-amber-500",
}
export const CLASES_PUNTO: Record<ColorEvento, string> = {
  gris: "bg-slate-400",
  verde: "bg-green-700",
  rojo: "bg-red-700",
  ambar: "bg-amber-500",
}

export function Chip({ color, children }: { color: ColorEvento | "marca"; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-extrabold ${CLASES_CHIP[color]}`}>{children}</span>
}

export function Tarjeta({
  children,
  franja,
  onClick,
  className = "",
}: {
  children: ReactNode
  franja?: ColorEvento
  onClick?: () => void
  className?: string
}) {
  const clases = `mb-3 block w-full rounded-2xl border border-slate-300 bg-white p-4 text-left ${
    franja ? `border-l-8 ${CLASES_FRANJA[franja]}` : ""
  } ${onClick ? "active:bg-slate-50" : ""} ${className}`
  return onClick ? (
    <button type="button" onClick={onClick} className={clases}>
      {children}
    </button>
  ) : (
    <div className={clases}>{children}</div>
  )
}

export function Boton({
  children,
  onClick,
  variante = "principal",
  disabled,
  tipo = "button",
}: {
  children: ReactNode
  onClick?: () => void
  variante?: "principal" | "borde" | "verde"
  disabled?: boolean
  tipo?: "button" | "submit"
}) {
  const estilo =
    variante === "principal"
      ? "bg-indigo-700 text-white"
      : variante === "verde"
      ? "bg-green-700 text-white"
      : "border-2 border-indigo-700 bg-white text-indigo-700"
  return (
    <button
      type={tipo}
      onClick={onClick}
      disabled={disabled}
      className={`mt-3 block w-full rounded-2xl px-4 py-4 text-[19px] font-extrabold active:scale-[0.99] disabled:opacity-50 ${estilo}`}
    >
      {children}
    </button>
  )
}

export function Seccion({ children }: { children: ReactNode }) {
  return <h2 className="mx-1 mb-2 mt-5 text-base font-bold uppercase tracking-wide text-slate-500 first:mt-1">{children}</h2>
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="mx-1 text-slate-500">{children}</p>
}
