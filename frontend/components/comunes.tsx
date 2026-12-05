'use client';
import clsx from 'clsx';
import { ArrowLeft, ChevronRight, MapPin, Truck, User, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, mensajeError } from '@/lib/api';
import { litros as fmtLitros, partesFecha, tituloPeriodo } from '@/lib/formato';
import type { Periodo, Vehiculo } from '@/lib/tipos';
import { BotonIcono, Cargando, Tarjeta, Vacio } from './ui';

/** Hook simple de carga de datos con recarga manual */
export function useDatos<T>(ruta: string | null) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(Boolean(ruta));
  const recargar = useCallback(async () => {
    if (!ruta) return;
    setCargando(true);
    try {
      setDatos(await api.get<T>(ruta));
    } catch (e) {
      toast.error(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [ruta]);
  useEffect(() => {
    setDatos(null);
    recargar();
  }, [recargar]);
  return { datos, cargando, recargar, setDatos };
}

export function BotonVolver({ alPulsar, etiqueta = 'Volver' }: { alPulsar: () => void; etiqueta?: string }) {
  return <BotonIcono icono={ArrowLeft} etiqueta={etiqueta} onClick={alPulsar} variante="secundario" className="size-11" />;
}

/** Rejilla de camiones para elegir con cuál trabajar (Clientes, Producción, Finanzas, Recibos) */
export function SelectorCamion({ alElegir, detalle }: { alElegir: (v: Vehiculo) => void; detalle?: (v: Vehiculo) => React.ReactNode }) {
  const { datos, cargando } = useDatos<Vehiculo[]>('/vehiculos');
  if (cargando || !datos) return <Cargando />;
  if (!datos.length) return <Vacio icono={Truck} titulo="Todavía no hay camiones" texto="Registra un camión en la sección Vehículos para empezar." />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {datos.map(v => (
        <button key={v.id} onClick={() => alElegir(v)} className="animar-entrada group text-left">
          <Tarjeta className="relative overflow-hidden p-5 transition group-hover:-translate-y-0.5 group-hover:border-brand-300 group-hover:shadow-lg">
            <div className="absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full bg-brand-50 transition group-hover:bg-brand-100" />
            <div className="relative flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-white shadow-md shadow-brand/30">
                  <Truck className="size-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Camión {v.numero}</p>
                  <p className="text-lg font-bold text-slate-900">{v.placa}</p>
                </div>
              </div>
              <ChevronRight className="size-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand" />
            </div>
            <div className="relative mt-4 space-y-1.5 text-sm text-slate-600">
              <p className="flex items-center gap-2"><User className="size-4 text-slate-400" /> {v.chofer}</p>
              <p className="flex items-center gap-2"><MapPin className="size-4 text-slate-400" /> {v.ruta}</p>
              <p className="flex items-center gap-2"><Users className="size-4 text-slate-400" /> {v.totalClientes} cliente(s)</p>
            </div>
            {detalle && <div className="relative mt-3">{detalle(v)}</div>}
            {!v.activo && <span className="absolute bottom-4 right-4 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">Inactivo</span>}
          </Tarjeta>
        </button>
      ))}
    </div>
  );
}

/** Tabla de días de una quincena con un campo de litros por día */
export function DiasQuincena({
  periodo,
  valores,
  editable,
  alCambiar,
  historica,
  pie,
}: {
  periodo: Periodo;
  valores: Record<string, string | number>;
  editable: boolean;
  alCambiar?: (fecha: string, valor: string) => void;
  historica?: boolean;
  pie?: React.ReactNode;
}) {
  return (
    <Tarjeta className={clsx('overflow-hidden', historica && 'bg-slate-50/60')}>
      <div className={clsx('flex items-center justify-between px-5 py-3', historica ? 'bg-slate-100 text-slate-600' : 'bg-brand text-white')}>
        <span className="text-sm font-bold tracking-wide">{tituloPeriodo(periodo)}</span>
        <span className="text-xs opacity-80">Días {partesFecha(periodo.fechaInicio).dia}–{partesFecha(periodo.fechaFin).dia}</span>
      </div>
      <div className="grid grid-cols-4 gap-2 p-4 sm:grid-cols-6 md:grid-cols-8">
        {periodo.dias.map(fecha => {
          const { dia, semana } = partesFecha(fecha);
          const valor = valores[fecha] ?? '';
          const tieneValor = valor !== '' && valor !== null;
          return (
            <label
              key={fecha}
              className={clsx(
                'flex flex-col items-center rounded-xl border p-1.5 transition',
                editable ? 'border-brand-200 bg-white focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15' : tieneValor ? 'border-brand-100 bg-brand-50' : 'border-slate-200 bg-white',
              )}
            >
              <span className="text-sm font-bold text-slate-800">{dia}</span>
              <span className="text-[10px] uppercase text-slate-400">{semana}</span>
              {editable ? (
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={valor}
                  onChange={e => alCambiar?.(fecha, e.target.value)}
                  className="mt-1 w-full rounded-lg bg-slate-50 py-1 text-center text-sm font-semibold text-slate-800 outline-none focus:bg-white"
                  placeholder="L"
                  aria-label={`${fecha}, litros`}
                />
              ) : (
                <span className={clsx('mt-1 py-1 text-sm font-semibold', tieneValor ? 'text-brand-800' : 'text-slate-300')}>{tieneValor ? fmtLitros(Number(valor)) : '—'}</span>
              )}
            </label>
          );
        })}
      </div>
      {pie}
    </Tarjeta>
  );
}
