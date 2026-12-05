'use client';
import { BarChart3, Factory, Milk, Receipt, Settings, Truck, Users, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel } from '@/components/Panel';
import { ProveedorSesion, useSesion } from '@/components/Sesion';

const items = [
  { href: '/admin', etiqueta: 'Reporte', icono: BarChart3, exacto: true },
  { href: '/admin/vehiculos', etiqueta: 'Vehículos', icono: Truck },
  { href: '/admin/clientes', etiqueta: 'Clientes', icono: Users },
  { href: '/admin/produccion', etiqueta: 'Producción', icono: Milk },
  { href: '/admin/finanzas', etiqueta: 'Adelantos y descuentos', icono: Wallet },
  { href: '/admin/proveedores', etiqueta: 'Puntos de descarga', icono: Factory },
  { href: '/admin/recibos', etiqueta: 'Recibos', icono: Receipt },
  { href: '/admin/ajustes', etiqueta: 'Ajustes', icono: Settings },
];

function Contenido({ children }: { children: ReactNode }) {
  const { perfil } = useSesion();
  return (
    <Panel items={items} titulo={perfil.empresa?.titulo || 'CAMWEB'} subtitulo={perfil.marca.tituloAdmin} logo={perfil.empresa?.logo}>
      {children}
    </Panel>
  );
}

export default function LayoutAdmin({ children }: { children: ReactNode }) {
  return (
    <ProveedorSesion rol="ADMIN">
      <Contenido>{children}</Contenido>
    </ProveedorSesion>
  );
}
