'use client';
import { ImagePlus, Palette, Save, Tags, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDatos } from '@/components/comunes';
import { aplicarColor, useSesion } from '@/components/Sesion';
import { SelectorColor } from '@/components/SelectorColor';
import { Boton, Campo, Cargando, Encabezado, Entrada, Tarjeta } from '@/components/ui';
import { api, mensajeError } from '@/lib/api';
import { leerImagen } from '@/lib/formato';
import type { Marca } from '@/lib/tipos';

export default function PaginaConfiguracion() {
  const { recargar } = useSesion();
  const { datos } = useDatos<Marca>('/gerente/configuracion');
  const [form, setForm] = useState<Marca | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => { if (datos) setForm(datos); }, [datos]);
  useEffect(() => { if (form) aplicarColor(form.colorPrimario); }, [form?.colorPrimario]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) return <Cargando />;

  async function guardar() {
    setGuardando(true);
    try {
      const { nombreMarca, logo, colorPrimario, tituloFlota, tituloAdmin, tituloGerente } = form!;
      await api.patch('/gerente/configuracion', { nombreMarca, logo, colorPrimario, tituloFlota, tituloAdmin, tituloGerente });
      toast.success('Configuración guardada');
      await recargar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(false);
    }
  }

  const set = (k: keyof Marca) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <Encabezado icono={Palette} titulo="Marca y apariencia" descripcion="Nombre, logo, títulos de los paneles y color de la plataforma" acciones={<Boton icono={Save} cargando={guardando} onClick={guardar}>Guardar cambios</Boton>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-6">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><ImagePlus className="size-4 text-brand" /> Nombre y logo</p>
          <Campo etiqueta="Nombre de la marca"><Entrada value={form.nombreMarca} onChange={set('nombreMarca')} maxLength={60} /></Campo>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex size-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
              {form.logo ? <img src={form.logo} alt="Logo" className="size-full object-contain p-1" /> : <ImagePlus className="size-8 text-slate-300" />}
            </div>
            <div className="flex flex-col gap-2">
              <label className="cursor-pointer rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100">
                Seleccionar imagen
                <input type="file" accept="image/*" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (f) { try { setForm({ ...form, logo: await leerImagen(f) }); } catch (err) { toast.error(mensajeError(err)); } } }} />
              </label>
              {form.logo && <Boton variante="fantasma" tamano="sm" icono={Trash2} onClick={() => setForm({ ...form, logo: null })}>Quitar</Boton>}
            </div>
          </div>
        </Tarjeta>
        <Tarjeta className="p-6">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><Tags className="size-4 text-brand" /> Títulos de los paneles</p>
          <div className="space-y-3">
            <Campo etiqueta="Título de Vehículos"><Entrada value={form.tituloFlota} onChange={set('tituloFlota')} maxLength={60} /></Campo>
            <Campo etiqueta="Título del Administrador"><Entrada value={form.tituloAdmin} onChange={set('tituloAdmin')} maxLength={60} /></Campo>
            <Campo etiqueta="Título de Gerente General"><Entrada value={form.tituloGerente} onChange={set('tituloGerente')} maxLength={60} /></Campo>
          </div>
        </Tarjeta>
        <Tarjeta className="p-6 lg:col-span-2">
          <p className="mb-4 flex items-center gap-2 font-semibold text-slate-800"><Palette className="size-4 text-brand" /> Color del panel de Gerente y de la pantalla de ingreso</p>
          <SelectorColor valor={form.colorPrimario} alCambiar={c => setForm({ ...form, colorPrimario: c })} />
        </Tarjeta>
      </div>
    </div>
  );
}
