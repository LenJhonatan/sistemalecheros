import { Body, ConflictException, Controller, Delete, Get, Module, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

const REGEX_DNI = /^\d{8,12}$/;
const MENSAJE_DNI = 'El DNI debe tener de 8 a 12 dígitos';
import { clienteDeEmpresa, vehiculoDeEmpresa } from '../common/acceso';
import { aFechaDB, num, periodoActual, redondear } from '../common/periodos';
import { EmpresaActual, Roles } from '../common/seguridad';
import { normalizarTexto } from '../common/validacion';
import { estadoCliente } from '../finanzas/logica';
import { PrismaService } from '../prisma/prisma.service';

class ClienteDto {
  @IsString() @MinLength(1) @MaxLength(80) nombre!: string;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @Matches(REGEX_DNI, { message: MENSAJE_DNI }) dni?: string | null;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000) precio!: number;
}

class ActualizarClienteDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) nombre?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @Matches(REGEX_DNI, { message: MENSAJE_DNI }) dni?: string | null;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000) precio?: number;
}

@Roles(Rol.ADMIN)
@Controller()
export class ClientesController {
  constructor(private readonly prisma: PrismaService) {}

  /** Clientes activos del camión con su total de litros de la quincena actual y el estado de adelantos */
  @Get('vehiculos/:vehiculoId/clientes')
  async listar(@EmpresaActual() empresaId: string, @Param('vehiculoId', ParseUUIDPipe) vehiculoId: string) {
    await vehiculoDeEmpresa(this.prisma, empresaId, vehiculoId);
    const periodo = periodoActual();
    const clientes = await this.prisma.cliente.findMany({
      where: { vehiculoId, empresaId, fechaRetiro: null },
      orderBy: { nombre: 'asc' },
      include: {
        producciones: { where: { fecha: { gte: aFechaDB(periodo.fechaInicio), lte: aFechaDB(periodo.fechaFin) } }, select: { litros: true } },
        adelantos: { include: { descuentos: true } },
      },
    });
    return clientes.map(c => ({
      id: c.id,
      nombre: c.nombre,
      dni: c.dni,
      precio: num(c.precio),
      fechaRegistro: c.fechaRegistro,
      litrosQuincena: redondear(c.producciones.reduce((t, p) => t + num(p.litros), 0)),
      finanzas: estadoCliente(c.adelantos),
    }));
  }

  @Post('vehiculos/:vehiculoId/clientes')
  async crear(@EmpresaActual() empresaId: string, @Param('vehiculoId', ParseUUIDPipe) vehiculoId: string, @Body() dto: ClienteDto) {
    await vehiculoDeEmpresa(this.prisma, empresaId, vehiculoId);
    await this.validarDuplicado(empresaId, vehiculoId, dto.nombre);
    await this.validarDni(empresaId, vehiculoId, dto.dni);
    const ultimo = await this.prisma.cliente.aggregate({ where: { vehiculoId }, _max: { ordenRuta: true } });
    return this.prisma.cliente.create({
      data: { empresaId, vehiculoId, nombre: dto.nombre.trim(), dni: dto.dni || null, precio: redondear(dto.precio), ordenRuta: (ultimo._max.ordenRuta ?? 0) + 1 },
      select: { id: true, nombre: true },
    });
  }

  @Patch('clientes/:id')
  async actualizar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarClienteDto) {
    const cliente = await clienteDeEmpresa(this.prisma, empresaId, id);
    if (dto.nombre) await this.validarDuplicado(empresaId, cliente.vehiculoId, dto.nombre, id);
    await this.validarDni(empresaId, cliente.vehiculoId, dto.dni, id);
    return this.prisma.cliente.update({
      where: { id },
      data: { nombre: dto.nombre?.trim(), dni: dto.dni === undefined ? undefined : dto.dni || null, precio: dto.precio === undefined ? undefined : redondear(dto.precio) },
      select: { id: true, nombre: true },
    });
  }

  /** Retira al cliente: deja de aparecer en las listas pero conserva su historial para recibos y reportes */
  @Delete('clientes/:id')
  async retirar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string) {
    await clienteDeEmpresa(this.prisma, empresaId, id);
    await this.prisma.cliente.update({ where: { id }, data: { fechaRetiro: new Date() } });
    return { ok: true };
  }

  /** Un mismo DNI no puede repetirse dentro del mismo camión */
  private async validarDni(empresaId: string, vehiculoId: string, dni?: string | null, excluirId?: string) {
    if (!dni) return;
    const existe = await this.prisma.cliente.findFirst({ where: { empresaId, vehiculoId, dni, fechaRetiro: null, ...(excluirId ? { id: { not: excluirId } } : {}) } });
    if (existe) throw new ConflictException(`El DNI ya está registrado para ${existe.nombre} en este camión`);
  }

  private async validarDuplicado(empresaId: string, vehiculoId: string, nombre: string, excluirId?: string) {
    const clientes = await this.prisma.cliente.findMany({ where: { empresaId, vehiculoId, fechaRetiro: null }, select: { id: true, nombre: true } });
    const buscado = normalizarTexto(nombre);
    if (clientes.some(c => c.id !== excluirId && normalizarTexto(c.nombre) === buscado)) {
      throw new ConflictException('Este cliente ya está registrado en este camión');
    }
  }
}

@Module({ controllers: [ClientesController] })
export class ClientesModule {}
