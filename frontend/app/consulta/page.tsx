'use client';
import clsx from 'clsx';
import { ArrowLeft, BadgeCheck, BookOpen, CalendarDays, CircleDollarSign, Droplets, HandCoins, IdCard, Loader2, LogOut, MapPin, Milk, Printer, ShieldCheck, Truck, User, Wallet } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { aplicarColor } from '@/components/Sesion';
import { api, mensajeError } from '@/lib/api';
import { fechaCorta, litros, MESES, partesFecha, soles } from '@/lib/formato';
import type { Marca, Periodo } from '@/lib/tipos';

interface Quincena {
  periodo: Periodo;
  actual: boolean;
  litros: Record<string, number>;
  totalLitros: number;
  diasEntregados: number;
  total: number;
  descuento: number;
  aRecibir: number;
}

interface Cuenta {
  id: string;
  nombre: string;
  precio: number;
  empresa: { nombre: string; logo: string | null; colorPrimario: string };
  vehiculo: { placa: string; chofer: string; ruta: string };
  quincenas: Quincena[];
  adelantos: { fecha: string; monto: number; descontado: number; pendiente: number; tipo: string }[];
  pendienteAdelantos: number;
}

interface Resultado {
  nombre: string;
  dni: string;
  generado: string;
  cuentas: Cuenta[];
}

const nombreQuincena = (p: Periodo) => `${p.quincena === 1 ? '1.ª' : '2.ª'} quincena de ${MESES[p.mes - 1]}`;

function Resumen({ cuenta }: { cuenta: Cuenta }) {
  const [indice, setIndice] = useState(0);
  const q = cuenta.quincenas[indice];
  const maxLitros = Math.max(1, ...Object.values(q.litros));

  return (
    <section className="animar-entrada space-y-5">
      {/* Camión y empresa */}
      <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
        <span className="flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-brand-50">
          {cuenta.empresa.logo ? <img src={cuenta.empresa.logo} alt="" className="size-full object-contain p-1" /> : <Truck className="size-7 text-brand" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">{cuenta.empresa.nombre}</p>
          <p className="text-lg font-bold text-slate-900">Camión {cuenta.vehiculo.placa}</p>
          <p className="flex flex-wrap gap-x-4 text-sm text-slate-500">
            <span className="flex items-center gap-1"><User className="size-3.5" /> {cuenta.vehiculo.chofer}</span>
            <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {cuenta.vehiculo.ruta}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-slate-50 px-4 py-2 text-right">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Precio por litro</p>
          <p className="text-lg font-extrabold text-slate-900">{soles(cuenta.precio)}</p>
        </div>
      </div>

      {/* Selector de quincena */}
      <div className="no-imprimir -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scroll-fino">
        {cuenta.quincenas.map((x, i) => (
          <button
            key={x.periodo.clave}
            onClick={() => setIndice(i)}
            className={clsx(
              'shrink-0 rounded-2xl px-4 py-2.5 text-left text-sm transition',
              i === indice ? 'bg-brand text-white shadow-lg shadow-brand/30' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-brand-300',
            )}
          >
            <span className="block text-[11px] font-semibold uppercase opacity-75">{x.actual ? 'En curso' : `${MESES[x.periodo.mes - 1].slice(0, 3)} ${x.periodo.anio}`}</span>
            <span className="font-bold">{x.periodo.quincena === 1 ? '1.ª' : '2.ª'} quincena</span>
          </button>
        ))}
      </div>

      {/* Monto a recibir */}
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-xl shadow-brand/30 sm:p-8">
        <div className="absolute -right-16 -top-16 size-56 rounded-full bg-white/10" />
        <div className="absolute -bottom-20 right-24 size-40 rounded-full bg-white/5" />
        <div className="relative">
          <p className="flex items-center gap-2 text-sm font-semibold text-white/80">
            <CircleDollarSign className="size-4" /> {q.actual ? 'Llevas acumulado para recibir' : 'Te corresponde recibir'} · {nombreQuincena(q.periodo)}
          </p>
          <p className="mt-2 text-5xl font-extrabold tracking-tight sm:text-6xl">{soles(q.aRecibir)}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl p-3" style={{ background: 'rgb(255 255 255 / 0.12)' }}>
              <p className="flex items-center gap-1.5 text-xs text-white/70"><Droplets className="size-3.5" /> Litros vendidos</p>
              <p className="text-xl font-bold">{litros(q.totalLitros)} L</p>
            </div>
            <div className="rounded-2xl p-3" style={{ background: 'rgb(255 255 255 / 0.12)' }}>
              <p className="flex items-center gap-1.5 text-xs text-white/70"><Milk className="size-3.5" /> Litros × precio</p>
              <p className="text-xl font-bold">{soles(q.total)}</p>
            </div>
            <div className="rounded-2xl p-3" style={{ background: 'rgb(255 255 255 / 0.12)' }}>
              <p className="flex items-center gap-1.5 text-xs text-white/70"><HandCoins className="size-3.5" /> Descuento de adelantos</p>
              <p className="text-xl font-bold">− {soles(q.descuento)}</p>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-black/15 px-4 py-2.5 font-mono text-sm text-white/90">
            {litros(q.totalLitros)} L × {soles(cuenta.precio)} = {soles(q.total)}
            {q.descuento > 0 && <> − {soles(q.descuento)} = <b>{soles(q.aRecibir)}</b></>}
          </p>
          {q.actual && <p className="mt-3 text-xs text-white/70">La quincena sigue en curso: el monto se actualiza cada día que entregas leche.</p>}
        </div>
      </div>

      {/* Entregas por día */}
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-bold text-slate-900"><CalendarDays className="size-4 text-brand" /> Entregas por día</h3>
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{q.diasEntregados} día(s) con entrega</span>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {q.periodo.dias.map(f => {
            const { dia, semana } = partesFecha(f);
            const valor = q.litros[f];
            return (
              <div key={f} className={clsx('relative flex flex-col items-center overflow-hidden rounded-2xl border px-1 pb-2 pt-1.5', valor !== undefined ? 'border-brand-200' : 'border-slate-100 bg-slate-50/50')}>
                {valor !== undefined && <span className="absolute inset-x-0 bottom-0 bg-brand-100" style={{ height: `${(valor / maxLitros) * 70}%` }} />}
                <span className="relative text-[10px] font-semibold uppercase text-slate-400">{semana}</span>
                <span className="relative text-sm font-bold text-slate-700">{dia}</span>
                <span className={clsx('relative mt-0.5 text-sm font-extrabold', valor !== undefined ? 'text-brand-800' : 'text-slate-300')}>{valor !== undefined ? litros(valor) : '—'}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Adelantos */}
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
        <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900"><Wallet className="size-4 text-brand" /> Adelantos</h3>
        {cuenta.adelantos.length === 0 ? (
          <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"><BadgeCheck className="size-4" /> No tienes adelantos pendientes.</p>
        ) : (
          <div className="space-y-2">
            {cuenta.adelantos.map((a, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm">
                <span className="text-slate-600">Adelanto del {fechaCorta(a.fecha)} · <b className="text-slate-800">{soles(a.monto)}</b></span>
                <span className="text-slate-500">Descontado {soles(a.descontado)}</span>
                <span className="font-bold text-amber-600">Por descontar {soles(a.pendiente)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default function PaginaConsulta() {
  const [marca, setMarca] = useState<Marca | null>(null);
  const [dni, setDni] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [cuenta, setCuenta] = useState(0);

  useEffect(() => {
    api.get<Marca>('/auth/marca').then(m => { setMarca(m); aplicarColor(m.colorPrimario); }).catch(() => undefined);
  }, []);

  async function consultar(e: FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError('');
    try {
      const r = await api.post<Resultado>('/portal/consulta', { dni });
      setResultado(r);
      setCuenta(0);
      aplicarColor(r.cuentas[0]?.empresa.colorPrimario);
    } catch (err) {
      setError(mensajeError(err).includes('Too Many') ? 'Demasiadas consultas. Espera un minuto e inténtalo de nuevo.' : mensajeError(err));
    } finally {
      setCargando(false);
    }
  }

  function salir() {
    setResultado(null);
    setDni('');
    if (marca) aplicarColor(marca.colorPrimario);
  }

  if (resultado) {
    const c = resultado.cuentas[cuenta];
    return (
      <div className="min-h-screen bg-gradient-to-b from-brand-50 to-[#f4f6f5]">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
          <header className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand text-lg font-extrabold uppercase text-white shadow-lg shadow-brand/30">{resultado.nombre.slice(0, 1)}</span>
              <div>
                <p className="text-sm text-slate-500">Hola,</p>
                <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{resultado.nombre}</h1>
                <p className="flex items-center gap-1 text-xs text-slate-400"><IdCard className="size-3.5" /> DNI {resultado.dni}</p>
              </div>
            </div>
            <div className="no-imprimir flex gap-2">
              <button onClick={() => window.print()} className="flex size-11 items-center justify-center rounded-2xl bg-white text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-brand" aria-label="Imprimir"><Printer className="size-5" /></button>
              <button onClick={salir} className="flex items-center gap-2 rounded-2xl bg-white px-4 text-sm font-semibold text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-red-600"><LogOut className="size-4" /> Salir</button>
            </div>
          </header>

          {resultado.cuentas.length > 1 && (
            <div className="no-imprimir mb-5 flex flex-wrap gap-2">
              {resultado.cuentas.map((x, i) => (
                <button key={x.id} onClick={() => setCuenta(i)} className={clsx('flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold', i === cuenta ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200')}>
                  <Truck className="size-4" /> {x.empresa.nombre} · {x.vehiculo.placa}
                </button>
              ))}
            </div>
          )}

          <Resumen key={c.id} cuenta={c} />

          <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
            <ShieldCheck className="size-3.5" /> Información de solo lectura · Consultado el {new Date(resultado.generado).toLocaleString('es-PE')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 p-4">
      <div className="absolute -left-32 -top-32 size-[30rem] rounded-full bg-white/5" />
      <div className="absolute -bottom-40 -right-20 size-[34rem] rounded-full bg-white/5" />
      <div className="animar-entrada relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <span className="mb-4 flex size-20 items-center justify-center overflow-hidden rounded-3xl bg-white shadow-2xl">
            {marca?.logo ? <img src={marca.logo} alt="" className="size-full object-contain p-2" /> : <img src="/poronguito.svg" alt="" className="size-11" />}
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight">Consulta tu leche</h1>
          <p className="mt-2 max-w-xs text-white/70">Ingresa tu DNI para ver cuántos litros vendiste al camión y cuánto te corresponde cobrar.</p>
        </div>
        <form onSubmit={consultar} className="rounded-[2rem] bg-white p-6 shadow-2xl sm:p-8">
          <label htmlFor="dni" className="text-sm font-semibold text-slate-700">Número de DNI</label>
          <div className="relative mt-2">
            <IdCard className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-slate-400" />
            <input
              id="dni"
              value={dni}
              onChange={e => setDni(e.target.value.replace(/\D/g, '').slice(0, 12))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="12345678"
              autoFocus
              className="w-full rounded-2xl border-2 border-slate-200 py-4 pl-14 pr-4 text-center text-2xl font-bold tracking-[0.3em] text-slate-900 outline-none transition placeholder:tracking-[0.3em] placeholder:text-slate-300 focus:border-brand focus:ring-4 focus:ring-brand/15"
            />
          </div>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" disabled={dni.length < 8 || cargando} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-lg font-bold text-white shadow-lg shadow-brand/30 transition hover:bg-brand-700 disabled:opacity-40">
            {cargando ? <Loader2 className="size-5 animate-spin" /> : <Droplets className="size-5" />} Ver mi resumen
          </button>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400"><ShieldCheck className="size-3.5" /> Solo lectura. No guardamos tu consulta en este equipo.</p>
        </form>
        <a href="/login" className="mt-6 flex items-center justify-center gap-1.5 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Acceso del personal</a>
        <a href="/guia#productor" className="mt-2 flex items-center justify-center gap-1.5 text-sm text-white/60 hover:text-white"><BookOpen className="size-4" /> ¿Cómo funciona?</a>
      </div>
    </div>
  );
}
