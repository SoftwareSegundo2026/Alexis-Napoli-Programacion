import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { ADMIN_EMAIL, insertAdmin, insertSocio, register, tokenFor } from './helpers/auth.js';
import { withFixedClock } from './helpers/clock.js';
import { cleanDatabase } from './helpers/database.js';
import { insertPlan } from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

/** "Ahora" en los tests: 11/12/2026 a las 12:00 de Argentina (RNF-8). */
const AHORA = new Date('2026-12-11T15:00:00.000Z');

interface CuotaBody {
  id: number;
  socioId: number;
  planId: number;
  periodo: string;
  fechaFin: string;
  monto: number;
  estado: string;
  fechaPago: string | null;
}

interface PageBody {
  data: CuotaBody[];
  total: number;
  page: number;
  limit: number;
}

describe('Cuotas (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;
  let socioId: number;
  let diario: number;
  let semanal: number;

  beforeAll(async () => {
    app = await createTestApp({ customize: withFixedClock(AHORA) });
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    admin = await tokenFor(app, ADMIN_EMAIL);
    socioId = await insertSocio(dataSource, 'ana@gym.com', 'Ana');
    diario = await insertPlan(dataSource, 'Diario', '1500.00', 1);
    semanal = await insertPlan(dataSource, 'Semanal', '9000.50', 7);
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  async function crear(periodo: string, planId = semanal, socio = socioId): Promise<CuotaBody> {
    const response = await http()
      .post('/api/cuotas')
      .set(auth(admin))
      .send({ socioId: socio, planId, periodo })
      .expect(201);
    const body: CuotaBody = response.body;
    return body;
  }

  async function listar(query: string): Promise<PageBody> {
    const response = await http().get(`/api/cuotas${query}`).set(auth(admin)).expect(200);
    const body: PageBody = response.body;
    return body;
  }

  async function pagar(id: number): Promise<CuotaBody> {
    const response = await http().post(`/api/cuotas/${id}/pago`).set(auth(admin)).expect(200);
    const body: CuotaBody = response.body;
    return body;
  }

  describe('permisos (RF-8)', () => {
    it('sin token → 401; un CLIENTE no consulta ni escribe cuotas → 403 (casos 23, 47)', async () => {
      const cuota = await crear('2026-12-11');
      await register(app, 'ana@gym.com').expect(201);
      const cliente = await tokenFor(app, 'ana@gym.com');

      await http().get('/api/cuotas').expect(401);
      await http().get('/api/cuotas').set(auth(cliente)).expect(403);
      await http().get(`/api/cuotas/${cuota.id}`).set(auth(cliente)).expect(403);
      await http().post('/api/cuotas').set(auth(cliente)).send({ socioId, planId: diario, periodo: '2026-12-20' }).expect(403);
      await http().post('/api/cuotas').set(auth(cliente)).send({}).expect(403);
      await http().post(`/api/cuotas/${cuota.id}/pago`).set(auth(cliente)).expect(403);
    });
  });

  describe('POST /api/cuotas (RF-31, RF-32)', () => {
    it('crea la cuota PENDIENTE con el monto del plan y la fecha de fin (extremos incluidos)', async () => {
      const response = await http()
        .post('/api/cuotas')
        .set(auth(admin))
        .send({ socioId, planId: semanal, periodo: '2026-12-11' })
        .expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        socioId,
        planId: semanal,
        periodo: '2026-12-11',
        fechaFin: '2026-12-17',
        monto: 9000.5,
        estado: 'PENDIENTE',
        fechaPago: null,
      });
    });

    it('un plan Diario cubre solo el día periodo', async () => {
      await expect(crear('2026-12-11', diario)).resolves.toMatchObject({ fechaFin: '2026-12-11', monto: 1500 });
    });

    it('socio SUSPENDIDO → 201 (caso 40)', async () => {
      const suspendido = await insertSocio(dataSource, 'beto@gym.com');
      await dataSource.query(`UPDATE socio SET estado = 'SUSPENDIDO' WHERE id = $1`, [suspendido]);

      await crear('2026-12-11', semanal, suspendido);
    });

    it('socio inexistente, socio dado de baja o plan inexistente → 404', async () => {
      await http().delete(`/api/socios/${socioId}`).set(auth(admin)).expect(204);

      await http().post('/api/cuotas').set(auth(admin)).send({ socioId: 999, planId: diario, periodo: '2026-12-11' }).expect(404);
      await http().post('/api/cuotas').set(auth(admin)).send({ socioId, planId: diario, periodo: '2026-12-11' }).expect(404);
      const otro = await insertSocio(dataSource, 'carla@gym.com');
      await http().post('/api/cuotas').set(auth(admin)).send({ socioId: otro, planId: 999, periodo: '2026-12-11' }).expect(404);
    });

    it('período superpuesto con otra cuota del socio → 409; contiguo u otro socio → 201 (caso 26)', async () => {
      await crear('2026-12-10'); // 10 al 16

      for (const periodo of ['2026-12-16', '2026-12-04', '2026-12-12']) {
        const response = await http()
          .post('/api/cuotas')
          .set(auth(admin))
          .send({ socioId, planId: semanal, periodo })
          .expect(409);
        expect(response.body).toMatchObject({ statusCode: 409 });
      }
      await crear('2026-12-17'); // empieza el día siguiente al fin
      await crear('2026-12-03'); // 3 al 9: termina el día anterior al inicio
      await crear('2026-12-10', semanal, await insertSocio(dataSource, 'beto@gym.com'));
    });

    it('periodo a 365 días de hoy → 201; a 366 → 400 (caso 39)', async () => {
      await crear('2027-12-11', diario);

      const response = await http()
        .post('/api/cuotas')
        .set(auth(admin))
        .send({ socioId, planId: diario, periodo: '2027-12-12' })
        .expect(400);
      expect(response.body).toMatchObject({ message: expect.stringContaining('periodo') });
    });

    it.each([
      [{ periodo: '2026-02-30' }, 'periodo'],
      [{ periodo: '11/12/2026' }, 'periodo'],
      [{ periodo: '2026-12-11T00:00:00Z' }, 'periodo'],
      [{ periodo: 20261211 }, 'periodo'],
      [{ periodo: undefined }, 'periodo'],
      [{ socioId: 0 }, 'socioId'],
      [{ socioId: 'abc' }, 'socioId'],
      [{ planId: 1.5 }, 'planId'],
      [{ monto: 10 }, 'monto'],
    ])('%j → 400 que nombra el campo %s (casos 29, 39)', async (cambio, campo) => {
      const body = { socioId, planId: diario, periodo: '2026-12-11', ...cambio };

      const response = await http().post('/api/cuotas').set(auth(admin)).send(body).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, message: expect.stringContaining(campo) });
    });

    it('editar el plan después no cambia el monto ni la fecha de fin de las cuotas existentes (caso 33)', async () => {
      const cuota = await crear('2026-12-11');

      await http()
        .put(`/api/planes/${semanal}`)
        .set(auth(admin))
        .send({ nombre: 'Semanal', precioMensual: 12000, duracionDias: 14 })
        .expect(200);

      await http().get(`/api/cuotas/${cuota.id}`).set(auth(admin)).expect(200, cuota);
    });
  });

  describe('GET /api/cuotas y /api/cuotas/:id (RF-33, RF-34, RF-54, RF-59)', () => {
    it('una cuota PENDIENTE cuyo período ya terminó se informa VENCIDA (RF-34)', async () => {
      const ayer = await crear('2026-12-10', diario);
      const hoy = await crear('2026-12-11', diario);

      expect([ayer.estado, hoy.estado]).toEqual(['VENCIDA', 'PENDIENTE']);
      await http().get(`/api/cuotas/${ayer.id}`).set(auth(admin)).expect(200, { ...ayer, estado: 'VENCIDA' });
      await http().get(`/api/cuotas/${hoy.id}`).set(auth(admin)).expect(200, { ...hoy, estado: 'PENDIENTE' });
    });

    it('inexistente → 404 (caso 46); id inválido → 400', async () => {
      await http().get('/api/cuotas/999').set(auth(admin)).expect(404);
      await http().get('/api/cuotas/abc').set(auth(admin)).expect(400);
    });

    it('lista paginado por id y filtra por socioId y por estado (PENDIENTE, PAGA, VENCIDA), combinados', async () => {
      const beto = await insertSocio(dataSource, 'beto@gym.com');
      const vencida = await crear('2026-12-01', diario);
      const paga = await crear('2026-12-02', diario);
      await pagar(paga.id);
      const pendiente = await crear('2026-12-11', diario);
      const deBeto = await crear('2026-12-01', diario, beto);

      const todas = await listar('');
      expect(todas).toMatchObject({ total: 4, page: 1, limit: 10 });
      expect(todas.data.map((c) => [c.id, c.estado])).toEqual([
        [vencida.id, 'VENCIDA'],
        [paga.id, 'PAGA'],
        [pendiente.id, 'PENDIENTE'],
        [deBeto.id, 'VENCIDA'],
      ]);

      const deAna = await listar(`?socioId=${socioId}`);
      expect(deAna.data.map((c) => c.id)).toEqual([vencida.id, paga.id, pendiente.id]);

      expect((await listar('?estado=VENCIDA')).data.map((c) => c.id)).toEqual([vencida.id, deBeto.id]);
      expect((await listar('?estado=PENDIENTE')).data.map((c) => c.id)).toEqual([pendiente.id]);
      expect((await listar('?estado=PAGA')).data.map((c) => c.id)).toEqual([paga.id]);
      await expect(listar(`?estado=VENCIDA&socioId=${beto}`)).resolves.toMatchObject({ total: 1, data: [{ id: deBeto.id }] });

      const pagina = await listar('?page=2&limit=3');
      expect(pagina).toMatchObject({ total: 4, page: 2, limit: 3 });
      expect(pagina.data.map((c) => c.id)).toEqual([deBeto.id]);
    });

    it('socioId inexistente o sin cuotas → 200 vacío (caso 45); el ADMIN ve las cuotas de un socio dado de baja (RF-18)', async () => {
      const cuota = await crear('2026-12-11');

      await expect(listar('?socioId=999')).resolves.toEqual({ data: [], total: 0, page: 1, limit: 10 });

      await http().delete(`/api/socios/${socioId}`).set(auth(admin)).expect(204);
      await expect(listar(`?socioId=${socioId}`)).resolves.toMatchObject({ total: 1, data: [cuota] });
    });

    it.each(['estado=PAGADA', 'estado=paga', 'socioId=abc', 'socioId=0', 'limit=0'])('?%s → 400 (caso 44)', async (query) => {
      const response = await http().get(`/api/cuotas?${query}`).set(auth(admin)).expect(400);

      expect(response.body).toMatchObject({ message: expect.stringContaining(query.split('=')[0]) });
    });
  });

  describe('POST /api/cuotas/:id/pago (RF-35, RF-36)', () => {
    it('marca PAGA con la fecha del pago y responde 200', async () => {
      const cuota = await crear('2026-12-11');

      const pagada = await pagar(cuota.id);

      expect(pagada).toEqual({ ...cuota, estado: 'PAGA', fechaPago: AHORA.toISOString() });
      await http().get(`/api/cuotas/${cuota.id}`).set(auth(admin)).expect(200, pagada);
    });

    it('una cuota VENCIDA también se puede pagar', async () => {
      const vencida = await crear('2026-12-01', diario);

      await expect(pagar(vencida.id)).resolves.toMatchObject({ estado: 'PAGA' });
    });

    it('pagar una cuota ya paga → 409 y la fecha de pago no cambia (caso 25)', async () => {
      const cuota = await crear('2026-12-11');
      await dataSource.query(
        `UPDATE cuota SET estado = 'PAGA', fecha_pago = '2026-12-05T10:00:00Z' WHERE id = $1`,
        [cuota.id],
      );

      await http().post(`/api/cuotas/${cuota.id}/pago`).set(auth(admin)).expect(409);

      const response = await http().get(`/api/cuotas/${cuota.id}`).set(auth(admin)).expect(200);
      expect(response.body).toMatchObject({ estado: 'PAGA', fechaPago: '2026-12-05T10:00:00.000Z' });
    });

    it('cuota inexistente → 404; cuota de un socio dado de baja → 404 (caso 40)', async () => {
      const cuota = await crear('2026-12-11');
      await http().post('/api/cuotas/999/pago').set(auth(admin)).expect(404);

      await http().delete(`/api/socios/${socioId}`).set(auth(admin)).expect(204);

      await http().post(`/api/cuotas/${cuota.id}/pago`).set(auth(admin)).expect(404);
    });
  });
});
