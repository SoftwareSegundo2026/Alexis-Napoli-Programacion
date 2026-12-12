import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../authenticated-request.js';
import { INVALID_TOKEN } from '../auth.service.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { Rol } from '../entities/usuario.entity.js';

/**
 * Guard GLOBAL de roles (RF-8). Corre después del de sesión: si la ruta pide
 * `@Roles(...)` y el rol del usuario no está, 403. Como también corre antes
 * que la validación, un `CLIENTE` con un cuerpo inválido recibe 403 (caso 47).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (required === undefined || required.length === 0) {
      return true;
    }
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user === undefined) {
      throw new UnauthorizedException(INVALID_TOKEN);
    }
    if (!required.includes(user.rol)) {
      throw new ForbiddenException('No tenés permiso para esta operación');
    }
    return true;
  }
}
