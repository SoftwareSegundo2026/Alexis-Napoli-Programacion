import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;

/**
 * `page` y `limit` de los listados (RF-13). Llegan como texto en la query:
 * `@Type(() => Number)` los convierte antes de validar, así `abc` o `1.5`
 * responden 400 nombrando el campo. Sin valor se usan 1 y 10.
 */
export class PaginationQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: DEFAULT_PAGE })
  @Type(() => Number)
  @IsInt({ message: 'El campo page debe ser un número entero mayor o igual a 1' })
  @Min(1, { message: 'El campo page debe ser un número entero mayor o igual a 1' })
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT })
  @Type(() => Number)
  @IsInt({ message: `El campo limit debe ser un número entero entre 1 y ${MAX_LIMIT}` })
  @Min(1, { message: `El campo limit debe ser un número entero entre 1 y ${MAX_LIMIT}` })
  @Max(MAX_LIMIT, { message: `El campo limit debe ser un número entero entre 1 y ${MAX_LIMIT}` })
  limit: number = DEFAULT_LIMIT;
}
