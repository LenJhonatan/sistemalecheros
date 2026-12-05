'use client';
import { Check, IdCard, Link2, Pencil, Save, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { BotonVolver, SelectorCamion, useDatos } from '@/components/comunes';
import { Boton, BotonIcono, Buscador, Campo, Cargando, Confirmar, Encabezado, Entrada, Insignia, Tarjeta, Vacio } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { fechaCorta, normalizar, soles } from '@/lib/formato';
import type { Cliente, Vehiculo } from '@/lib/tipos';

function ClientesCamion({ vehiculo, volver }: { vehiculo: Vehiculo; volver: () => void }) {
  const { datos, cargando, recargar } = useDatos<Cliente[]>(`/vehiculos/${vehiculo.id}/clientes`);
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [dni, setDni] = useState('');
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [retirar, setRetirar] = useState<Cliente | null>(null);

  const filtrados = useMemo(() => (datos ?? []).filter(c => normalizar(c.nombre).includes(normalizar(busqueda))), [datos, busqueda]);

  function cancelar() {
    setEditando(null);
    setNombre('');
    setPrecio('');
    setDni('');
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const cuerpo = { nombre, precio: Number(precio), dni: dni || null };
      if (editando) await api.patch(`/clientes/${editando.id}`, cuerpo);
      else await api.post(`/vehiculos/${vehiculo.id}/clientes`, cuerpo);
      toast.success(editando ? 'Cliente actualizado correctamente' : 'Cliente guardado correctamente');
      cancelar();
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarRetiro() {
    if (!retirar) return;
    try {
      await api.delete(`/clientes/${retirar.id}`);
      toast.success('Cliente retirado. Su historial se conserva para recibos y reportes.');
      setRetirar(null);
      recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    }
  }

  return (
    <div>
      <Encabezado
        volver={<BotonVolver alPulsar={volver} etiqueta="Volver a los camiones" />}
        titulo={`Clientes del Camión ${vehiculo.numero}`}
        descripcion={`${vehiculo.placa} · ${vehiculo.chofer} · ${vehiculo.ruta}`}
      />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Tarjeta className="h-fit p-5 lg:sticky lg:top-6">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800">
            {editando ? <Pencil className="size-4 text-brand" /> : <UserPlus className="size-4 text-brand" />}
            {editando ? 'Editar cliente' : 'Nuevo cliente'}
          </p>
          <form onSubmit={guardar} className="space-y-4">
            <Campo etiqueta="Nombre del cliente"><Entrada value={nombre} onChange={e => setNombre(e.target.value)} required maxLength={80} autoComplete="off" /></Campo>
            <Campo etiqueta="DNI (opcional)" ayuda="Permite al productor consultar su resumen en /consulta">
              <Entrada value={dni} onChange={e => setDni(e.target.value.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" placeholder="8 dígitos" autoComplete="off" />
            </Campo>
            <Campo etiqueta="Precio por litro (S/)"><Entrada type="number" min={0} step="0.01" inputMode="decimal" value={precio} onChange={e => setPrecio(e.target.value)} required /></Campo>
            <div className="flex gap-2">
              <Boton type="submit" icono={Save} cargando={guardando} className="flex-1">{editando ? 'Guardar cambios' : 'Guardar'}</Boton>
              {editando && <Boton variante="secundario" icono={X} onClick={cancelar}>Cancelar</Boton>}
            </div>
          </form>
        </Tarjeta>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar cliente…" className="min-w-64 flex-1" />
            <Insignia tono="marca">{filtrados.length} cliente(s)</Insignia>
          </div>
          {cargando && !datos ? (
            <Cargando />
          ) : !filtrados.length ? (
            <Vacio icono={Users} titulo={datos?.length ? 'Sin resultados' : 'Este camión no tiene clientes'} texto={datos?.length ? 'No se encontraron clientes con esa búsqueda.' : 'Registra el primer cliente con el formulario.'} />
          ) : (
            <Tarjeta className="divide-y divide-slate-100 overflow-hidden">
              {filtrados.map(c => (
                <div key={c.id} className={`flex items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50 ${editando?.id === c.id ? 'bg-brand-50' : ''}`}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold uppercase text-brand-700">{c.nombre.slice(0, 1)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{c.nombre}</p>
                    <p className="text-xs text-slate-500">Precio: <b className="text-slate-700">{soles(c.precio)}</b> / L · Desde {fechaCorta(c.fechaRegistro)}</p>
                    <p className={`mt-0.5 flex items-center gap-1 text-xs ${c.dni ? 'text-slate-500' : 'text-amber-600'}`}><IdCard className="size-3.5" /> {c.dni ? `DNI ${c.dni}` : 'Sin DNI: no podrá usar la consulta'}</p>
                  </div>
                  <BotonIcono icono={Pencil} etiqueta="Editar" onClick={() => { setEditando(c); setNombre(c.nombre); setPrecio(String(c.precio)); setDni(c.dni ?? ''); }} />
                  <BotonIcono icono={Trash2} etiqueta="Retirar" onClick={() => setRetirar(c)} className="text-red-500 hover:bg-red-50" />
                </div>
              ))}
            </Tarjeta>
          )}
        </div>
      </div>

      <Confirmar
        abierto={Boolean(retirar)}
        titulo="Retirar cliente"
        peligro
        textoConfirmar="Retirar"
        mensaje={<>¿Deseas retirar a <b>{retirar?.nombre}</b>? Ya no aparecerá en la lista, pero su historial de producción y adelantos se conservará en recibos y reportes.</>}
        alConfirmar={confirmarRetiro}
        alCerrar={() => setRetirar(null)}
      />
    </div>
  );
}

function BotonEnlaceConsulta() {
  const [copiado, setCopiado] = useState(false);
  return (
    <Boton
      variante="secundario"
      icono={copiado ? Check : Link2}
      onClick={async () => {
        await navigator.clipboard?.writeText(`${window.location.origin}/consulta`).catch(() => undefined);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1600);
      }}
    >
      {copiado ? 'Enlace copiado' : 'Copiar enlace de consulta por DNI'}
    </Boton>
  );
}

export default function PaginaClientes() {
  const [vehiculo, setVehiculo] = useState<Vehiculo | null>(null);
  if (vehiculo) return <ClientesCamion vehiculo={vehiculo} volver={() => setVehiculo(null)} />;
  return (
    <div>
      <Encabezado icono={Users} titulo="Registro de clientes" descripcion="Elige un camión para gestionar sus clientes" acciones={<BotonEnlaceConsulta />} />
      <SelectorCamion alElegir={setVehiculo} />
    </div>
  );
}
