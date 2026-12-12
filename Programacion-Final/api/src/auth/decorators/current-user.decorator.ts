import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest, AuthenticatedUser } from '../authenticated-request.js';
import { INVALID_TOKEN } from '../auth.service.js';

/**
 * Inyecta en el controller al usuario que dejó el guard de sesión (lo usan,
 * por ejemplo, las inscripciones del `CLIENTE`). Sin usuario → 401.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user === undefined) {
      throw new UnauthorizedException(INVALID_TOKEN);
    }
    return user;
  },
);
