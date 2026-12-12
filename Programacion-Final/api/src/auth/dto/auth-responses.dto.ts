import { ApiProperty } from '@nestjs/swagger';
import { ROLES, type Rol } from '../entities/usuario.entity.js';

/** Usuario creado por el registro (RF-1). Nunca incluye la contraseña ni su hash (RF-6). */
export class UsuarioResponseDto {
  @ApiProperty({ example: 4 })
  id: number;

  @ApiProperty({ example: 'ana@gym.com' })
  email: string;

  @ApiProperty({ enum: ROLES, example: 'CLIENTE' })
  rol: Rol;

  @ApiProperty({ example: 2 })
  socioId: number;
}

/** Respuesta del login (RF-4). */
export class TokenResponseDto {
  @ApiProperty({ description: 'JWT para enviar como "Authorization: Bearer <token>"' })
  accessToken: string;
}
