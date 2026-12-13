import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import type { Paginated } from '../../common/pagination/paginated.js';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto.js';
import { MAX_ID } from '../../common/pipes/id.pipe.js';
import { ESTADOS_INSCRIPCION, type EstadoInscripcion } from '../entities/inscripcion.entity.js';
import { InscripcionResponseDto } from './inscripcion.dto.js';

const idInvalido = (campo: string): string => `El campo ${campo} debe ser un número entero mayor o igual a 1`;

/** Query de `GET /api/inscripciones` (RF-48 a RF-50, RF-59). */
export class InscripcionesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: idInvalido('claseId') })
  @Min(1, { message: idInvalido('claseId') })
  @Max(MAX_ID, { message: idInvalido('claseId') })
  claseId?: number;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Un CLIENTE solo puede pedir el suyo (otro → 403). Incluye socios dados de baja (historial)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: idInvalido('socioId') })
  @Min(1, { message: idInvalido('socioId') })
  @Max(MAX_ID, { message: idInvalido('socioId') })
  socioId?: number;

  @ApiPropertyOptional({ enum: ESTADOS_INSCRIPCION })
  @IsOptional()
  @IsIn(ESTADOS_INSCRIPCION, { message: `El campo estado debe ser uno de: ${ESTADOS_INSCRIPCION.join(', ')}` })
  estado?: EstadoInscripcion;
}

/** Página de inscripciones (RF-48). */
export class InscripcionesPageDto implements Paginated<InscripcionResponseDto> {
  @ApiProperty({ type: [InscripcionResponseDto] })
  data: InscripcionResponseDto[];

  @ApiProperty({ example: 25, description: 'Inscripciones que cumplen los filtros, sin paginar' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;
}
