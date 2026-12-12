import { applyDecorators } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';

/**
 * Texto de 1 a 100 caracteres que no sea solo espacios (RF-56: `nombre` y
 * `especialidad`). Cada mensaje nombra el campo.
 */
export function IsShortText(campo: string): PropertyDecorator {
  return applyDecorators(
    IsString({ message: `El campo ${campo} debe ser un texto` }),
    Length(1, 100, { message: `El campo ${campo} debe tener entre 1 y 100 caracteres` }),
    Matches(/\S/, { message: `El campo ${campo} no puede estar vacío ni tener solo espacios` }),
  );
}
