import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min, ValidateBy, type ValidationOptions } from 'class-validator';
import { isRealDate } from '../../common/dates.js';
import { MAX_ID } from '../../common/pipes/id.pipe.js';
import { ESTADOS_CUOTA, type EstadoCuota } from '../cuota-estado.js';

/** Fecha real con formato `AAAA-MM-DD` (RF-32): `2026-02-30` y `11/12/2026` no pasan. */
function IsRealDate(options: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    { name: 'isRealDate', validator: { validate: (value) => typeof value === 'string' && isRealDate(value) } },
    options,
  );
}

const idInvalido = (campo: string): string => `El campo ${campo} debe ser un número entero mayor o igual a 1`;

/** Cuerpo de `POST /api/cuotas` (RF-31, RF-32, RF-56). */
export class CreateCuotaDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt({ message: idInvalido('socioId') })
  @Min(1, { message: idInvalido('socioId') })
  @Max(MAX_ID, { message: idInvalido('socioId') })
  socioId: number;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt({ message: idInvalido('planId') })
  @Min(1, { message: idInvalido('planId') })
  @Max(MAX_ID, { message: idInvalido('planId') })
  planId: number;

  @ApiProperty({
    example: '2026-12-11',
    description: 'Primer día cubierto (AAAA-MM-DD), hasta 365 días después de hoy',
  })
  @IsRealDate({ message: 'El campo periodo debe ser una fecha real con formato AAAA-MM-DD' })
  periodo: string;
}

/** Cuota tal como la devuelve la API (RF-31, RF-34, RF-54). */
export class CuotaResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 1 })
  socioId: number;

  @ApiProperty({ example: 2 })
  planId: number;

  @ApiProperty({ example: '2026-12-11', description: 'Primer día cubierto' })
  periodo: string;

  @ApiProperty({ example: '2026-12-17', description: 'Último día cubierto (periodo + duracionDias − 1)' })
  fechaFin: string;

  @ApiProperty({ example: 9000.5, description: 'Precio del plan al crear la cuota' })
  monto: number;

  @ApiProperty({ enum: ESTADOS_CUOTA, description: 'VENCIDA: PENDIENTE cuyo período ya terminó' })
  estado: EstadoCuota;

  @ApiProperty({ type: String, nullable: true, example: null, description: 'Momento del pago (ISO 8601)' })
  fechaPago: string | null;
}
