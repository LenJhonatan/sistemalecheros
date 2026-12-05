import { BadRequestException, Controller, Get, Module, NotFoundException, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { vehiculosNumerados } from '../common/acceso';
import { aFechaDB, deFechaDB, fechaLocal, num, periodoActual, periodoAnterior, periodoDesdeClave, redondear } from '../common/periodos';
import { EmpresaActual, Roles } from '../common/seguridad';
import { adelantoEnRecibo } from '../finanzas/logica';
import { PrismaService } from '../prisma/prisma.service';

@Roles(Rol.ADMIN)
@Controller('recibos')
export class RecibosController {
  constructor(private readonly prisma: PrismaService) {}

  /** Quincenas disponibles en el archivo: la actual y las 12 anteriores */
  @Get('periodos')
  periodos() {
    const lista = [periodoActual()];
    let clave: string | null = lista[0].clave;
    for (let i = 0; i < 12 && clave; i++) {
      clave = periodoAnterior(clave);
      if (clave) lista.push(periodoDesdeClave(clave)!);
    }
    return lista;
  }

  @Get('vehiculos/:vehiculoId')
  async recibos(@EmpresaActual() empresaId: string, @Param('vehiculoId', ParseUUIDPipe) vehiculoId: string, @Query('periodo') clave?: string) {
    const periodo = clave ? periodoDesdeClave(clave) : periodoActual();
    if (!periodo) throw new BadRequestException('Quincena inválida');
    const vehiculo = (await vehiculosNumerados(this.prisma, empresaId)).find(v => v.id === vehiculoId);
    if (!vehiculo) throw new NotFoundException('Camión no encontrado');
    const empresa = await this.prisma.empresa.findUniqueOrThrow({ where: { id: empresaId } });

    const clientes = await this.prisma.cliente.findMany({
      where: { vehiculoId, empresaId },
      orderBy: [{ nombre: 'asc' }],
      include: {
        producciones: { where: { fecha: { gte: aFechaDB(periodo.fechaInicio), lte: aFechaDB(periodo.fechaFin) } } },
        adelantos: { include: { descuentos: true } },
      },
    });

    const recibos = clientes
      .filter(c => {
        const alta = fechaLocal(c.fechaRegistro);
        const retiro = c.fechaRetiro ? fechaLocal(c.fechaRetiro) : null;
        const activoEnPeriodo = alta <= periodo.fechaFin && (!retiro || retiro >= periodo.fechaInicio);
        return activoEnPeriodo || c.producciones.length > 0;
      })
      .map(c => {
        const litros: Record<string, number> = {};
        c.producciones.forEach(p => (litros[deFechaDB(p.fecha)] = num(p.litros)));
        const totalLitros = redondear(Object.values(litros).reduce((t, v) => t + v, 0));
        const precio = num(c.precio);
        const total = redondear(totalLitros * precio);
        const adelantos = c.adelantos.map(a => adelantoEnRecibo(a, periodo.fechaInicio, periodo.fechaFin)).filter(a => a.incluir);
        const adelanto = redondear(adelantos.reduce((t, a) => t + a.monto, 0));
        const descuento = redondear(adelantos.reduce((t, a) => t + a.descuentoPeriodo, 0));
        const pendiente = redondear(adelantos.reduce((t, a) => t + a.pendiente, 0));
        return {
          cliente: { id: c.id, nombre: c.nombre, retirado: Boolean(c.fechaRetiro) },
          litros,
          totalLitros,
          precio,
          total,
          finanzas: adelanto > 0 || descuento > 0 || pendiente > 0 ? { adelanto, descuento, pendiente } : null,
          aPagar: redondear(total - descuento),
        };
      });

    return {
      empresa: { titulo: empresa.titulo || empresa.nombre, logo: empresa.logo },
      vehiculo: { id: vehiculo.id, numero: vehiculo.numero, placa: vehiculo.placa, chofer: vehiculo.chofer, ruta: vehiculo.ruta, ayudantes: [vehiculo.ayudante1, vehiculo.ayudante2].filter(Boolean) },
      periodo,
      totalLitros: redondear(recibos.reduce((t, r) => t + r.totalLitros, 0)),
      totalPagar: redondear(recibos.reduce((t, r) => t + r.aPagar, 0)),
      recibos,
    };
  }
}

@Module({ controllers: [RecibosController] })
export class RecibosModule {}
