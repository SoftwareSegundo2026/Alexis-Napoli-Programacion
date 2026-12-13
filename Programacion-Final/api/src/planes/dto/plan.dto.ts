import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsPositive, Max, Min } from 'class-validator';
import { IsShortText } from '../../common/validation/short-text.js';

export const MAX_PRECIO = 1_000_000;
export const MAX_DURACION_DIAS = 365;

const PRECIO_INVALIDO =
  `El campo precioMensual debe ser un número mayor que 0, hasta ${MAX_PRECIO} y con 2 decimales como máximo`;
const DURACION_INVALIDA = `El campo duracionDias debe ser un número entero entre 1 y ${MAX_DURACION_DIAS}`;

/** Cuerpo de `POST /api/planes` y `PUT /api/planes/:id` (RF-20, RF-56). */
export class PlanBodyDto {
  @ApiProperty({ example: 'Mensual', minLength: 1, maxLength: 100 })
  @IsShortText('nombre')
  nombre: string;

  @ApiProperty({
    example: 30000,
    description: 'Precio del plan por toda su duración, > 0, hasta 1.000.000 y con 2 decimales como máximo',
  })
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 }, { message: PRECIO_INVALIDO })
  @IsPositive({ message: PRECIO_INVALIDO })
  @Max(MAX_PRECIO, { message: PRECIO_INVALIDO })
  precioMensual: number;

  @ApiProperty({ example: 30, minimum: 1, maximum: MAX_DURACION_DIAS })
  @IsInt({ message: DURACION_INVALIDA })
  @Min(1, { message: DURACION_INVALIDA })
  @Max(MAX_DURACION_DIAS, { message: DURACION_INVALIDA })
  duracionDias: number;
}

/** Plan tal como lo devuelve la API (RF-19): el precio, como número. */
export class PlanResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Mensual' })
  nombre: string;

  @ApiProperty({ example: 30000 })
  precioMensual: number;

  @ApiProperty({ example: 30 })
  duracionDias: number;
}
