import type { DataSourceOptions } from 'typeorm';
import { Usuario } from '../auth/entities/usuario.entity.js';
import { Clase } from '../clases/entities/clase.entity.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { Cuota } from '../cuotas/entities/cuota.entity.js';
import { Inscripcion } from '../inscripciones/entities/inscripcion.entity.js';
import { Instructor } from '../instructores/entities/instructor.entity.js';
import { Plan } from '../planes/entities/plan.entity.js';
import { Socio } from '../socios/entities/socio.entity.js';
import { Inicial1796947200000 } from './migrations/1796947200000-inicial.js';

/** Las 7 entidades del modelo. */
export const ENTITIES = [Socio, Plan, Cuota, Instructor, Clase, Inscripcion, Usuario];

/** Migraciones en orden. Se listan las clases (no un patrón de archivos): funciona igual en `src/` y en `dist/`. */
export const MIGRATIONS = [Inicial1796947200000];

/** Las variables de entorno que necesita la conexión. */
export type DatabaseEnv = Pick<
  EnvironmentVariables,
  'DB_HOST' | 'DB_PORT' | 'DB_USER' | 'DB_PASSWORD' | 'DB_NAME'
>;

/**
 * Conexión a PostgreSQL, la misma para la app, `pnpm db:migrate` y los tests.
 * Nunca `synchronize`: la estructura sale solo de las migraciones (RNF-7).
 *
 * @param database base a usar; por defecto `DB_NAME` (los tests pasan la suya).
 */
export function dataSourceOptions(
  env: DatabaseEnv,
  database: string = env.DB_NAME,
): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database,
    entities: ENTITIES,
    migrations: MIGRATIONS,
    synchronize: false,
    migrationsRun: false,
  };
}
