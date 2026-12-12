import { loadEnvFile } from '../config/load-env-file.js';
import { validateEnv } from '../config/env.validation.js';
import { ensureDatabase, runMigrations } from './database-admin.js';

/**
 * `pnpm db:migrate`: crea la base `DB_NAME` si no existe y le aplica las
 * migraciones pendientes (RNF-7). Correrlo dos veces no cambia nada.
 */
async function migrate(): Promise<void> {
  loadEnvFile();
  const env = validateEnv(process.env);
  await ensureDatabase(env, env.DB_NAME);
  const applied = await runMigrations(env, env.DB_NAME);
  console.log(
    applied.length === 0
      ? `Base "${env.DB_NAME}": sin migraciones pendientes.`
      : `Base "${env.DB_NAME}": migraciones aplicadas: ${applied.join(', ')}.`,
  );
}

try {
  await migrate();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
