'use client';
import { Building2, ImagePlus, KeyRound, Palette, Save, Settings, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Credenciales } from '@/components/Credenciales';
import { aplicarColor, useSesion } from '@/components/Sesion';
import { SelectorColor } from '@/components/SelectorColor';
import { Boton, Campo, Encabezado, Entrada, Tarjeta } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { leerImagen } from '@/lib/formato';

export default function PaginaAjustes() {
  const { perfil, recargar } = useSesion();
  const [titulo, setTitulo] = useState(perfil.empresa?.titulo ?? '');
  const [logo, setLogo] = useState<string | null>(perfil.empresa?.logo ?? null);
  const [color, setColor] = useState(perfil.empresa?.colorPrimario ?? '#246b38');
  const [guardando, setGuardando] = useState<string | null>(null);
  const [credenciales, setCredenciales] = useState(false);

  useEffect(() => aplicarColor(color), [color]);

  async function guardar(seccion: string, cuerpo: Record<string, unknown>) {
    setGuardando(seccion);
    try {
      await api.patch('/ajustes/empresa', cuerpo);
      toast.success('Ajustes guardados');
      await recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(null);
    }
  }

  return (
    <div>
      <Encabezado icono={Settings} titulo="Ajustes" descripcion="Personaliza cómo se ve tu empresa en el sistema y en los recibos" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-6">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><Building2 className="size-4 text-brand" /> Título</p>
          <Campo etiqueta="Título de los encabezados y recibos"><Entrada value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={60} /></Campo>
          <Boton icono={Save} className="mt-4" cargando={guardando === 'titulo'} onClick={() => guardar('titulo', { titulo })}>Guardar título</Boton>
        </Tarjeta>

        <Tarjeta className="p-6">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><ImagePlus className="size-4 text-brand" /> Logo</p>
          <div className="flex items-center gap-4">
            <div className="flex size-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
              {logo ? <img src={logo} alt="Logo" className="size-full object-contain p-1" /> : <ImagePlus className="size-8 text-slate-300" />}
            </div>
            <div className="flex flex-col gap-2">
              <label className="cursor-pointer rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100">
                Seleccionar imagen
                <input type="file" accept="image/*" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (f) { try { setLogo(await leerImagen(f)); } catch (err) { toast.error(mensajeError(err)); } } }} />
              </label>
              {logo && <Boton variante="fantasma" tamano="sm" icono={Trash2} onClick={() => setLogo(null)}>Quitar</Boton>}
            </div>
          </div>
          <Boton icono={Save} className="mt-4" cargando={guardando === 'logo'} onClick={() => guardar('logo', { logo })}>Guardar logo</Boton>
        </Tarjeta>

        <Tarjeta className="p-6">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><Palette className="size-4 text-brand" /> Color de la interfaz</p>
          <SelectorColor valor={color} alCambiar={setColor} />
          <Boton icono={Save} className="mt-4" cargando={guardando === 'color'} onClick={() => guardar('color', { colorPrimario: color })}>Guardar color</Boton>
        </Tarjeta>

        <Tarjeta className="p-6">
          <p className="mb-2 flex items-center gap-2 font-semibold text-slate-800"><KeyRound className="size-4 text-brand" /> Usuario y contraseña</p>
          <p className="mb-4 text-sm text-slate-500">Usuario actual: <code className="rounded bg-slate-100 px-1.5">{perfil.username}</code>. Las contraseñas se guardan cifradas y nadie puede verlas.</p>
          <Boton variante="secundario" icono={KeyRound} onClick={() => setCredenciales(true)}>Cambiar credenciales</Boton>
        </Tarjeta>
      </div>
      <Credenciales abierto={credenciales} alCerrar={() => setCredenciales(false)} />
    </div>
  );
}
