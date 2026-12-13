import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../common/validation/normalize-email.js';
import { ESTADOS_SOCIO, type EstadoSocio } from '../entities/socio.entity.js';

const ESTADO_INVALIDO = `El campo estado debe ser uno de: ${ESTADOS_SOCIO.join(', ')}`;

/** Campos comunes del alta y la edición (RF-56, RF-57). */
class SocioDatosDto {
  @ApiProperty({ example: 'Ana Pérez', minLength: 1, maxLength: 100 })
  @IsString({ message: 'El campo nombre debe ser un texto' })
  @Length(1, 100, { message: 'El campo nombre debe tener entre 1 y 100 caracteres' })
  @Matches(/\S/, { message: 'El campo nombre no puede estar vacío ni tener solo espacios' })
  nombre: string;

  @ApiProperty({ example: 'ana@gym.com', maxLength: 254, description: 'Se guarda en minúsculas' })
  @NormalizeEmail()
  @IsEmail({}, { message: 'El campo email debe ser un email válido' })
  @MaxLength(254, { message: 'El campo email puede tener hasta 254 caracteres' })
  email: string;
}

/** Cuerpo de `POST /api/socios` (RF-14): `estado` es opcional (`ACTIVO` por defecto). */
export class CreateSocioDto extends SocioDatosDto {
  @ApiPropertyOptional({ enum: ESTADOS_SOCIO, default: 'ACTIVO' })
  @IsOptional()
  @IsIn(ESTADOS_SOCIO, { message: ESTADO_INVALIDO })
  estado?: EstadoSocio;
}

/** Cuerpo de `PUT /api/socios/:id` (RF-16): reemplaza los tres campos, todos obligatorios. */
export class UpdateSocioDto extends SocioDatosDto {
  @ApiProperty({ enum: ESTADOS_SOCIO })
  @IsIn(ESTADOS_SOCIO, { message: ESTADO_INVALIDO })
  estado: EstadoSocio;
}
