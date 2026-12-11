import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

/** Tests e2e (`pnpm test:e2e`): la app completa con supertest. */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Los e2e comparten la base de tests (desde T2): de a un archivo por vez.
    fileParallelism: false,
  },
});
