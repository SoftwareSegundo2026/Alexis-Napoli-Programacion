import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto.js';
import { ESTADOS_SOCIO, type EstadoSocio } from '../entities/socio.entity.js';

export const ORDENAR_SOCIOS_POR = ['nombre', 'email', 'id'] as const;
export type OrdenarSociosPor = (typeof ORDENAR_SOCIOS_POR)[number];

export const ORDENES = ['asc', 'desc'] as const;
export type Orden = (typeof ORDENES)[number];

/** Query de `GET /api/socios` (RF-10 a RF-13). Sin orden: por `id` ascendente. */
export class SociosQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Texto a buscar en el nombre o el email (sin distinguir mayúsculas)' })
  @IsOptional()
  @IsString({ message: 'El campo buscar debe ser un texto' })
  buscar?: string;

  @ApiPropertyOptional({ enum: ESTADOS_SOCIO })
  @IsOptional()
  @IsIn(ESTADOS_SOCIO, { message: `El campo estado debe ser uno de: ${ESTADOS_SOCIO.join(', ')}` })
  estado?: EstadoSocio;

  @ApiPropertyOptional({ enum: ORDENAR_SOCIOS_POR, default: 'id' })
  @IsIn(ORDENAR_SOCIOS_POR, {
    message: `El campo ordenarPor debe ser uno de: ${ORDENAR_SOCIOS_POR.join(', ')}`,
  })
  ordenarPor: OrdenarSociosPor = 'id';

  @ApiPropertyOptional({ enum: ORDENES, default: 'asc' })
  @IsIn(ORDENES, { message: 'El campo orden debe ser asc o desc' })
  orden: Orden = 'asc';
}
