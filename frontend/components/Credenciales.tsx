'use client';
import { KeyRound, Save, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api, mensajeError } from '@/lib/api';
import { useSesion } from './Sesion';
import { Boton, Campo, Entrada, EntradaClave, Modal } from './ui';

/** Cambio de usuario y contraseña propios (exige la contraseña actual y cierra las demás sesiones) */
export function Credenciales({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const { perfil, recargar } = useSesion();
  const [usuario, setUsuario] = useState(perfil.username);
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (nueva && nueva !== repetir) return toast.error('Las contraseñas nuevas no coinciden');
    setGuardando(true);
    try {
      await api.patch('/auth/credenciales', {
        passwordActual: actual,
        ...(usuario !== perfil.username ? { nuevoUsername: usuario } : {}),
        ...(nueva ? { nuevaPassword: nueva } : {}),
      });
      toast.success('Credenciales actualizadas');
      setActual('');
      setNueva('');
      setRepetir('');
      await recargar();
      alCerrar();
    } catch (error) {
      toast.error(mensajeError(error));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal abierto={abierto} alCerrar={alCerrar} titulo="Usuario y contraseña" icono={KeyRound}>
      <form onSubmit={guardar} className="space-y-4">
        <Campo etiqueta="Usuario">
          <Entrada value={usuario} onChange={e => setUsuario(e.target.value)} autoComplete="username" required />
        </Campo>
        <Campo etiqueta="Nueva contraseña" ayuda="Opcional. Mínimo 8 caracteres con letras y números.">
          <EntradaClave value={nueva} onChange={e => setNueva(e.target.value)} autoComplete="new-password" />
        </Campo>
        {nueva && (
          <Campo etiqueta="Repite la nueva contraseña">
            <EntradaClave value={repetir} onChange={e => setRepetir(e.target.value)} autoComplete="new-password" required />
          </Campo>
        )}
        <div className="rounded-2xl bg-slate-50 p-4">
          <Campo etiqueta="Contraseña actual (obligatoria)">
            <EntradaClave value={actual} onChange={e => setActual(e.target.value)} autoComplete="current-password" required />
          </Campo>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="size-3.5 text-brand" /> Al cambiar la contraseña se cerrarán tus otras sesiones abiertas.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Boton variante="secundario" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" icono={Save} cargando={guardando}>
            Guardar
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
