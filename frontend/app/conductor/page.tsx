'use client';
import clsx from 'clsx';
import { BookOpen, CheckCircle2, Factory, KeyRound, LogOut, MapPin, Mic, MicOff, Milk, Pencil, Save, Search, Truck } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDatos } from '@/components/comunes';
import { Credenciales } from '@/components/Credenciales';
import { cerrarSesion, ProveedorSesion, useSesion } from '@/components/Sesion';
import { Cargando, Entrada, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { litros, normalizar, partesFecha, MESES } from '@/lib/formato';
import { interpretarLitros, useVoz } from '@/lib/voz';

interface ClienteHoy { id: string; nombre: string; litros: number | null }
interface DatosHoy {
  fecha: string;
  vehiculo: { placa: string; chofer: string; ruta: string; ayudantes: string[] };
  totalHoy: number;
  clientes: ClienteHoy[];
}
interface ProveedorHoy { id: string; nombre: string; litros: number | null }

/** Fila de registro: valor guardado de solo lectura hasta pulsar el lápiz (como en el sistema original) */
function FilaRegistro({ nombre, guardado, temporal, seleccionado, alSeleccionar, alCambiar, alEditar, alGuardar, guardando, icono }: {
  nombre: string;
  guardado: number | null;
  temporal: string | undefined;
  seleccionado?: boolean;
  alSeleccionar?: () => void;
  alCambiar: (v: string) => void;
  alEditar: () => void;
  alGuardar: () => void;
  guardando: boolean;
  icono: React.ReactNode;
}) {
  const hecho = guardado !== null && temporal === undefined;
  const valor = temporal ?? (guardado !== null ? String(guardado) : '');
  return (
    <div className={clsx('flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm transition', seleccionado ? 'border-brand ring-4 ring-brand/15' : hecho ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200')}>
      <button type="button" onClick={alSeleccionar} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className={clsx('flex size-10 shrink-0 items-center justify-center rounded-xl', hecho ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-700')}>
          {hecho ? <CheckCircle2 className="size-5" /> : icono}
        </span>
        <span className="truncate font-semibold text-slate-800">{nombre}</span>
      </button>
      <input
        type="number"
        min={0}
        step="0.01"
        inputMode="decimal"
        placeholder="Litros"
        value={valor}
        readOnly={hecho}
        onChange={e => alCambiar(e.target.value)}
        className={clsx('w-24 rounded-xl border px-3 py-2.5 text-center text-base font-bold outline-none', hecho ? 'border-transparent bg-transparent text-emerald-700' : 'border-slate-200 focus:border-brand focus:ring-4 focus:ring-brand/15')}
        aria-label={`Litros de ${nombre}`}
      />
      {hecho ? (
        <button type="button" onClick={alEditar} className="flex size-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600" aria-label="Editar litros"><Pencil className="size-4" /></button>
      ) : (
        <button type="button" onClick={alGuardar} disabled={valor === '' || guardando} className="flex size-11 items-center justify-center rounded-xl bg-brand text-white shadow-md shadow-brand/30 disabled:opacity-40" aria-label="Guardar">
          <Save className="size-4" />
        </button>
      )}
    </div>
  );
}

function RegistroLeche() {
  const { datos, cargando, recargar } = useDatos<DatosHoy>('/conductor/hoy');
  const [busqueda, setBusqueda] = useState('');
  const [temporales, setTemporales] = useState<Record<string, string>>({});
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [estado, setEstado] = useState('Toca un cliente y luego el micrófono para dictar sus litros.');

  const alVoz = useCallback(
    (frase: string) => {
      if (seleccionado) {
        const n = interpretarLitros(frase);
        if (n === null) return setEstado('No reconocí la cantidad; di, por ejemplo, "veinte litros y medio".');
        setTemporales(t => ({ ...t, [seleccionado]: String(n) }));
        setEstado(`Se reconoció ${n} litros. Pulsa guardar para registrar.`);
      } else {
        setBusqueda(frase);
        setEstado('Selecciona el cliente encontrado y dicta sus litros.');
      }
    },
    [seleccionado],
  );
  const voz = useVoz(alVoz);

  const visibles = useMemo(() => (datos?.clientes ?? []).filter(c => normalizar(c.nombre).includes(normalizar(busqueda))), [datos, busqueda]);

  async function guardar(c: ClienteHoy) {
    const valor = temporales[c.id] ?? '';
    if (valor === '' || Number(valor) < 0) return;
    setGuardando(c.id);
    try {
      await api.put(`/conductor/produccion/${c.id}`, { litros: Number(valor) });
      setTemporales(({ [c.id]: _, ...resto }) => resto);
      setSeleccionado(null);
      toast.success(`${c.nombre}: ${litros(Number(valor))} L registrados`);
      await recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(null);
    }
  }

  if (cargando && !datos) return <Cargando />;
  if (!datos) return null;
  const hechos = datos.clientes.filter(c => c.litros !== null).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Recogido hoy</p>
          <p className="text-2xl font-extrabold text-brand-700">{litros(datos.totalHoy)} L</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Clientes</p>
          <p className="text-2xl font-extrabold text-slate-800">{hechos}<span className="text-base font-semibold text-slate-400">/{datos.clientes.length}</span></p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${datos.clientes.length ? (hechos / datos.clientes.length) * 100 : 0}%` }} /></div>
        </div>
      </div>

      <div className="sticky top-0 z-10 -mx-4 space-y-2 bg-[#f4f6f5]/95 px-4 py-2 backdrop-blur">
        <div className="flex gap-2">
          <button type="button" onClick={voz.alternar} className={clsx('flex size-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md', voz.escuchando ? 'mic-activo bg-red-500' : 'bg-brand shadow-brand/30')} aria-label="Dictar por voz">
            {voz.escuchando ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          </button>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Entrada type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar cliente…" className="h-12 pl-10" />
          </div>
        </div>
        <p className="text-xs text-slate-500">{voz.error || (voz.escuchando ? 'Escuchando…' : estado)}</p>
      </div>

      {!datos.clientes.length ? (
        <Vacio icono={Milk} titulo="Sin clientes" texto="Este camión todavía no tiene clientes registrados por el administrador." />
      ) : (
        <div className="space-y-2.5">
          {visibles.map(c => (
            <FilaRegistro
              key={c.id}
              nombre={c.nombre}
              guardado={c.litros}
              temporal={temporales[c.id]}
              seleccionado={seleccionado === c.id}
              alSeleccionar={() => { setSeleccionado(c.id); setEstado(`Dicta los litros para ${c.nombre}; luego pulsa guardar.`); }}
              alCambiar={v => setTemporales(t => ({ ...t, [c.id]: v }))}
              alEditar={() => setTemporales(t => ({ ...t, [c.id]: String(c.litros) }))}
              alGuardar={() => guardar(c)}
              guardando={guardando === c.id}
              icono={<img src="/poronguito.svg" alt="" className="size-5" />}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function DescargaProducto() {
  const { datos, cargando, recargar } = useDatos<ProveedorHoy[]>('/conductor/proveedores');
  const [temporales, setTemporales] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState<string | null>(null);

  async function guardar(p: ProveedorHoy) {
    const valor = temporales[p.id] ?? '';
    if (valor === '') return;
    setGuardando(p.id);
    try {
      await api.put(`/conductor/descargas/${p.id}`, { litros: Number(valor) });
      setTemporales(({ [p.id]: _, ...resto }) => resto);
      toast.success(`Descarga en ${p.nombre} registrada`);
      await recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(null);
    }
  }

  if (cargando && !datos) return <Cargando />;
  if (!datos?.length) return <Vacio icono={Factory} titulo="Sin proveedores" texto="Todavía no hay puntos de descarga registrados." />;
  return (
    <div className="space-y-2.5">
      <p className="text-sm font-semibold text-slate-600">Selecciona el proveedor y registra los litros descargados hoy.</p>
      {datos.map(p => (
        <FilaRegistro
          key={p.id}
          nombre={p.nombre}
          guardado={p.litros}
          temporal={temporales[p.id]}
          alCambiar={v => setTemporales(t => ({ ...t, [p.id]: v }))}
          alEditar={() => setTemporales(t => ({ ...t, [p.id]: String(p.litros) }))}
          alGuardar={() => guardar(p)}
          guardando={guardando === p.id}
          icono={<Factory className="size-5" />}
        />
      ))}
    </div>
  );
}

function PanelConductor() {
  const { perfil } = useSesion();
  const [vista, setVista] = useState<'leche' | 'producto'>('leche');
  const [credenciales, setCredenciales] = useState(false);
  const hoy = new Date();
  const { dia, semana } = partesFecha(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`);

  return (
    <div className="mx-auto min-h-screen max-w-2xl pb-10">
      <header className="rounded-b-[2rem] bg-gradient-to-br from-brand-700 to-brand-900 px-5 pb-6 pt-5 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center overflow-hidden rounded-2xl bg-white">
              {perfil.empresa?.logo ? <img src={perfil.empresa.logo} alt="" className="size-full object-contain p-1" /> : <Milk className="size-5 text-brand-700" />}
            </span>
            <div>
              <p className="font-extrabold leading-tight">{perfil.empresa?.titulo}</p>
              <p className="text-xs uppercase tracking-widest text-white/60">{perfil.marca.tituloFlota}</p>
            </div>
          </div>
          <div className="flex gap-1">
            <a href="/guia#conductor" target="_blank" rel="noopener" className="rounded-xl p-2.5 hover:bg-white/10" aria-label="Guía de uso"><BookOpen className="size-5" /></a>
            <button onClick={() => setCredenciales(true)} className="rounded-xl p-2.5 hover:bg-white/10" aria-label="Cuenta"><KeyRound className="size-5" /></button>
            <button onClick={cerrarSesion} className="rounded-xl p-2.5 hover:bg-white/10" aria-label="Salir"><LogOut className="size-5" /></button>
          </div>
        </div>
        <div className="mt-5 flex items-end justify-between">
          <div>
            <p className="flex items-center gap-2 text-2xl font-extrabold"><Truck className="size-6" /> {perfil.vehiculo?.placa}</p>
            <p className="mt-1 text-sm text-white/75">{perfil.vehiculo?.chofer}</p>
            <p className="flex items-center gap-1 text-sm text-white/75"><MapPin className="size-3.5" /> {perfil.vehiculo?.ruta}</p>
          </div>
          <div className="rounded-2xl bg-white/15 px-4 py-2 text-center">
            <p className="text-3xl font-extrabold leading-none">{dia}</p>
            <p className="text-xs uppercase">{semana} · {MESES[hoy.getMonth()].slice(0, 3)}</p>
          </div>
        </div>
      </header>

      <div className="px-4">
        <div className="-mt-5 mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-white p-1.5 shadow-md">
          {([
            ['leche', 'Registro de leche', Milk],
            ['producto', 'Descarga', Factory],
          ] as const).map(([clave, texto, Icono]) => (
            <button key={clave} onClick={() => setVista(clave)} className={clsx('flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition', vista === clave ? 'bg-brand text-white shadow' : 'text-slate-500')}>
              <Icono className="size-4" /> {texto}
            </button>
          ))}
        </div>
        {vista === 'leche' ? <RegistroLeche /> : <DescargaProducto />}
      </div>
      <Credenciales abierto={credenciales} alCerrar={() => setCredenciales(false)} />
    </div>
  );
}

export default function PaginaConductor() {
  return (
    <ProveedorSesion rol="CONDUCTOR">
      <PanelConductor />
    </ProveedorSesion>
  );
}
