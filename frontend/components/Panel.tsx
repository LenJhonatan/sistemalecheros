'use client';
import clsx from 'clsx';
import { BookOpen, KeyRound, LogOut, Menu, Milk, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Credenciales } from './Credenciales';
import { cerrarSesion, useSesion } from './Sesion';

export interface ItemMenu {
  href: string;
  etiqueta: string;
  icono: LucideIcon;
  exacto?: boolean;
}

export function Panel({ items, titulo, subtitulo, logo, children }: { items: ItemMenu[]; titulo: string; subtitulo: string; logo?: string | null; children: ReactNode }) {
  const { perfil } = useSesion();
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [credenciales, setCredenciales] = useState(false);

  const lateral = (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-800 to-brand-900 text-white">
      <div className="flex items-center gap-3 px-5 pb-6 pt-6">
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/95 shadow-lg">
          {logo ? <img src={logo} alt="Logo" className="size-full object-contain p-1" /> : <Milk className="size-6 text-brand-700" />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-base font-extrabold tracking-tight">{titulo}</p>
          <p className="truncate text-xs font-medium uppercase tracking-widest text-white/60">{subtitulo}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 scroll-fino" aria-label="Navegación principal">
        {items.map(item => {
          const activo = item.exacto ? ruta === item.href : ruta === item.href || ruta.startsWith(item.href + '/');
          const Icono = item.icono;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setAbierto(false)}
              className={clsx(
                'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
                activo ? 'bg-white text-brand-800 shadow-md' : 'text-white/75 hover:bg-white/10 hover:text-white',
              )}
            >
              <Icono className={clsx('size-[18px]', activo ? 'text-brand' : 'text-white/60 group-hover:text-white')} />
              {item.etiqueta}
            </Link>
          );
        })}
      </nav>

      <a href="/guia" target="_blank" rel="noopener" className="mx-3 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white/75 transition hover:bg-white/10 hover:text-white">
        <BookOpen className="size-[18px] text-white/60" /> Guía de uso
      </a>

      <div className="m-3 rounded-2xl bg-white/10 p-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-white/20 text-sm font-bold uppercase">{perfil.nombre.slice(0, 1)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{perfil.nombre}</p>
            <p className="truncate text-xs text-white/60">@{perfil.username}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={() => setCredenciales(true)} className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-xs font-semibold hover:bg-white/20">
            <KeyRound className="size-3.5" /> Cuenta
          </button>
          <button onClick={cerrarSesion} className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-xs font-semibold hover:bg-red-500/80">
            <LogOut className="size-3.5" /> Salir
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="no-imprimir fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{lateral}</aside>

      {abierto && (
        <div className="no-imprimir fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setAbierto(false)} />
          <aside className="animar-entrada absolute inset-y-0 left-0 w-72">{lateral}</aside>
        </div>
      )}

      <header className="no-imprimir sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setAbierto(true)} className="rounded-xl p-2 text-slate-700 hover:bg-slate-100" aria-label="Abrir menú">
          {abierto ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <p className="font-bold text-slate-900">{titulo}</p>
        <span className="w-9" />
      </header>

      <main className="lg:pl-64">
        <div className="solo-recibos mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      <Credenciales abierto={credenciales} alCerrar={() => setCredenciales(false)} />
    </div>
  );
}
