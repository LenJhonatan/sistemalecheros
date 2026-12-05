import { BadRequestException, Controller, Get, Module, Query } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { vehiculosNumerados } from '../common/acceso';
import { aFechaDB, deFechaDB, fechaLocal, hoyISO, NOMBRES_MESES, num, redondear, sumarDias } from '../common/periodos';
import { EmpresaActual, Roles } from '../common/seguridad';
import { esFechaValida } from '../common/periodos';
import { PrismaService } from '../prisma/prisma.service';

type Tipo = 'produccion' | 'descuentos' | 'adelantos' | 'ganancias' | 'perdidas';
type Agrupacion = 'dia' | 'quincena' | 'mes' | 'anio';

const TIPOS: Tipo[] = ['produccion', 'descuentos', 'adelantos', 'ganancias', 'perdidas'];
const AGRUPACIONES: Agrupacion[] = ['dia', 'quincena', 'mes', 'anio'];
const pad = (n: number) => String(n).padStart(2, '0');

function grupoDe(fecha: string, agrupacion: Agrupacion) {
  const [a, m, d] = fecha.split('-').map(Number);
  const mesCorto = NOMBRES_MESES[m - 1].slice(0, 3);
  if (agrupacion === 'dia') return { clave: fecha, etiqueta: `${d}/${m}/${String(a).slice(-2)}` };
  if (agrupacion === 'quincena') return { clave: `${a}-${pad(m)}-Q${d <= 15 ? 1 : 2}`, etiqueta: `${d <= 15 ? '1.ª' : '2.ª'} Q ${mesCorto} ${a}` };
  if (agrupacion === 'anio') return { clave: String(a), etiqueta: String(a) };
  return { clave: `${a}-${pad(m)}`, etiqueta: `${mesCorto} ${a}` };
}

function desdePredeterminado(agrupacion: Agrupacion, hoy: string) {
  const [a, m] = hoy.split('-').map(Number);
  if (agrupacion === 'dia') return sumarDias(hoy, -29);
  if (agrupacion === 'quincena') return `${m > 6 ? a : a - 1}-${pad(((m + 5) % 12) + 1)}-01`;
  if (agrupacion === 'mes') return `${a - 1}-${pad(m)}-01`;
  return `${a - 4}-01-01`;
}

@Roles(Rol.ADMIN)
@Controller('reportes')
export class ReportesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async reporte(
    @EmpresaActual() empresaId: string,
    @Query('tipo') tipoTexto = 'produccion',
    @Query('agrupacion') agrupacionTexto = 'dia',
    @Query('vehiculoId') vehiculoId = 'todos',
    @Query('clienteId') clienteId = 'todos',
    @Query('proveedorId') proveedorId = 'todos',
    @Query('desde') desdeTexto?: string,
    @Query('hasta') hastaTexto?: string,
  ) {
    const tipo = (TIPOS.includes(tipoTexto as Tipo) ? tipoTexto : 'produccion') as Tipo;
    const agrupacion = (AGRUPACIONES.includes(agrupacionTexto as Agrupacion) ? agrupacionTexto : 'dia') as Agrupacion;
    const hoy = hoyISO();
    const hasta = esFechaValida(hastaTexto) ? hastaTexto : hoy;
    const desde = esFechaValida(desdeTexto) ? desdeTexto : desdePredeterminado(agrupacion, hasta);
    if (desde > hasta) throw new BadRequestException('La fecha inicial no puede ser mayor que la final');
    if (aFechaDB(hasta).getTime() - aFechaDB(desde).getTime() > 6 * 366 * 86400_000) throw new BadRequestException('El rango máximo es de 6 años');

    const todosVehiculos = await vehiculosNumerados(this.prisma, empresaId);
    const vehiculos = vehiculoId === 'todos' ? todosVehiculos : todosVehiculos.filter(v => v.id === vehiculoId);
    const idsVehiculos = vehiculos.map(v => v.id);

    const clientesTodos = await this.prisma.cliente.findMany({ where: { empresaId, vehiculoId: { in: idsVehiculos } }, orderBy: { nombre: 'asc' } });
    const clientesFiltro = clienteId === 'todos' ? clientesTodos : clientesTodos.filter(c => c.id === clienteId);
    const idsClientes = clientesFiltro.map(c => c.id);
    const clientePorId = new Map(clientesTodos.map(c => [c.id, c]));
    const proveedores = await this.prisma.proveedor.findMany({ where: { empresaId, eliminadoEn: null }, orderBy: { nombre: 'asc' } });
    const proveedoresFiltro = proveedorId === 'todos' ? proveedores : proveedores.filter(p => p.id === proveedorId);

    const rango = { gte: aFechaDB(desde), lte: aFechaDB(hasta) };
    const [producciones, descargas, adelantos, descuentos] = await Promise.all([
      this.prisma.produccion.findMany({ where: { clienteId: { in: clientesTodos.map(c => c.id) }, fecha: rango } }),
      this.prisma.descarga.findMany({ where: { vehiculoId: { in: idsVehiculos }, proveedor: { empresaId }, fecha: rango } }),
      this.prisma.adelanto.findMany({ where: { clienteId: { in: idsClientes } } }),
      this.prisma.descuento.findMany({ where: { adelanto: { clienteId: { in: idsClientes } } }, include: { adelanto: { select: { clienteId: true } } } }),
    ]);

    // Grupos del eje X
    const grupos: { clave: string; etiqueta: string }[] = [];
    const indice = new Map<string, number>();
    for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
      const g = grupoDe(f, agrupacion);
      if (!indice.has(g.clave)) {
        indice.set(g.clave, grupos.length);
        grupos.push(g);
      }
    }
    const posicion = (fecha: string) => indice.get(grupoDe(fecha, agrupacion).clave);
    const vacio = () => Array(grupos.length).fill(0) as number[];

    // Acumulados por camión
    const camiones = new Map(vehiculos.map(v => [v.id, { id: v.id, numero: v.numero, placa: v.placa, recogido: 0, descargado: 0 }]));
    const recogidoGrupo = vacio();
    const descargadoGrupo = vacio();
    let compras = 0;
    let recogidoFiltro = 0;
    const clientesConMovimiento = new Set<string>();

    const prodPorCamion = new Map(vehiculos.map(v => [v.id, vacio()]));
    const prodPorCliente = new Map(clientesFiltro.map(c => [c.id, vacio()]));

    for (const p of producciones) {
      const cliente = clientePorId.get(p.clienteId)!;
      const fecha = deFechaDB(p.fecha);
      const litros = num(p.litros);
      const i = posicion(fecha)!;
      camiones.get(cliente.vehiculoId)!.recogido += litros;
      recogidoGrupo[i] += litros;
      if (clienteId !== 'todos' && p.clienteId !== clienteId) continue;
      recogidoFiltro += litros;
      compras += litros * num(cliente.precio);
      clientesConMovimiento.add(p.clienteId);
      prodPorCamion.get(cliente.vehiculoId)![i] += litros;
      const serieCliente = prodPorCliente.get(p.clienteId);
      if (serieCliente) serieCliente[i] += litros;
    }

    let ventas = 0;
    let litrosVendidos = 0;
    const ventasPorProveedor = new Map(proveedoresFiltro.map(p => [p.id, vacio()]));
    const precioProveedor = new Map(proveedores.map(p => [p.id, num(p.precio)]));
    for (const d of descargas) {
      const fecha = deFechaDB(d.fecha);
      const litros = num(d.litros);
      const i = posicion(fecha)!;
      const camion = camiones.get(d.vehiculoId);
      if (camion) camion.descargado += litros;
      descargadoGrupo[i] += litros;
      const serie = ventasPorProveedor.get(d.proveedorId);
      if (serie) {
        const monto = litros * (precioProveedor.get(d.proveedorId) ?? 0);
        serie[i] += monto;
        ventas += monto;
        litrosVendidos += litros;
      }
    }

    // Adelantos y descuentos dentro del rango (por fecha local)
    const adelantosPorCamion = new Map(vehiculos.map(v => [v.id, vacio()]));
    const adelantosPorCliente = new Map(clientesFiltro.map(c => [c.id, vacio()]));
    let totalAdelantos = 0;
    let cantidadAdelantos = 0;
    for (const a of adelantos) {
      const fecha = fechaLocal(a.fecha);
      if (fecha < desde || fecha > hasta) continue;
      const i = posicion(fecha)!;
      const monto = num(a.monto);
      totalAdelantos += monto;
      cantidadAdelantos++;
      clientesConMovimiento.add(a.clienteId);
      adelantosPorCamion.get(clientePorId.get(a.clienteId)!.vehiculoId)![i] += monto;
      adelantosPorCliente.get(a.clienteId)![i] += monto;
    }
    const descuentosPorCamion = new Map(vehiculos.map(v => [v.id, vacio()]));
    const descuentosPorCliente = new Map(clientesFiltro.map(c => [c.id, vacio()]));
    let totalDescuentos = 0;
    let cantidadDescuentos = 0;
    for (const d of descuentos) {
      const fecha = fechaLocal(d.fecha);
      if (fecha < desde || fecha > hasta) continue;
      const i = posicion(fecha)!;
      const monto = num(d.monto);
      totalDescuentos += monto;
      cantidadDescuentos++;
      clientesConMovimiento.add(d.adelanto.clienteId);
      descuentosPorCamion.get(clientePorId.get(d.adelanto.clienteId)!.vehiculoId)![i] += monto;
      descuentosPorCliente.get(d.adelanto.clienteId)![i] += monto;
    }

    // Series según el tipo de reporte
    const porCamionOCliente = (porCamion: Map<string, number[]>, porCliente: Map<string, number[]>) =>
      vehiculoId === 'todos'
        ? vehiculos.map(v => ({ clave: v.id, nombre: `Camión ${v.numero} · ${v.placa}`, valores: porCamion.get(v.id)! }))
        : clientesFiltro.map(c => ({ clave: c.id, nombre: c.nombre + (c.fechaRetiro ? ' (retirado)' : ''), valores: porCliente.get(c.id)! }));

    let series: { clave: string; nombre: string; valores: number[] }[] = [];
    let unidad: 'L' | 'S/' = 'L';
    if (tipo === 'produccion') series = porCamionOCliente(prodPorCamion, prodPorCliente);
    if (tipo === 'adelantos') { series = porCamionOCliente(adelantosPorCamion, adelantosPorCliente); unidad = 'S/'; }
    if (tipo === 'descuentos') { series = porCamionOCliente(descuentosPorCamion, descuentosPorCliente); unidad = 'S/'; }
    if (tipo === 'ganancias') {
      unidad = 'S/';
      series = proveedoresFiltro.map(p => ({ clave: p.id, nombre: p.nombre, valores: ventasPorProveedor.get(p.id)! }));
    }
    if (tipo === 'perdidas') {
      series = [{ clave: 'perdida', nombre: 'Pérdida', valores: recogidoGrupo.map((r, i) => Math.max(0, r - descargadoGrupo[i])) }];
    }
    series = series
      .map(s => ({ ...s, valores: s.valores.map(v => redondear(v)) }))
      .filter(s => s.valores.some(v => v !== 0) || series.length <= 12);

    const recogido = [...camiones.values()].reduce((t, c) => t + c.recogido, 0);
    const descargado = [...camiones.values()].reduce((t, c) => t + c.descargado, 0);

    return {
      filtros: { tipo, agrupacion, desde, hasta, vehiculoId, clienteId, proveedorId },
      opciones: {
        vehiculos: todosVehiculos.map(v => ({ id: v.id, numero: v.numero, placa: v.placa })),
        clientes: vehiculoId === 'todos' ? [] : clientesTodos.map(c => ({ id: c.id, nombre: c.nombre, retirado: Boolean(c.fechaRetiro) })),
        proveedores: proveedores.map(p => ({ id: p.id, nombre: p.nombre })),
      },
      totales: {
        camiones: vehiculos.length,
        clientes: clientesConMovimiento.size,
        recogido: redondear(clienteId === 'todos' ? recogido : recogidoFiltro),
        descargado: redondear(descargado),
        diferencia: redondear(recogido - descargado),
        perdida: redondear(Math.max(0, recogido - descargado)),
        compras: redondear(compras),
        ventas: redondear(ventas),
        litrosVendidos: redondear(litrosVendidos),
        ganancia: redondear(ventas - compras),
        precioVentaPromedio: litrosVendidos > 0 ? redondear(ventas / litrosVendidos, 3) : 0,
        precioCompraPromedio: recogidoFiltro > 0 ? redondear(compras / recogidoFiltro, 3) : 0,
        adelantos: redondear(totalAdelantos),
        cantidadAdelantos,
        descuentos: redondear(totalDescuentos),
        cantidadDescuentos,
      },
      unidad,
      grupos,
      series,
      tendencia: grupos.map((g, i) => ({ ...g, recogido: redondear(recogidoGrupo[i]), descargado: redondear(descargadoGrupo[i]) })),
      camiones: [...camiones.values()].map(c => ({ ...c, recogido: redondear(c.recogido), descargado: redondear(c.descargado) })),
    };
  }
}

@Module({ controllers: [ReportesController] })
export class ReportesModule {}
