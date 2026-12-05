import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { hashPassword } from '../auth/auth';
import { vehiculoDeEmpresa, vehiculosNumerados } from '../common/acceso';
import { EmpresaActual, Roles } from '../common/seguridad';
import { MENSAJE_PASSWORD, MENSAJE_USUARIO, REGEX_PASSWORD, REGEX_USUARIO } from '../common/validacion';
import { PrismaService } from '../prisma/prisma.service';

class VehiculoDto {
  @IsString() @MinLength(2) @MaxLength(60) chofer!: string;
  @IsOptional() @IsString() @MaxLength(60) ayudante1?: string;
  @IsOptional() @IsString() @MaxLength(60) ayudante2?: string;
  @IsString() @MinLength(3) @MaxLength(15) placa!: string;
  @IsString() @MinLength(2) @MaxLength(120) ruta!: string;
  @Matches(REGEX_USUARIO, { message: MENSAJE_USUARIO }) usuario!: string;
  @IsOptional() @Matches(REGEX_PASSWORD, { message: MENSAJE_PASSWORD }) password?: string;
}

class ActualizarVehiculoDto extends VehiculoDto {
  @IsOptional() @IsBoolean() activo?: boolean;
}

class EstadoDto {
  @IsBoolean() activo!: boolean;
}

@Roles(Rol.ADMIN)
@Controller('vehiculos')
export class VehiculosController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listar(@EmpresaActual() empresaId: string) {
    const lista = await vehiculosNumerados(this.prisma, empresaId);
    const extra = await this.prisma.vehiculo.findMany({
      where: { id: { in: lista.map(v => v.id) } },
      select: { id: true, conductor: { select: { username: true, ultimoAcceso: true } }, _count: { select: { clientes: { where: { fechaRetiro: null } } } } },
    });
    const porId = new Map(extra.map(e => [e.id, e]));
    return lista.map(v => ({
      id: v.id,
      numero: v.numero,
      placa: v.placa,
      chofer: v.chofer,
      ayudantes: [v.ayudante1, v.ayudante2].filter(Boolean),
      ayudante1: v.ayudante1,
      ayudante2: v.ayudante2,
      ruta: v.ruta,
      activo: v.activo,
      createdAt: v.createdAt,
      usuario: porId.get(v.id)?.conductor?.username ?? null,
      ultimoAcceso: porId.get(v.id)?.conductor?.ultimoAcceso ?? null,
      totalClientes: porId.get(v.id)?._count.clientes ?? 0,
    }));
  }

  @Post()
  async crear(@EmpresaActual() empresaId: string, @Body() dto: VehiculoDto) {
    if (!dto.password) throw new BadRequestException('La contraseña del camión es obligatoria');
    const placa = dto.placa.trim().toUpperCase();
    await this.validarPlaca(empresaId, placa);
    await this.validarUsuario(dto.usuario);
    const passwordHash = await hashPassword(dto.password);
    return this.prisma.vehiculo.create({
      data: {
        empresaId,
        placa,
        chofer: dto.chofer.trim(),
        ayudante1: dto.ayudante1?.trim() || null,
        ayudante2: dto.ayudante2?.trim() || null,
        ruta: dto.ruta.trim(),
        conductor: {
          create: { username: dto.usuario.toLowerCase(), passwordHash, nombre: dto.chofer.trim(), rol: Rol.CONDUCTOR, empresaId },
        },
      },
      select: { id: true, placa: true },
    });
  }

  @Patch(':id')
  async actualizar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarVehiculoDto) {
    await vehiculoDeEmpresa(this.prisma, empresaId, id);
    const placa = dto.placa.trim().toUpperCase();
    await this.validarPlaca(empresaId, placa, id);
    const conductor = await this.prisma.usuario.findUnique({ where: { vehiculoId: id } });
    await this.validarUsuario(dto.usuario, conductor?.id);

    return this.prisma.$transaction(async tx => {
      const vehiculo = await tx.vehiculo.update({
        where: { id },
        data: {
          placa,
          chofer: dto.chofer.trim(),
          ayudante1: dto.ayudante1?.trim() || null,
          ayudante2: dto.ayudante2?.trim() || null,
          ruta: dto.ruta.trim(),
          activo: dto.activo,
        },
        select: { id: true, placa: true },
      });
      if (conductor) {
        await tx.usuario.update({
          where: { id: conductor.id },
          data: {
            username: dto.usuario.toLowerCase(),
            nombre: dto.chofer.trim(),
            ...(dto.password ? { passwordHash: await hashPassword(dto.password), tokenVersion: { increment: 1 } } : {}),
          },
        });
      } else {
        if (!dto.password) throw new BadRequestException('Asigna una contraseña al usuario del camión');
        await tx.usuario.create({
          data: { username: dto.usuario.toLowerCase(), passwordHash: await hashPassword(dto.password), nombre: dto.chofer.trim(), rol: Rol.CONDUCTOR, empresaId, vehiculoId: id },
        });
      }
      return vehiculo;
    });
  }

  @Patch(':id/estado')
  async estado(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: EstadoDto) {
    await vehiculoDeEmpresa(this.prisma, empresaId, id);
    return this.prisma.vehiculo.update({ where: { id }, data: { activo: dto.activo }, select: { id: true, activo: true } });
  }

  /** Igual que el sistema original: no se elimina un camión con clientes activos.
      El camión se archiva (borrado lógico) para no perder el historial de recibos y reportes. */
  @Delete(':id')
  async eliminar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string) {
    const vehiculo = await vehiculoDeEmpresa(this.prisma, empresaId, id);
    const clientes = await this.prisma.cliente.count({ where: { vehiculoId: id, fechaRetiro: null } });
    if (clientes > 0) {
      throw new ConflictException(
        `No se puede eliminar el camión ${vehiculo.placa} porque tiene ${clientes} cliente(s) registrado(s). Retira primero a sus clientes.`,
      );
    }
    await this.prisma.$transaction([
      this.prisma.usuario.deleteMany({ where: { vehiculoId: id } }),
      this.prisma.vehiculo.update({ where: { id }, data: { eliminadoEn: new Date(), activo: false } }),
    ]);
    return { ok: true };
  }

  private async validarPlaca(empresaId: string, placa: string, excluirId?: string) {
    const duplicado = await this.prisma.vehiculo.findFirst({
      where: { empresaId, placa, eliminadoEn: null, ...(excluirId ? { id: { not: excluirId } } : {}) },
    });
    if (duplicado) throw new ConflictException('Ya existe un camión con esa placa');
  }

  private async validarUsuario(username: string, excluirId?: string) {
    const existe = await this.prisma.usuario.findUnique({ where: { username: username.toLowerCase() } });
    if (existe && existe.id !== excluirId) throw new ConflictException('Ese usuario ya está en uso, elige otro');
  }
}

@Module({ controllers: [VehiculosController] })
export class VehiculosModule {}
