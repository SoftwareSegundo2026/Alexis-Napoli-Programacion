import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../common/validation/normalize-email.js';

/**
 * Cuerpo de `POST /api/auth/login` (RF-4). La contraseña no se valida por
 * largo: una incorrecta responde 401 (RF-5), no 400.
 */
export class LoginDto {
  @ApiProperty({ example: 'admin@gym.com' })
  @NormalizeEmail()
  @IsEmail({}, { message: 'El campo email debe ser un email válido' })
  @MaxLength(254, { message: 'El campo email puede tener hasta 254 caracteres' })
  email: string;

  @ApiProperty({ example: 'clave-segura-123' })
  @IsString({ message: 'El campo password debe ser un texto' })
  @IsNotEmpty({ message: 'El campo password es obligatorio' })
  @MaxLength(72, { message: 'El campo password puede tener hasta 72 caracteres' })
  password: string;
}
