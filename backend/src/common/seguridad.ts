import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Rol } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export const NOMBRE_COOKIE = 'camweb_sesion';
export const CABECERA_CSRF = 'x-camweb-csrf';

export interface UsuarioSesion {
  id: string;
  username: string;
  nombre: string;
  rol: Rol;
  empresaId: string | null;
  vehiculoId: string | null;
}

export interface PayloadToken {
  sub: string;
  rol: Rol;
  tv: number;
}

const CLAVE_PUBLICO = 'esPublico';
const CLAVE_ROLES = 'rolesPermitidos';

/** Marca una ruta como accesible sin sesión */
export const Publico = () => SetMetadata(CLAVE_PUBLICO, true);

/** Restringe una ruta o controlador a ciertos roles */
export const Roles = (...roles: Rol[]) => SetMetadata(CLAVE_ROLES, roles);

/** Inyecta el usuario autenticado */
export const UsuarioActual = createParamDecorator((_: unknown, ctx: ExecutionContext): UsuarioSesion => {
  return ctx.switchToHttp().getRequest().usuario;
});

/** Inyecta el id de la empresa del usuario (ADMIN / CONDUCTOR) */
export const EmpresaActual = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  const usuario: UsuarioSesion | undefined = ctx.switchToHttp().getRequest().usuario;
  if (!usuario?.empresaId) throw new ForbiddenException('El usuario no pertenece a una empresa');
  return usuario.empresaId;
});

/**
 * Guard global:
 *  1. Verifica la cabecera anti-CSRF en peticiones que modifican datos.
 *  2. Valida el JWT de la cookie httpOnly y la versión del token (invalida sesiones al cambiar contraseña).
 *  3. Bloquea usuarios inactivos, empresas desactivadas y camiones inactivos.
 *  4. Aplica los roles requeridos.
 */
@Injectable()
export class GuardiaAutenticacion implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { usuario?: UsuarioSesion }>();

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers[CABECERA_CSRF] !== '1') {
      throw new ForbiddenException('Solicitud rechazada (CSRF)');
    }

    const publico = this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, [ctx.getHandler(), ctx.getClass()]);
    if (publico) return true;

    const token = req.cookies?.[NOMBRE_COOKIE];
    if (!token) throw new UnauthorizedException('Sesión no iniciada');

    let payload: PayloadToken;
    try {
      payload = await this.jwt.verifyAsync<PayloadToken>(token);
    } catch {
      throw new UnauthorizedException('La sesión expiró, vuelve a ingresar');
    }

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: payload.sub },
      include: { empresa: { select: { activa: true } }, vehiculo: { select: { activo: true, eliminadoEn: true } } },
    });
    if (!usuario || !usuario.activo || usuario.tokenVersion !== payload.tv) {
      throw new UnauthorizedException('Sesión no válida');
    }
    if (usuario.rol !== Rol.SUPER_ADMIN && usuario.empresa && !usuario.empresa.activa) {
      throw new ForbiddenException('Cerrado temporal: la empresa está desactivada. Consulta con el Gerente General.');
    }
    if (usuario.rol === Rol.CONDUCTOR && (!usuario.vehiculo || !usuario.vehiculo.activo || usuario.vehiculo.eliminadoEn)) {
      throw new ForbiddenException('El camión asignado no está disponible');
    }

    req.usuario = {
      id: usuario.id,
      username: usuario.username,
      nombre: usuario.nombre,
      rol: usuario.rol,
      empresaId: usuario.empresaId,
      vehiculoId: usuario.vehiculoId,
    };

    const roles = this.reflector.getAllAndOverride<Rol[]>(CLAVE_ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (roles?.length && !roles.includes(usuario.rol)) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    return true;
  }
}
