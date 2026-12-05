'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { rutaInicio } from '@/components/Sesion';
import { Cargando } from '@/components/ui';
import type { Perfil } from '@/lib/tipos';

export default function Inicio() {
  const router = useRouter();
  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(async r => (r.ok ? router.replace(rutaInicio(((await r.json()) as Perfil).rol)) : router.replace('/login')))
      .catch(() => router.replace('/login'));
  }, [router]);
  return <Cargando texto="Cargando CAMWEB…" />;
}
