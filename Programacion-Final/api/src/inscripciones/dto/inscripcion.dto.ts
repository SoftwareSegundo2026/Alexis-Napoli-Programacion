import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { MAX_ID } from '../../common/pipes/id.pipe.js';
import { ESTADOS_INSCRIPCION, type EstadoInscripcion } from '../entities/inscripcion.entity.js';

const idInvalido = (campo: string): string => `El campo ${campo} debe ser un número entero mayor o igual a 1`;

/** Cuerpo de `POST /api/inscripciones` (RF-37, RF-56). */
export class CreateInscripcionDto {
  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt({ message: idInvalido('claseId') })
  @Min(1, { message: idInvalido('claseId') })
  @Max(MAX_ID, { message: idInvalido('claseId') })
  claseId: number;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt({ message: idInvalido('socioId') })
  @Min(1, { message: idInvalido('socioId') })
  @Max(MAX_ID, { message: idInvalido('socioId') })
  socioId: number;
}

/** Inscripción tal como la devuelve la API (RF-37, RF-45, RF-55). */
export class InscripcionResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 1 })
  claseId: number;

  @ApiProperty({ example: 1 })
  socioId: number;

  @ApiProperty({ example: '2026-12-11T15:00:00.000Z', description: 'Momento de la inscripción (ISO 8601)' })
  fecha: string;

  @ApiProperty({ enum: ESTADOS_INSCRIPCION })
  estado: EstadoInscripcion;
}
