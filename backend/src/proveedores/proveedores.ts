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
  Put,
  Query,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsNumber, IsObject, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { proveedorDeEmpresa, vehiculoDeEmpresa, vehiculosNumerados } from '../common/acceso';
import { aFechaDB, claveDeFecha, deFechaDB, hoyISO, num, periodoActual, periodoDesdeClave, redondear, sumarDias } from '../common/periodos';
import { EmpresaActual, Roles, UsuarioActual, UsuarioSesion } from '../common/seguridad';
import { normalizarTexto } from '../common/validacion';
import { PrismaService } from '../prisma/prisma.service';

class ProveedorDto {
  @IsString() @MinLength(1) @MaxLength(80) nombre!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000) precio!: number;
}

class GuardarDescargaDto {
  @IsUUID() vehiculoId!: string;
  @IsObject() litros!: Record<string, number | string | null>;
}

@Roles(Rol.ADMIN)
@Controller('proveedores')
export class ProveedoresController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listar(@EmpresaActual() empresaId: string) {
    const proveedores = await this.prisma.proveedor.findMany({ where: { empresaId, eliminadoEn: null }, orderBy: { nombre: 'asc' } });
    const totales = await this.prisma.descarga.groupBy({
      by: ['proveedorId'],
      where: { proveedorId: { in: proveedores.map(p => p.id) } },
      _sum: { litros: true },
    });
    const porId = new Map(totales.map(t => [t.proveedorId, num(t._sum.litros)]));
    return proveedores.map(p => ({ id: p.id, nombre: p.nombre, precio: num(p.precio), totalLitros: redondear(porId.get(p.id) ?? 0) }));
  }

  @Post()
  async crear(@EmpresaActual() empresaId: string, @Body() dto: ProveedorDto) {
    await this.validarDuplicado(empresaId, dto.nombre);
    return this.prisma.proveedor.create({ data: { empresaId, nombre: dto.nombre.trim(), precio: redondear(dto.precio) }, select: { id: true, nombre: true } });
  }

  @Patch(':id')
  async actualizar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProveedorDto) {
    await proveedorDeEmpresa(this.prisma, empresaId, id);
    await this.validarDuplicado(empresaId, dto.nombre, id);
    return this.prisma.proveedor.update({ where: { id }, data: { nombre: dto.nombre.trim(), precio: redondear(dto.precio) }, select: { id: true, nombre: true } });
  }

  @Delete(':id')
  async eliminar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string) {
    await proveedorDeEmpresa(this.prisma, empresaId, id);
    await this.prisma.proveedor.update({ where: { id }, data: { eliminadoEn: new Date() } });
    return { ok: true };
  }

  /** Registro de descarga: quincena actual del camión elegido, total por camión e historial del proveedor */
  @Get(':id/descargas')
  async descargas(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Query('vehiculoId') vehiculoId?: string) {
    const proveedor = await proveedorDeEmpresa(this.prisma, empresaId, id);
    const vehiculos = await vehiculosNumerados(this.prisma, empresaId);
    const actual = periodoActual();
    const seleccionado = vehiculos.find(v => v.id === vehiculoId) ?? vehiculos[0] ?? null;

    const registros = await this.prisma.descarga.findMany({
      where: { proveedorId: id, fecha: { gte: aFechaDB(sumarDias(hoyISO(), -366)) } },
      orderBy: { fecha: 'asc' },
    });

    const litrosActual: Record<string, number> = {};
    const totalPorVehiculo = new Map<string, number>();
    const historial = new Map<string, Record<string, number>>();
    for (const r of registros) {
      const fecha = deFechaDB(r.fecha);
      const clave = claveDeFecha(fecha);
      const litros = num(r.litros);
      if (clave === actual.clave) {
        totalPorVehiculo.set(r.vehiculoId, (totalPorVehiculo.get(r.vehiculoId) ?? 0) + litros);
        if (seleccionado && r.vehiculoId === seleccionado.id) litrosActual[fecha] = litros;
      } else if (clave < actual.clave) {
        if (!historial.has(clave)) historial.set(clave, {});
        const dia = historial.get(clave)!;
        dia[fecha] = redondear((dia[fecha] ?? 0) + litros);
      }
    }

    return {
      proveedor: { id: proveedor.id, nombre: proveedor.nombre, precio: num(proveedor.precio) },
      vehiculoSeleccionado: seleccionado?.id ?? null,
      vehiculos: vehiculos.map(v => ({ id: v.id, numero: v.numero, placa: v.placa, chofer: v.chofer, ruta: v.ruta, totalQuincena: redondear(totalPorVehiculo.get(v.id) ?? 0) })),
      actual: { periodo: actual, litros: litrosActual, total: redondear(Object.values(litrosActual).reduce((t, v) => t + v, 0)) },
      historial: [...historial.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([clave, litros]) => ({ periodo: periodoDesdeClave(clave)!, litros, total: redondear(Object.values(litros).reduce((t, v) => t + v, 0)) })),
    };
  }

  @Put(':id/descargas/:clave')
  async guardarDescargas(
    @EmpresaActual() empresaId: string,
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('clave') clave: string,
    @Body() dto: GuardarDescargaDto,
  ) {
    await proveedorDeEmpresa(this.prisma, empresaId, id);
    await vehiculoDeEmpresa(this.prisma, empresaId, dto.vehiculoId);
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
      if (!Number.isFinite(litros) || litros < 0 || litros > 1_000_000) throw new BadRequestException('Litros inválidos');
      guardar.push({ fecha, litros: redondear(litros) });
    }
    const vehiculoId = dto.vehiculoId;
    await this.prisma.$transaction([
      this.prisma.descarga.deleteMany({ where: { proveedorId: id, vehiculoId, fecha: { in: borrar.map(aFechaDB) } } }),
      ...guardar.map(g =>
        this.prisma.descarga.upsert({
          where: { proveedorId_vehiculoId_fecha: { proveedorId: id, vehiculoId, fecha: aFechaDB(g.fecha) } },
          create: { proveedorId: id, vehiculoId, fecha: aFechaDB(g.fecha), litros: g.litros, registradoPor: usuario.username },
          update: { litros: g.litros, registradoPor: usuario.username },
        }),
      ),
    ]);
    return { ok: true };
  }

  private async validarDuplicado(empresaId: string, nombre: string, excluirId?: string) {
    const lista = await this.prisma.proveedor.findMany({ where: { empresaId, eliminadoEn: null }, select: { id: true, nombre: true } });
    if (lista.some(p => p.id !== excluirId && normalizarTexto(p.nombre) === normalizarTexto(nombre))) {
      throw new ConflictException('Ya existe un proveedor con ese nombre');
    }
  }
}

@Module({ controllers: [ProveedoresController] })
export class ProveedoresModule {}
