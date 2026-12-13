import type { INestApplication, Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export interface TestAppOptions {
  /** Reemplaza providers (p. ej. el reloj o un repositorio que falla a propósito). */
  customize?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
  /** Controllers que existen solo en los tests (p. ej. para probar los guards). */
  controllers?: Type[];
}

/** Levanta la app completa con la misma configuración que `main.ts`. */
export async function createTestApp(
  options: TestAppOptions = {},
): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  const moduleRef = await (options.customize ?? ((b) => b))(builder).compile();
  const app = configureApp(moduleRef.createNestApplication<INestApplication<App>>());
  await app.init();
  return app;
}
