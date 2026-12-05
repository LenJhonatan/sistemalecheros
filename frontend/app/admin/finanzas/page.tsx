'use client';
import clsx from 'clsx';
import { BadgeCheck, CalendarDays, ChevronRight, HandCoins, MinusCircle, Pencil, Plus, Save, Trash2, Users, Wallet, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { BotonVolver, SelectorCamion, useDatos } from '@/components/comunes';
import { Boton, BotonIcono, Buscador, Campo, Cargando, Confirmar, Encabezado, Entrada, Insignia, Selector, Tarjeta, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { fechaCorta, normalizar, soles } from '@/lib/formato';
import type { Adelanto, Cliente, EstadoFinanzas, Vehiculo } from '@/lib/tipos';

interface DetalleFinanzas {
  cliente: { id: string; nombre: string };
  vehiculo: { numero: number; placa: string } | null;
  adelantos: Adelanto[];
}

const tonoEstado: Record<EstadoFinanzas['nivel'], 'verde' | 'ambar' | 'rojo' | 'azul' | 'gris'> = { verde: 'verde', naranja: 'ambar', rojo: 'rojo', pagado: 'azul', ninguno: 'gris' };

function DetalleCliente({ clienteId, volver }: { clienteId: string; volver: () => void }) {
  const { datos, cargando, recargar } = useDatos<DetalleFinanzas>(`/finanzas/clientes/${clienteId}`);
  const [monto, setMonto] = useState('');
  const [tipo, setTipo] = useState<'FIJO' | 'VARIABLE'>('FIJO');
  const [quincenas, setQuincenas] = useState('');
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [descuento, setDescuento] = useState('');
  const [edicion, setEdicion] = useState<{ monto: string; tipo: 'FIJO' | 'VARIABLE'; quincenas: string; descuentos: Record<string, string> } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [eliminar, setEliminar] = useState(false);

  useEffect(() => {
    if (datos && !datos.adelantos.some(a => a.id === seleccionado)) setSeleccionado(datos.adelantos.at(-1)?.id ?? null);
  }, [datos, seleccionado]);

  if (cargando && !datos) return <Cargando />;
  if (!datos) return null;
  const actual = datos.adelantos.find(a => a.id === seleccionado) ?? null;

  async function ejecutar(accion: () => Promise<unknown>, exito: string) {
    setOcupado(true);
    try {
      await accion();
      toast.success(exito);
      await recargar();
      return true;
    } catch (error) {
      toast.error(mensajeError(error));
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function registrar(e: FormEvent) {
    e.preventDefault();
    const ok = await ejecutar(
      () => api.post(`/finanzas/clientes/${clienteId}/adelantos`, { monto: Number(monto), tipo, ...(tipo === 'FIJO' ? { quincenas: Number(quincenas) } : {}) }),
      'Adelanto registrado',
    );
    if (ok) { setMonto(''); setQuincenas(''); setSeleccionado(null); }
  }

  async function descontar() {
    if (!actual) return;
    const ok = await ejecutar(() => api.post(`/finanzas/adelantos/${actual.id}/descuentos`, { monto: Number(descuento) }), 'Descuento registrado');
    if (ok) setDescuento('');
  }

  async function guardarEdicion() {
    if (!actual || !edicion) return;
    const ok = await ejecutar(
      () =>
        api.put(`/finanzas/adelantos/${actual.id}`, {
          monto: Number(edicion.monto),
          tipo: edicion.tipo,
          ...(edicion.tipo === 'FIJO' ? { quincenas: Number(edicion.quincenas) } : {}),
          descuentos: Object.entries(edicion.descuentos).map(([id, m]) => ({ id, monto: m === '' ? 0 : Number(m) })),
        }),
      'Cambios guardados',
    );
    if (ok) setEdicion(null);
  }

  function empezarEdicion(a: Adelanto) {
    setEdicion({ monto: String(a.monto), tipo: a.tipo, quincenas: String(a.quincenas ?? a.descuentos.length ?? 1), descuentos: Object.fromEntries(a.descuentos.map(d => [d.id, String(d.monto)])) });
  }

  const totalPendiente = datos.adelantos.reduce((t, a) => t + a.pendiente, 0);

  return (
    <div>
      <Encabezado
        volver={<BotonVolver alPulsar={volver} etiqueta="Volver a los clientes" />}
        titulo={datos.cliente.nombre}
        descripcion={`Adelantos y descuentos · Camión ${datos.vehiculo?.numero} · ${datos.vehiculo?.placa}`}
        acciones={<div className="rounded-2xl bg-white px-4 py-2 shadow-sm ring-1 ring-slate-200"><span className="text-xs font-semibold uppercase text-slate-500">Pendiente total</span> <b className="ml-2 text-lg text-red-600">{soles(totalPendiente)}</b></div>}
      />

      <Tarjeta className="mb-6 p-5">
        <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><HandCoins className="size-4 text-brand" /> Registrar adelanto</p>
        <form onSubmit={registrar} className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo etiqueta="Monto (S/)"><Entrada type="number" min={0.01} step="0.01" value={monto} onChange={e => setMonto(e.target.value)} required /></Campo>
          <Campo etiqueta="Tipo de descuento">
            <Selector value={tipo} onChange={e => setTipo(e.target.value as 'FIJO' | 'VARIABLE')}>
              <option value="FIJO">Fijo</option>
              <option value="VARIABLE">Variable</option>
            </Selector>
          </Campo>
          {tipo === 'FIJO' ? (
            <Campo etiqueta="Número de quincenas"><Entrada type="number" min={1} max={120} step={1} value={quincenas} onChange={e => setQuincenas(e.target.value)} required /></Campo>
          ) : (
            <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm text-slate-500">Quincenas: <b>indefinidas</b></div>
          )}
          <Boton type="submit" icono={Plus} cargando={ocupado}>Guardar adelanto</Boton>
        </form>
      </Tarjeta>

      {!datos.adelantos.length ? (
        <Vacio icono={Wallet} titulo="Sin adelantos" texto="Este cliente todavía no tiene adelantos registrados." />
      ) : (
        <Tarjeta className="mb-6 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Fecha</th>
                <th className="px-5 py-3">Adelanto</th>
                <th className="px-5 py-3">Tipo</th>
                <th className="px-5 py-3">N.º quincenas</th>
                <th className="px-5 py-3">Descontado</th>
                <th className="px-5 py-3 text-right">Pendiente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {datos.adelantos.map(a => {
                const enEdicion = edicion && a.id === seleccionado;
                return (
                  <tr key={a.id} onClick={() => { if (a.id !== seleccionado) { setSeleccionado(a.id); setEdicion(null); } }} className={clsx('cursor-pointer transition', a.id === seleccionado ? 'bg-brand-50' : 'hover:bg-slate-50')}>
                    <td className="px-5 py-3 text-slate-500">{fechaCorta(a.fecha)}</td>
                    <td className="px-5 py-3 font-semibold text-slate-800">
                      {enEdicion ? <Entrada type="number" min={0.01} step="0.01" value={edicion.monto} onChange={e => setEdicion({ ...edicion, monto: e.target.value })} className="w-28 py-1.5" /> : soles(a.monto)}
                    </td>
                    <td className="px-5 py-3">
                      {enEdicion ? (
                        <Selector value={edicion.tipo} onChange={e => setEdicion({ ...edicion, tipo: e.target.value as 'FIJO' | 'VARIABLE' })} className="w-32 py-1.5">
                          <option value="FIJO">Fijo</option>
                          <option value="VARIABLE">Variable</option>
                        </Selector>
                      ) : (
                        <Insignia tono={a.tipo === 'FIJO' ? 'azul' : 'marca'}>{a.tipo === 'FIJO' ? 'Fijo' : 'Variable'}</Insignia>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {enEdicion && edicion.tipo === 'FIJO' ? (
                        <Entrada type="number" min={Math.max(1, a.descuentos.length)} step={1} value={edicion.quincenas} onChange={e => setEdicion({ ...edicion, quincenas: e.target.value })} className="w-20 py-1.5" />
                      ) : (enEdicion ? edicion.tipo : a.tipo) === 'FIJO' ? a.quincenas : 'Indefinido'}
                    </td>
                    <td className="px-5 py-3 text-slate-700">{soles(a.descontado)}</td>
                    <td className="px-5 py-3 text-right">{a.pagado ? <Insignia tono="verde"><BadgeCheck className="size-3.5" /> Pagado</Insignia> : <b className="text-red-600">{soles(a.pendiente)}</b>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Tarjeta>
      )}

      {actual && (
        <Tarjeta className="p-5">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <Campo etiqueta="Registrar descuento (S/)">
                <Entrada type="number" min={0.01} step="0.01" value={descuento} onChange={e => setDescuento(e.target.value)} disabled={actual.pagado || Boolean(edicion)} placeholder={actual.pagado ? 'Adelanto pagado' : `Máx. ${actual.pendiente.toFixed(2)}`} className="w-48" />
              </Campo>
              {!edicion && <Boton icono={MinusCircle} onClick={descontar} cargando={ocupado} disabled={actual.pagado || !descuento}>Guardar descuento</Boton>}
            </div>
            <div className="flex gap-2">
              {edicion ? (
                <>
                  <Boton variante="secundario" icono={X} onClick={() => setEdicion(null)}>Cancelar</Boton>
                  <Boton icono={Save} cargando={ocupado} onClick={guardarEdicion}>Guardar cambios</Boton>
                </>
              ) : (
                <>
                  <BotonIcono icono={Pencil} etiqueta="Editar adelanto" variante="secundario" onClick={() => empezarEdicion(actual)} />
                  <BotonIcono icono={Trash2} etiqueta={actual.eliminable ? 'Eliminar adelanto' : 'No se puede eliminar: tiene descuentos'} variante="secundario" className="text-red-500" disabled={!actual.eliminable} onClick={() => setEliminar(true)} />
                </>
              )}
            </div>
          </div>

          <p className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700"><CalendarDays className="size-4" /> Detalle de descuentos</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: actual.casillas }, (_, i) => {
              const d = actual.descuentos[i];
              return (
                <div key={i} className={clsx('rounded-2xl border p-3 text-center', d ? 'border-brand-200 bg-brand-50' : 'border-dashed border-slate-200 bg-white')}>
                  <p className="text-[11px] font-bold uppercase text-slate-500">{d ? new Date(d.fecha).toLocaleDateString('es-PE', { month: 'long' }) : `Quincena ${i + 1}`}</p>
                  <p className="text-xs text-slate-400">{d ? fechaCorta(d.fecha) : '—'}</p>
                  {d && edicion ? (
                    <Entrada type="number" min={0} step="0.01" value={edicion.descuentos[d.id] ?? ''} onChange={e => setEdicion({ ...edicion, descuentos: { ...edicion.descuentos, [d.id]: e.target.value } })} className="mt-2 py-1 text-center" />
                  ) : (
                    <p className={clsx('mt-2 font-bold', d ? 'text-brand-800' : 'text-slate-300')}>{d ? soles(d.monto) : 'Descuento'}</p>
                  )}
                </div>
              );
            })}
          </div>
          {edicion && <p className="mt-3 text-xs text-slate-500">Pon un descuento en 0 para quitarlo. El total de descuentos no puede superar el monto del adelanto.</p>}
        </Tarjeta>
      )}

      <Confirmar
        abierto={eliminar}
        titulo="Eliminar adelanto"
        peligro
        textoConfirmar="Eliminar"
        mensaje={<>¿Eliminar el adelanto de <b>{actual && soles(actual.monto)}</b>? Esta acción no se puede deshacer.</>}
        alConfirmar={async () => { if (actual) await ejecutar(() => api.delete(`/finanzas/adelantos/${actual.id}`), 'Adelanto eliminado'); setEliminar(false); }}
        alCerrar={() => setEliminar(false)}
      />
    </div>
  );
}

function ClientesFinanzas({ vehiculo, volver }: { vehiculo: Vehiculo; volver: () => void }) {
  const { datos, cargando, recargar } = useDatos<Cliente[]>(`/vehiculos/${vehiculo.id}/clientes`);
  const [busqueda, setBusqueda] = useState('');
  const [cliente, setCliente] = useState<string | null>(null);
  const filtrados = useMemo(
    () =>
      (datos ?? [])
        .filter(c => normalizar(c.nombre).includes(normalizar(busqueda)))
        .sort((a, b) => Number(b.finanzas.mostrar) - Number(a.finanzas.mostrar) || a.nombre.localeCompare(b.nombre, 'es')),
    [datos, busqueda],
  );

  if (cliente) return <DetalleCliente clienteId={cliente} volver={() => { setCliente(null); recargar(); }} />;
  return (
    <div>
      <Encabezado volver={<BotonVolver alPulsar={volver} etiqueta="Volver a los camiones" />} titulo={`Adelantos · Camión ${vehiculo.numero}`} descripcion={`${vehiculo.placa} · ${vehiculo.chofer}`} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar cliente…" className="min-w-64 flex-1" />
        <div className="flex gap-2 text-xs text-slate-500">
          <Insignia tono="verde">≤ S/ 50</Insignia><Insignia tono="ambar">≤ mitad</Insignia><Insignia tono="rojo">&gt; mitad</Insignia>
        </div>
      </div>
      {cargando && !datos ? (
        <Cargando />
      ) : !filtrados.length ? (
        <Vacio icono={Users} titulo="Sin clientes" />
      ) : (
        <Tarjeta className="divide-y divide-slate-100 overflow-hidden">
          {filtrados.map(c => (
            <button key={c.id} onClick={() => setCliente(c.id)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50">
              <span className="flex size-10 items-center justify-center rounded-full bg-brand-100 text-sm font-bold uppercase text-brand-700">{c.nombre.slice(0, 1)}</span>
              <span className="flex-1 font-semibold text-slate-800">{c.nombre}</span>
              {c.finanzas.mostrar && <Insignia tono={tonoEstado[c.finanzas.nivel]}>{c.finanzas.texto}</Insignia>}
              <ChevronRight className="size-4 text-slate-300" />
            </button>
          ))}
        </Tarjeta>
      )}
    </div>
  );
}

export default function PaginaFinanzas() {
  const [vehiculo, setVehiculo] = useState<Vehiculo | null>(null);
  if (vehiculo) return <ClientesFinanzas vehiculo={vehiculo} volver={() => setVehiculo(null)} />;
  return (
    <div>
      <Encabezado icono={Wallet} titulo="Adelantos y descuentos" descripcion="Préstamos a clientes y su descuento por quincena" />
      <SelectorCamion alElegir={setVehiculo} />
    </div>
  );
}
