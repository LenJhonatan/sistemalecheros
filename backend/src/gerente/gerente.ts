import {
  Body,
  ConflictException,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { hashPassword } from '../auth/auth';
import { Roles } from '../common/seguridad';
import {
  MAX_IMAGEN,
  MENSAJE_PASSWORD,
  MENSAJE_USUARIO,
  REGEX_COLOR,
  REGEX_IMAGEN,
  REGEX_PASSWORD,
  REGEX_USUARIO,
} from '../common/validacion';
import { PrismaService } from '../prisma/prisma.service';

class CrearEmpresaDto {
  @IsString() @MinLength(2) @MaxLength(60) nombre!: string;
  @IsString() @MinLength(2) @MaxLength(60) adminNombre!: string;
  @Matches(REGEX_USUARIO, { message: MENSAJE_USUARIO }) adminUsername!: string;
  @Matches(REGEX_PASSWORD, { message: MENSAJE_PASSWORD }) adminPassword!: string;
}

class ActualizarEmpresaDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(60) nombre?: string;
  @IsOptional() @IsBoolean() activa?: boolean;
}

class RestablecerAdminDto {
  @IsOptional() @Matches(REGEX_USUARIO, { message: MENSAJE_USUARIO }) username?: string;
  @Matches(REGEX_PASSWORD, { message: MENSAJE_PASSWORD }) password!: string;
}

class ConfiguracionDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) nombreMarca?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @Matches(REGEX_IMAGEN, { message: 'El logo debe ser una imagen válida' }) @MaxLength(MAX_IMAGEN, { message: 'La imagen es demasiado grande (máx. 700 KB)' }) logo?: string | null;
  @IsOptional() @Matches(REGEX_COLOR, { message: 'Color inválido' }) colorPrimario?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) tituloFlota?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) tituloAdmin?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) tituloGerente?: string;
}

@Roles(Rol.SUPER_ADMIN)
@Controller('gerente')
export class GerenteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('empresas')
  async empresas() {
    const empresas = await this.prisma.empresa.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        usuarios: { where: { rol: Rol.ADMIN }, select: { id: true, username: true, nombre: true, ultimoAcceso: true } },
        _count: { select: { vehiculos: { where: { eliminadoEn: null } }, clientes: { where: { fechaRetiro: null } }, proveedores: { where: { eliminadoEn: null } } } },
      },
    });
    return empresas.map(e => ({
      id: e.id,
      nombre: e.nombre,
      titulo: e.titulo,
      logo: e.logo,
      colorPrimario: e.colorPrimario,
      activa: e.activa,
      createdAt: e.createdAt,
      administradores: e.usuarios,
      totales: { vehiculos: e._count.vehiculos, clientes: e._count.clientes, proveedores: e._count.proveedores },
    }));
  }

  @Post('empresas')
  async crear(@Body() dto: CrearEmpresaDto) {
    const username = dto.adminUsername.toLowerCase();
    if (await this.prisma.usuario.findUnique({ where: { username } })) {
      throw new ConflictException('Ese nombre de usuario ya está en uso');
    }
    const passwordHash = await hashPassword(dto.adminPassword);
    return this.prisma.empresa.create({
      data: {
        nombre: dto.nombre.trim(),
        titulo: dto.nombre.trim().toUpperCase(),
        usuarios: { create: { username, passwordHash, nombre: dto.adminNombre.trim(), rol: Rol.ADMIN } },
      },
      select: { id: true, nombre: true },
    });
  }

  @Patch('empresas/:id')
  async actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarEmpresaDto) {
    await this.existe(id);
    return this.prisma.empresa.update({
      where: { id },
      data: { nombre: dto.nombre?.trim(), activa: dto.activa },
      select: { id: true, nombre: true, activa: true },
    });
  }

  @Post('empresas/:id/restablecer-admin')
  async restablecer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RestablecerAdminDto) {
    await this.existe(id);
    const admin = await this.prisma.usuario.findFirst({ where: { empresaId: id, rol: Rol.ADMIN }, orderBy: { createdAt: 'asc' } });
    if (!admin) throw new NotFoundException('La empresa no tiene administrador');
    const username = dto.username?.toLowerCase();
    if (username && username !== admin.username && (await this.prisma.usuario.findUnique({ where: { username } }))) {
      throw new ConflictException('Ese nombre de usuario ya está en uso');
    }
    await this.prisma.usuario.update({
      where: { id: admin.id },
      data: {
        username: username ?? admin.username,
        passwordHash: await hashPassword(dto.password),
        tokenVersion: { increment: 1 },
        intentosFallidos: 0,
        bloqueadoHasta: null,
      },
    });
    return { ok: true };
  }

  @Get('configuracion')
  configuracion() {
    return this.prisma.configuracionGlobal.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  }

  @Patch('configuracion')
  actualizarConfiguracion(@Body() dto: ConfiguracionDto) {
    return this.prisma.configuracionGlobal.upsert({ where: { id: 1 }, create: { id: 1, ...dto }, update: dto });
  }

  @Get('auditoria')
  async auditoria(@Query('empresaId') empresaId?: string) {
    const registros = await this.prisma.auditoria.findMany({
      where: empresaId ? { empresaId } : {},
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: { usuario: { select: { username: true, rol: true } } },
    });
    return registros.map(r => ({
      id: r.id,
      accion: r.accion,
      detalle: r.detalle,
      ip: r.ip,
      createdAt: r.createdAt,
      usuario: r.usuario?.username ?? null,
      rol: r.usuario?.rol ?? null,
    }));
  }

  private async existe(id: string) {
    const empresa = await this.prisma.empresa.findUnique({ where: { id } });
    if (!empresa) throw new NotFoundException('Empresa no encontrada');
    return empresa;
  }
}

@Module({ controllers: [GerenteController] })
export class GerenteModule {}
