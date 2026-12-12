import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import type { Paginated } from '../../common/pagination/paginated.js';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto.js';
import { MAX_ID } from '../../common/pipes/id.pipe.js';
import { ESTADOS_CUOTA, type EstadoCuota } from '../cuota-estado.js';
import { CuotaResponseDto } from './cuota.dto.js';

const SOCIO_INVALIDO = 'El campo socioId debe ser un número entero mayor o igual a 1';

/** Query de `GET /api/cuotas` (RF-33, RF-59). */
export class CuotasQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ minimum: 1, description: 'Incluye las cuotas de socios dados de baja (historial)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: SOCIO_INVALIDO })
  @Min(1, { message: SOCIO_INVALIDO })
  @Max(MAX_ID, { message: SOCIO_INVALIDO })
  socioId?: number;

  @ApiPropertyOptional({ enum: ESTADOS_CUOTA })
  @IsOptional()
  @IsIn(ESTADOS_CUOTA, { message: `El campo estado debe ser uno de: ${ESTADOS_CUOTA.join(', ')}` })
  estado?: EstadoCuota;
}

/** Página de cuotas (RF-33). */
export class CuotasPageDto implements Paginated<CuotaResponseDto> {
  @ApiProperty({ type: [CuotaResponseDto] })
  data: CuotaResponseDto[];

  @ApiProperty({ example: 12, description: 'Cuotas que cumplen los filtros, sin paginar' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;
}
