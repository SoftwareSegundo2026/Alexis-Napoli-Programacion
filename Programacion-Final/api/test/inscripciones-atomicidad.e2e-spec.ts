import { Injectable, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource, type EntityManager } from 'typeorm';
import { Inscripcion } from '../src/inscripciones/entities/inscripcion.entity.js';
import {
  type InscripcionNueva,
  InscripcionesRepository,
} from '../src/inscripciones/inscripciones.repository.js';
import { ADMIN_EMAIL, insertAdmin, insertSocio, tokenFor } from './helpers/auth.js';
import { withFixedClock } from './helpers/clock.js';
import { cleanDatabase } from './helpers/database.js';
import {
  estadosInscripciones,
  insertClase,
  insertCuota,
  insertInscripcion,
  insertPlan,
  pagarCuota,
} from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

const AHORA = new Date('2026-12-11T15:00:00.000Z');

/**
 * Repositorio que escribe y DESPUÉS falla: simula un error inesperado en medio
 * de la inscripción o de la cancelación (RNF-1, caso 11).
 */
@Injectable()
class FailingInscripcionesRepository extends InscripcionesRepository {
  override async insert(tx: EntityManager, datos: InscripcionNueva): Promise<Inscripcion> {
    await super.insert(tx, datos);
    throw new Error('falla provocada a propósito');
  }

  override async markCancelada(tx: EntityManager, id: number): Promise<void> {
    await super.markCancelada(tx, id);
    throw new Error('falla provocada a propósito');
  }
}

describe('Inscripciones (e2e) — atomicidad (RNF-1, RF-44)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;
  let socioId: number;
  let claseId: number;

  beforeAll(async () => {
    app = await createTestApp({
      customize: (builder) =>
        withFixedClock(AHORA)(builder)
          .overrideProvider(InscripcionesRepository)
          .useClass(FailingInscripcionesRepository),
    });
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    admin = await tokenFor(app, ADMIN_EMAIL);
    socioId = await insertSocio(dataSource, 'ana@gym.com');
    const planId = await insertPlan(dataSource);
    await pagarCuota(dataSource, await insertCuota(dataSource, socioId, planId, '2026-12-01'));
    claseId = await insertClase(dataSource, 3);
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = (): Record<string, string> => ({ Authorization: `Bearer ${admin}` });

  async function cupoDisponible(): Promise<number> {
    const response = await request(app.getHttpServer()).get(`/api/clases/${claseId}`).set(auth()).expect(200);
    const body: { cupoDisponible: number } = response.body;
    return body.cupoDisponible;
  }

  it('falla después de crear la inscripción → 500, sin inscripción y con el cupo igual (caso 11)', async () => {
    await expect(cupoDisponible()).resolves.toBe(3);

    await request(app.getHttpServer())
      .post('/api/inscripciones')
      .set(auth())
      .send({ socioId, claseId })
      .expect(500);

    await expect(estadosInscripciones(dataSource, socioId)).resolves.toEqual([]);
    await expect(cupoDisponible()).resolves.toBe(3);
  });

  it('falla después de cancelar → 500, la inscripción sigue ACTIVA y el cupo igual', async () => {
    const id = await insertInscripcion(dataSource, socioId, claseId);

    await request(app.getHttpServer()).delete(`/api/inscripciones/${id}`).set(auth()).expect(500);

    await expect(estadosInscripciones(dataSource, socioId)).resolves.toEqual([{ id, estado: 'ACTIVA' }]);
    await expect(cupoDisponible()).resolves.toBe(2);
  });
});
