import { existsSync } from 'node:fs';

/**
 * Carga el `.env` en `process.env` para los scripts que corren fuera de Nest
 * (`pnpm db:migrate`, el setup de los e2e). Las variables que ya existen en
 * el proceso (por ejemplo, las del CI) no se pisan. Sin `.env` no hace nada.
 */
export function loadEnvFile(path = '.env'): void {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}
