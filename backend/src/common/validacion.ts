import { BadRequestException } from '@nestjs/common';
import { registerDecorator, ValidationOptions } from 'class-validator';
import { esFechaValida } from './periodos';

export const REGEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const REGEX_PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const MENSAJE_PASSWORD = 'La contraseña debe tener entre 8 y 72 caracteres, con letras y números';
export const REGEX_USUARIO = /^[a-zA-Z0-9._-]{3,40}$/;
export const MENSAJE_USUARIO = 'El usuario debe tener de 3 a 40 caracteres (letras, números, punto, guion)';
/** Imagen en base64 (logo). Se limita a ~700 KB */
export const REGEX_IMAGEN = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
export const MAX_IMAGEN = 1_000_000;

export function EsFecha(opciones?: ValidationOptions) {
  return (objeto: object, propiedad: string) =>
    registerDecorator({
      name: 'esFecha',
      target: objeto.constructor,
      propertyName: propiedad,
      options: { message: `${propiedad} debe tener el formato AAAA-MM-DD`, ...opciones },
      validator: { validate: (valor: unknown) => esFechaValida(valor) },
    });
}

export function validarFecha(valor: unknown, campo = 'fecha'): string {
  if (!esFechaValida(valor)) throw new BadRequestException(`${campo} debe tener el formato AAAA-MM-DD`);
  return valor;
}

export function normalizarTexto(texto: string): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}
