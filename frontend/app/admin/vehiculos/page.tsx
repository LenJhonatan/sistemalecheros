'use client';
import clsx from 'clsx';
import { Clock, KeyRound, MapPin, Pencil, Plus, Power, Save, Trash2, Truck, User, UserPlus, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useDatos } from '@/components/comunes';
import { Boton, BotonIcono, Campo, Cargando, Confirmar, Encabezado, Entrada, EntradaClave, Insignia, Modal, Tarjeta, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { fechaHora } from '@/lib/formato';
import type { Vehiculo } from '@/lib/tipos';

const vacio = { chofer: '', ayudante1: '', ayudante2: '', placa: '', ruta: '', usuario: '', password: '' };

export default function PaginaVehiculos() {
  const { datos, cargando, recargar } = useDatos<Vehiculo[]>('/vehiculos');
  const [formulario, setFormulario] = useState(vacio);
  const [editando, setEditando] = useState<Vehiculo | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [eliminar, setEliminar] = useState<Vehiculo | null>(null);
  const [procesando, setProcesando] = useState(false);

  const campo = (k: keyof typeof vacio) => ({
    value: formulario[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFormulario(f => ({ ...f, [k]: e.target.value })),
  });

  function nuevo() {
    setEditando(null);
    setFormulario(vacio);
    setAbierto(true);
  }

  function editar(v: Vehiculo) {
    setEditando(v);
    setFormulario({ chofer: v.chofer, ayudante1: v.ayudante1 ?? '', ayudante2: v.ayudante2 ?? '', placa: v.placa, ruta: v.ruta, usuario: v.usuario ?? '', password: '' });
    setAbierto(true);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const cuerpo = { ...formulario, ayudante1: formulario.ayudante1 || undefined, ayudante2: formulario.ayudante2 || undefined, password: formulario.password || undefined };
    try {
      if (editando) await api.patch(`/vehiculos/${editando.id}`, cuerpo);
      else await api.post('/vehiculos', cuerpo);
      toast.success(editando ? 'Camión actualizado' : 'Camión registrado');
      setAbierto(false);
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(false);
    }
  }

  async function alternarEstado(v: Vehiculo) {
    try {
      await api.patch(`/vehiculos/${v.id}/estado`, { activo: !v.activo });
      toast.success(v.activo ? 'Camión desactivado: su usuario ya no puede ingresar' : 'Camión activado');
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    }
  }

  async function confirmarEliminar() {
    if (!eliminar) return;
    setProcesando(true);
    try {
      await api.delete(`/vehiculos/${eliminar.id}`);
      toast.success('Camión eliminado');
      setEliminar(null);
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div>
      <Encabezado
        icono={Truck}
        titulo="Vehículos"
        descripcion="Camiones de recolección, sus rutas y el acceso de cada conductor"
        acciones={<Boton icono={Plus} onClick={nuevo}>Registrar camión</Boton>}
      />

      {cargando && !datos ? (
        <Cargando />
      ) : !datos?.length ? (
        <Vacio icono={Truck} titulo="Aún no hay camiones" texto="Registra tu primer camión con su chofer, ruta y credenciales de acceso." accion={<Boton icono={Plus} onClick={nuevo}>Registrar camión</Boton>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {datos.map(v => (
            <Tarjeta key={v.id} className={clsx('animar-entrada overflow-hidden', !v.activo && 'opacity-70')}>
              <div className="flex items-center justify-between bg-gradient-to-r from-brand-50 to-white px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className={clsx('flex size-12 items-center justify-center rounded-2xl text-white shadow-md', v.activo ? 'bg-brand shadow-brand/30' : 'bg-slate-400')}>
                    <Truck className="size-6" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Camión {v.numero}</p>
                    <p className="text-lg font-bold text-slate-900">{v.placa}</p>
                  </div>
                </div>
                <Insignia tono={v.activo ? 'verde' : 'gris'}>{v.activo ? 'Activo' : 'Inactivo'}</Insignia>
              </div>
              <div className="space-y-2 px-5 py-4 text-sm text-slate-600">
                <p className="flex items-center gap-2"><User className="size-4 text-slate-400" /><span className="font-medium text-slate-800">{v.chofer}</span></p>
                {v.ayudantes.map((a, i) => (
                  <p key={i} className="flex items-center gap-2"><UserPlus className="size-4 text-slate-400" /> Ayudante {i + 1}: {a}</p>
                ))}
                <p className="flex items-center gap-2"><MapPin className="size-4 text-slate-400" /> {v.ruta}</p>
                <p className="flex items-center gap-2"><Users className="size-4 text-slate-400" /> {v.totalClientes} cliente(s)</p>
                <p className="flex items-center gap-2"><KeyRound className="size-4 text-slate-400" /> Usuario: <code className="rounded bg-slate-100 px-1.5 text-xs">{v.usuario ?? '—'}</code></p>
                <p className="flex items-center gap-2 text-xs text-slate-400"><Clock className="size-3.5" /> Último ingreso: {fechaHora(v.ultimoAcceso)}</p>
              </div>
              <div className="flex items-center justify-end gap-1 border-t border-slate-100 px-3 py-2">
                <BotonIcono icono={Power} etiqueta={v.activo ? 'Desactivar' : 'Activar'} onClick={() => alternarEstado(v)} className={v.activo ? 'text-amber-600' : 'text-emerald-600'} />
                <BotonIcono icono={Pencil} etiqueta="Editar" onClick={() => editar(v)} />
                <BotonIcono icono={Trash2} etiqueta="Eliminar" onClick={() => setEliminar(v)} className="text-red-500 hover:bg-red-50" />
              </div>
            </Tarjeta>
          ))}
        </div>
      )}

      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={editando ? 'Editar camión' : 'Registrar camión'} icono={Truck}>
        <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre del chofer" className="sm:col-span-2"><Entrada {...campo('chofer')} required maxLength={60} /></Campo>
          <Campo etiqueta="Ayudante 1 (opcional)"><Entrada {...campo('ayudante1')} maxLength={60} /></Campo>
          <Campo etiqueta="Ayudante 2 (opcional)"><Entrada {...campo('ayudante2')} maxLength={60} /></Campo>
          <Campo etiqueta="Placa"><Entrada {...campo('placa')} placeholder="ABC-123" required maxLength={15} className="uppercase" /></Campo>
          <Campo etiqueta="Ruta"><Entrada {...campo('ruta')} placeholder="Cajamarca - Baños del Inca" required maxLength={120} /></Campo>
          <div className="rounded-2xl bg-slate-50 p-4 sm:col-span-2">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700"><KeyRound className="size-4 text-brand" /> Acceso del conductor</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Usuario"><Entrada {...campo('usuario')} required autoComplete="off" maxLength={40} /></Campo>
              <Campo etiqueta="Contraseña" ayuda={editando ? 'Déjala vacía para mantener la actual' : 'Mínimo 8 caracteres con letras y números'}>
                <EntradaClave {...campo('password')} required={!editando} autoComplete="new-password" />
              </Campo>
            </div>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton>
            <Boton type="submit" icono={Save} cargando={guardando}>Guardar</Boton>
          </div>
        </form>
      </Modal>

      <Confirmar
        abierto={Boolean(eliminar)}
        titulo="Eliminar camión"
        peligro
        textoConfirmar="Eliminar"
        cargando={procesando}
        mensaje={<>¿Seguro que deseas eliminar el camión <b>{eliminar?.placa}</b>? Su usuario de acceso también se eliminará. El historial de recibos se conserva.</>}
        alConfirmar={confirmarEliminar}
        alCerrar={() => setEliminar(null)}
      />
    </div>
  );
}
