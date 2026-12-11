// Producción (Taller): una ficha por cliente con todas sus cortinas.
// Las que se fabrican se marcan "Listo"; las de proveedor, "Llegó".

import type { IFichaProduccion } from "@/modules/equipo/types"
import { Boton, Chip, Seccion, Tarjeta, Vacio, fechaCorta, numeroComanda, textoCortina } from "./ui"

const listas = (f: IFichaProduccion) => f.cortinas.filter((x) => x.listo).length
const todaLista = (f: IFichaProduccion) => f.cortinas.length > 0 && f.cortinas.every((x) => x.listo)

function Barra({ hechas, total }: { hechas: number; total: number }) {
  return (
    <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-200">
      <i className="block h-full bg-green-700" style={{ width: `${total ? (hechas / total) * 100 : 0}%` }} />
    </div>
  )
}

export function ListaProduccion({ fichas, onAbrir }: { fichas: IFichaProduccion[]; onAbrir: (f: IFichaProduccion) => void }) {
  const pendientes = fichas.filter((f) => !todaLista(f))
  const terminadas = fichas.filter(todaLista)
  const tarjeta = (f: IFichaProduccion) => (
    <Tarjeta key={f.comandaId} onClick={() => onAbrir(f)}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xl font-extrabold leading-tight">{f.cliente}</h3>
        {todaLista(f) ? (
          <Chip color="verde">Lista</Chip>
        ) : f.urgente ? (
          <Chip color="rojo">Urgente</Chip>
        ) : (
          <Chip color="gris">Entrega {fechaCorta(f.fechaEntrega)}</Chip>
        )}
      </div>
      <div className="text-slate-600">
        {numeroComanda(f.comandaNumero)} · {listas(f)} de {f.cortinas.length} listas
      </div>
      <Barra hechas={listas(f)} total={f.cortinas.length} />
    </Tarjeta>
  )
  return (
    <div>
      <Seccion>Para hacer ({pendientes.length})</Seccion>
      {pendientes.length ? pendientes.map(tarjeta) : <Vacio>¡No queda nada pendiente!</Vacio>}
      <Seccion>Listas para instalar ({terminadas.length})</Seccion>
      {terminadas.length ? terminadas.map(tarjeta) : <Vacio>Ninguna todavía.</Vacio>}
    </div>
  )
}

interface FichaProps {
  ficha: IFichaProduccion
  marcando: string | null
  onMarcar: (itemId: string, listo: boolean) => void
  onVerComanda: () => void
}

export function FichaProduccion({ ficha, marcando, onMarcar, onVerComanda }: FichaProps) {
  const hechas = listas(ficha)
  return (
    <div>
      <Tarjeta>
        <div className="flex items-center justify-between">
          <b>
            {hechas} de {ficha.cortinas.length} listas
          </b>
          <span className="text-slate-600">Entrega {fechaCorta(ficha.fechaEntrega)}</span>
        </div>
        <Barra hechas={hechas} total={ficha.cortinas.length} />
        {todaLista(ficha) && (
          <p className="mt-2.5 font-extrabold text-green-700">✔ Todo listo. Administración ya fue avisada para agendar.</p>
        )}
      </Tarjeta>

      <Tarjeta>
        {ficha.cortinas.map((x) => {
          const prov = x.tipo === "PEDIR_PROVEEDOR"
          const texto = prov ? "Llegó" : "Listo"
          function tocar() {
            if (x.listo && !confirm(`¿Desmarcar "${x.descripcion}"? Vuelve a quedar pendiente.`)) return
            onMarcar(x.id, !x.listo)
          }
          return (
            <div key={x.id} className="flex items-center gap-2.5 border-t border-slate-200 py-3 first:border-t-0 first:pt-0">
              <div className="flex-1">
                <b className="block">{x.descripcion}</b>
                <span className="text-slate-600">{textoCortina(x)}</span>
                <div className="mt-1">
                  <Chip color={prov ? "ambar" : "marca"}>{prov ? `Proveedor${x.marca ? ` · ${x.marca}` : ""}` : "Se fabrica"}</Chip>
                </div>
              </div>
              <button
                type="button"
                onClick={tocar}
                disabled={marcando === x.id}
                className={`min-w-[108px] rounded-2xl border-[3px] px-2.5 py-3 text-[17px] font-black disabled:opacity-50 ${
                  x.listo
                    ? "border-green-700 bg-green-700 text-white"
                    : prov
                    ? "border-amber-700 bg-white text-amber-700"
                    : "border-indigo-700 bg-white text-indigo-700"
                }`}
              >
                {marcando === x.id ? "…" : x.listo ? `✓ ${texto}` : texto}
              </button>
            </div>
          )
        })}
      </Tarjeta>
      <Boton variante="borde" onClick={onVerComanda}>
        📋 Ver comanda de trabajo
      </Boton>
      <div className="h-4" />
    </div>
  )
}
