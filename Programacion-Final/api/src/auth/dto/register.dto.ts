import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../common/validation/normalize-email.js';

/** Cuerpo de `POST /api/auth/register` (RF-1, RF-56). */
export class RegisterDto {
  @ApiProperty({ example: 'ana@gym.com', description: 'Email con el que el gimnasio dio de alta al socio' })
  @NormalizeEmail()
  @IsEmail({}, { message: 'El campo email debe ser un email válido' })
  @MaxLength(254, { message: 'El campo email puede tener hasta 254 caracteres' })
  email: string;

  @ApiProperty({ example: 'clave-segura-123', minLength: 8, maxLength: 72 })
  @IsString({ message: 'El campo password debe ser un texto' })
  @Length(8, 72, { message: 'El campo password debe tener entre 8 y 72 caracteres' })
  password: string;
}
