import { inject } from 'vitest';

/**
 * Corre antes de cada archivo e2e, antes de que importe `AppModule`: apunta
 * la app a la base de tests. Las variables del proceso tienen prioridad sobre
 * el `.env`, así que `ConfigModule` usa esta y no la de desarrollo.
 */
process.env.DB_NAME = inject('testDatabase');
