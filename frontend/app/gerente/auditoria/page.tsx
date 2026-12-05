'use client';
import { LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useDatos } from '@/components/comunes';
import { Cargando, Encabezado, Insignia, Selector, Tarjeta, Vacio } from '@/components/ui';
import { fechaHora } from '@/lib/formato';

interface Registro {
  id: string;
  accion: string;
  detalle: string | null;
  ip: string | null;
  createdAt: string;
  usuario: string | null;
  rol: string | null;
}

const ROLES: Record<string, string> = { SUPER_ADMIN: 'Gerente', ADMIN: 'Administrador', CONDUCTOR: 'Camión' };

export default function PaginaAuditoria() {
  const empresas = useDatos<{ id: string; nombre: string }[]>('/gerente/empresas');
  const [empresaId, setEmpresaId] = useState('');
  const { datos, cargando } = useDatos<Registro[]>(`/gerente/auditoria${empresaId ? `?empresaId=${empresaId}` : ''}`);

  return (
    <div>
      <Encabezado
        icono={ShieldCheck}
        titulo="Auditoría"
        descripcion="Últimos ingresos y cambios realizados en la plataforma"
        acciones={
          <Selector value={empresaId} onChange={e => setEmpresaId(e.target.value)} className="w-60">
            <option value="">Todas las empresas</option>
            {empresas.datos?.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </Selector>
        }
      />
      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio icono={ShieldCheck} titulo="Sin registros" />
      ) : (
        <Tarjeta className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-3">Fecha</th><th className="px-5 py-3">Usuario</th><th className="px-5 py-3">Acción</th><th className="px-5 py-3">IP</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {datos.map(r => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-5 py-2.5 text-slate-500">{fechaHora(r.createdAt)}</td>
                  <td className="px-5 py-2.5">{r.usuario ? <><b className="text-slate-700">{r.usuario}</b> {r.rol && <Insignia>{ROLES[r.rol]}</Insignia>}</> : <span className="text-slate-400">{r.detalle ?? '—'}</span>}</td>
                  <td className="px-5 py-2.5">
                    {r.accion === 'LOGIN' ? <Insignia tono="verde"><LogIn className="size-3" /> Ingreso</Insignia> : r.accion === 'LOGIN_FALLIDO' ? <Insignia tono="rojo"><ShieldAlert className="size-3" /> Ingreso fallido</Insignia> : <code className="text-xs text-slate-600">{r.accion}</code>}
                  </td>
                  <td className="px-5 py-2.5 text-xs text-slate-400">{r.ip ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tarjeta>
      )}
    </div>
  );
}
