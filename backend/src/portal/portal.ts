import { Body, Controller, HttpCode, Module, NotFoundException, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Matches } from 'class-validator';
import type { Request } from 'express';
import { registrarAuditoria } from '../common/auditoria';
import { aFechaDB, deFechaDB, fechaLocal, num, periodoActual, periodoAnterior, periodoDesdeClave, redondear, type Periodo } from '../common/periodos';
import { Publico } from '../common/seguridad';
import { sumaDescuentos } from '../finanzas/logica';
import { PrismaService } from '../prisma/prisma.service';

class ConsultaDto {
  @Matches(/^\d{8,12}$/, { message: 'Ingresa un DNI válido (8 dígitos)' }) dni!: string;
}

const QUINCENAS = 6;

/**
 * Portal del productor: con su DNI consulta lo que vendió al camión y cuánto le corresponde recibir.
 * Es de solo lectura, no crea sesión y tiene límite estricto de consultas por IP.
 */
@Controller('portal')
export class PortalController {
  constructor(private readonly prisma: PrismaService) {}

  @Publico()
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post('consulta')
  @HttpCode(200)
  async consulta(@Body() dto: ConsultaDto, @Req() req: Request) {
    const clientes = await this.prisma.cliente.findMany({
      where: { dni: dto.dni, fechaRetiro: null, empresa: { activa: true }, vehiculo: { eliminadoEn: null } },
      include: { empresa: true, vehiculo: true, adelantos: { include: { descuentos: true } } },
      orderBy: { fechaRegistro: 'asc' },
    });
    if (!clientes.length) {
      await new Promise(r => setTimeout(r, 400)); // respuesta uniforme ante DNIs inexistentes
      throw new NotFoundException('No encontramos un productor registrado con ese DNI. Consulta con tu recolector.');
    }

    const periodos: Periodo[] = [periodoActual()];
    while (periodos.length < QUINCENAS) periodos.push(periodoDesdeClave(periodoAnterior(periodos[periodos.length - 1].clave)!)!);
    const desde = periodos[periodos.length - 1].fechaInicio;
    const hasta = periodos[0].fechaFin;

    const cuentas = await Promise.all(
      clientes.map(async c => {
        const producciones = await this.prisma.produccion.findMany({
          where: { clienteId: c.id, fecha: { gte: aFechaDB(desde), lte: aFechaDB(hasta) } },
        });
        const porFecha = new Map(producciones.map(p => [deFechaDB(p.fecha), num(p.litros)]));
        const precio = num(c.precio);
        const descuentos = c.adelantos.flatMap(a => a.descuentos.map(d => ({ fecha: fechaLocal(d.fecha), monto: num(d.monto) })));

        const quincenas = periodos.map((p, i) => {
          const litros: Record<string, number> = {};
          p.dias.forEach(f => porFecha.has(f) && (litros[f] = porFecha.get(f)!));
          const totalLitros = redondear(Object.values(litros).reduce((t, v) => t + v, 0));
          const total = redondear(totalLitros * precio);
          const descuento = redondear(descuentos.filter(d => d.fecha >= p.fechaInicio && d.fecha <= p.fechaFin).reduce((t, d) => t + d.monto, 0));
          return { periodo: p, actual: i === 0, litros, totalLitros, diasEntregados: Object.keys(litros).length, total, descuento, aRecibir: redondear(total - descuento) };
        });

        const adelantos = c.adelantos
          .filter(a => !a.pagado)
          .map(a => ({ fecha: a.fecha, monto: num(a.monto), descontado: sumaDescuentos(a), pendiente: redondear(Math.max(0, num(a.monto) - sumaDescuentos(a))), tipo: a.tipo }));

        return {
          id: c.id,
          nombre: c.nombre,
          precio,
          empresa: { nombre: c.empresa.titulo || c.empresa.nombre, logo: c.empresa.logo, colorPrimario: c.empresa.colorPrimario },
          vehiculo: { placa: c.vehiculo.placa, chofer: c.vehiculo.chofer, ruta: c.vehiculo.ruta },
          quincenas,
          adelantos,
          pendienteAdelantos: redondear(adelantos.reduce((t, a) => t + a.pendiente, 0)),
        };
      }),
    );

    await registrarAuditoria(this.prisma, {
      empresaId: clientes[0].empresaId,
      accion: 'PORTAL_CONSULTA',
      detalle: `DNI ***${dto.dni.slice(-3)}`,
      ip: req.ip,
    });

    return { nombre: clientes[0].nombre, dni: `****${dto.dni.slice(-4)}`, generado: new Date(), cuentas };
  }
}

@Module({ controllers: [PortalController] })
export class PortalModule {}
