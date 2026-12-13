import type { Request } from 'express';
import type { Rol } from './entities/usuario.entity.js';

/** Quién hace el pedido, según el guard de sesión (datos actuales de la base, no del token). */
export interface AuthenticatedUser {
  id: number;
  rol: Rol;
  /** Socio del `CLIENTE`; nulo para el `ADMIN`. */
  socioId: number | null;
}

/** Pedido HTTP después del guard de sesión. */
export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}
