import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import type { UsuarioSesion } from './seguridad';

/** Registra en la tabla Auditoria toda operación que modifica datos y termina con éxito. */
@Injectable()
export class InterceptorAuditoria implements NestInterceptor {
  private readonly logger = new Logger('Auditoria');

  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next.handle();
    return next.handle().pipe(
      tap(() => {
        const usuario: UsuarioSesion | undefined = req.usuario;
        if (!usuario) return;
        this.prisma.auditoria
          .create({
            data: {
              usuarioId: usuario.id,
              empresaId: usuario.empresaId,
              accion: `${req.method} ${req.route?.path ?? req.path}`,
              ip: req.ip,
            },
          })
          .catch(error => this.logger.warn(`No se pudo registrar la auditoría: ${error}`));
      }),
    );
  }
}

export async function registrarAuditoria(
  prisma: PrismaService,
  datos: { usuarioId?: string | null; empresaId?: string | null; accion: string; detalle?: string; ip?: string },
) {
  try {
    await prisma.auditoria.create({ data: datos });
  } catch {
    /* la auditoría nunca debe romper el flujo principal */
  }
}
