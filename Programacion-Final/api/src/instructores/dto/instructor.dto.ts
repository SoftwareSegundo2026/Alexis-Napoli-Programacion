import { ApiProperty } from '@nestjs/swagger';
import { IsShortText } from '../../common/validation/short-text.js';

/** Cuerpo de `POST /api/instructores` y `PUT /api/instructores/:id` (RF-23, RF-56). */
export class InstructorBodyDto {
  @ApiProperty({ example: 'Laura Gómez', minLength: 1, maxLength: 100 })
  @IsShortText('nombre')
  nombre: string;

  @ApiProperty({ example: 'Yoga', minLength: 1, maxLength: 100 })
  @IsShortText('especialidad')
  especialidad: string;
}

/** Instructor tal como lo devuelve la API (RF-23). */
export class InstructorResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Laura Gómez' })
  nombre: string;

  @ApiProperty({ example: 'Yoga' })
  especialidad: string;
}
