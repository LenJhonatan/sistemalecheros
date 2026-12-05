'use client';
import { Building2, Palette, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel } from '@/components/Panel';
import { ProveedorSesion, useSesion } from '@/components/Sesion';

const items = [
  { href: '/gerente', etiqueta: 'Empresas', icono: Building2, exacto: true },
  { href: '/gerente/configuracion', etiqueta: 'Marca y apariencia', icono: Palette },
  { href: '/gerente/auditoria', etiqueta: 'Auditoría', icono: ShieldCheck },
];

function Contenido({ children }: { children: ReactNode }) {
  const { perfil } = useSesion();
  return (
    <Panel items={items} titulo={perfil.marca.nombreMarca} subtitulo={perfil.marca.tituloGerente} logo={perfil.marca.logo}>
      {children}
    </Panel>
  );
}

export default function LayoutGerente({ children }: { children: ReactNode }) {
  return (
    <ProveedorSesion rol="SUPER_ADMIN">
      <Contenido>{children}</Contenido>
    </ProveedorSesion>
  );
}
