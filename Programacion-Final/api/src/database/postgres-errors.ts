import { QueryFailedError } from 'typeorm';

/** Código de PostgreSQL para "violación de restricción única". */
export const UNIQUE_VIOLATION = '23505';

/**
 * `true` si la base rechazó una escritura por un índice único. Es la red de
 * seguridad de la concurrencia (plan, decisión 4): si dos pedidos llegaran a
 * pasar las verificaciones a la vez, la base rechaza el segundo y el service
 * responde `409` en vez de `500`.
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    'code' in error.driverError &&
    error.driverError.code === UNIQUE_VIOLATION
  );
}
