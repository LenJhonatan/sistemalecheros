'use client';
import clsx from 'clsx';
import { Eye, EyeOff, Loader2, Mic, MicOff, Search, X, type LucideIcon } from 'lucide-react';
import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { useVoz } from '@/lib/voz';

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma' | 'suave';

const estilos: Record<Variante, string> = {
  primario: 'bg-brand text-white hover:bg-brand-700 shadow-sm shadow-brand/30',
  secundario: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50',
  peligro: 'bg-red-600 text-white hover:bg-red-700 shadow-sm shadow-red-600/30',
  fantasma: 'text-slate-600 hover:bg-slate-100',
  suave: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
};

export function Boton({
  variante = 'primario',
  icono: Icono,
  cargando,
  className,
  children,
  tamano = 'md',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; icono?: LucideIcon; cargando?: boolean; tamano?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || cargando}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
        tamano === 'sm' && 'px-3 py-1.5 text-xs',
        tamano === 'md' && 'px-4 py-2.5 text-sm',
        tamano === 'lg' && 'px-5 py-3 text-base',
        estilos[variante],
        className,
      )}
    >
      {cargando ? <Loader2 className="size-4 animate-spin" /> : Icono ? <Icono className="size-4" /> : null}
      {children}
    </button>
  );
}

export function BotonIcono({ icono: Icono, etiqueta, className, variante = 'fantasma', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icono: LucideIcon; etiqueta: string; variante?: Variante }) {
  return (
    <button
      type="button"
      title={etiqueta}
      aria-label={etiqueta}
      {...props}
      className={clsx('inline-flex size-9 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40', estilos[variante], className)}
    >
      <Icono className="size-4" />
    </button>
  );
}

export function Campo({ etiqueta, error, ayuda, children, className }: { etiqueta: string; error?: string; ayuda?: string; children: ReactNode; className?: string }) {
  return (
    <label className={clsx('flex flex-col gap-1.5 text-sm', className)}>
      <span className="font-medium text-slate-700">{etiqueta}</span>
      {children}
      {ayuda && !error && <span className="text-xs text-slate-500">{ayuda}</span>}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </label>
  );
}

const claseEntrada =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-brand/15 disabled:bg-slate-50 disabled:text-slate-500';

export const Entrada = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Entrada({ className, ...props }, ref) {
  return <input ref={ref} {...props} className={clsx(claseEntrada, className)} />;
});

export function EntradaClave(props: InputHTMLAttributes<HTMLInputElement>) {
  const [ver, setVer] = useState(false);
  return (
    <div className="relative">
      <Entrada {...props} type={ver ? 'text' : 'password'} className="pr-11" />
      <button
        type="button"
        onClick={() => setVer(v => !v)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-slate-700"
        aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      >
        {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function Selector({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={clsx(claseEntrada, 'cursor-pointer pr-8', className)}>
      {children}
    </select>
  );
}

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('rounded-2xl border border-slate-200/70 bg-white shadow-sm', className)}>{children}</div>;
}

export function Encabezado({ icono: Icono, titulo, descripcion, acciones, volver }: { icono?: LucideIcon; titulo: string; descripcion?: ReactNode; acciones?: ReactNode; volver?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {volver}
        {Icono && (
          <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
            <Icono className="size-5" />
          </span>
        )}
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{titulo}</h1>
          {descripcion && <div className="text-sm text-slate-500">{descripcion}</div>}
        </div>
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function Insignia({ children, tono = 'gris', className }: { children: ReactNode; tono?: 'gris' | 'verde' | 'rojo' | 'ambar' | 'azul' | 'marca'; className?: string }) {
  const tonos = {
    gris: 'bg-slate-100 text-slate-600',
    verde: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    rojo: 'bg-red-50 text-red-700 ring-red-600/20',
    ambar: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    azul: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    marca: 'bg-brand-50 text-brand-700 ring-brand/20',
  };
  return <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-transparent', tonos[tono], className)}>{children}</span>;
}

export function Vacio({ icono: Icono, titulo, texto, accion }: { icono: LucideIcon; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white/60 px-6 py-14 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icono className="size-7" />
      </span>
      <p className="font-semibold text-slate-700">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-slate-500">{texto}</p>}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <Loader2 className="size-5 animate-spin text-brand" />
      <span className="text-sm">{texto}</span>
    </div>
  );
}

export function Modal({ abierto, alCerrar, titulo, icono: Icono, children, ancho = 'max-w-lg' }: { abierto: boolean; alCerrar: () => void; titulo: string; icono?: LucideIcon; children: ReactNode; ancho?: string }) {
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierto, alCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={e => e.target === e.currentTarget && alCerrar()}>
      <div role="dialog" aria-modal="true" className={clsx('animar-entrada max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl scroll-fino', ancho)}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            {Icono && (
              <span className="flex size-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <Icono className="size-4.5" />
              </span>
            )}
            <h2 className="text-lg font-bold text-slate-900">{titulo}</h2>
          </div>
          <BotonIcono icono={X} etiqueta="Cerrar" onClick={alCerrar} />
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Confirmar({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  peligro,
  cargando,
  alConfirmar,
  alCerrar,
}: {
  abierto: boolean;
  titulo: string;
  mensaje: ReactNode;
  textoConfirmar?: string;
  peligro?: boolean;
  cargando?: boolean;
  alConfirmar: () => void;
  alCerrar: () => void;
}) {
  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo={titulo} ancho="max-w-md">
      <div className="text-sm text-slate-600">{mensaje}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Boton variante="secundario" onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton variante={peligro ? 'peligro' : 'primario'} cargando={cargando} onClick={alConfirmar}>
          {textoConfirmar}
        </Boton>
      </div>
    </Modal>
  );
}

/** Buscador con micrófono (búsqueda por voz como en el sistema original) */
export function Buscador({ valor, alCambiar, placeholder = 'Buscar…', className }: { valor: string; alCambiar: (v: string) => void; placeholder?: string; className?: string }) {
  const { escuchando, error, alternar } = useVoz(alCambiar);
  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={alternar}
          title="Buscar por voz"
          aria-label="Buscar por voz"
          className={clsx(
            'flex size-11 shrink-0 items-center justify-center rounded-xl border transition',
            escuchando ? 'mic-activo border-red-200 bg-red-50 text-red-600' : 'border-slate-200 bg-white text-slate-500 hover:text-brand',
          )}
        >
          {escuchando ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </button>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Entrada type="search" value={valor} onChange={e => alCambiar(e.target.value)} placeholder={placeholder} className="pl-10" aria-label={placeholder} />
        </div>
      </div>
      {(escuchando || error) && <p className={clsx('text-xs', error ? 'text-red-600' : 'text-slate-500')}>{error || 'Escuchando…'}</p>}
    </div>
  );
}

export function Kpi({ icono: Icono, etiqueta, valor, detalle, tono = 'marca' }: { icono: LucideIcon; etiqueta: string; valor: string; detalle?: string; tono?: 'marca' | 'azul' | 'ambar' | 'rojo' | 'violeta' }) {
  const tonos = {
    marca: 'bg-brand-100 text-brand-700',
    azul: 'bg-sky-100 text-sky-700',
    ambar: 'bg-amber-100 text-amber-700',
    rojo: 'bg-red-100 text-red-700',
    violeta: 'bg-violet-100 text-violet-700',
  };
  return (
    <Tarjeta className="flex items-center gap-4 p-4">
      <span className={clsx('flex size-12 shrink-0 items-center justify-center rounded-2xl', tonos[tono])}>
        <Icono className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
        <p className="truncate text-xl font-bold text-slate-900">{valor}</p>
        {detalle && <p className="truncate text-xs text-slate-500">{detalle}</p>}
      </div>
    </Tarjeta>
  );
}
