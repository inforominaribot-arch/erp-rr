// Pestañas de lista: Instalaciones (agendadas, por agendar y hechas) y Comandas.

import { useState } from "react"
import type { IComandaResumenEquipo, IEventoEquipo } from "@/modules/equipo/types"
import { Seccion, Tarjeta, Vacio, fechaCorta, fechaLarga, hoyDia, mayuscula, numeroComanda } from "./ui"
import { TarjetaEvento } from "./TarjetaEvento"

export function ListaInstalaciones({ eventos, onAbrir }: { eventos: IEventoEquipo[]; onAbrir: (e: IEventoEquipo) => void }) {
  const hoy = hoyDia()
  const agendadas = eventos.filter((e) => e.tipo === "INSTALACION" && (e.estado === "PROGRAMADA" || e.estado === "PARCIAL"))
  const tentativas = eventos.filter((e) => e.tipo === "TENTATIVA")
  const hechas = eventos.filter((e) => e.estado === "COMPLETADA").reverse()
  const tarjeta = (e: IEventoEquipo) => (
    <TarjetaEvento
      key={e.id}
      evento={e}
      onClick={() => onAbrir(e)}
      conFecha={e.fecha === hoy ? "HOY" : mayuscula(fechaLarga(e.fecha))}
    />
  )
  return (
    <div>
      <Seccion>Agendadas ({agendadas.length})</Seccion>
      {agendadas.length ? agendadas.map(tarjeta) : <Vacio>No hay instalaciones agendadas.</Vacio>}
      <Seccion>Por agendar · tentativas ({tentativas.length})</Seccion>
      {tentativas.length ? tentativas.map(tarjeta) : <Vacio>Ninguna.</Vacio>}
      <Seccion>Hechas</Seccion>
      {hechas.length ? hechas.map(tarjeta) : <Vacio>Ninguna en los últimos dos meses.</Vacio>}
    </div>
  )
}

const ESTADOS: Record<string, string> = {
  PENDIENTE: "Pendiente",
  EN_PRODUCCION: "En producción",
  ESPERANDO_PROVEEDOR: "Esperando proveedor",
  LISTO_PARA_INSTALAR: "Lista para instalar",
  INSTALADO: "Instalada",
}

export function ListaComandas({ comandas, onAbrir }: { comandas: IComandaResumenEquipo[]; onAbrir: (id: string) => void }) {
  const [busqueda, setBusqueda] = useState("")
  const q = busqueda.trim().toLowerCase()
  const lista = comandas.filter((c) => !q || c.cliente.toLowerCase().includes(q) || String(c.numero).includes(q))
  return (
    <div>
      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar cliente o número"
        className="mb-3 w-full rounded-xl border-2 border-slate-300 bg-white p-3"
      />
      {lista.length === 0 && <Vacio>No se encontró ninguna comanda.</Vacio>}
      {lista.map((c) => (
        <Tarjeta key={c.id} onClick={() => onAbrir(c.id)}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-xl font-extrabold leading-tight">{c.cliente}</h3>
            <span className="rounded-lg bg-slate-900 px-2 py-0.5 font-mono text-sm font-black text-white">{numeroComanda(c.numero)}</span>
          </div>
          <div className="text-slate-600">
            {c.cortinas} cortina(s) · Entrega {fechaCorta(c.fechaEntrega)} · {ESTADOS[c.estado] ?? c.estado}
          </div>
        </Tarjeta>
      ))}
    </div>
  )
}
