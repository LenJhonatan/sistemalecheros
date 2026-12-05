/* Utilidades de fechas y quincenas.
   Una quincena se identifica con la clave "AAAA-MM-Q1" (días 1–15) o "AAAA-MM-Q2" (16–fin de mes).
   Las fechas de negocio viajan como texto "AAAA-MM-DD" en la zona horaria de la empresa. */

export const NOMBRES_MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const ZONA = process.env.ZONA_HORARIA || 'America/Lima';
const REGEX_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_PERIODO = /^(\d{4})-(\d{2})-Q([12])$/;

export interface Periodo {
  clave: string;
  anio: number;
  mes: number;
  quincena: 1 | 2;
  fechaInicio: string;
  fechaFin: string;
  etiqueta: string;
  dias: string[];
}

const pad = (n: number) => String(n).padStart(2, '0');

export function fechaLocal(instante: Date = new Date(), zona = ZONA): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instante);
}

export function hoyISO(): string {
  return fechaLocal(new Date());
}

export function esFechaValida(texto: unknown): texto is string {
  if (typeof texto !== 'string' || !REGEX_FECHA.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** Convierte "AAAA-MM-DD" a Date para columnas @db.Date */
export function aFechaDB(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Convierte una columna @db.Date a "AAAA-MM-DD" */
export function deFechaDB(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

export function clavePeriodo(anio: number, mes: number, quincena: number): string {
  return `${anio}-${pad(mes)}-Q${quincena}`;
}

export function claveDeFecha(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return clavePeriodo(a, m, d <= 15 ? 1 : 2);
}

export function periodoDesdeClave(clave: string): Periodo | null {
  const c = REGEX_PERIODO.exec(String(clave));
  if (!c) return null;
  const anio = Number(c[1]);
  const mes = Number(c[2]);
  const quincena = Number(c[3]) as 1 | 2;
  if (mes < 1 || mes > 12) return null;
  const inicio = quincena === 1 ? 1 : 16;
  const fin = quincena === 1 ? 15 : diasDelMes(anio, mes);
  const dias: string[] = [];
  for (let d = inicio; d <= fin; d++) dias.push(`${anio}-${pad(mes)}-${pad(d)}`);
  return {
    clave: clavePeriodo(anio, mes, quincena),
    anio,
    mes,
    quincena,
    fechaInicio: dias[0],
    fechaFin: dias[dias.length - 1],
    dias,
    etiqueta: `${quincena}.ª quincena · ${NOMBRES_MESES[mes - 1]} ${anio} · días ${inicio}–${fin}`,
  };
}

export function periodoActual(): Periodo {
  return periodoDesdeClave(claveDeFecha(hoyISO()))!;
}

export function periodoAnterior(clave: string): string | null {
  const p = periodoDesdeClave(clave);
  if (!p) return null;
  if (p.quincena === 2) return clavePeriodo(p.anio, p.mes, 1);
  const mes = p.mes === 1 ? 12 : p.mes - 1;
  const anio = p.mes === 1 ? p.anio - 1 : p.anio;
  return clavePeriodo(anio, mes, 2);
}

export function sumarDias(iso: string, dias: number): string {
  const f = aFechaDB(iso);
  f.setUTCDate(f.getUTCDate() + dias);
  return deFechaDB(f);
}

export function redondear(valor: number, decimales = 2): number {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

/** Convierte Decimal de Prisma (u otro valor) a número */
export function num(valor: unknown): number {
  if (valor === null || valor === undefined) return 0;
  const n = Number(typeof valor === 'object' ? String(valor) : valor);
  return Number.isFinite(n) ? n : 0;
}
