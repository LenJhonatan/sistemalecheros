'use client';
import { ArrowDownRight, BarChart3, Coins, Factory, HandCoins, Hash, MinusCircle, Milk, Scale, Table2, TrendingUp, Truck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useDatos } from '@/components/comunes';
import { Boton, Cargando, Campo, Encabezado, Entrada, Kpi, Selector, Tarjeta, Vacio } from '@/components/ui';
import { litros, soles } from '@/lib/formato';

type Tipo = 'produccion' | 'descuentos' | 'adelantos' | 'ganancias' | 'perdidas';

interface Reporte {
  filtros: { tipo: Tipo; agrupacion: string; desde: string; hasta: string };
  opciones: { vehiculos: { id: string; numero: number; placa: string }[]; clientes: { id: string; nombre: string; retirado: boolean }[]; proveedores: { id: string; nombre: string }[] };
  totales: Record<string, number>;
  unidad: 'L' | 'S/';
  grupos: { clave: string; etiqueta: string }[];
  series: { clave: string; nombre: string; valores: number[] }[];
  tendencia: { clave: string; etiqueta: string; recogido: number; descargado: number }[];
  camiones: { id: string; numero: number; placa: string; recogido: number; descargado: number }[];
}

/* Paleta categórica validada (orden fijo; color ligado a la entidad, nunca al rango) */
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const MAX_SERIES = 8;

const TITULOS: Record<Tipo, [string, string]> = {
  produccion: ['Producción', 'Litros recogidos a los clientes'],
  descuentos: ['Descuentos', 'Descuentos aplicados a los adelantos'],
  adelantos: ['Adelantos', 'Adelantos entregados a los clientes'],
  ganancias: ['Ganancias', 'Ventas a proveedores menos compras a clientes'],
  perdidas: ['Pérdida', 'Litros recogidos que no se descargaron en planta'],
};

export default function PaginaReporte() {
  const [tipo, setTipo] = useState<Tipo>('produccion');
  const [agrupacion, setAgrupacion] = useState('dia');
  const [vehiculoId, setVehiculoId] = useState('todos');
  const [clienteId, setClienteId] = useState('todos');
  const [proveedorId, setProveedorId] = useState('todos');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [verTabla, setVerTabla] = useState(false);

  const consulta = new URLSearchParams({ tipo, agrupacion, vehiculoId, clienteId, proveedorId, ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) });
  const { datos, cargando } = useDatos<Reporte>(`/reportes?${consulta}`);
  const fmt = (v: number) => (datos?.unidad === 'S/' ? soles(v) : `${litros(v)} L`);

  // Series: las 8 primeras con color propio; el resto se agrupa en "Otros"
  const { filas, series } = useMemo(() => {
    if (!datos) return { filas: [], series: [] as { clave: string; nombre: string; color: string }[] };
    const base = datos.series.slice(0, MAX_SERIES - (datos.series.length > MAX_SERIES ? 1 : 0));
    const resto = datos.series.slice(base.length);
    const lista = base.map((s, i) => ({ clave: s.clave, nombre: s.nombre, color: SERIES[i], valores: s.valores }));
    if (resto.length) lista.push({ clave: 'otros', nombre: `Otros (${resto.length})`, color: '#94a3b8', valores: datos.grupos.map((_, i) => resto.reduce((t, s) => t + s.valores[i], 0)) });
    const filas: Record<string, number | string>[] = datos.grupos.map((g, i) => ({ etiqueta: g.etiqueta, ...Object.fromEntries(lista.map(s => [s.clave, s.valores[i]])) }));
    return { filas, series: lista };
  }, [datos]);

  const t = datos?.totales ?? {};
  const kpis = !datos
    ? []
    : tipo === 'ganancias'
      ? [
          { icono: Milk, etiqueta: 'Comprado a clientes', valor: soles(t.compras), detalle: `${litros(t.recogido)} L · ${soles(t.precioCompraPromedio)}/L`, tono: 'azul' as const },
          { icono: Factory, etiqueta: 'Vendido a proveedores', valor: soles(t.ventas), detalle: `${litros(t.litrosVendidos)} L · ${soles(t.precioVentaPromedio)}/L`, tono: 'marca' as const },
          { icono: Scale, etiqueta: 'Margen por litro', valor: soles(t.precioVentaPromedio - t.precioCompraPromedio), detalle: 'Venta − compra promedio', tono: 'violeta' as const },
          { icono: TrendingUp, etiqueta: 'Ganancia estimada', valor: soles(t.ganancia), detalle: 'En el rango elegido', tono: t.ganancia >= 0 ? ('ambar' as const) : ('rojo' as const) },
        ]
      : tipo === 'perdidas'
        ? [
            { icono: Truck, etiqueta: 'Camiones', valor: String(t.camiones), detalle: 'En el filtro', tono: 'marca' as const },
            { icono: Milk, etiqueta: 'Litros recogidos', valor: `${litros(t.recogido)} L`, tono: 'azul' as const },
            { icono: Factory, etiqueta: 'Litros descargados', valor: `${litros(t.descargado)} L`, tono: 'marca' as const },
            { icono: ArrowDownRight, etiqueta: 'Pérdida', valor: `${litros(t.perdida)} L`, detalle: t.recogido ? `${((t.perdida / t.recogido) * 100).toFixed(2)} % de lo recogido` : '', tono: t.perdida > 0 ? ('rojo' as const) : ('ambar' as const) },
          ]
        : tipo === 'adelantos'
          ? [
              { icono: Truck, etiqueta: 'Camiones', valor: String(t.camiones), tono: 'marca' as const },
              { icono: Users, etiqueta: 'Clientes', valor: String(t.clientes), detalle: 'Con movimiento', tono: 'azul' as const },
              { icono: HandCoins, etiqueta: 'Adelantos', valor: soles(t.adelantos), tono: 'ambar' as const },
              { icono: Hash, etiqueta: 'Registros', valor: String(t.cantidadAdelantos), tono: 'violeta' as const },
            ]
          : tipo === 'descuentos'
            ? [
                { icono: Truck, etiqueta: 'Camiones', valor: String(t.camiones), tono: 'marca' as const },
                { icono: Users, etiqueta: 'Clientes', valor: String(t.clientes), detalle: 'Con movimiento', tono: 'azul' as const },
                { icono: MinusCircle, etiqueta: 'Descuentos', valor: soles(t.descuentos), tono: 'ambar' as const },
                { icono: Hash, etiqueta: 'Registros', valor: String(t.cantidadDescuentos), tono: 'violeta' as const },
              ]
            : [
                { icono: Users, etiqueta: 'Clientes', valor: String(t.clientes), detalle: `${t.camiones} camión(es)`, tono: 'azul' as const },
                { icono: Milk, etiqueta: 'Litros comprados', valor: `${litros(t.recogido)} L`, detalle: soles(t.compras), tono: 'marca' as const },
                { icono: Factory, etiqueta: 'Litros vendidos', valor: `${litros(t.descargado)} L`, tono: 'violeta' as const },
                { icono: Scale, etiqueta: 'Diferencia', valor: `${litros(t.diferencia)} L`, detalle: 'Comprado menos vendido', tono: t.diferencia > 0 ? ('rojo' as const) : ('ambar' as const) },
              ];

  return (
    <div>
      <Encabezado icono={BarChart3} titulo={`Reporte de ${TITULOS[tipo][0].toLowerCase()}`} descripcion={TITULOS[tipo][1]} />

      <Tarjeta className="mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Campo etiqueta="Tipo de reporte">
          <Selector value={tipo} onChange={e => { setTipo(e.target.value as Tipo); setClienteId('todos'); setProveedorId('todos'); }}>
            <option value="produccion">Producción</option>
            <option value="descuentos">Descuentos</option>
            <option value="adelantos">Adelantos</option>
            <option value="ganancias">Ganancias</option>
            <option value="perdidas">Pérdida</option>
          </Selector>
        </Campo>
        <Campo etiqueta="Camión">
          <Selector value={vehiculoId} onChange={e => { setVehiculoId(e.target.value); setClienteId('todos'); }}>
            <option value="todos">Todos los camiones</option>
            {datos?.opciones.vehiculos.map(v => <option key={v.id} value={v.id}>Camión {v.numero} · {v.placa}</option>)}
          </Selector>
        </Campo>
        {tipo === 'ganancias' ? (
          <Campo etiqueta="Proveedor">
            <Selector value={proveedorId} onChange={e => setProveedorId(e.target.value)}>
              <option value="todos">Todos los proveedores</option>
              {datos?.opciones.proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </Selector>
          </Campo>
        ) : tipo !== 'perdidas' ? (
          <Campo etiqueta="Cliente">
            <Selector value={clienteId} onChange={e => setClienteId(e.target.value)} disabled={vehiculoId === 'todos'} title={vehiculoId === 'todos' ? 'Elige un camión para filtrar por cliente' : ''}>
              <option value="todos">Todos los clientes</option>
              {datos?.opciones.clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}{c.retirado ? ' (retirado)' : ''}</option>)}
            </Selector>
          </Campo>
        ) : <div className="hidden lg:block" />}
        <Campo etiqueta="Ver por">
          <Selector value={agrupacion} onChange={e => { setAgrupacion(e.target.value); setDesde(''); setHasta(''); }}>
            <option value="dia">Día</option>
            <option value="quincena">Quincena</option>
            <option value="mes">Mes</option>
            <option value="anio">Año</option>
          </Selector>
        </Campo>
        <Campo etiqueta="Desde"><Entrada type="date" value={desde || datos?.filtros.desde || ''} onChange={e => setDesde(e.target.value)} /></Campo>
        <Campo etiqueta="Hasta"><Entrada type="date" value={hasta || datos?.filtros.hasta || ''} onChange={e => setHasta(e.target.value)} /></Campo>
      </Tarjeta>

      {cargando && !datos ? (
        <Cargando />
      ) : !datos ? null : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map(k => <Kpi key={k.etiqueta} {...k} />)}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <Tarjeta className="p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{TITULOS[tipo][0]} por {tipo === 'ganancias' ? 'proveedor' : tipo === 'perdidas' ? 'periodo' : vehiculoId === 'todos' ? 'camión' : 'cliente'}</h3>
                  <p className="text-xs text-slate-500">{datos.unidad === 'S/' ? 'Soles' : 'Litros'} por periodo · {datos.filtros.desde} al {datos.filtros.hasta}</p>
                </div>
                <Boton variante="secundario" tamano="sm" icono={verTabla ? BarChart3 : Table2} onClick={() => setVerTabla(v => !v)}>{verTabla ? 'Gráfico' : 'Tabla'}</Boton>
              </div>
              {!series.length || series.every(s => filas.every(f => !Number(f[s.clave] ?? 0))) ? (
                <Vacio icono={BarChart3} titulo="Sin datos en este periodo" texto="Prueba con otro rango de fechas o filtro." />
              ) : verTabla ? (
                <div className="max-h-96 overflow-auto scroll-fino">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white text-left text-xs uppercase text-slate-500">
                      <tr><th className="py-2 pr-3">Periodo</th>{series.map(s => <th key={s.clave} className="py-2 pr-3 text-right">{s.nombre}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filas.map(f => (
                        <tr key={String(f.etiqueta)}><td className="py-1.5 pr-3 text-slate-600">{f.etiqueta}</td>{series.map(s => <td key={s.clave} className="py-1.5 pr-3 text-right font-medium text-slate-800">{fmt(Number(f[s.clave] ?? 0) ?? 0)}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <BarChart data={filas} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
                    <CartesianGrid vertical={false} stroke="#eef2f0" />
                    <XAxis dataKey="etiqueta" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} minTickGap={12} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={64} tickFormatter={v => (datos.unidad === 'S/' ? `S/${Number(v).toLocaleString('es-PE')}` : Number(v).toLocaleString('es-PE'))} />
                    <Tooltip cursor={{ fill: 'rgba(15,23,42,0.04)' }} formatter={(v, n) => [fmt(Number(v)), String(n)]} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />}
                    {series.map(s => (
                      <Bar key={s.clave} dataKey={s.clave} name={s.nombre} stackId="a" fill={s.color} stroke="#fff" strokeWidth={1} maxBarSize={36} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Tarjeta>

            <Tarjeta className="p-5">
              <h3 className="font-bold text-slate-900">Camiones</h3>
              <p className="mb-4 text-xs text-slate-500">Litros recogidos y descargados en el rango</p>
              {!datos.camiones.length ? (
                <Vacio icono={Truck} titulo="Sin camiones" />
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(220, datos.camiones.length * 70)}>
                  <BarChart data={datos.camiones.map(c => ({ ...c, nombre: `Camión ${c.numero}` }))} layout="vertical" margin={{ left: 8, right: 16 }} barGap={2}>
                    <CartesianGrid horizontal={false} stroke="#eef2f0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="nombre" tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} width={76} />
                    <Tooltip formatter={(v, n) => [`${litros(Number(v))} L`, String(n)]} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
                    <Bar dataKey="recogido" name="Recogido" fill={SERIES[0]} radius={[0, 4, 4, 0]} maxBarSize={18} />
                    <Bar dataKey="descargado" name="Descargado" fill={SERIES[1]} radius={[0, 4, 4, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              )}
              <div className="mt-4 space-y-2">
                {datos.camiones.map(c => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span className="font-medium text-slate-700">Camión {c.numero} · {c.placa}</span>
                    <span className="flex items-center gap-1 text-xs text-slate-500"><Coins className="size-3.5" /> merma {litros(Math.max(0, c.recogido - c.descargado))} L</span>
                  </div>
                ))}
              </div>
            </Tarjeta>
          </div>
        </>
      )}
    </div>
  );
}
