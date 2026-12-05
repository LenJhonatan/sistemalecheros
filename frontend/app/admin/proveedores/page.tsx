'use client';
import clsx from 'clsx';
import { ChevronRight, Factory, History, Pencil, Plus, Save, Trash2, Truck, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { BotonVolver, DiasQuincena, useDatos } from '@/components/comunes';
import { Boton, BotonIcono, Buscador, Campo, Cargando, Confirmar, Encabezado, Entrada, Insignia, Modal, Tarjeta, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { litros, normalizar, soles } from '@/lib/formato';
import type { PeriodoLitros, Proveedor } from '@/lib/tipos';

interface RegistroDescarga {
  proveedor: { id: string; nombre: string; precio: number };
  vehiculoSeleccionado: string | null;
  vehiculos: { id: string; numero: number; placa: string; chofer: string; ruta: string; totalQuincena: number }[];
  actual: PeriodoLitros;
  historial: PeriodoLitros[];
}

function RegistroProveedor({ proveedorId, volver }: { proveedorId: string; volver: () => void }) {
  const [vehiculoId, setVehiculoId] = useState<string | null>(null);
  const { datos, cargando, recargar } = useDatos<RegistroDescarga>(`/proveedores/${proveedorId}/descargas${vehiculoId ? `?vehiculoId=${vehiculoId}` : ''}`);
  const [editando, setEditando] = useState(false);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  if (cargando && !datos) return <Cargando />;
  if (!datos) return null;
  const seleccionado = datos.vehiculoSeleccionado;
  const enPantalla = editando ? valores : Object.fromEntries(Object.entries(datos.actual.litros).map(([f, v]) => [f, String(v)]));
  const total = Object.values(enPantalla).reduce((t, v) => t + (v !== '' && Number(v) >= 0 ? Number(v) : 0), 0);

  async function guardar() {
    if (!seleccionado || !datos) return;
    setGuardando(true);
    try {
      await api.put(`/proveedores/${proveedorId}/descargas/${datos.actual.periodo.clave}`, {
        vehiculoId: seleccionado,
        litros: Object.fromEntries(Object.entries(valores).map(([f, v]) => [f, v === '' ? null : Number(v)])),
      });
      toast.success('Totales actualizados con las descargas del camión');
      setEditando(false);
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <Encabezado volver={<BotonVolver alPulsar={volver} etiqueta="Volver a proveedores" />} titulo={`Registro de descarga · ${datos.proveedor.nombre}`} descripcion={`Precio de compra: ${soles(datos.proveedor.precio)} por litro`} />
      <div className="grid gap-6 xl:grid-cols-[250px_1fr_260px]">
        <div className="space-y-3">
          {datos.vehiculos.length === 0 && <Vacio icono={Truck} titulo="Sin camiones" />}
          {datos.vehiculos.map(v => (
            <button key={v.id} disabled={editando} onClick={() => setVehiculoId(v.id)} className="w-full text-left disabled:cursor-not-allowed">
              <Tarjeta className={clsx('p-4 transition', v.id === seleccionado ? 'border-brand ring-4 ring-brand/15' : 'hover:border-brand-200')}>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-brand-700"><Truck className="size-4" /> Camión {v.numero}</p>
                <p className="mt-1 font-semibold text-slate-800">{v.placa}</p>
                <p className="text-xs text-slate-500">{v.chofer} · {v.ruta}</p>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-[10px] font-semibold uppercase text-slate-500">Descarga quincena</span>
                  <b className="text-sm text-slate-800">{litros(v.totalQuincena)} L</b>
                </div>
              </Tarjeta>
            </button>
          ))}
        </div>

        <div className="space-y-6">
          {seleccionado ? (
            <DiasQuincena periodo={datos.actual.periodo} valores={enPantalla} editable={editando} alCambiar={(f, v) => setValores(s => ({ ...s, [f]: v }))} />
          ) : (
            <Vacio icono={Truck} titulo="Registra primero un camión" />
          )}
          {datos.historial.length > 0 && (
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700"><History className="size-4" /> Historial de descargas (todos los camiones)</h3>
              <div className="space-y-4">
                {datos.historial.map(h => (
                  <DiasQuincena key={h.periodo.clave} periodo={h.periodo} valores={h.litros} editable={false} historica pie={<p className="border-t border-slate-200 px-5 py-2 text-right text-sm text-slate-600">Total: <b>{litros(h.total)} L</b> · {soles(h.total * datos.proveedor.precio)}</p>} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 xl:sticky xl:top-6 xl:h-fit">
          <Tarjeta className="overflow-hidden">
            <div className="bg-gradient-to-br from-sky-600 to-sky-800 p-6 text-center text-white">
              <Factory className="mx-auto mb-2 size-8 opacity-80" />
              <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Total descargado</p>
              <p className="mt-1 text-4xl font-extrabold">{litros(total)}</p>
              <p className="text-sm text-white/70">litros · camión seleccionado</p>
            </div>
            <p className="p-4 text-center text-sm text-slate-600">{datos.actual.periodo.etiqueta}<br /><b className="text-slate-800">{soles(total * datos.proveedor.precio)}</b></p>
          </Tarjeta>
          {seleccionado && (
            <div className="flex gap-2">
              {editando ? (
                <>
                  <Boton variante="secundario" icono={X} onClick={() => setEditando(false)}>Cancelar</Boton>
                  <Boton icono={Save} cargando={guardando} onClick={guardar} className="flex-1">Guardar</Boton>
                </>
              ) : (
                <Boton
                  icono={Pencil}
                  className="flex-1"
                  onClick={() => {
                    setValores(Object.fromEntries(datos.actual.periodo.dias.map(f => [f, datos.actual.litros[f] !== undefined ? String(datos.actual.litros[f]) : ''])));
                    setEditando(true);
                  }}
                >
                  Editar descarga
                </Boton>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PaginaProveedores() {
  const { datos, cargando, recargar } = useDatos<Proveedor[]>('/proveedores');
  const [busqueda, setBusqueda] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<Proveedor | null>(null);
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [eliminar, setEliminar] = useState<Proveedor | null>(null);
  const [registro, setRegistro] = useState<string | null>(null);

  const filtrados = useMemo(() => (datos ?? []).filter(p => normalizar(p.nombre).includes(normalizar(busqueda))), [datos, busqueda]);

  if (registro) return <RegistroProveedor proveedorId={registro} volver={() => { setRegistro(null); recargar(); }} />;

  function abrir(p: Proveedor | null) {
    setEditando(p);
    setNombre(p?.nombre ?? '');
    setPrecio(p ? String(p.precio) : '');
    setAbierto(true);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const cuerpo = { nombre, precio: Number(precio) };
      if (editando) await api.patch(`/proveedores/${editando.id}`, cuerpo);
      else await api.post('/proveedores', cuerpo);
      toast.success('Proveedor guardado');
      setAbierto(false);
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div>
      <Encabezado icono={Factory} titulo="Puntos de descarga" descripcion="Proveedores (plantas) donde los camiones descargan la leche" acciones={<Boton icono={Plus} onClick={() => abrir(null)}>Nuevo proveedor</Boton>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar proveedor…" className="min-w-64 flex-1" />
        <Insignia tono="marca">{filtrados.length} proveedor(es)</Insignia>
      </div>
      {cargando && !datos ? (
        <Cargando />
      ) : !filtrados.length ? (
        <Vacio icono={Factory} titulo={datos?.length ? 'Sin resultados' : 'Todavía no hay proveedores'} accion={!datos?.length && <Boton icono={Plus} onClick={() => abrir(null)}>Registrar proveedor</Boton>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtrados.map(p => (
            <Tarjeta key={p.id} className="animar-entrada flex flex-col p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700"><Factory className="size-6" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-bold text-slate-900">{p.nombre}</p>
                  <p className="text-sm text-slate-500">Precio: <b className="text-slate-700">{soles(p.precio)}</b> / L</p>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                <p className="text-xs font-semibold uppercase text-slate-500">Total descargado (histórico)</p>
                <p className="text-xl font-bold text-slate-900">{litros(p.totalLitros)} L</p>
              </div>
              <div className="mt-4 flex items-center gap-1">
                <Boton variante="suave" className="flex-1" onClick={() => setRegistro(p.id)}>Registro de descarga <ChevronRight className="size-4" /></Boton>
                <BotonIcono icono={Pencil} etiqueta="Editar" onClick={() => abrir(p)} />
                <BotonIcono icono={Trash2} etiqueta="Eliminar" onClick={() => setEliminar(p)} className="text-red-500 hover:bg-red-50" />
              </div>
            </Tarjeta>
          ))}
        </div>
      )}

      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={editando ? 'Editar proveedor' : 'Registrar proveedor'} icono={Factory} ancho="max-w-md">
        <form onSubmit={guardar} className="space-y-4">
          <Campo etiqueta="Nombre del proveedor"><Entrada value={nombre} onChange={e => setNombre(e.target.value)} required maxLength={80} /></Campo>
          <Campo etiqueta="Precio por litro (S/)"><Entrada type="number" min={0} step="0.01" value={precio} onChange={e => setPrecio(e.target.value)} required /></Campo>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setAbierto(false)}>Cancelar</Boton>
            <Boton type="submit" icono={Save} cargando={guardando}>Guardar</Boton>
          </div>
        </form>
      </Modal>

      <Confirmar
        abierto={Boolean(eliminar)}
        titulo="Eliminar proveedor"
        peligro
        textoConfirmar="Eliminar"
        mensaje={<>¿Eliminar al proveedor <b>{eliminar?.nombre}</b>? Sus descargas históricas se conservan en los reportes.</>}
        alConfirmar={async () => {
          try {
            await api.delete(`/proveedores/${eliminar!.id}`);
            toast.success('Proveedor eliminado');
            recargar();
          } catch (error) {
            toast.error(mensajeError(error));
          }
          setEliminar(null);
        }}
        alCerrar={() => setEliminar(null)}
      />
    </div>
  );
}
