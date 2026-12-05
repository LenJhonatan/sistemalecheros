import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/* Comprobaciones de pertenencia: toda entidad se busca siempre filtrando por la empresa del usuario,
   de modo que un administrador nunca puede leer ni modificar datos de otra empresa. */

export async function vehiculoDeEmpresa(prisma: PrismaService, empresaId: string, id: string) {
  const vehiculo = await prisma.vehiculo.findFirst({ where: { id, empresaId, eliminadoEn: null } });
  if (!vehiculo) throw new NotFoundException('Camión no encontrado');
  return vehiculo;
}

export async function clienteDeEmpresa(prisma: PrismaService, empresaId: string, id: string) {
  const cliente = await prisma.cliente.findFirst({ where: { id, empresaId } });
  if (!cliente) throw new NotFoundException('Cliente no encontrado');
  return cliente;
}

export async function proveedorDeEmpresa(prisma: PrismaService, empresaId: string, id: string) {
  const proveedor = await prisma.proveedor.findFirst({ where: { id, empresaId, eliminadoEn: null } });
  if (!proveedor) throw new NotFoundException('Proveedor no encontrado');
  return proveedor;
}

/** Camiones visibles de la empresa con su número correlativo ("Camión 1", "Camión 2"...) */
export async function vehiculosNumerados(prisma: PrismaService, empresaId: string) {
  const vehiculos = await prisma.vehiculo.findMany({ where: { empresaId, eliminadoEn: null }, orderBy: { createdAt: 'asc' } });
  return vehiculos.map((v, i) => ({ ...v, numero: i + 1 }));
}
