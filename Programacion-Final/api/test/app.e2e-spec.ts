import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

/** T1: la app arranca con la misma configuración que `main.ts`. */
describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    // Si el arranque falló (p. ej. falta el .env), no hay app que cerrar.
    await app?.close();
  });

  it('GET /api/docs responde 200 con la documentación interactiva (RF-52)', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs');

    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger');
  });

  it('GET /api/docs-json publica el documento OpenAPI con el esquema Bearer', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      openapi: expect.any(String),
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    });
  });

  it('una ruta inexistente responde 404 con el formato de error { statusCode, message, error }', async () => {
    const response = await request(app.getHttpServer()).get('/api/no-existe');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      statusCode: 404,
      message: expect.any(String),
      error: 'Not Found',
    });
  });
});
