import { BadRequestException, Body, Controller, Get, Module, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { IsObject } from 'class-validator';
import { clienteDeEmpresa, vehiculosNumerados } from '../common/acceso';
import { aFechaDB, claveDeFecha, deFechaDB, num, periodoActual, periodoDesdeClave, redondear, sumarDias, hoyISO } from '../common/periodos';
import { EmpresaActual, Roles, UsuarioActual, UsuarioSesion } from '../common/seguridad';
import { PrismaService } from '../prisma/prisma.service';

class GuardarPeriodoDto {
  /** { "2026-12-01": 25.5, "2026-12-02": null, ... } — null o vacío borra el registro del día */
  @IsObject() litros!: Record<string, number | string | null>;
}

const MAX_LITROS = 100_000;

@Roles(Rol.ADMIN)
@Controller('produccion')
export class ProduccionController {
  constructor(private readonly prisma: PrismaService) {}

  /** Quincena actual del cliente + historial del último año (solo quincenas con registros) */
  @Get('clientes/:clienteId')
  async detalle(@EmpresaActual() empresaId: string, @Param('clienteId', ParseUUIDPipe) clienteId: string) {
    const cliente = await clienteDeEmpresa(this.prisma, empresaId, clienteId);
    const vehiculos = await vehiculosNumerados(this.prisma, empresaId);
    const vehiculo = vehiculos.find(v => v.id === cliente.vehiculoId);
    const actual = periodoActual();
    const desde = sumarDias(hoyISO(), -366);

    const registros = await this.prisma.produccion.findMany({
      where: { clienteId, fecha: { gte: aFechaDB(desde) } },
      orderBy: { fecha: 'asc' },
    });

    const porPeriodo = new Map<string, Record<string, number>>();
    for (const r of registros) {
      const fecha = deFechaDB(r.fecha);
      const clave = claveDeFecha(fecha);
      if (!porPeriodo.has(clave)) porPeriodo.set(clave, {});
      porPeriodo.get(clave)![fecha] = num(r.litros);
    }

    const armar = (clave: string) => {
      const periodo = periodoDesdeClave(clave)!;
      const litros = porPeriodo.get(clave) ?? {};
      return { periodo, litros, total: redondear(Object.values(litros).reduce((t, v) => t + v, 0)) };
    };

    const historial = [...porPeriodo.keys()]
      .filter(clave => clave < actual.clave)
      .sort()
      .reverse()
      .map(armar);

    return {
      cliente: { id: cliente.id, nombre: cliente.nombre, precio: num(cliente.precio), retirado: Boolean(cliente.fechaRetiro) },
      vehiculo: vehiculo ? { id: vehiculo.id, numero: vehiculo.numero, placa: vehiculo.placa, chofer: vehiculo.chofer, ruta: vehiculo.ruta } : null,
      actual: armar(actual.clave),
      historial,
    };
  }

  /** Guarda los litros de la quincena vigente (las quincenas anteriores quedan de solo lectura, como en el sistema original) */
  @Put('clientes/:clienteId/periodos/:clave')
  async guardar(
    @EmpresaActual() empresaId: string,
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Param('clave') clave: string,
    @Body() dto: GuardarPeriodoDto,
  ) {
    const cliente = await clienteDeEmpresa(this.prisma, empresaId, clienteId);
    if (cliente.fechaRetiro) throw new BadRequestException('El cliente fue retirado; su producción es de solo lectura');
    const periodo = periodoDesdeClave(clave);
    if (!periodo) throw new BadRequestException('Quincena inválida');
    if (periodo.clave !== periodoActual().clave) throw new BadRequestException('Solo se puede editar la quincena actual');

    const guardar: { fecha: string; litros: number }[] = [];
    const borrar: string[] = [];
    for (const [fecha, valor] of Object.entries(dto.litros)) {
      if (!periodo.dias.includes(fecha)) throw new BadRequestException(`La fecha ${fecha} no pertenece a la quincena`);
      if (valor === null || valor === '') {
        borrar.push(fecha);
        continue;
      }
      const litros = Number(valor);
      if (!Number.isFinite(litros) || litros < 0 || litros > MAX_LITROS) {
        throw new BadRequestException('Revisa los litros ingresados. No se permiten valores negativos.');
      }
      guardar.push({ fecha, litros: redondear(litros) });
    }

    await this.prisma.$transaction([
      this.prisma.produccion.deleteMany({ where: { clienteId, fecha: { in: borrar.map(aFechaDB) } } }),
      ...guardar.map(g =>
        this.prisma.produccion.upsert({
          where: { clienteId_fecha: { clienteId, fecha: aFechaDB(g.fecha) } },
          create: { clienteId, fecha: aFechaDB(g.fecha), litros: g.litros, registradoPor: usuario.username },
          update: { litros: g.litros, registradoPor: usuario.username },
        }),
      ),
    ]);
    return { ok: true, total: redondear(guardar.reduce((t, g) => t + g.litros, 0)) };
  }
}

@Module({ controllers: [ProduccionController] })
export class ProduccionModule {}
