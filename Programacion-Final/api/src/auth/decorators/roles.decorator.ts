import { SetMetadata } from '@nestjs/common';
import type { Rol } from '../entities/usuario.entity.js';

export const ROLES_KEY = 'roles';

/** Roles que exige una ruta (RF-8). Sin este decorador alcanza con estar autenticado (RF-9). */
export const Roles = (...roles: Rol[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
