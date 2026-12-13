import { DataSource } from 'typeorm';
import { Clock } from '../common/clock.js';
import { loadEnvFile } from '../config/load-env-file.js';
import { validateEnv } from '../config/env.validation.js';
import { dataSourceOptions } from './data-source.js';
import { readSeedPasswords, SEED_ADMIN_EMAIL, seed } from './seed.js';

/**
 * `pnpm seed`: BORRA todos los datos de `DB_NAME` y carga los de ejemplo
 * (RF-51). Es para desarrollo y pruebas. Necesita la base migrada
 * (`pnpm db:migrate`). "Hoy" sale del mismo reloj que la app (RNF-8).
 */
async function run(): Promise<void> {
  loadEnvFile();
  const env = validateEnv(process.env);
  const passwords = readSeedPasswords(process.env);
  const dataSource = new DataSource(dataSourceOptions(env));
  await dataSource.initialize();
  try {
    const hoy = new Clock().today();
    await seed(dataSource, hoy, passwords);
    console.log(
      `Base "${env.DB_NAME}": datos de ejemplo cargados (fecha ${hoy}). ` +
        `ADMIN: ${SEED_ADMIN_EMAIL}; CLIENTE: ana.lopez@gym.com.`,
    );
  } finally {
    await dataSource.destroy();
  }
}

try {
  await run();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
