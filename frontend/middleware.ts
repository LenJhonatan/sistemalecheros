import { NextResponse, type NextRequest } from 'next/server';

/* Primera barrera: sin cookie de sesión no se entra a los paneles.
   La autorización real (rol, empresa activa, etc.) la valida siempre el backend. */
export function middleware(req: NextRequest) {
  if (!req.cookies.get('camweb_sesion')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*', '/gerente/:path*', '/conductor/:path*'] };
