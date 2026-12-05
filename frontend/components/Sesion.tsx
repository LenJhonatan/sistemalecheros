'use client';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ErrorApi } from '@/lib/api';
import type { Perfil, Rol } from '@/lib/tipos';
import { Cargando } from './ui';

const ContextoSesion = createContext<{ perfil: Perfil; recargar: () => Promise<void> } | null>(null);

export const rutaInicio = (rol: Rol) => (rol === 'SUPER_ADMIN' ? '/gerente' : rol === 'ADMIN' ? '/admin' : '/conductor');

export function aplicarColor(color?: string | null) {
  if (typeof document !== 'undefined' && color && /^#[0-9a-f]{6}$/i.test(color)) {
    document.documentElement.style.setProperty('--brand', color);
  }
}

/** Carga el perfil, verifica el rol de la sección y aplica el color de la empresa */
export function ProveedorSesion({ rol, children }: { rol: Rol; children: ReactNode }) {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [error, setError] = useState('');

  const recargar = useCallback(async () => {
    try {
      const p = await api.get<Perfil>('/auth/me');
      if (p.rol !== rol) {
        router.replace(rutaInicio(p.rol));
        return;
      }
      aplicarColor(p.rol === 'SUPER_ADMIN' ? p.marca.colorPrimario : p.empresa?.colorPrimario);
      setPerfil(p);
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 403) setError(e.message);
    }
  }, [rol, router]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-xl">
          <p className="text-lg font-bold text-slate-900">Acceso no disponible</p>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <button
            className="mt-6 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
            onClick={async () => {
              await api.post('/auth/logout');
              router.replace('/login');
            }}
          >
            Volver al ingreso
          </button>
        </div>
      </div>
    );
  }
  if (!perfil) return <Cargando texto="Verificando sesión…" />;
  return <ContextoSesion.Provider value={{ perfil, recargar }}>{children}</ContextoSesion.Provider>;
}

export function useSesion() {
  const ctx = useContext(ContextoSesion);
  if (!ctx) throw new Error('useSesion fuera de ProveedorSesion');
  return ctx;
}

export async function cerrarSesion() {
  try {
    await api.post('/auth/logout');
  } finally {
    window.location.href = '/login';
  }
}
