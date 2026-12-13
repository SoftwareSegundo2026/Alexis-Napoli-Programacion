import { ApiProperty } from '@nestjs/swagger';
import type { Paginated } from '../../common/pagination/paginated.js';
import { ESTADOS_SOCIO, type EstadoSocio } from '../entities/socio.entity.js';

/** Socio tal como lo devuelve la API (sin la fecha de baja: la API solo muestra socios en el padrón). */
export class SocioResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Ana Pérez' })
  nombre: string;

  @ApiProperty({ example: 'ana@gym.com' })
  email: string;

  @ApiProperty({ enum: ESTADOS_SOCIO, example: 'ACTIVO' })
  estado: EstadoSocio;
}

/** Página de socios (RF-10). */
export class SociosPageDto implements Paginated<SocioResponseDto> {
  @ApiProperty({ type: [SocioResponseDto] })
  data: SocioResponseDto[];

  @ApiProperty({ example: 25, description: 'Socios que cumplen los filtros, sin paginar' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;
}
