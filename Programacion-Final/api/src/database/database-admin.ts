import { DataSource } from 'typeorm';
import { dataSourceOptions, type DatabaseEnv } from './data-source.js';

/** Base de mantenimiento que PostgreSQL trae siempre: desde ahí se crean las demás. */
const MAINTENANCE_DATABASE = 'postgres';

/** Escapa un nombre de base para ponerlo dentro del SQL (`CREATE DATABASE` no acepta `$1`). */
export function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

/** Base propia de los tests e2e: nunca se toca la de desarrollo. */
export function testDatabaseName(databaseName: string): string {
  return `${databaseName}_test`;
}

/** Ejecuta `work` conectado a la base de mantenimiento y cierra la conexión. */
async function withMaintenanceConnection(
  env: DatabaseEnv,
  work: (connection: DataSource) => Promise<void>,
): Promise<void> {
  const connection = new DataSource({
    ...dataSourceOptions(env, MAINTENANCE_DATABASE),
    entities: [],
    migrations: [],
  });
  await connection.initialize();
  try {
    await work(connection);
  } finally {
    await connection.destroy();
  }
}

/** Crea la base si no existe (`pnpm db:migrate` en una máquina nueva). */
export async function ensureDatabase(
  env: DatabaseEnv,
  name: string,
): Promise<void> {
  await withMaintenanceConnection(env, async (connection) => {
    const rows: unknown[] = await connection.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (rows.length === 0) {
      await connection.query(`CREATE DATABASE ${quoteIdentifier(name)}`);
    }
  });
}

/**
 * Borra la base (si existe) y la crea vacía. Solo para la base de tests:
 * así cada corrida de e2e prueba las migraciones desde cero (RNF-7).
 * `WITH (FORCE)` corta conexiones que hayan quedado abiertas.
 */
export async function recreateDatabase(
  env: DatabaseEnv,
  name: string,
): Promise<void> {
  await withMaintenanceConnection(env, async (connection) => {
    await connection.query(
      `DROP DATABASE IF EXISTS ${quoteIdentifier(name)} WITH (FORCE)`,
    );
    await connection.query(`CREATE DATABASE ${quoteIdentifier(name)}`);
  });
}

/** Aplica las migraciones pendientes y devuelve sus nombres. */
export async function runMigrations(
  env: DatabaseEnv,
  name: string,
): Promise<string[]> {
  const connection = new DataSource(dataSourceOptions(env, name));
  await connection.initialize();
  try {
    const applied = await connection.runMigrations({ transaction: 'each' });
    return applied.map((migration) => migration.name);
  } finally {
    await connection.destroy();
  }
}
