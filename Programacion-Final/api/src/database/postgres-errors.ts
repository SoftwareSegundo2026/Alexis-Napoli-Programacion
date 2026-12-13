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
  return hasPostgresCode(error, UNIQUE_VIOLATION);
}

/** Código de PostgreSQL para "violación de clave foránea". */
export const FOREIGN_KEY_VIOLATION = '23503';

/**
 * `true` si la base rechazó un borrado porque otra fila todavía apunta a la
 * borrada (p. ej. una cuota creada entre la verificación y el `DELETE` del
 * plan). El service responde `409`, igual que si la verificación la hubiera
 * encontrado.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  return hasPostgresCode(error, FOREIGN_KEY_VIOLATION);
}

function hasPostgresCode(error: unknown, code: string): boolean {
  return (
    error instanceof QueryFailedError &&
    'code' in error.driverError &&
    error.driverError.code === code
  );
}
