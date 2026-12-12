import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

/** Tests e2e (`pnpm test:e2e`): la app completa con supertest contra PostgreSQL real. */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Crea <DB_NAME>_test vacía y la migra, una vez por corrida (T2, RNF-7).
    globalSetup: ['./test/global-setup.ts'],
    // Apunta cada archivo a la base de tests.
    setupFiles: ['./test/setup-e2e.ts'],
    // Los e2e comparten la base de tests: de a un archivo por vez.
    fileParallelism: false,
  },
});
