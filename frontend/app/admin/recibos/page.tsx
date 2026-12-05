'use client';
import clsx from 'clsx';
import { Archive, Milk, Printer, Receipt } from 'lucide-react';
import { useState } from 'react';
import { BotonVolver, SelectorCamion, useDatos } from '@/components/comunes';
import { Boton, Cargando, Encabezado, Selector, Tarjeta, Vacio } from '@/components/ui';
import { litros, MESES, partesFecha, soles } from '@/lib/formato';
import type { Periodo, Vehiculo } from '@/lib/tipos';

interface Recibo {
  cliente: { id: string; nombre: string; retirado: boolean };
  litros: Record<string, number>;
  totalLitros: number;
  precio: number;
  total: number;
  finanzas: { adelanto: number; descuento: number; pendiente: number } | null;
  aPagar: number;
}

interface DatosRecibos {
  empresa: { titulo: string; logo: string | null };
  vehiculo: { numero: number; placa: string; chofer: string; ruta: string; ayudantes: string[] };
  periodo: Periodo;
  totalLitros: number;
  totalPagar: number;
  recibos: Recibo[];
}

function Celda({ etiqueta, valor, destacado }: { etiqueta: string; valor: string; destacado?: boolean }) {
  return (
    <div className={clsx('rounded-lg px-2 py-1.5 text-center', destacado ? 'bg-brand text-white' : 'bg-brand-50')}>
      <p className={clsx('text-[9px] font-bold uppercase tracking-wide', destacado ? 'text-white/80' : 'text-brand-700')}>{etiqueta}</p>
      <p className={clsx('text-xs font-bold', destacado ? 'text-white' : 'text-slate-800')}>{valor}</p>
    </div>
  );
}

function TarjetaRecibo({ r, datos }: { r: Recibo; datos: DatosRecibos }) {
  const p = datos.periodo;
  return (
    <article className="tarjeta-recibo overflow-hidden rounded-2xl border border-brand-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-brand-100 bg-brand-50 px-3 py-2">
        <div className="flex items-center gap-2">
          {datos.empresa.logo ? <img src={datos.empresa.logo} alt="" className="size-7 object-contain" /> : <Milk className="size-5 text-brand" />}
          <strong className="text-xs text-brand-800">{datos.empresa.titulo}</strong>
        </div>
        <div className="text-right text-[10px] leading-tight text-brand-800">
          <b>{MESES[p.mes - 1].toUpperCase()} {p.anio}</b>
          <br />
          {p.quincena === 1 ? 'PRIMERA' : 'SEGUNDA'} QUINCENA
        </div>
      </div>
      <p className="px-3 pt-2 text-sm font-bold text-slate-900">{r.cliente.nombre}{r.cliente.retirado && <span className="ml-1 text-[10px] font-normal text-slate-400">(retirado)</span>}</p>
      <div className="grid grid-cols-8 gap-1 px-3 py-2">
        {p.dias.map(f => {
          const { dia, semana } = partesFecha(f);
          return (
            <div key={f} className="rounded-md border border-slate-100 py-0.5 text-center leading-tight">
              <p className="text-[10px] font-bold text-slate-700">{dia}</p>
              <p className="text-[8px] uppercase text-slate-400">{semana}</p>
              <p className="min-h-3.5 text-[10px] font-semibold text-brand-800">{r.litros[f] !== undefined ? litros(r.litros[f]) : ''}</p>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1 px-3">
        <Celda etiqueta="TL" valor={`${litros(r.totalLitros)} L`} />
        <Celda etiqueta="Precio" valor={soles(r.precio)} />
        <Celda etiqueta="Total" valor={soles(r.total)} />
      </div>
      {r.finanzas && (
        <div className="mt-1 grid grid-cols-3 gap-1 px-3">
          <Celda etiqueta="Adelanto" valor={soles(r.finanzas.adelanto)} />
          <Celda etiqueta="Descuento" valor={soles(r.finanzas.descuento)} />
          <Celda etiqueta="Pendiente" valor={soles(r.finanzas.pendiente)} />
        </div>
      )}
      <div className="m-3 mt-1">
        <Celda etiqueta="Neto a pagar" valor={soles(r.aPagar)} destacado />
      </div>
    </article>
  );
}

function RecibosCamion({ vehiculo, volver }: { vehiculo: Vehiculo; volver: () => void }) {
  const periodos = useDatos<Periodo[]>('/recibos/periodos');
  const [clave, setClave] = useState<string>('');
  const { datos, cargando } = useDatos<DatosRecibos>(`/recibos/vehiculos/${vehiculo.id}${clave ? `?periodo=${clave}` : ''}`);

  const hojas: Recibo[][] = [];
  datos?.recibos.forEach((r, i) => (i % 10 === 0 ? hojas.push([r]) : hojas[hojas.length - 1].push(r)));

  return (
    <div>
      <div className="no-imprimir">
        <Encabezado
          volver={<BotonVolver alPulsar={volver} etiqueta="Volver a camiones" />}
          titulo={`Recibos · Camión ${vehiculo.numero}`}
          descripcion={`${vehiculo.placa} · Chofer: ${vehiculo.chofer} · Ruta: ${vehiculo.ruta}`}
          acciones={
            <>
              <div className="flex items-center gap-2">
                <Archive className="size-4 text-slate-400" />
                <Selector value={clave} onChange={e => setClave(e.target.value)} className="w-64" aria-label="Archivo de quincenas">
                  {(periodos.datos ?? []).map((p, i) => (
                    <option key={p.clave} value={i === 0 ? '' : p.clave}>
                      {i === 0 ? 'Quincena actual' : `${p.quincena === 1 ? '1.ª' : '2.ª'} quincena · ${MESES[p.mes - 1]} ${p.anio}`}
                    </option>
                  ))}
                </Selector>
              </div>
              <Boton icono={Printer} onClick={() => window.print()} disabled={!datos?.recibos.length}>Imprimir / PDF</Boton>
            </>
          }
        />
        {datos && (
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <Tarjeta className="p-4"><p className="text-xs font-semibold uppercase text-slate-500">Periodo</p><p className="font-bold text-slate-800">{datos.periodo.etiqueta}</p></Tarjeta>
            <Tarjeta className="p-4"><p className="text-xs font-semibold uppercase text-slate-500">TP · total producción</p><p className="text-xl font-bold text-brand-700">{litros(datos.totalLitros)} L</p></Tarjeta>
            <Tarjeta className="p-4"><p className="text-xs font-semibold uppercase text-slate-500">Total neto a pagar</p><p className="text-xl font-bold text-slate-900">{soles(datos.totalPagar)}</p></Tarjeta>
          </div>
        )}
      </div>
      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.recibos.length ? (
        <Vacio icono={Receipt} titulo="Sin recibos" texto="Este camión no tiene clientes para mostrar recibos en esta quincena." />
      ) : (
        <div className="space-y-6">
          {hojas.map((hoja, i) => (
            <div key={i} className="hoja-recibos grid gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 md:grid-cols-2">
              {hoja.map(r => <TarjetaRecibo key={r.cliente.id} r={r} datos={datos} />)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PaginaRecibos() {
  const [vehiculo, setVehiculo] = useState<Vehiculo | null>(null);
  if (vehiculo) return <RecibosCamion vehiculo={vehiculo} volver={() => setVehiculo(null)} />;
  return (
    <div>
      <Encabezado icono={Receipt} titulo="Recibos" descripcion="Recibos por cliente y quincena, listos para imprimir" />
      <SelectorCamion alElegir={setVehiculo} />
    </div>
  );
}
