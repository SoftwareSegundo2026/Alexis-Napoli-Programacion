import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { ADMIN_EMAIL, insertAdmin, insertSocio, register, tokenFor } from './helpers/auth.js';
import { cleanDatabase } from './helpers/database.js';
import { insertClase, insertInstructor } from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

interface InstructorBody {
  id: number;
  nombre: string;
  especialidad: string;
}

describe('Instructores (e2e)', () => {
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

  async function crear(nombre: string, especialidad: string): Promise<InstructorBody> {
    const response = await http()
      .post('/api/instructores')
      .set(auth(admin))
      .send({ nombre, especialidad })
      .expect(201);
    const body: InstructorBody = response.body;
    return body;
  }

  describe('permisos (RF-8, RF-9)', () => {
    it('sin token → 401', async () => {
      await http().get('/api/instructores').expect(401);
    });

    it('un CLIENTE consulta (200) pero no escribe (403)', async () => {
      const laura = await crear('Laura', 'Yoga');
      await insertSocio(dataSource, 'cliente@gym.com');
      await register(app, 'cliente@gym.com').expect(201);
      const token = await tokenFor(app, 'cliente@gym.com');

      await http().get('/api/instructores').set(auth(token)).expect(200, [laura]);
      await http().get(`/api/instructores/${laura.id}`).set(auth(token)).expect(200, laura);
      await http().post('/api/instructores').set(auth(token)).send({ nombre: 'X', especialidad: 'Y' }).expect(403);
      await http().put(`/api/instructores/${laura.id}`).set(auth(token)).send({}).expect(403);
      await http().delete(`/api/instructores/${laura.id}`).set(auth(token)).expect(403);
    });
  });

  describe('CRUD (RF-23)', () => {
    it('crea (201), lista por id y devuelve uno', async () => {
      const response = await http()
        .post('/api/instructores')
        .set(auth(admin))
        .send({ nombre: 'Laura', especialidad: 'Yoga' })
        .expect(201);
      expect(response.body).toEqual({ id: expect.any(Number), nombre: 'Laura', especialidad: 'Yoga' });
      const pablo = await crear('Pablo', 'Spinning');

      await http().get('/api/instructores').set(auth(admin)).expect(200, [response.body, pablo]);
      await http().get(`/api/instructores/${pablo.id}`).set(auth(admin)).expect(200, pablo);
    });

    it('PUT reemplaza los datos y responde 200', async () => {
      const laura = await crear('Laura', 'Yoga');
      const datos = { nombre: 'Laura Gómez', especialidad: 'Pilates' };

      await http().put(`/api/instructores/${laura.id}`).set(auth(admin)).send(datos).expect(200, { id: laura.id, ...datos });
      await http().get(`/api/instructores/${laura.id}`).set(auth(admin)).expect(200, { id: laura.id, ...datos });
    });

    it('inexistente → 404 (GET, PUT, DELETE); id inválido → 400', async () => {
      await http().get('/api/instructores/999').set(auth(admin)).expect(404);
      await http()
        .put('/api/instructores/999')
        .set(auth(admin))
        .send({ nombre: 'X', especialidad: 'Y' })
        .expect(404);
      await http().delete('/api/instructores/999').set(auth(admin)).expect(404);
      await http().get('/api/instructores/0').set(auth(admin)).expect(400);
    });

    it.each([
      [{ nombre: '' }, 'nombre'],
      [{ nombre: 'a'.repeat(101) }, 'nombre'],
      [{ especialidad: '' }, 'especialidad'],
      [{ especialidad: '  ' }, 'especialidad'],
      [{ especialidad: 'a'.repeat(101) }, 'especialidad'],
      [{ especialidad: undefined }, 'especialidad'],
    ])('%j → 400 que nombra el campo %s (caso 34)', async (cambio, campo) => {
      const body = { nombre: 'Laura', especialidad: 'Yoga', ...cambio };

      const response = await http().post('/api/instructores').set(auth(admin)).send(body).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, message: expect.stringContaining(campo) });
    });
  });

  describe('DELETE /api/instructores/:id (RF-24)', () => {
    it('sin clases → 204 y deja de existir', async () => {
      const laura = await crear('Laura', 'Yoga');

      await http().delete(`/api/instructores/${laura.id}`).set(auth(admin)).expect(204, '');
      await http().get(`/api/instructores/${laura.id}`).set(auth(admin)).expect(404);
    });

    it('con clases → 409 y no se borra (caso 28)', async () => {
      const instructorId = await insertInstructor(dataSource);
      await insertClase(dataSource, 10, 'Yoga', instructorId);

      const response = await http().delete(`/api/instructores/${instructorId}`).set(auth(admin)).expect(409);

      expect(response.body).toMatchObject({ statusCode: 409, message: expect.stringContaining('clases') });
      await http().get(`/api/instructores/${instructorId}`).set(auth(admin)).expect(200);
    });
  });
});
