import { Body, Controller, ForbiddenException, Get, Module, NotFoundException, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';
import { aFechaDB, hoyISO, num, periodoActual, redondear } from '../common/periodos';
import { Roles, UsuarioActual, UsuarioSesion } from '../common/seguridad';
import { PrismaService } from '../prisma/prisma.service';

class LitrosDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100_000) litros!: number;
}

/** Panel del camión: el conductor solo ve y registra los datos de SU camión y del día de hoy. */
@Roles(Rol.CONDUCTOR)
@Controller('conductor')
export class ConductorController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('hoy')
  async hoy(@UsuarioActual() usuario: UsuarioSesion) {
    const vehiculoId = this.vehiculo(usuario);
    const fecha = hoyISO();
    const vehiculo = await this.prisma.vehiculo.findUniqueOrThrow({ where: { id: vehiculoId } });
    const clientes = await this.prisma.cliente.findMany({
      where: { vehiculoId, fechaRetiro: null },
      include: { producciones: { where: { fecha: aFechaDB(fecha) } } },
      orderBy: [{ ordenRuta: 'asc' }, { nombre: 'asc' }],
    });
    const lista = clientes.map(c => {
      const registro = c.producciones[0];
      return { id: c.id, nombre: c.nombre, litros: registro ? num(registro.litros) : null, registradoEn: registro?.updatedAt ?? null, ordenRuta: c.ordenRuta };
    });
    // Pendientes según el orden de la ruta; los ya registrados al final, en el orden en que se recogieron
    const pendientes = lista.filter(c => c.litros === null);
    const hechos = lista.filter(c => c.litros !== null).sort((a, b) => a.registradoEn!.getTime() - b.registradoEn!.getTime());
    return {
      fecha,
      periodo: periodoActual(),
      vehiculo: { id: vehiculo.id, placa: vehiculo.placa, chofer: vehiculo.chofer, ruta: vehiculo.ruta, ayudantes: [vehiculo.ayudante1, vehiculo.ayudante2].filter(Boolean) },
      totalHoy: redondear(hechos.reduce((t, c) => t + (c.litros ?? 0), 0)),
      clientes: [...pendientes, ...hechos],
    };
  }

  @Put('produccion/:clienteId')
  async registrarLitros(@UsuarioActual() usuario: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Body() dto: LitrosDto) {
    const vehiculoId = this.vehiculo(usuario);
    const cliente = await this.prisma.cliente.findFirst({ where: { id: clienteId, vehiculoId, fechaRetiro: null } });
    if (!cliente) throw new NotFoundException('Cliente no encontrado en tu camión');
    const fecha = aFechaDB(hoyISO());
    const litros = redondear(dto.litros);
    const yaRegistrados = await this.prisma.produccion.count({ where: { fecha, cliente: { vehiculoId }, NOT: { clienteId } } });
    await this.prisma.$transaction([
      this.prisma.produccion.upsert({
        where: { clienteId_fecha: { clienteId, fecha } },
        create: { clienteId, fecha, litros, registradoPor: usuario.username },
        update: { litros, registradoPor: usuario.username },
      }),
      // La ruta "aprende" el orden en que el conductor visita a los clientes
      this.prisma.cliente.update({ where: { id: clienteId }, data: { ordenRuta: yaRegistrados + 1 } }),
    ]);
    return { ok: true, litros };
  }

  @Get('proveedores')
  async proveedores(@UsuarioActual() usuario: UsuarioSesion) {
    const vehiculoId = this.vehiculo(usuario);
    const fecha = aFechaDB(hoyISO());
    const proveedores = await this.prisma.proveedor.findMany({
      where: { empresaId: usuario.empresaId!, eliminadoEn: null },
      include: { descargas: { where: { vehiculoId, fecha } } },
      orderBy: { nombre: 'asc' },
    });
    return proveedores.map(p => ({ id: p.id, nombre: p.nombre, litros: p.descargas[0] ? num(p.descargas[0].litros) : null }));
  }

  @Put('descargas/:proveedorId')
  async registrarDescarga(@UsuarioActual() usuario: UsuarioSesion, @Param('proveedorId', ParseUUIDPipe) proveedorId: string, @Body() dto: LitrosDto) {
    const vehiculoId = this.vehiculo(usuario);
    const proveedor = await this.prisma.proveedor.findFirst({ where: { id: proveedorId, empresaId: usuario.empresaId!, eliminadoEn: null } });
    if (!proveedor) throw new NotFoundException('Proveedor no encontrado');
    const fecha = aFechaDB(hoyISO());
    const litros = redondear(dto.litros);
    await this.prisma.descarga.upsert({
      where: { proveedorId_vehiculoId_fecha: { proveedorId, vehiculoId, fecha } },
      create: { proveedorId, vehiculoId, fecha, litros, registradoPor: usuario.username },
      update: { litros, registradoPor: usuario.username },
    });
    return { ok: true, litros };
  }

  private vehiculo(usuario: UsuarioSesion): string {
    if (!usuario.vehiculoId) throw new ForbiddenException('No tienes un camión asignado');
    return usuario.vehiculoId;
  }
}

@Module({ controllers: [ConductorController] })
export class ConductorModule {}
