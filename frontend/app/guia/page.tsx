'use client';
import clsx from 'clsx';
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, Building2, Calculator, CheckCircle2, Factory, IdCard, Info, KeyRound, LogIn, Maximize2,
  Milk, Palette, Receipt, Settings, ShieldCheck, Truck, UserCog, Users, Wallet, X, type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { aplicarColor } from '@/components/Sesion';
import { api } from '@/lib/api';
import type { Marca } from '@/lib/tipos';

interface Guia {
  id: string;
  titulo: string;
  icono: LucideIcon;
  imagen?: string;
  movil?: boolean;
  descripcion: string;
  pasos: string[];
  nota?: string;
}

interface Seccion {
  id: string;
  rol: string;
  icono: LucideIcon;
  acceso: string;
  resumen: string;
  guias: Guia[];
}

const SECCIONES: Seccion[] = [
  {
    id: 'ingreso',
    rol: 'Ingreso',
    icono: LogIn,
    acceso: '/login',
    resumen: 'Gerente, Administrador y Conductor entran por la misma pantalla. El sistema reconoce el rol y abre el panel correspondiente.',
    guias: [
      {
        id: 'login',
        titulo: 'Iniciar sesión',
        icono: LogIn,
        imagen: '/guia/00-login.jpg',
        descripcion: 'Pantalla de acceso para todo el personal. Abajo está el acceso para productores.',
        pasos: ['Escribe tu usuario y tu contraseña.', 'Pulsa «Ingresar»: te lleva a tu panel según tu rol.', 'Para cambiar tu contraseña usa el botón «Cuenta» dentro del panel.'],
        nota: 'Tras 5 intentos fallidos la cuenta se bloquea 15 minutos por seguridad.',
      },
    ],
  },
  {
    id: 'gerente',
    rol: 'Gerente General',
    icono: UserCog,
    acceso: '/gerente',
    resumen: 'Dueño de la plataforma: crea las empresas, controla si están activas y define la marca.',
    guias: [
      {
        id: 'empresas',
        titulo: 'Empresas',
        icono: Building2,
        imagen: '/guia/01-gerente-empresas.jpg',
        descripcion: 'Lista de empresas con sus camiones, clientes, proveedores y su administrador.',
        pasos: [
          '«Nueva empresa»: escribe el nombre y crea el usuario y la contraseña del administrador.',
          '«Desactivar»: cierra la empresa temporalmente; su administrador y sus camiones no podrán entrar.',
          '«Restablecer acceso»: asigna un nuevo usuario o contraseña al administrador si la olvidó.',
          '«Copiar enlace de acceso»: copia el enlace del sistema para compartirlo.',
        ],
      },
      {
        id: 'marca',
        titulo: 'Marca y apariencia',
        icono: Palette,
        imagen: '/guia/02-gerente-marca.jpg',
        descripcion: 'Nombre, logo, títulos de los paneles y color general de la plataforma.',
        pasos: ['Cambia el nombre de la marca y sube un logo.', 'Edita los títulos que verán los paneles.', 'Elige el color y pulsa «Guardar cambios».'],
      },
      {
        id: 'auditoria',
        titulo: 'Auditoría',
        icono: ShieldCheck,
        imagen: '/guia/03-gerente-auditoria.jpg',
        descripcion: 'Historial de ingresos, intentos fallidos, cambios y consultas de productores.',
        pasos: ['Filtra por empresa con el selector de arriba.', 'Revisa quién hizo cada acción, cuándo y desde qué IP.'],
        nota: 'En las consultas de productores el DNI aparece oculto (****0001).',
      },
    ],
  },
  {
    id: 'administrador',
    rol: 'Administrador',
    icono: Users,
    acceso: '/admin',
    resumen: 'Gestiona todo lo de su empresa: camiones, productores, producción, adelantos, descargas, recibos y reportes.',
    guias: [
      {
        id: 'reporte',
        titulo: 'Reporte',
        icono: BarChart3,
        imagen: '/guia/04-admin-reporte.jpg',
        descripcion: 'Pantalla de inicio con totales y gráficos.',
        pasos: [
          'Elige el tipo: producción, adelantos, descuentos, ganancias o pérdidas.',
          'Filtra por camión, cliente y rango de fechas; agrupa por día, quincena, mes o año.',
          'Pasa el mouse sobre las barras para ver el detalle o pulsa «Tabla» para verlo en filas.',
        ],
      },
      {
        id: 'vehiculos',
        titulo: 'Vehículos',
        icono: Truck,
        imagen: '/guia/05-admin-vehiculos.jpg',
        descripcion: 'Camiones de recolección y el acceso de cada conductor.',
        pasos: [
          '«Registrar camión»: placa, chofer, ayudantes, ruta y el usuario/contraseña del conductor.',
          'Botón de encendido: activa o desactiva el camión (desactivado, su conductor no puede entrar).',
          'Lápiz para editar; papelera para eliminar (solo si no tiene clientes activos).',
        ],
      },
      {
        id: 'clientes',
        titulo: 'Clientes (productores)',
        icono: Users,
        imagen: '/guia/06-admin-clientes.jpg',
        descripcion: 'Productores de cada camión con su DNI y su precio por litro.',
        pasos: [
          'Elige el camión.',
          'Completa nombre, DNI y precio por litro y pulsa «Guardar».',
          'El DNI permite al productor ver su resumen en la consulta. Sin DNI aparece un aviso en amarillo.',
          'En la lista de camiones, «Copiar enlace de consulta por DNI» copia el enlace para enviarlo por WhatsApp.',
        ],
        nota: 'Retirar un cliente no borra su historial: se conserva en recibos y reportes.',
      },
      {
        id: 'produccion',
        titulo: 'Producción',
        icono: Milk,
        imagen: '/guia/07-admin-produccion.jpg',
        descripcion: 'Litros por día de cada productor, por quincena.',
        pasos: [
          'Elige el camión y luego el productor.',
          '«Editar producción» permite corregir los litros de la quincena actual.',
          'Debajo está el historial del último año, con el total y el importe de cada quincena.',
        ],
        nota: 'Solo la quincena en curso se puede editar; las anteriores son historial.',
      },
      {
        id: 'adelantos',
        titulo: 'Adelantos y descuentos',
        icono: Wallet,
        imagen: '/guia/08-admin-adelantos.jpg',
        descripcion: 'Dinero adelantado al productor y cómo se le va descontando.',
        pasos: [
          'Elige camión y productor. Los colores indican cuánto debe: verde ≤ S/ 50, naranja ≤ la mitad, rojo > la mitad.',
          'Registra el adelanto: monto y tipo (Fijo en N quincenas o Variable).',
          'Registra cada descuento; no puede superar lo pendiente.',
          'Al cubrir el monto, el adelanto queda «Pagado».',
        ],
      },
      {
        id: 'descargas',
        titulo: 'Puntos de descarga',
        icono: Factory,
        imagen: '/guia/08b-admin-descargas.jpg',
        descripcion: 'Plantas o queserías donde los camiones venden la leche.',
        pasos: ['«Nuevo proveedor»: nombre y precio por litro que paga.', '«Registro de descarga»: litros descargados por camión y por día.'],
      },
      {
        id: 'recibos',
        titulo: 'Recibos',
        icono: Receipt,
        imagen: '/guia/08c-admin-recibos.jpg',
        descripcion: 'Recibo de pago de cada productor por quincena.',
        pasos: [
          'Elige el camión y la quincena (la actual o una de las 12 anteriores).',
          'Cada recibo muestra los litros por día, TL, precio, total, adelanto, descuento, pendiente y neto a pagar.',
          '«Imprimir / PDF» imprime 10 recibos por hoja.',
        ],
      },
      {
        id: 'ajustes',
        titulo: 'Ajustes',
        icono: Settings,
        imagen: '/guia/08d-admin-ajustes.jpg',
        descripcion: 'Título, logo y color de la empresa. Se aplican al panel del administrador, a los camiones y a la consulta de productores.',
        pasos: ['Cambia el título y sube el logo.', 'Elige el color y guarda.', '«Cambiar credenciales» cambia tu usuario y contraseña.'],
      },
    ],
  },
  {
    id: 'conductor',
    rol: 'Conductor',
    icono: Truck,
    acceso: '/conductor',
    resumen: 'Pensado para el celular. Solo ve su camión y solo el día de hoy.',
    guias: [
      {
        id: 'leche',
        titulo: 'Registro de leche',
        icono: Milk,
        imagen: '/guia/12-conductor-leche.jpg',
        descripcion: 'Litros que entrega cada productor hoy.',
        pasos: [
          'Escribe los litros junto al nombre del productor y pulsa el botón de guardar.',
          'También puedes tocar un productor y el micrófono para dictar: «veinte y medio».',
          'Los pendientes salen primero, en el orden de la ruta del día anterior; los registrados bajan al final.',
        ],
      },
      {
        id: 'descarga',
        titulo: 'Descarga',
        icono: Factory,
        imagen: '/guia/13-conductor-descarga.jpg',
        descripcion: 'Litros entregados en cada planta al terminar la ruta.',
        pasos: ['Abre la pestaña «Descarga».', 'Escribe los litros descargados en cada planta y guarda.'],
      },
    ],
  },
  {
    id: 'productor',
    rol: 'Productor',
    icono: IdCard,
    acceso: '/consulta',
    resumen: 'Sin usuario ni contraseña: con su DNI ve lo que vendió al camión y cuánto le toca cobrar.',
    guias: [
      {
        id: 'dni',
        titulo: 'Ingresar con DNI',
        icono: IdCard,
        imagen: '/guia/09-consulta-dni.jpg',
        descripcion: 'Entra al enlace de consulta y escribe el DNI.',
        pasos: ['Abre el enlace /consulta (o «¿Eres productor?» en la pantalla de ingreso).', 'Escribe tu DNI y pulsa «Ver mi resumen».'],
      },
      {
        id: 'resumen',
        titulo: 'Cuánto voy a recibir',
        icono: Calculator,
        imagen: '/guia/10-consulta-resumen.jpg',
        descripcion: 'Monto a recibir de la quincena con la cuenta completa.',
        pasos: [
          'Arriba ves tu camión y tu precio por litro.',
          'Elige la quincena: la que está en curso o una de las 5 anteriores.',
          'Litros vendidos × precio por litro − descuento de adelantos = monto a recibir.',
        ],
      },
      {
        id: 'detalle',
        titulo: 'Entregas por día y adelantos',
        icono: CheckCircle2,
        imagen: '/guia/11-consulta-detalle.jpg',
        descripcion: 'Litros entregados cada día de la quincena y adelantos pendientes.',
        pasos: ['Revisa cada día de entrega.', 'Abajo ves si tienes adelantos por descontar.', 'Puedes imprimirlo con el botón de la impresora.'],
        nota: 'Es solo de lectura y el DNI se muestra oculto.',
      },
    ],
  },
];

const FORMULAS = [
  ['Quincenas', '1.ª: días 1–15 · 2.ª: día 16 a fin de mes'],
  ['Total del productor', 'litros × precio por litro'],
  ['Neto a pagar', 'total − descuentos de la quincena'],
  ['Adelanto pendiente', 'monto − descuentos registrados'],
  ['Ganancia', 'ventas a plantas − compras a productores'],
  ['Pérdida (merma)', 'litros recogidos − litros descargados'],
];

function Captura({ guia, abrir }: { guia: Guia; abrir: (g: Guia) => void }) {
  if (!guia.imagen) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-slate-50 ring-1 ring-slate-200">
        <guia.icono className="size-16 text-brand-300" />
      </div>
    );
  }
  return (
    <button onClick={() => abrir(guia)} className="group relative block w-full overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 transition hover:ring-brand-300">
      <img src={guia.imagen} alt={guia.titulo} loading="lazy" className="w-full transition duration-300 group-hover:scale-[1.02]" />
      <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-xl bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
        <Maximize2 className="size-3.5" /> Ampliar
      </span>
    </button>
  );
}

export default function PaginaGuia() {
  const [marca, setMarca] = useState<Marca | null>(null);
  const [activa, setActiva] = useState(SECCIONES[0].id);
  const [ampliada, setAmpliada] = useState<Guia | null>(null);

  useEffect(() => {
    api.get<Marca>('/auth/marca').then(m => { setMarca(m); aplicarColor(m.colorPrimario); }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const observador = new IntersectionObserver(
      entradas => entradas.forEach(e => e.isIntersecting && setActiva(e.target.id)),
      { rootMargin: '-30% 0px -60% 0px' },
    );
    SECCIONES.forEach(s => { const el = document.getElementById(s.id); if (el) observador.observe(el); });
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === 'Escape' && setAmpliada(null);
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f6f5]">
      {/* Portada */}
      <header className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 text-white">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 left-1/3 size-[26rem] rounded-full bg-white/5" />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-6">
          <nav className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg">
                {marca?.logo ? <img src={marca.logo} alt="" className="size-full object-contain p-1" /> : <Milk className="size-6 text-brand-700" />}
              </span>
              <span className="text-lg font-extrabold tracking-tight">{marca?.nombreMarca ?? 'CAMWEB'}</span>
            </div>
            <a href="/login" className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
              <LogIn className="size-4" /> Ingresar
            </a>
          </nav>
          <div className="mt-12 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-white/80">
              <BookOpen className="size-3.5" /> Guía de uso
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl">Cómo funciona todo, paso a paso</h1>
            <p className="mt-4 text-lg text-white/70">Elige tu rol y sigue las fotos. Toca cualquier imagen para verla en grande.</p>
          </div>

          {/* Tarjetas de rol */}
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {SECCIONES.map(s => (
              <a key={s.id} href={`#${s.id}`} className="group rounded-2xl bg-white/10 p-4 transition hover:bg-white hover:text-brand-800">
                <s.icono className="size-6 text-white/80 group-hover:text-brand" />
                <p className="mt-3 font-bold">{s.rol}</p>
                <p className="text-xs text-white/60 group-hover:text-slate-500">{s.guias.length} guía(s)</p>
              </a>
            ))}
          </div>
        </div>
      </header>

      {/* Flujo general */}
      <div className="mx-auto -mt-6 max-w-6xl px-5">
        <div className="relative rounded-3xl bg-white p-6 shadow-xl shadow-slate-200/60 ring-1 ring-slate-200/70">
          <p className="mb-4 flex items-center gap-2 font-bold text-slate-900"><Info className="size-4 text-brand" /> El recorrido de la leche</p>
          <div className="grid gap-3 sm:grid-cols-5">
            {[
              { icono: UserCog, t: 'Gerente', d: 'crea la empresa' },
              { icono: Users, t: 'Administrador', d: 'registra camiones y productores' },
              { icono: Truck, t: 'Conductor', d: 'anota litros y descargas' },
              { icono: Receipt, t: 'Administrador', d: 'emite recibos y reportes' },
              { icono: IdCard, t: 'Productor', d: 'consulta su pago con DNI' },
            ].map((p, i, arr) => (
              <div key={i} className="relative flex items-center gap-3 rounded-2xl bg-slate-50 p-3 sm:flex-col sm:text-center">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white"><p.icono className="size-5" /></span>
                <div>
                  <p className="text-sm font-bold text-slate-800">{p.t}</p>
                  <p className="text-xs text-slate-500">{p.d}</p>
                </div>
                {i < arr.length - 1 && <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden size-4 -translate-y-1/2 text-brand-300 sm:block" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 lg:grid-cols-[220px_1fr]">
        {/* Índice lateral */}
        <aside className="hidden lg:block">
          <nav className="sticky top-6 space-y-1">
            <p className="mb-3 px-3 text-xs font-bold uppercase tracking-widest text-slate-400">Contenido</p>
            {SECCIONES.map(s => (
              <div key={s.id}>
                <a href={`#${s.id}`} className={clsx('flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition', activa === s.id ? 'bg-brand text-white shadow-md shadow-brand/30' : 'text-slate-600 hover:bg-white')}>
                  <s.icono className="size-4" /> {s.rol}
                </a>
                {activa === s.id && (
                  <div className="my-1 ml-5 space-y-0.5 border-l-2 border-brand-100 pl-3">
                    {s.guias.map(g => <a key={g.id} href={`#${s.id}-${g.id}`} className="block py-1 text-xs text-slate-500 hover:text-brand">{g.titulo}</a>)}
                  </div>
                )}
              </div>
            ))}
            <a href="#calculos" className={clsx('flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold', activa === 'calculos' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-white')}>
              <Calculator className="size-4" /> Cálculos
            </a>
          </nav>
        </aside>

        <main className="min-w-0 space-y-16">
          {SECCIONES.map(s => (
            <section key={s.id} id={s.id} className="scroll-mt-6">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div className="flex items-center gap-4">
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700"><s.icono className="size-7" /></span>
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900">{s.rol}</h2>
                    <p className="max-w-xl text-sm text-slate-500">{s.resumen}</p>
                  </div>
                </div>
                <a href={s.acceso} className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 font-mono text-xs font-semibold text-brand-700 ring-1 ring-slate-200 hover:ring-brand-300">
                  {s.acceso} <ArrowRight className="size-3.5" />
                </a>
              </div>

              <div className="space-y-6">
                {s.guias.map((g, gi) => (
                  <article key={g.id} id={`${s.id}-${g.id}`} className="scroll-mt-6 overflow-hidden rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand"><g.icono className="size-5" /></span>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{s.rol} · {gi + 1}/{s.guias.length}</p>
                        <h3 className="text-xl font-bold text-slate-900">{g.titulo}</h3>
                        <p className="mt-1 text-sm text-slate-600">{g.descripcion}</p>
                      </div>
                    </div>
                    <div className="mt-5"><Captura guia={g} abrir={setAmpliada} /></div>
                    <ol className="mt-5 grid gap-3 sm:grid-cols-2">
                      {g.pasos.map((p, i) => (
                        <li key={i} className="flex gap-3 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                          <span className="pt-1">{p}</span>
                        </li>
                      ))}
                    </ol>
                    {g.nota && (
                      <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                        <Info className="mt-0.5 size-3.5 shrink-0" /> {g.nota}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}

          <section id="calculos" className="scroll-mt-6">
            <div className="mb-6 flex items-center gap-4">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700"><Calculator className="size-7" /></span>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Cálculos</h2>
                <p className="text-sm text-slate-500">Cómo se obtiene cada monto del sistema.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {FORMULAS.map(([t, f]) => (
                <div key={t} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{t}</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-800">{f}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white">
              <div className="flex items-center gap-3">
                <KeyRound className="size-6" />
                <div>
                  <p className="font-bold">¿Listo para empezar?</p>
                  <p className="text-sm text-white/70">Ingresa con tu usuario o consulta tu pago con tu DNI.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <a href="/login" className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand-800"><LogIn className="size-4" /> Ingresar</a>
                <a href="/consulta" className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-bold hover:bg-white/25"><IdCard className="size-4" /> Consulta DNI</a>
              </div>
            </div>
          </section>

          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400"><ArrowLeft className="size-3.5" /> <a href="#" className="hover:text-brand">Volver arriba</a></p>
        </main>
      </div>

      {/* Imagen ampliada */}
      {ampliada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm" onClick={() => setAmpliada(null)} role="dialog" aria-modal="true" aria-label={ampliada.titulo}>
          <div className="animar-entrada relative w-full max-w-6xl" onClick={e => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between text-white">
              <p className="font-bold">{ampliada.titulo}</p>
              <button onClick={() => setAmpliada(null)} className="flex size-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20" aria-label="Cerrar"><X className="size-5" /></button>
            </div>
            <img src={ampliada.imagen} alt={ampliada.titulo} className="max-h-[82vh] w-full rounded-2xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
