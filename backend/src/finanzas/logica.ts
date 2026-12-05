/* Lógica de adelantos y descuentos (portada del sistema original).
   - FIJO: el adelanto se descuenta en un número fijo de quincenas.
   - VARIABLE: número indefinido de quincenas; la rejilla crece de 6 en 6 casillas. */

import { fechaLocal, num, redondear } from '../common/periodos';

export const TOLERANCIA = 0.001;

export interface DescuentoBase {
  id: string;
  monto: unknown;
  fecha: Date;
}

export interface AdelantoBase {
  id: string;
  monto: unknown;
  tipo: 'FIJO' | 'VARIABLE';
  quincenas: number | null;
  fecha: Date;
  pagado: boolean;
  fechaPago: Date | null;
  descuentos: DescuentoBase[];
}

export function sumaDescuentos(adelanto: Pick<AdelantoBase, 'descuentos'>): number {
  return redondear(adelanto.descuentos.reduce((t, d) => t + num(d.monto), 0));
}

/** Casillas visibles para un adelanto variable según la cantidad de descuentos ya registrados */
export function casillasVariable(cantidadDescuentos: number): number {
  if (cantidadDescuentos < 4) return 6;
  return (Math.floor((cantidadDescuentos - 4) / 6) + 2) * 6;
}

export function casillasAdelanto(adelanto: Pick<AdelantoBase, 'tipo' | 'quincenas' | 'descuentos'>): number {
  return adelanto.tipo === 'VARIABLE'
    ? casillasVariable(adelanto.descuentos.length)
    : Math.max(adelanto.quincenas ?? 1, adelanto.descuentos.length);
}

export function resumenAdelanto(adelanto: AdelantoBase) {
  const monto = num(adelanto.monto);
  const descontado = sumaDescuentos(adelanto);
  const descuentos = [...adelanto.descuentos].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  return {
    id: adelanto.id,
    monto,
    tipo: adelanto.tipo,
    quincenas: adelanto.tipo === 'FIJO' ? adelanto.quincenas : null,
    fecha: adelanto.fecha,
    pagado: adelanto.pagado,
    fechaPago: adelanto.fechaPago,
    descontado,
    pendiente: adelanto.pagado ? 0 : redondear(Math.max(0, monto - descontado)),
    casillas: casillasAdelanto(adelanto),
    descuentos: descuentos.map(d => ({ id: d.id, monto: num(d.monto), fecha: d.fecha })),
    eliminable: adelanto.descuentos.length === 0,
  };
}

/** Indicador que aparece junto al cliente en la lista de Adelantos y descuentos */
export function estadoCliente(adelantos: AdelantoBase[]) {
  const registros = adelantos.map(a => {
    const monto = num(a.monto);
    const pendiente = Math.max(0, monto - sumaDescuentos(a));
    const ultimoDescuento = a.descuentos.reduce<Date | null>((max, d) => (!max || d.fecha > max ? d.fecha : max), null);
    return { monto, pendiente, fecha: a.fecha, fechaPago: a.fechaPago ?? ultimoDescuento ?? a.fecha };
  });
  const pendientes = registros.filter(r => r.monto > 0 && r.pendiente > TOLERANCIA).sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  if (pendientes.length) {
    const actual = pendientes[0];
    const nivel = actual.pendiente <= 50 ? 'verde' : actual.pendiente <= actual.monto / 2 ? 'naranja' : 'rojo';
    return { mostrar: true, nivel, pendiente: redondear(actual.pendiente), texto: `S/ ${actual.pendiente.toFixed(2)}` };
  }
  const tresDias = 3 * 24 * 3600 * 1000;
  const reciente = registros.some(r => r.monto > 0 && r.pendiente <= TOLERANCIA && Date.now() - r.fechaPago.getTime() < tresDias);
  if (reciente) return { mostrar: true, nivel: 'pagado', pendiente: 0, texto: 'Pagado' };
  return { mostrar: false, nivel: 'ninguno', pendiente: 0, texto: '' };
}

/** Datos del adelanto para un recibo de quincena (corte en la fecha final del periodo) */
export function adelantoEnRecibo(adelanto: AdelantoBase, fechaInicio: string, fechaFin: string) {
  const fechaAdelanto = fechaLocal(adelanto.fecha);
  const monto = num(adelanto.monto);
  let acumulado = 0;
  let enPeriodo = 0;
  for (const d of adelanto.descuentos) {
    const f = fechaLocal(d.fecha);
    if (f <= fechaFin) acumulado += num(d.monto);
    if (f >= fechaInicio && f <= fechaFin) enPeriodo += num(d.monto);
  }
  const fechaPago = adelanto.fechaPago ? fechaLocal(adelanto.fechaPago) : null;
  const pagadoAlCorte = Boolean((fechaPago && fechaPago <= fechaFin) || (monto > 0 && acumulado >= monto - TOLERANCIA));
  const pendiente = pagadoAlCorte ? 0 : Math.max(0, monto - acumulado);
  const creadoEnPeriodo = fechaAdelanto >= fechaInicio && fechaAdelanto <= fechaFin;
  const incluir = fechaAdelanto <= fechaFin && (creadoEnPeriodo || enPeriodo > 0 || pendiente > 0);
  return { incluir, monto, descuentoPeriodo: redondear(enPeriodo), pendiente: redondear(pendiente) };
}
