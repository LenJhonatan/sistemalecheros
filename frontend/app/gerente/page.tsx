'use client';
import clsx from 'clsx';
import { Building2, Check, Copy, Factory, KeyRound, Link2, Plus, Power, Save, Truck, UserCog, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useDatos } from '@/components/comunes';
import { Boton, Campo, Cargando, Confirmar, Encabezado, Entrada, EntradaClave, Insignia, Modal, Tarjeta, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { fechaHora } from '@/lib/formato';

interface Empresa {
  id: string;
  nombre: string;
  logo: string | null;
  colorPrimario: string;
  activa: boolean;
  createdAt: string;
  administradores: { id: string; username: string; nombre: string; ultimoAcceso: string | null }[];
  totales: { vehiculos: number; clientes: number; proveedores: number };
}

export default function PaginaEmpresas() {
  const { datos, cargando, recargar } = useDatos<Empresa[]>('/gerente/empresas');
  const [nueva, setNueva] = useState(false);
  const [form, setForm] = useState({ nombre: '', adminNombre: '', adminUsername: '', adminPassword: '' });
  const [restablecer, setRestablecer] = useState<Empresa | null>(null);
  const [credencial, setCredencial] = useState({ username: '', password: '' });
  const [cambiarEstado, setCambiarEstado] = useState<Empresa | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const enlace = typeof window !== 'undefined' ? `${window.location.origin}/login` : '/login';

  async function ejecutar(accion: () => Promise<unknown>, exito: string) {
    setOcupado(true);
    try {
      await accion();
      toast.success(exito);
      recargar();
      return true;
    } catch (error) {
      toast.error(mensajeError(error));
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function crear(e: FormEvent) {
    e.preventDefault();
    if (await ejecutar(() => api.post('/gerente/empresas', form), 'Empresa creada')) {
      setNueva(false);
      setForm({ nombre: '', adminNombre: '', adminUsername: '', adminPassword: '' });
    }
  }

  return (
    <div>
      <Encabezado
        icono={Building2}
        titulo="Empresas"
        descripcion="Empresas que usan la plataforma, su estado y su administrador"
        acciones={
          <>
            <Boton
              variante="secundario"
              icono={copiado ? Check : Link2}
              onClick={async () => {
                await navigator.clipboard?.writeText(enlace).catch(() => undefined);
                setCopiado(true);
                setTimeout(() => setCopiado(false), 1600);
              }}
            >
              {copiado ? 'Enlace copiado' : 'Copiar enlace de acceso'}
            </Boton>
            <Boton icono={Plus} onClick={() => setNueva(true)}>Nueva empresa</Boton>
          </>
        }
      />

      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio icono={Building2} titulo="No hay empresas" accion={<Boton icono={Plus} onClick={() => setNueva(true)}>Crear empresa</Boton>} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {datos.map(e => (
            <Tarjeta key={e.id} className={clsx('animar-entrada overflow-hidden', !e.activa && 'opacity-80')}>
              <div className="flex items-center justify-between gap-3 p-5" style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${e.colorPrimario} 10%, white), white)` }}>
                <div className="flex items-center gap-3">
                  <span className="flex size-12 items-center justify-center overflow-hidden rounded-2xl text-white shadow" style={{ background: e.colorPrimario }}>
                    {e.logo ? <img src={e.logo} alt="" className="size-full bg-white object-contain p-1" /> : <Building2 className="size-6" />}
                  </span>
                  <div>
                    <p className="text-lg font-bold text-slate-900">{e.nombre}</p>
                    <p className="text-xs text-slate-500">Desde {new Date(e.createdAt).toLocaleDateString('es-PE')}</p>
                  </div>
                </div>
                <Insignia tono={e.activa ? 'verde' : 'rojo'}>{e.activa ? 'Activa' : 'Inactiva'}</Insignia>
              </div>
              <div className="grid grid-cols-3 gap-3 px-5 py-4">
                {[
                  { i: Truck, t: 'Camiones', v: e.totales.vehiculos },
                  { i: Users, t: 'Clientes', v: e.totales.clientes },
                  { i: Factory, t: 'Proveedores', v: e.totales.proveedores },
                ].map(({ i: I, t, v }) => (
                  <div key={t} className="rounded-xl bg-slate-50 p-3 text-center">
                    <I className="mx-auto size-4 text-slate-400" />
                    <p className="text-lg font-bold text-slate-800">{v}</p>
                    <p className="text-[11px] text-slate-500">{t}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2 px-5 pb-4 text-sm">
                {e.administradores.map(a => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
                    <span className="flex items-center gap-2"><UserCog className="size-4 text-slate-400" /> <b className="text-slate-700">{a.nombre}</b> <code className="rounded bg-slate-100 px-1.5 text-xs">{a.username}</code></span>
                    <span className="text-xs text-slate-400">Último ingreso: {fechaHora(a.ultimoAcceso)}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3">
                <Boton variante="secundario" tamano="sm" icono={KeyRound} onClick={() => { setRestablecer(e); setCredencial({ username: e.administradores[0]?.username ?? '', password: '' }); }}>Restablecer acceso</Boton>
                <Boton variante={e.activa ? 'peligro' : 'primario'} tamano="sm" icono={Power} onClick={() => setCambiarEstado(e)}>{e.activa ? 'Desactivar' : 'Activar'}</Boton>
              </div>
            </Tarjeta>
          ))}
        </div>
      )}

      <Modal abierto={nueva} alCerrar={() => setNueva(false)} titulo="Nueva empresa" icono={Building2}>
        <form onSubmit={crear} className="space-y-4">
          <Campo etiqueta="Nombre de la empresa"><Entrada value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} required maxLength={60} /></Campo>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700"><UserCog className="size-4 text-brand" /> Administrador de la empresa</p>
            <div className="space-y-3">
              <Campo etiqueta="Nombre"><Entrada value={form.adminNombre} onChange={e => setForm({ ...form, adminNombre: e.target.value })} required maxLength={60} /></Campo>
              <Campo etiqueta="Usuario"><Entrada value={form.adminUsername} onChange={e => setForm({ ...form, adminUsername: e.target.value })} required autoComplete="off" /></Campo>
              <Campo etiqueta="Contraseña" ayuda="Mínimo 8 caracteres con letras y números"><EntradaClave value={form.adminPassword} onChange={e => setForm({ ...form, adminPassword: e.target.value })} required autoComplete="new-password" /></Campo>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setNueva(false)}>Cancelar</Boton>
            <Boton type="submit" icono={Save} cargando={ocupado}>Crear empresa</Boton>
          </div>
        </form>
      </Modal>

      <Modal abierto={Boolean(restablecer)} alCerrar={() => setRestablecer(null)} titulo="Restablecer acceso del administrador" icono={KeyRound} ancho="max-w-md">
        <form
          onSubmit={async ev => {
            ev.preventDefault();
            if (await ejecutar(() => api.post(`/gerente/empresas/${restablecer!.id}/restablecer-admin`, credencial), 'Acceso restablecido; las sesiones abiertas del administrador se cerraron')) setRestablecer(null);
          }}
          className="space-y-4"
        >
          <p className="text-sm text-slate-500">Las contraseñas se guardan cifradas, por eso no se pueden ver: asigna una nueva y compártela con el administrador de <b>{restablecer?.nombre}</b>.</p>
          <Campo etiqueta="Usuario"><Entrada value={credencial.username} onChange={e => setCredencial({ ...credencial, username: e.target.value })} required /></Campo>
          <Campo etiqueta="Nueva contraseña"><EntradaClave value={credencial.password} onChange={e => setCredencial({ ...credencial, password: e.target.value })} required autoComplete="new-password" /></Campo>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setRestablecer(null)}>Cancelar</Boton>
            <Boton type="submit" icono={Copy} cargando={ocupado}>Restablecer</Boton>
          </div>
        </form>
      </Modal>

      <Confirmar
        abierto={Boolean(cambiarEstado)}
        titulo={cambiarEstado?.activa ? 'Desactivar empresa' : 'Activar empresa'}
        peligro={cambiarEstado?.activa}
        cargando={ocupado}
        textoConfirmar={cambiarEstado?.activa ? 'Desactivar' : 'Activar'}
        mensaje={cambiarEstado?.activa ? <>Mientras <b>{cambiarEstado?.nombre}</b> esté desactivada, su administrador y sus camiones no podrán ingresar (cierre temporal). Los datos se conservan.</> : <>¿Reactivar el acceso de <b>{cambiarEstado?.nombre}</b>?</>}
        alConfirmar={async () => { await ejecutar(() => api.patch(`/gerente/empresas/${cambiarEstado!.id}`, { activa: !cambiarEstado!.activa }), 'Estado actualizado'); setCambiarEstado(null); }}
        alCerrar={() => setCambiarEstado(null)}
      />
    </div>
  );
}
