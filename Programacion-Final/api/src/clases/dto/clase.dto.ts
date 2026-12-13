import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, Matches, Max, Min } from 'class-validator';
import { MAX_ID } from '../../common/pipes/id.pipe.js';
import { IsShortText } from '../../common/validation/short-text.js';
import { DIAS_SEMANA, type DiaSemana } from '../entities/clase.entity.js';

export const MAX_CUPO = 500;

const INSTRUCTOR_INVALIDO = 'El campo instructorId debe ser un número entero mayor o igual a 1';
const CUPO_INVALIDO = `El campo cupo debe ser un número entero entre 1 y ${MAX_CUPO}`;

/** `HH:MM` de 00:00 a 23:59, con dos dígitos en la hora. */
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Cuerpo de `POST /api/clases` y `PUT /api/clases/:id` (RF-28, RF-29, RF-56). */
export class ClaseBodyDto {
  @ApiProperty({ example: 'Yoga', minLength: 1, maxLength: 100 })
  @IsShortText('nombre')
  nombre: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt({ message: INSTRUCTOR_INVALIDO })
  @Min(1, { message: INSTRUCTOR_INVALIDO })
  @Max(MAX_ID, { message: INSTRUCTOR_INVALIDO })
  instructorId: number;

  @ApiProperty({ enum: DIAS_SEMANA, example: 'LUNES' })
  @IsIn(DIAS_SEMANA, { message: `El campo diaSemana debe ser uno de: ${DIAS_SEMANA.join(', ')}` })
  diaSemana: DiaSemana;

  @ApiProperty({ example: '18:30', description: 'HH:MM, de 00:00 a 23:59' })
  @Matches(HORA, { message: 'El campo hora debe tener el formato HH:MM (de 00:00 a 23:59)' })
  hora: string;

  @ApiProperty({ example: 20, minimum: 1, maximum: MAX_CUPO })
  @IsInt({ message: CUPO_INVALIDO })
  @Min(1, { message: CUPO_INVALIDO })
  @Max(MAX_CUPO, { message: CUPO_INVALIDO })
  cupo: number;
}

/** Clase tal como la devuelve la API, con su cupo calculado (RF-25, RF-27). */
export class ClaseResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Yoga' })
  nombre: string;

  @ApiProperty({ example: 1 })
  instructorId: number;

  @ApiProperty({ enum: DIAS_SEMANA, example: 'LUNES' })
  diaSemana: DiaSemana;

  @ApiProperty({ example: '18:30' })
  hora: string;

  @ApiProperty({ example: 20, description: 'Cupo máximo de la clase' })
  cupo: number;

  @ApiProperty({ example: 12, description: 'Inscripciones ACTIVA' })
  inscriptos: number;

  @ApiProperty({ example: 8, description: 'cupo − inscriptos' })
  cupoDisponible: number;
}
