import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { ADMIN_EMAIL, insertAdmin, insertSocio, tokenFor } from './helpers/auth.js';
import { withFixedClock } from './helpers/clock.js';
import { cleanDatabase } from './helpers/database.js';
import { insertClase, insertCuota, insertInscripcion, insertPlan, pagarCuota } from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

const AHORA = new Date('2026-12-11T15:00:00.000Z');

/**
 * Pedidos simultáneos (RNF-2). Se disparan todos juntos con `Promise.all`,
 * sin `sleep`, y se cuentan las respuestas y las filas. La mutación de sacar
 * el `FOR UPDATE` de la clase tiene que hacer fallar el de "3 de 10".
 */
describe('Inscripciones (e2e) — concurrencia (RNF-2)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;
  let planId: number;

  beforeAll(async () => {
    app = await createTestApp({ customize: withFixedClock(AHORA) });
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    admin = await tokenFor(app, ADMIN_EMAIL);
    planId = await insertPlan(dataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = (): Record<string, string> => ({ Authorization: `Bearer ${admin}` });

  /** `cantidad` socios ACTIVO con una cuota PAGA que cubre hoy. */
  async function sociosAlDia(cantidad: number): Promise<number[]> {
    const ids: number[] = [];
    for (let i = 0; i < cantidad; i++) {
      const socioId = await insertSocio(dataSource, `socio${i}@gym.com`);
      await pagarCuota(dataSource, await insertCuota(dataSource, socioId, planId, '2026-12-01'));
      ids.push(socioId);
    }
    return ids;
  }

  async function inscribir(socioId: number, claseId: number): Promise<number> {
    const response = await request(app.getHttpServer())
      .post('/api/inscripciones')
      .set(auth())
      .send({ socioId, claseId });
    return response.status;
  }

  async function activas(where: string, param: number): Promise<number> {
    const rows: { n: string }[] = await dataSource.query(
      `SELECT COUNT(*) AS n FROM inscripcion WHERE estado = 'ACTIVA' AND ${where} = $1`,
      [param],
    );
    return Number(rows[0].n);
  }

  /** Cuenta cuántas veces aparece cada código de respuesta. */
  function contar(statuses: number[]): Record<number, number> {
    const conteo: Record<number, number> = {};
    for (const status of statuses) {
      conteo[status] = (conteo[status] ?? 0) + 1;
    }
    return conteo;
  }

  it('10 socios distintos a una clase con cupo 3 → exactamente 3 × 201, 7 × 409 y cupo disponible 0 (caso 12)', async () => {
    const socios = await sociosAlDia(10);
    const claseId = await insertClase(dataSource, 3);

    const statuses = await Promise.all(socios.map((socioId) => inscribir(socioId, claseId)));

    expect(contar(statuses)).toEqual({ 201: 3, 409: 7 });
    await expect(activas('clase_id', claseId)).resolves.toBe(3);
    const response = await request(app.getHttpServer()).get(`/api/clases/${claseId}`).set(auth()).expect(200);
    expect(response.body).toMatchObject({ cupoDisponible: 0 });
  });

  it('5 inscripciones del mismo socio a la misma clase → exactamente 1 × 201 (caso 13)', async () => {
    const [socioId] = await sociosAlDia(1);
    const claseId = await insertClase(dataSource, 10);

    const statuses = await Promise.all(Array.from({ length: 5 }, () => inscribir(socioId, claseId)));

    expect(contar(statuses)).toEqual({ 201: 1, 409: 4 });
    await expect(activas('socio_id', socioId)).resolves.toBe(1);
  });

  it('5 cancelaciones de la misma inscripción → 1 × 200, 4 × 409 y el cupo sube 1 (caso 36)', async () => {
    const [socioId] = await sociosAlDia(1);
    const claseId = await insertClase(dataSource, 3);
    const id = await insertInscripcion(dataSource, socioId, claseId);

    const statuses = await Promise.all(
      Array.from({ length: 5 }, async () => {
        const response = await request(app.getHttpServer()).delete(`/api/inscripciones/${id}`).set(auth());
        return response.status;
      }),
    );

    expect(contar(statuses)).toEqual({ 200: 1, 409: 4 });
    const response = await request(app.getHttpServer()).get(`/api/clases/${claseId}`).set(auth()).expect(200);
    expect(response.body).toMatchObject({ cupoDisponible: 3 });
  });

  it('baja de socio e inscripción suya a la vez → el socio queda sin inscripciones ACTIVA (caso 37)', async () => {
    const socios = await sociosAlDia(5);
    const claseId = await insertClase(dataSource, 10);

    // Varias parejas a la vez, para que alguna se cruce de verdad.
    const statuses = await Promise.all(
      socios.flatMap((socioId) => [
        inscribir(socioId, claseId),
        request(app.getHttpServer())
          .delete(`/api/socios/${socioId}`)
          .set(auth())
          .then((response) => response.status),
      ]),
    );

    expect(statuses.every((status) => [201, 204, 404].includes(status))).toBe(true);
    await expect(activas('clase_id', claseId)).resolves.toBe(0);
  });

  it('bajar el cupo mientras llegan inscripciones → nunca más ACTIVA que el cupo final (caso 38)', async () => {
    const socios = await sociosAlDia(5);
    const claseId = await insertClase(dataSource, 5);
    const clases: { instructor_id: number }[] = await dataSource.query(
      `SELECT instructor_id FROM clase WHERE id = $1`,
      [claseId],
    );
    const body = { nombre: 'Funcional', instructorId: clases[0].instructor_id, diaSemana: 'LUNES', hora: '18:00', cupo: 2 };

    const statuses = await Promise.all([
      ...socios.map((socioId) => inscribir(socioId, claseId)),
      request(app.getHttpServer())
        .put(`/api/clases/${claseId}`)
        .set(auth())
        .send(body)
        .then((response) => response.status),
    ]);

    expect(statuses.every((status) => [200, 201, 409].includes(status))).toBe(true);
    const final: { cupo: number }[] = await dataSource.query(`SELECT cupo FROM clase WHERE id = $1`, [claseId]);
    await expect(activas('clase_id', claseId)).resolves.toBeLessThanOrEqual(final[0].cupo);
  });
});
