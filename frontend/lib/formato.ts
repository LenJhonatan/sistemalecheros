export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export const litros = (valor: number | null | undefined) =>
  Number(valor || 0).toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const soles = (valor: number | null | undefined) =>
  `S/ ${Number(valor || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function partesFecha(iso: string) {
  const [a, m, d] = iso.split('-').map(Number);
  const fecha = new Date(a, m - 1, d, 12);
  return { dia: d, mes: m, anio: a, semana: DIAS[fecha.getDay()] };
}

export const fechaCorta = (valor: string | Date | null | undefined) =>
  valor ? new Date(valor).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export const fechaHora = (valor: string | Date | null | undefined) =>
  valor ? new Date(valor).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const tituloPeriodo = (p: { mes: number; anio: number; quincena: number }) =>
  `${MESES[p.mes - 1].toUpperCase()} ${p.anio} · ${p.quincena === 1 ? 'PRIMERA' : 'SEGUNDA'} QUINCENA`;

export function normalizar(texto: string) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Lee una imagen como data URL validando tipo y tamaño */
export function leerImagen(archivo: File, maxKb = 700): Promise<string> {
  return new Promise((resolver, rechazar) => {
    if (!archivo.type.startsWith('image/')) return rechazar(new Error('Selecciona un archivo de imagen'));
    if (archivo.size > maxKb * 1024) return rechazar(new Error(`La imagen supera los ${maxKb} KB`));
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => rechazar(new Error('No se pudo leer la imagen'));
    lector.readAsDataURL(archivo);
  });
}
