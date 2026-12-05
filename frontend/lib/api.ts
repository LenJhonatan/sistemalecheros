/* Cliente HTTP: siempre misma origen (/api, reenviado por Next.js al backend), cookie httpOnly
   y cabecera anti-CSRF en toda operación que modifica datos. */

export class ErrorApi extends Error {
  constructor(public status: number, mensaje: string) {
    super(mensaje);
  }
}

async function solicitud<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const res = await fetch(`/api${ruta}`, {
    method: metodo,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(metodo !== 'GET' ? { 'x-camweb-csrf': '1' } : {}),
    },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  });
  if (res.status === 401 && typeof window !== 'undefined' && !ruta.startsWith('/auth/login')) {
    window.location.href = '/login?expirada=1';
    throw new ErrorApi(401, 'La sesión expiró');
  }
  const texto = await res.text();
  const datos = texto ? JSON.parse(texto) : null;
  if (!res.ok) {
    const mensaje = Array.isArray(datos?.message) ? datos.message[0] : datos?.message;
    throw new ErrorApi(res.status, mensaje || 'Ocurrió un error inesperado');
  }
  return datos as T;
}

export const api = {
  get: <T>(ruta: string) => solicitud<T>('GET', ruta),
  post: <T>(ruta: string, cuerpo?: unknown) => solicitud<T>('POST', ruta, cuerpo ?? {}),
  put: <T>(ruta: string, cuerpo?: unknown) => solicitud<T>('PUT', ruta, cuerpo ?? {}),
  patch: <T>(ruta: string, cuerpo?: unknown) => solicitud<T>('PATCH', ruta, cuerpo ?? {}),
  delete: <T>(ruta: string) => solicitud<T>('DELETE', ruta),
};

export function mensajeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado';
}
