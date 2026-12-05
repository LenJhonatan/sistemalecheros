import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { Rol, TipoAdelanto } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsNumber, IsOptional, IsUUID, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import { clienteDeEmpresa, vehiculosNumerados } from '../common/acceso';
import { num, redondear } from '../common/periodos';
import { EmpresaActual, Roles } from '../common/seguridad';
import { PrismaService } from '../prisma/prisma.service';
import { casillasAdelanto, resumenAdelanto, sumaDescuentos, TOLERANCIA } from './logica';

class AdelantoDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(1_000_000) monto!: number;
  @IsEnum(TipoAdelanto) tipo!: TipoAdelanto;
  @ValidateIf(o => o.tipo === TipoAdelanto.FIJO) @Type(() => Number) @IsInt() @Min(1) @Max(120) quincenas?: number;
}

class DescuentoDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(1_000_000) monto!: number;
}

class DescuentoEditadoDto {
  @IsUUID() id!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) monto!: number;
}

class EditarAdelantoDto extends AdelantoDto {
  @IsOptional() @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => DescuentoEditadoDto)
  descuentos?: DescuentoEditadoDto[];
}

@Roles(Rol.ADMIN)
@Controller('finanzas')
export class FinanzasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('clientes/:clienteId')
  async detalle(@EmpresaActual() empresaId: string, @Param('clienteId', ParseUUIDPipe) clienteId: string) {
    const cliente = await clienteDeEmpresa(this.prisma, empresaId, clienteId);
    const vehiculo = (await vehiculosNumerados(this.prisma, empresaId)).find(v => v.id === cliente.vehiculoId);
    const adelantos = await this.prisma.adelanto.findMany({ where: { clienteId }, include: { descuentos: true }, orderBy: { fecha: 'asc' } });
    return {
      cliente: { id: cliente.id, nombre: cliente.nombre, precio: num(cliente.precio) },
      vehiculo: vehiculo ? { id: vehiculo.id, numero: vehiculo.numero, placa: vehiculo.placa } : null,
      adelantos: adelantos.map(resumenAdelanto),
    };
  }

  @Post('clientes/:clienteId/adelantos')
  async registrar(@EmpresaActual() empresaId: string, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Body() dto: AdelantoDto) {
    const cliente = await clienteDeEmpresa(this.prisma, empresaId, clienteId);
    if (cliente.fechaRetiro) throw new BadRequestException('El cliente fue retirado');
    const adelanto = await this.prisma.adelanto.create({
      data: { clienteId, monto: redondear(dto.monto), tipo: dto.tipo, quincenas: dto.tipo === TipoAdelanto.FIJO ? dto.quincenas : null },
      include: { descuentos: true },
    });
    return resumenAdelanto(adelanto);
  }

  /** Registra el descuento de la quincena; si cubre el saldo, el adelanto queda pagado */
  @Post('adelantos/:id/descuentos')
  async descontar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DescuentoDto) {
    const adelanto = await this.adelantoDeEmpresa(empresaId, id);
    if (adelanto.pagado) throw new BadRequestException('Este adelanto ya está pagado');
    const monto = num(adelanto.monto);
    const descontado = sumaDescuentos(adelanto);
    const pendiente = redondear(monto - descontado);
    if (dto.monto > pendiente + TOLERANCIA) {
      throw new BadRequestException(`El descuento no puede superar el pendiente de S/ ${Math.max(0, pendiente).toFixed(2)}`);
    }
    if (adelanto.tipo === TipoAdelanto.FIJO && adelanto.descuentos.length >= casillasAdelanto(adelanto)) {
      throw new BadRequestException('No quedan quincenas disponibles para registrar este descuento');
    }
    const pagado = descontado + dto.monto >= monto - TOLERANCIA;
    const actualizado = await this.prisma.adelanto.update({
      where: { id },
      data: {
        descuentos: { create: { monto: redondear(dto.monto) } },
        ...(pagado ? { pagado: true, fechaPago: new Date() } : {}),
      },
      include: { descuentos: true },
    });
    return resumenAdelanto(actualizado);
  }

  /** Edición completa del adelanto: monto, tipo, quincenas y cada descuento registrado */
  @Put('adelantos/:id')
  async editar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: EditarAdelantoDto) {
    const adelanto = await this.adelantoDeEmpresa(empresaId, id);
    const editados = new Map((dto.descuentos ?? []).map(d => [d.id, d.monto]));
    for (const idDescuento of editados.keys()) {
      if (!adelanto.descuentos.some(d => d.id === idDescuento)) throw new BadRequestException('Descuento no encontrado');
    }
    const finales = adelanto.descuentos.map(d => ({ id: d.id, monto: editados.has(d.id) ? editados.get(d.id)! : num(d.monto) }));
    const conservar = finales.filter(d => d.monto > 0);
    const eliminar = finales.filter(d => d.monto <= 0).map(d => d.id);
    const totalDescuentos = redondear(conservar.reduce((t, d) => t + d.monto, 0));

    if (dto.monto + TOLERANCIA < totalDescuentos) {
      throw new BadRequestException('El adelanto no puede ser menor que los descuentos registrados');
    }
    if (dto.tipo === TipoAdelanto.FIJO && (dto.quincenas ?? 0) < Math.max(1, conservar.length)) {
      throw new BadRequestException('El número de quincenas no puede ser menor que los descuentos registrados');
    }
    const pagado = totalDescuentos >= dto.monto - TOLERANCIA;

    await this.prisma.$transaction([
      this.prisma.descuento.deleteMany({ where: { id: { in: eliminar }, adelantoId: id } }),
      ...conservar.map(d => this.prisma.descuento.update({ where: { id: d.id }, data: { monto: redondear(d.monto) } })),
      this.prisma.adelanto.update({
        where: { id },
        data: {
          monto: redondear(dto.monto),
          tipo: dto.tipo,
          quincenas: dto.tipo === TipoAdelanto.FIJO ? dto.quincenas : null,
          pagado,
          fechaPago: pagado ? adelanto.fechaPago ?? new Date() : null,
        },
      }),
    ]);
    const actualizado = await this.prisma.adelanto.findUniqueOrThrow({ where: { id }, include: { descuentos: true } });
    return resumenAdelanto(actualizado);
  }

  /** Solo se elimina un adelanto que todavía no tiene descuentos */
  @Delete('adelantos/:id')
  async eliminar(@EmpresaActual() empresaId: string, @Param('id', ParseUUIDPipe) id: string) {
    const adelanto = await this.adelantoDeEmpresa(empresaId, id);
    if (adelanto.descuentos.length) throw new ConflictException('No se puede eliminar un adelanto con descuentos registrados');
    await this.prisma.adelanto.delete({ where: { id } });
    return { ok: true };
  }

  private async adelantoDeEmpresa(empresaId: string, id: string) {
    const adelanto = await this.prisma.adelanto.findFirst({ where: { id, cliente: { empresaId } }, include: { descuentos: true } });
    if (!adelanto) throw new NotFoundException('Adelanto no encontrado');
    return adelanto;
  }
}

@Module({ controllers: [FinanzasController] })
export class FinanzasModule {}
