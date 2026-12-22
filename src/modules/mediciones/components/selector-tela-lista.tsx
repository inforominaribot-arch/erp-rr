"use client"

// Selector de tela de la lista de precios (telas tildadas "vendemos") + color según la tela elegida.
// Se usa en las capas Roller, Roller Mot y Bandas RS, y Roller / Roller Mot HD (lista Sunset, el color se escribe
// porque la lista de HD no trae colores) del formulario de cortina; en el resto de las capas
// (o si no hay lista cargada, ej: tablet sin sincronizar) queda el texto libre de siempre.
// Las telas llegan por contexto: en la web desde el servidor y en la tablet desde la copia local.

import { createContext, useContext, useId, type ReactNode } from "react"
import type { ITelaMedicion } from "../types"
import type { ICeldaMosquitero } from "../lib/mosquiteros"

const TelasListaContext = createContext<ITelaMedicion[]>([])
// Medidas de los mosquiteros MagicRoll (sin precios) para ofrecer solo los modelos que se fabrican
const CeldasMosquiteroContext = createContext<ICeldaMosquitero[]>([])
// Nombres de las telas de las listas de las tiendas (Alhambra, Bia Brem, Sirota), sin precios:
// se sugieren al escribir la tela de una capa Tradicional
const TelasTradicionalContext = createContext<string[]>([])

export function TelasListaProvider({
  telas,
  celdasMosquitero = [],
  telasTradicional = [],
  children,
}: {
  telas: ITelaMedicion[]
  celdasMosquitero?: ICeldaMosquitero[]
  telasTradicional?: string[]
  children: ReactNode
}) {
  return (
    <TelasListaContext.Provider value={telas}>
      <CeldasMosquiteroContext.Provider value={celdasMosquitero}>
        <TelasTradicionalContext.Provider value={telasTradicional}>{children}</TelasTradicionalContext.Provider>
      </CeldasMosquiteroContext.Provider>
    </TelasListaContext.Provider>
  )
}

export function useTelasTradicional(): string[] {
  return useContext(TelasTradicionalContext)
}

export function useTelasLista(): ITelaMedicion[] {
  return useContext(TelasListaContext)
}

export function useCeldasMosquitero(): ICeldaMosquitero[] {
  return useContext(CeldasMosquiteroContext)
}

export interface ValorTela {
  nombreTela: string
  telaId: string | null
  colorTela: string | null
}

/** Nombre que se guarda en la medición (lo que ve el taller): "Black Out FV 2,50 blanco". */
export function nombreTelaElegida(tela: Pick<ITelaMedicion, "descripcion">, color: string | null): string {
  return color ? `${tela.descripcion} ${color}` : tela.descripcion
}

interface SelectorTelaListaProps {
  /** true si la capa se elige de la lista (RS: Roller, Roller Mot o Bandas · HD: Roller o Roller Mot) */
  usarLista: boolean
  /** De qué lista: RS (por defecto) o Hunter Douglas */
  marca?: "RS" | "HD"
  /** Bandas verticales usa las telas "(BV)" */
  esBandas: boolean
  /** Capa Tradicional: al escribir se sugieren las telas de las listas de las tiendas */
  tradicional?: boolean
  valor: ValorTela
  onCambiar: (valor: ValorTela) => void
  placeholder?: string
  className?: string
}

export function SelectorTelaLista({
  usarLista,
  marca = "RS",
  esBandas,
  tradicional = false,
  valor,
  onCambiar,
  placeholder,
  className,
}: SelectorTelaListaProps) {
  const todas = useTelasLista()
  const nombresTradicional = useTelasTradicional()
  const idSugerencias = useId()
  const sugerir = tradicional && nombresTradicional.length > 0
  const telas = todas.filter(
    (t) => (t.marca ?? "RS") === marca && (esBandas ? t.categoria === "BANDAS_VERTICALES" : t.categoria === "TELA")
  )
  // Telas sin colores en la lista (HD): el color se escribe a mano
  const colorEscrito = marca === "HD"

  if (!usarLista || telas.length === 0) {
    return (
      <>
        <input
          type="text"
          value={valor.nombreTela}
          onChange={(e) => onCambiar({ nombreTela: e.target.value, telaId: null, colorTela: null })}
          placeholder={sugerir ? "Escribí y elegí la tela de la lista (o escribila)" : placeholder}
          list={sugerir ? idSugerencias : undefined}
          autoComplete="off"
          className={className}
        />
        {sugerir && (
          <datalist id={idSugerencias}>
            {nombresTradicional.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        )}
      </>
    )
  }

  const tela = telas.find((t) => t.id === valor.telaId) ?? null
  const claseSelect = className?.replace("p-2.5", "p-2") ?? ""

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value={tela?.id ?? ""}
          onChange={(e) => {
            const nueva = telas.find((t) => t.id === e.target.value) ?? null
            const color = nueva && nueva.colores.length === 1 ? nueva.colores[0] : null
            onCambiar(
              nueva
                ? { nombreTela: nombreTelaElegida(nueva, color), telaId: nueva.id, colorTela: color }
                : { nombreTela: "", telaId: null, colorTela: null }
            )
          }}
          className={claseSelect}
        >
          <option value="">-- Elegir tela --</option>
          {telas.map((t) => (
            <option key={t.id} value={t.id}>
              {t.descripcion}
            </option>
          ))}
        </select>
        {colorEscrito && tela && tela.colores.length === 0 ? (
          <input
            type="text"
            value={valor.colorTela ?? ""}
            onChange={(e) => {
              const color = e.target.value || null
              onCambiar({ nombreTela: nombreTelaElegida(tela, color?.trim() || null), telaId: tela.id, colorTela: color })
            }}
            placeholder="Color (ej: Gris claro)"
            className={claseSelect}
          />
        ) : (
        <select
          value={valor.colorTela ?? ""}
          disabled={!tela || tela.colores.length === 0}
          onChange={(e) => {
            if (!tela) return
            const color = e.target.value || null
            onCambiar({ nombreTela: nombreTelaElegida(tela, color), telaId: tela.id, colorTela: color })
          }}
          className={claseSelect}
        >
          <option value="">{tela && tela.colores.length === 0 ? "Sin colores" : "-- Color --"}</option>
          {(tela?.colores ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        )}
      </div>
      {!tela && valor.nombreTela.trim() && (
        <p className="text-[11px] text-amber-700">
          Cargada antes como &quot;{valor.nombreTela}&quot;: elegila de la lista.
        </p>
      )}
    </div>
  )
}
