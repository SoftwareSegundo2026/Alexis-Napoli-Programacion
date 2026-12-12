import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/internal';
import { Test } from '@nestjs/testing';
import type { AuthenticatedRequest, AuthenticatedUser } from '../authenticated-request.js';
import { AuthService } from '../auth.service.js';
import { Public } from '../decorators/public.decorator.js';
import { Roles } from '../decorators/roles.decorator.js';
import { AuthenticationGuard } from './authentication.guard.js';
import { RolesGuard } from './roles.guard.js';

/**
 * Controller de prueba: solo sirve para leer los decoradores de cada método.
 * `this: void` declara que los métodos no usan `this`, así se pueden pasar
 * como referencia al contexto sin riesgo (regla `unbound-method`).
 */
class SampleController {
  @Public()
  open(this: void): void {}

  closed(this: void): void {}

  @Roles('ADMIN')
  adminOnly(this: void): void {}
}

@Public()
class PublicController {
  anything(this: void): void {}
}

/** Contexto real de Nest (sin casts) para el método pedido. */
function contextFor(
  controller: typeof SampleController | typeof PublicController,
  handler: () => void,
  request: Partial<AuthenticatedRequest>,
): ExecutionContextHost {
  return new ExecutionContextHost([request], controller, handler);
}

const ADMIN: AuthenticatedUser = { id: 1, rol: 'ADMIN', socioId: null };
const CLIENTE: AuthenticatedUser = { id: 2, rol: 'CLIENTE', socioId: 7 };

describe('AuthenticationGuard (RF-7)', () => {
  const auth = { authenticate: vi.fn() };
  let guard: AuthenticationGuard;

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [AuthenticationGuard, { provide: AuthService, useValue: auth }],
    }).compile();
    guard = moduleRef.get(AuthenticationGuard);
  });

  it('una ruta @Public pasa sin mirar el token, aunque sea basura', async () => {
    const request = { headers: { authorization: 'Bearer basura' } };

    await expect(
      guard.canActivate(contextFor(SampleController, SampleController.prototype.open, request)),
    ).resolves.toBe(true);
    expect(auth.authenticate).not.toHaveBeenCalled();
  });

  it('@Public en la clase vale para todos sus métodos', async () => {
    await expect(
      guard.canActivate(
        contextFor(PublicController, PublicController.prototype.anything, { headers: {} }),
      ),
    ).resolves.toBe(true);
    expect(auth.authenticate).not.toHaveBeenCalled();
  });

  it('una ruta SIN decorar exige token: protegida por defecto (caso 22)', async () => {
    auth.authenticate.mockRejectedValue(new UnauthorizedException('x'));

    await expect(
      guard.canActivate(
        contextFor(SampleController, SampleController.prototype.closed, { headers: {} }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('con un token válido deja el usuario en el pedido', async () => {
    auth.authenticate.mockResolvedValue(CLIENTE);
    const request: Partial<AuthenticatedRequest> = { headers: { authorization: 'Bearer t' } };

    await expect(
      guard.canActivate(contextFor(SampleController, SampleController.prototype.closed, request)),
    ).resolves.toBe(true);
    expect(auth.authenticate).toHaveBeenCalledWith('Bearer t');
    expect(request.user).toBe(CLIENTE);
  });
});

describe('RolesGuard (RF-8, RF-9)', () => {
  let guard: RolesGuard;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ providers: [RolesGuard] }).compile();
    guard = moduleRef.get(RolesGuard);
  });

  it('una ruta sin @Roles la puede usar cualquier autenticado (RF-9)', () => {
    expect(
      guard.canActivate(
        contextFor(SampleController, SampleController.prototype.closed, { user: CLIENTE }),
      ),
    ).toBe(true);
  });

  it('@Roles("ADMIN") con un ADMIN → pasa', () => {
    expect(
      guard.canActivate(
        contextFor(SampleController, SampleController.prototype.adminOnly, { user: ADMIN }),
      ),
    ).toBe(true);
  });

  it('@Roles("ADMIN") con un CLIENTE → 403 (RF-8, caso 23)', () => {
    expect(() =>
      guard.canActivate(
        contextFor(SampleController, SampleController.prototype.adminOnly, { user: CLIENTE }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('@Roles sin usuario autenticado → 401 (nunca se deja pasar)', () => {
    expect(() =>
      guard.canActivate(contextFor(SampleController, SampleController.prototype.adminOnly, {})),
    ).toThrow(UnauthorizedException);
  });
});
