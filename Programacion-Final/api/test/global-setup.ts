import type { TestProject } from 'vitest/node';
import { loadEnvFile } from '../src/config/load-env-file.js';
import { validateEnv } from '../src/config/env.validation.js';
import {
  recreateDatabase,
  runMigrations,
  testDatabaseName,
} from '../src/database/database-admin.js';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Nombre de la base de tests, para `test/setup-e2e.ts`. */
    testDatabase: string;
  }
}

/**
 * Corre UNA vez antes de todos los e2e: crea `<DB_NAME>_test` vacía (la
 * borra si quedó de una corrida anterior) y le aplica las migraciones. Así
 * cada corrida prueba que la base se arma desde cero (RNF-7) y la base de
 * desarrollo nunca se toca.
 */
export default async function setup(project: TestProject): Promise<void> {
  loadEnvFile();
  const env = validateEnv(process.env);
  const testDatabase = testDatabaseName(env.DB_NAME);
  await recreateDatabase(env, testDatabase);
  await runMigrations(env, testDatabase);
  project.provide('testDatabase', testDatabase);
}
