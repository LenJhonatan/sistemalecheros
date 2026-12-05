import { Body, Controller, Get, Module, Patch } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { EmpresaActual, Roles } from '../common/seguridad';
import { MAX_IMAGEN, REGEX_COLOR, REGEX_IMAGEN } from '../common/validacion';
import { PrismaService } from '../prisma/prisma.service';

class AjustesEmpresaDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) titulo?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @Matches(REGEX_IMAGEN, { message: 'El logo debe ser una imagen válida' }) @MaxLength(MAX_IMAGEN, { message: 'La imagen es demasiado grande (máx. 700 KB)' }) logo?: string | null;
  @IsOptional() @Matches(REGEX_COLOR, { message: 'Color inválido' }) colorPrimario?: string;
}

/** Ajustes visuales de la empresa: título (encabezados y recibos), logo y color */
@Roles(Rol.ADMIN)
@Controller('ajustes')
export class AjustesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('empresa')
  empresa(@EmpresaActual() empresaId: string) {
    return this.prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { id: true, nombre: true, titulo: true, logo: true, colorPrimario: true } });
  }

  @Patch('empresa')
  actualizar(@EmpresaActual() empresaId: string, @Body() dto: AjustesEmpresaDto) {
    return this.prisma.empresa.update({
      where: { id: empresaId },
      data: { titulo: dto.titulo?.trim(), logo: dto.logo, colorPrimario: dto.colorPrimario },
      select: { id: true, titulo: true, logo: true, colorPrimario: true },
    });
  }
}

@Module({ controllers: [AjustesController] })
export class AjustesModule {}
