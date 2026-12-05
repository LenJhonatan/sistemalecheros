'use client';
import { BarChart3, BookOpen, IdCard, LogIn, Milk, ShieldCheck, Truck, Users } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { aplicarColor, rutaInicio } from '@/components/Sesion';
import { Boton, Campo, Entrada, EntradaClave } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import type { Marca, Perfil } from '@/lib/tipos';

function FormularioIngreso() {
  const router = useRouter();
  const params = useSearchParams();
  const [marca, setMarca] = useState<Marca | null>(null);
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState(params.get('expirada') ? 'Tu sesión expiró. Vuelve a ingresar.' : '');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    api.get<Marca>('/auth/marca').then(m => {
      setMarca(m);
      aplicarColor(m.colorPrimario);
    }).catch(() => undefined);
  }, []);

  async function ingresar(e: FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError('');
    try {
      const perfil = await api.post<Perfil>('/auth/login', { username: usuario, password: clave });
      router.replace(rutaInicio(perfil.rol));
    } catch (err) {
      setError(mensajeError(err));
      setCargando(false);
    }
  }

  const beneficios = [
    { icono: Truck, texto: 'Flota y rutas de recolección' },
    { icono: Users, texto: 'Clientes, producción y adelantos' },
    { icono: BarChart3, texto: 'Recibos, ganancias y pérdidas' },
  ];

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-16 size-[28rem] rounded-full bg-white/5" />
        <div className="relative flex items-center gap-3">
          <div className="flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-xl">
            {marca?.logo ? <img src={marca.logo} alt="" className="size-full object-contain p-1" /> : <Milk className="size-7 text-brand-700" />}
          </div>
          <span className="text-2xl font-extrabold tracking-tight">{marca?.nombreMarca ?? 'CAMWEB'}</span>
        </div>
        <div className="relative">
          <h1 className="max-w-md text-4xl font-extrabold leading-tight">Gestión integral de recolección de leche</h1>
          <p className="mt-4 max-w-md text-white/70">Registra la producción diaria, controla adelantos y descuentos, descargas en planta y emite recibos por quincena.</p>
          <ul className="mt-8 space-y-3">
            {beneficios.map(({ icono: Icono, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-white/90">
                <span className="flex size-9 items-center justify-center rounded-xl bg-white/10">
                  <Icono className="size-4" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-white/50">
          <ShieldCheck className="size-4" /> Conexión protegida · sesiones cifradas
        </p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="animar-entrada w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-brand text-white">
              <Milk className="size-6" />
            </div>
            <span className="text-xl font-extrabold">{marca?.nombreMarca ?? 'CAMWEB'}</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Bienvenido</h2>
          <p className="mt-1 text-sm text-slate-500">Ingresa con tu usuario de Gerente, Administrador o Camión.</p>
          <form onSubmit={ingresar} className="mt-8 space-y-4">
            <Campo etiqueta="Usuario">
              <Entrada value={usuario} onChange={e => setUsuario(e.target.value)} autoComplete="username" autoFocus required maxLength={60} />
            </Campo>
            <Campo etiqueta="Contraseña">
              <EntradaClave value={clave} onChange={e => setClave(e.target.value)} autoComplete="current-password" required maxLength={100} />
            </Campo>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
            <Boton type="submit" icono={LogIn} cargando={cargando} tamano="lg" className="w-full">
              Ingresar
            </Boton>
          </form>
          <a href="/consulta" className="mt-6 flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm transition hover:bg-brand-100">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white"><IdCard className="size-5" /></span>
            <span><b className="block text-brand-800">¿Eres productor?</b><span className="text-slate-600">Consulta tus litros y tu pago con tu DNI</span></span>
          </a>
          <a href="/guia" className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-brand">
            <BookOpen className="size-4" /> Guía de uso con fotos
          </a>
        </div>
      </section>
    </div>
  );
}

export default function PaginaIngreso() {
  return (
    <Suspense>
      <FormularioIngreso />
    </Suspense>
  );
}
