import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import type { Paginated } from '../../common/pagination/paginated.js';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto.js';
import { MAX_ID } from '../../common/pipes/id.pipe.js';
import { DIAS_SEMANA, type DiaSemana } from '../entities/clase.entity.js';
import { ClaseResponseDto } from './clase.dto.js';

const INSTRUCTOR_INVALIDO = 'El campo instructorId debe ser un número entero mayor o igual a 1';

/**
 * Query de `GET /api/clases` (RF-25, RF-26, RF-59). `conCupo` llega como
 * texto: solo `true` filtra; `false` es lo mismo que no mandarlo.
 */
export class ClasesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: DIAS_SEMANA })
  @IsOptional()
  @IsIn(DIAS_SEMANA, { message: `El campo diaSemana debe ser uno de: ${DIAS_SEMANA.join(', ')}` })
  diaSemana?: DiaSemana;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: INSTRUCTOR_INVALIDO })
  @Min(1, { message: INSTRUCTOR_INVALIDO })
  @Max(MAX_ID, { message: INSTRUCTOR_INVALIDO })
  instructorId?: number;

  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'true: solo las clases con cupo disponible' })
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'El campo conCupo debe ser true o false' })
  conCupo?: 'true' | 'false';
}

/** Página de clases (RF-25). */
export class ClasesPageDto implements Paginated<ClaseResponseDto> {
  @ApiProperty({ type: [ClaseResponseDto] })
  data: ClaseResponseDto[];

  @ApiProperty({ example: 8, description: 'Clases que cumplen los filtros, sin paginar' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;
}
