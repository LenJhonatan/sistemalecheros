'use client';
import { ChevronRight, History, Milk, Pencil, Save, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BotonVolver, DiasQuincena, SelectorCamion, useDatos } from '@/components/comunes';
import { Boton, Buscador, Cargando, Encabezado, Insignia, Tarjeta, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { litros, normalizar, soles } from '@/lib/formato';
import type { Cliente, PeriodoLitros, Vehiculo } from '@/lib/tipos';

interface DetalleProduccion {
  cliente: { id: string; nombre: string; precio: number; retirado: boolean };
  vehiculo: { numero: number; placa: string; chofer: string; ruta: string } | null;
  actual: PeriodoLitros;
  historial: PeriodoLitros[];
}

function ProduccionCliente({ clienteId, volver }: { clienteId: string; volver: () => void }) {
  const { datos, cargando, recargar } = useDatos<DetalleProduccion>(`/produccion/clientes/${clienteId}`);
  const [editando, setEditando] = useState(false);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  if (cargando && !datos) return <Cargando />;
  if (!datos) return null;
  const { actual } = datos;

  const enPantalla = editando ? valores : Object.fromEntries(Object.entries(actual.litros).map(([f, v]) => [f, String(v)]));
  const total = Object.values(enPantalla).reduce((t, v) => t + (v !== '' && Number(v) >= 0 ? Number(v) : 0), 0);

  function empezar() {
    setValores(Object.fromEntries(actual.periodo.dias.map(f => [f, actual.litros[f] !== undefined ? String(actual.litros[f]) : ''])));
    setEditando(true);
  }

  async function guardar() {
    setGuardando(true);
    try {
      const cuerpo = Object.fromEntries(Object.entries(valores).map(([f, v]) => [f, v === '' ? null : Number(v)]));
      await api.put(`/produccion/clientes/${clienteId}/periodos/${actual.periodo.clave}`, { litros: cuerpo });
      toast.success('Producción guardada correctamente');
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
      <Encabezado
        volver={<BotonVolver alPulsar={volver} etiqueta="Volver a los clientes" />}
        titulo={datos.cliente.nombre}
        descripcion={`Camión ${datos.vehiculo?.numero} · ${datos.vehiculo?.placa} · Precio ${soles(datos.cliente.precio)} / L`}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          <div>
            <h3 className="mb-1 text-sm font-bold uppercase tracking-wide text-slate-700">Registro de leche</h3>
            <p className="mb-3 text-sm text-slate-500">Ingresa los litros debajo de la fecha y el día correspondiente.</p>
            <DiasQuincena periodo={actual.periodo} valores={enPantalla} editable={editando} alCambiar={(f, v) => setValores(s => ({ ...s, [f]: v }))} />
          </div>
          {datos.historial.length > 0 && (
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700"><History className="size-4" /> Historial de producción</h3>
              <div className="space-y-4">
                {datos.historial.map(h => (
                  <DiasQuincena key={h.periodo.clave} periodo={h.periodo} valores={h.litros} editable={false} historica pie={<p className="border-t border-slate-200 px-5 py-2 text-right text-sm text-slate-600">Total: <b>{litros(h.total)} L</b> · {soles(h.total * datos.cliente.precio)}</p>} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 xl:sticky xl:top-6 xl:h-fit">
          <Tarjeta className="overflow-hidden">
            <div className="bg-gradient-to-br from-brand to-brand-800 p-6 text-center text-white">
              <Milk className="mx-auto mb-2 size-8 opacity-80" />
              <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Total de litros</p>
              <p className="mt-1 text-4xl font-extrabold">{litros(total)}</p>
              <p className="text-sm text-white/70">litros</p>
            </div>
            <div className="space-y-1 p-4 text-center text-sm text-slate-600">
              <p>{actual.periodo.etiqueta}</p>
              <p className="font-semibold text-slate-800">Importe: {soles(total * datos.cliente.precio)}</p>
            </div>
          </Tarjeta>
          {!datos.cliente.retirado && (
            <div className="flex gap-2">
              {editando ? (
                <>
                  <Boton variante="secundario" icono={X} onClick={() => setEditando(false)}>Cancelar</Boton>
                  <Boton icono={Save} cargando={guardando} onClick={guardar} className="flex-1">Guardar</Boton>
                </>
              ) : (
                <Boton icono={Pencil} onClick={empezar} className="flex-1">Editar producción</Boton>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ClientesProduccion({ vehiculo, volver }: { vehiculo: Vehiculo; volver: () => void }) {
  const { datos, cargando } = useDatos<Cliente[]>(`/vehiculos/${vehiculo.id}/clientes`);
  const [busqueda, setBusqueda] = useState('');
  const [cliente, setCliente] = useState<string | null>(null);
  const filtrados = useMemo(() => (datos ?? []).filter(c => normalizar(c.nombre).includes(normalizar(busqueda))), [datos, busqueda]);
  const totalGeneral = (datos ?? []).reduce((t, c) => t + c.litrosQuincena, 0);

  if (cliente) return <ProduccionCliente clienteId={cliente} volver={() => setCliente(null)} />;
  return (
    <div>
      <Encabezado
        volver={<BotonVolver alPulsar={volver} etiqueta="Volver a los camiones" />}
        titulo={`Producción · Camión ${vehiculo.numero}`}
        descripcion={`${vehiculo.placa} · ${vehiculo.chofer} · ${vehiculo.ruta}`}
        acciones={<div className="rounded-2xl bg-brand px-5 py-2.5 text-white shadow-md shadow-brand/30"><span className="text-xs font-semibold uppercase opacity-80">TL quincena</span> <b className="ml-2 text-lg">{litros(totalGeneral)} L</b></div>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar cliente…" className="min-w-64 flex-1" />
        <Insignia tono="marca">{filtrados.length} cliente(s)</Insignia>
      </div>
      {cargando && !datos ? (
        <Cargando />
      ) : !filtrados.length ? (
        <Vacio icono={Users} titulo="Sin clientes" texto="Registra clientes para este camión en la sección Clientes." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtrados.map(c => (
            <button key={c.id} onClick={() => setCliente(c.id)} className="group text-left">
              <Tarjeta className="flex items-center gap-4 p-4 transition group-hover:border-brand-300 group-hover:shadow-md">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50">
                  <img src="/poronguito.svg" alt="" className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-800">{c.nombre}</p>
                  <p className="text-xs text-slate-500">{soles(c.precio)} / L</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-brand-700">{litros(c.litrosQuincena)}</p>
                  <p className="text-[10px] uppercase text-slate-400">litros</p>
                </div>
                <ChevronRight className="size-4 text-slate-300 group-hover:text-brand" />
              </Tarjeta>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PaginaProduccion() {
  const [vehiculo, setVehiculo] = useState<Vehiculo | null>(null);
  if (vehiculo) return <ClientesProduccion vehiculo={vehiculo} volver={() => setVehiculo(null)} />;
  return (
    <div>
      <Encabezado icono={Milk} titulo="Producción" descripcion="Litros de leche por cliente y por quincena" />
      <SelectorCamion alElegir={setVehiculo} />
    </div>
  );
}
