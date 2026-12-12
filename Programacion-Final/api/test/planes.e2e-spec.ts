import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { ADMIN_EMAIL, insertAdmin, insertSocio, register, tokenFor } from './helpers/auth.js';
import { cleanDatabase } from './helpers/database.js';
import { insertCuota, insertPlan } from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

interface PlanBody {
  id: number;
  nombre: string;
  precioMensual: number;
  duracionDias: number;
}

describe('Planes (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    admin = await tokenFor(app, ADMIN_EMAIL);
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  async function crear(nombre: string, precioMensual: number, duracionDias: number): Promise<PlanBody> {
    const response = await http()
      .post('/api/planes')
      .set(auth(admin))
      .send({ nombre, precioMensual, duracionDias })
      .expect(201);
    const body: PlanBody = response.body;
    return body;
  }

  async function clienteToken(): Promise<string> {
    await insertSocio(dataSource, 'cliente@gym.com');
    await register(app, 'cliente@gym.com').expect(201);
    return tokenFor(app, 'cliente@gym.com');
  }

  describe('permisos (RF-8, RF-9)', () => {
    it('sin token → 401', async () => {
      await http().get('/api/planes').expect(401);
      await http().get('/api/planes/1').expect(401);
    });

    it('un CLIENTE puede consultar planes (RF-9)', async () => {
      const plan = await crear('Mensual', 30000, 30);
      const token = await clienteToken();

      await http().get('/api/planes').set(auth(token)).expect(200, [plan]);
      await http().get(`/api/planes/${plan.id}`).set(auth(token)).expect(200, plan);
    });

    it('un CLIENTE no puede crear, editar ni borrar → 403, aunque el cuerpo sea inválido (casos 23, 47)', async () => {
      const plan = await crear('Mensual', 30000, 30);
      const token = await clienteToken();
      const datos = { nombre: 'Otro', precioMensual: 10, duracionDias: 1 };

      await http().post('/api/planes').set(auth(token)).send(datos).expect(403);
      await http().post('/api/planes').set(auth(token)).send({}).expect(403);
      await http().put(`/api/planes/${plan.id}`).set(auth(token)).send(datos).expect(403);
      await http().delete(`/api/planes/${plan.id}`).set(auth(token)).expect(403);
    });
  });

  describe('POST y GET (RF-19, RF-20)', () => {
    it('crea el plan (201) y el precio vuelve como número', async () => {
      const response = await http()
        .post('/api/planes')
        .set(auth(admin))
        .send({ nombre: 'Diario', precioMensual: 1500.5, duracionDias: 1 })
        .expect(201);

      expect(response.body).toEqual({ id: expect.any(Number), nombre: 'Diario', precioMensual: 1500.5, duracionDias: 1 });
    });

    it('lista todos los planes por id y devuelve uno por id', async () => {
      const mensual = await crear('Mensual', 30000, 30);
      const diario = await crear('Diario', 1500, 1);

      await http().get('/api/planes').set(auth(admin)).expect(200, [mensual, diario]);
      await http().get(`/api/planes/${diario.id}`).set(auth(admin)).expect(200, diario);
    });

    it('inexistente → 404; id inválido → 400 (caso 10)', async () => {
      await http().get('/api/planes/999').set(auth(admin)).expect(404);
      await http().get('/api/planes/abc').set(auth(admin)).expect(400);
    });

    it('acepta los extremos: precio 0.01 y 1.000.000, duración 1 y 365', async () => {
      await crear('Mínimo', 0.01, 1);
      await crear('Máximo', 1_000_000, 365);
    });

    it('nombre repetido → 409 (RF-21)', async () => {
      await crear('Mensual', 30000, 30);

      await http()
        .post('/api/planes')
        .set(auth(admin))
        .send({ nombre: 'Mensual', precioMensual: 1, duracionDias: 30 })
        .expect(409);
    });

    it.each([
      [{ precioMensual: 0 }, 'precioMensual'],
      [{ precioMensual: -10 }, 'precioMensual'],
      [{ precioMensual: 10.123 }, 'precioMensual'],
      [{ precioMensual: 1_000_000.01 }, 'precioMensual'],
      [{ precioMensual: '1500' }, 'precioMensual'],
      [{ precioMensual: undefined }, 'precioMensual'],
      [{ duracionDias: 0 }, 'duracionDias'],
      [{ duracionDias: 366 }, 'duracionDias'],
      [{ duracionDias: 1.5 }, 'duracionDias'],
      [{ duracionDias: undefined }, 'duracionDias'],
      [{ nombre: '' }, 'nombre'],
      [{ nombre: '   ' }, 'nombre'],
      [{ nombre: 'a'.repeat(101) }, 'nombre'],
      [{ extra: 1 }, 'extra'],
    ])('%j → 400 que nombra el campo %s (casos 29, 34)', async (cambio, campo) => {
      const body = { nombre: 'Mensual', precioMensual: 30000, duracionDias: 30, ...cambio };

      const response = await http().post('/api/planes').set(auth(admin)).send(body).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, message: expect.stringContaining(campo) });
    });
  });

  describe('PUT /api/planes/:id (RF-20, RF-21)', () => {
    it('reemplaza los datos y responde 200', async () => {
      const plan = await crear('Mensual', 30000, 30);
      const datos = { nombre: 'Mensual plus', precioMensual: 35000.75, duracionDias: 31 };

      await http().put(`/api/planes/${plan.id}`).set(auth(admin)).send(datos).expect(200, { id: plan.id, ...datos });
      await http().get(`/api/planes/${plan.id}`).set(auth(admin)).expect(200, { id: plan.id, ...datos });
    });

    it('puede conservar su propio nombre; el de otro plan → 409', async () => {
      const mensual = await crear('Mensual', 30000, 30);
      await crear('Diario', 1500, 1);

      await http()
        .put(`/api/planes/${mensual.id}`)
        .set(auth(admin))
        .send({ nombre: 'Mensual', precioMensual: 31000, duracionDias: 30 })
        .expect(200);
      await http()
        .put(`/api/planes/${mensual.id}`)
        .set(auth(admin))
        .send({ nombre: 'Diario', precioMensual: 31000, duracionDias: 30 })
        .expect(409);
    });

    it('inexistente → 404', async () => {
      await http()
        .put('/api/planes/999')
        .set(auth(admin))
        .send({ nombre: 'X', precioMensual: 1, duracionDias: 1 })
        .expect(404);
    });
  });

  describe('DELETE /api/planes/:id (RF-22)', () => {
    it('plan sin cuotas → 204 y deja de existir', async () => {
      const plan = await crear('Mensual', 30000, 30);

      await http().delete(`/api/planes/${plan.id}`).set(auth(admin)).expect(204, '');
      await http().get(`/api/planes/${plan.id}`).set(auth(admin)).expect(404);
    });

    it('plan con cuotas → 409 y no se borra (caso 28)', async () => {
      const planId = await insertPlan(dataSource);
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await insertCuota(dataSource, socioId, planId);

      const response = await http().delete(`/api/planes/${planId}`).set(auth(admin)).expect(409);

      expect(response.body).toMatchObject({ statusCode: 409, message: expect.stringContaining('cuotas') });
      await http().get(`/api/planes/${planId}`).set(auth(admin)).expect(200);
    });

    it('inexistente → 404', async () => {
      await http().delete('/api/planes/999').set(auth(admin)).expect(404);
    });
  });
});
