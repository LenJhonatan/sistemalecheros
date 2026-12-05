import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Module,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { Rol, Usuario } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import type { Request, Response } from 'express';
import { registrarAuditoria } from '../common/auditoria';
import { NOMBRE_COOKIE, Publico, UsuarioActual, UsuarioSesion } from '../common/seguridad';
import { MENSAJE_PASSWORD, MENSAJE_USUARIO, REGEX_PASSWORD, REGEX_USUARIO } from '../common/validacion';
import { PrismaService } from '../prisma/prisma.service';

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;
const HASH_FALSO = bcrypt.hashSync('contraseña-inexistente-camweb', 10);

/** Duración de la sesión por rol (el conductor conserva las 3 h del sistema original) */
const DURACION_SESION: Record<Rol, number> = {
  SUPER_ADMIN: 8 * 3600,
  ADMIN: 10 * 3600,
  CONDUCTOR: 3 * 3600,
};

export const hashPassword = (clave: string) => bcrypt.hash(clave, 12);

class LoginDto {
  @IsString() @MinLength(1) @MaxLength(60) username!: string;
  @IsString() @MinLength(1) @MaxLength(100) password!: string;
}

class CredencialesDto {
  @IsString() @MaxLength(100) passwordActual!: string;
  @IsOptional() @Matches(REGEX_USUARIO, { message: MENSAJE_USUARIO }) nuevoUsername?: string;
  @IsOptional() @Matches(REGEX_PASSWORD, { message: MENSAJE_PASSWORD }) nuevaPassword?: string;
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async login(username: string, password: string, ip?: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { username: username.trim().toLowerCase() },
      include: { empresa: true, vehiculo: true },
    });

    if (!usuario) {
      await bcrypt.compare(password, HASH_FALSO); // evita revelar usuarios por tiempo de respuesta
      await registrarAuditoria(this.prisma, { accion: 'LOGIN_FALLIDO', detalle: username, ip });
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }
    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > new Date()) {
      throw new ForbiddenException('Demasiados intentos fallidos. Intenta nuevamente en unos minutos.');
    }

    const valida = await bcrypt.compare(password, usuario.passwordHash);
    if (!valida) {
      const intentos = usuario.intentosFallidos + 1;
      await this.prisma.usuario.update({
        where: { id: usuario.id },
        data: {
          intentosFallidos: intentos >= MAX_INTENTOS ? 0 : intentos,
          bloqueadoHasta: intentos >= MAX_INTENTOS ? new Date(Date.now() + MINUTOS_BLOQUEO * 60_000) : null,
        },
      });
      await registrarAuditoria(this.prisma, { usuarioId: usuario.id, empresaId: usuario.empresaId, accion: 'LOGIN_FALLIDO', ip });
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (!usuario.activo) throw new ForbiddenException('El usuario está desactivado');
    if (usuario.rol !== Rol.SUPER_ADMIN && usuario.empresa && !usuario.empresa.activa) {
      throw new ForbiddenException('Cerrado temporal: la empresa está desactivada. Consulta con el Gerente General.');
    }
    if (usuario.rol === Rol.CONDUCTOR && (!usuario.vehiculo || !usuario.vehiculo.activo || usuario.vehiculo.eliminadoEn)) {
      throw new ForbiddenException('El camión asignado está inactivo');
    }

    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: new Date() },
    });
    await registrarAuditoria(this.prisma, { usuarioId: usuario.id, empresaId: usuario.empresaId, accion: 'LOGIN', ip });
    return usuario;
  }

  async emitirToken(usuario: Pick<Usuario, 'id' | 'rol' | 'tokenVersion'>) {
    const duracion = DURACION_SESION[usuario.rol];
    const token = await this.jwt.signAsync({ sub: usuario.id, rol: usuario.rol, tv: usuario.tokenVersion }, { expiresIn: duracion });
    return { token, duracion };
  }

  async perfil(id: string) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id },
      include: { empresa: true, vehiculo: true },
    });
    const global = await this.prisma.configuracionGlobal.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
    return {
      id: usuario.id,
      username: usuario.username,
      nombre: usuario.nombre,
      rol: usuario.rol,
      ultimoAcceso: usuario.ultimoAcceso,
      empresa: usuario.empresa
        ? { id: usuario.empresa.id, nombre: usuario.empresa.nombre, titulo: usuario.empresa.titulo, logo: usuario.empresa.logo, colorPrimario: usuario.empresa.colorPrimario }
        : null,
      vehiculo: usuario.vehiculo
        ? { id: usuario.vehiculo.id, placa: usuario.vehiculo.placa, chofer: usuario.vehiculo.chofer, ruta: usuario.vehiculo.ruta }
        : null,
      marca: {
        nombreMarca: global.nombreMarca,
        logo: global.logo,
        colorPrimario: global.colorPrimario,
        tituloFlota: global.tituloFlota,
        tituloAdmin: global.tituloAdmin,
        tituloGerente: global.tituloGerente,
      },
    };
  }

  async cambiarCredenciales(id: string, dto: CredencialesDto) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({ where: { id } });
    if (!(await bcrypt.compare(dto.passwordActual, usuario.passwordHash))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    if (!dto.nuevoUsername && !dto.nuevaPassword) throw new BadRequestException('No hay cambios para guardar');
    const data: { username?: string; passwordHash?: string; tokenVersion?: { increment: number } } = {};
    if (dto.nuevoUsername && dto.nuevoUsername.toLowerCase() !== usuario.username) {
      const existe = await this.prisma.usuario.findUnique({ where: { username: dto.nuevoUsername.toLowerCase() } });
      if (existe) throw new ConflictException('Ese nombre de usuario ya está en uso');
      data.username = dto.nuevoUsername.toLowerCase();
    }
    if (dto.nuevaPassword) {
      data.passwordHash = await hashPassword(dto.nuevaPassword);
      data.tokenVersion = { increment: 1 }; // cierra las demás sesiones abiertas
    }
    return this.prisma.usuario.update({ where: { id }, data });
  }
}

function opcionesCookie(maxAgeSegundos: number) {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: maxAgeSegundos * 1000,
  };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly prisma: PrismaService) {}

  @Publico()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const usuario = await this.auth.login(dto.username, dto.password, req.ip);
    const { token, duracion } = await this.auth.emitirToken(usuario);
    res.cookie(NOMBRE_COOKIE, token, opcionesCookie(duracion));
    return this.auth.perfil(usuario.id);
  }

  @Publico()
  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(NOMBRE_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  me(@UsuarioActual() usuario: UsuarioSesion) {
    return this.auth.perfil(usuario.id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Patch('credenciales')
  async credenciales(@UsuarioActual() usuario: UsuarioSesion, @Body() dto: CredencialesDto, @Res({ passthrough: true }) res: Response) {
    const actualizado = await this.auth.cambiarCredenciales(usuario.id, dto);
    const { token, duracion } = await this.auth.emitirToken(actualizado);
    res.cookie(NOMBRE_COOKIE, token, opcionesCookie(duracion));
    return { ok: true, username: actualizado.username };
  }

  /** Marca y títulos globales para la pantalla de ingreso */
  @Publico()
  @Get('marca')
  async marca() {
    const g = await this.prisma.configuracionGlobal.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
    return { nombreMarca: g.nombreMarca, logo: g.logo, colorPrimario: g.colorPrimario, tituloFlota: g.tituloFlota, tituloAdmin: g.tituloAdmin, tituloGerente: g.tituloGerente };
  }
}

@Module({ controllers: [AuthController], providers: [AuthService], exports: [AuthService] })
export class AuthModule {}
