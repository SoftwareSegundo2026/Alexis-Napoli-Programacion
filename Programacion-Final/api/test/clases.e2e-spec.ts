import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { ADMIN_EMAIL, insertAdmin, insertSocio, register, tokenFor } from './helpers/auth.js';
import { cleanDatabase } from './helpers/database.js';
import { insertInscripcion, insertInstructor } from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

interface ClaseBody {
  id: number;
  nombre: string;
  instructorId: number;
  diaSemana: string;
  hora: string;
  cupo: number;
  inscriptos: number;
  cupoDisponible: number;
}

interface PageBody {
  data: ClaseBody[];
  total: number;
  page: number;
  limit: number;
}

describe('Clases (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;
  let instructorId: number;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    admin = await tokenFor(app, ADMIN_EMAIL);
    instructorId = await insertInstructor(dataSource, 'Laura');
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  function body(cambios: Record<string, unknown> = {}): Record<string, unknown> {
    return { nombre: 'Yoga', instructorId, diaSemana: 'LUNES', hora: '18:00', cupo: 5, ...cambios };
  }

  async function crear(cambios: Record<string, unknown> = {}): Promise<ClaseBody> {
    const response = await http().post('/api/clases').set(auth(admin)).send(body(cambios)).expect(201);
    const created: ClaseBody = response.body;
    return created;
  }

  async function listar(query: string, token = admin): Promise<PageBody> {
    const response = await http().get(`/api/clases${query}`).set(auth(token)).expect(200);
    const page: PageBody = response.body;
    return page;
  }

  /** Inscribe `activas` socios nuevos (ACTIVA) y `canceladas` (CANCELADA) en la clase. */
  async function inscribir(claseId: number, activas: number, canceladas = 0): Promise<void> {
    for (let i = 0; i < activas + canceladas; i++) {
      const socioId = await insertSocio(dataSource, `socio${claseId}-${i}@gym.com`);
      await insertInscripcion(dataSource, socioId, claseId, i < activas ? 'ACTIVA' : 'CANCELADA');
    }
  }

  describe('permisos (RF-8, RF-9)', () => {
    it('sin token → 401', async () => {
      await http().get('/api/clases').expect(401);
    });

    it('un CLIENTE consulta (200) pero no escribe (403, aunque el cuerpo sea inválido)', async () => {
      const yoga = await crear();
      await insertSocio(dataSource, 'cliente@gym.com');
      await register(app, 'cliente@gym.com').expect(201);
      const token = await tokenFor(app, 'cliente@gym.com');

      await expect(listar('', token)).resolves.toMatchObject({ total: 1, data: [yoga] });
      await http().get(`/api/clases/${yoga.id}`).set(auth(token)).expect(200, yoga);
      await http().post('/api/clases').set(auth(token)).send(body()).expect(403);
      await http().post('/api/clases').set(auth(token)).send({}).expect(403);
      await http().put(`/api/clases/${yoga.id}`).set(auth(token)).send(body()).expect(403);
      await http().delete(`/api/clases/${yoga.id}`).set(auth(token)).expect(403);
    });
  });

  describe('POST /api/clases (RF-28, RF-56)', () => {
    it('crea la clase (201) con 0 inscriptos y todo el cupo disponible', async () => {
      const response = await http().post('/api/clases').set(auth(admin)).send(body()).expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        nombre: 'Yoga',
        instructorId,
        diaSemana: 'LUNES',
        hora: '18:00',
        cupo: 5,
        inscriptos: 0,
        cupoDisponible: 5,
      });
    });

    it('acepta los extremos: hora 00:00 y 23:59, cupo 1 y 500', async () => {
      await crear({ hora: '00:00', cupo: 1 });
      await crear({ hora: '23:59', cupo: 500 });
    });

    it('instructor inexistente → 404', async () => {
      await http().post('/api/clases').set(auth(admin)).send(body({ instructorId: 999 })).expect(404);
    });

    it.each([
      [{ cupo: 0 }, 'cupo'],
      [{ cupo: 501 }, 'cupo'],
      [{ cupo: 2.5 }, 'cupo'],
      [{ hora: '24:00' }, 'hora'],
      [{ hora: '9:00' }, 'hora'],
      [{ hora: '18:60' }, 'hora'],
      [{ diaSemana: 'lunes' }, 'diaSemana'],
      [{ diaSemana: 'FERIADO' }, 'diaSemana'],
      [{ instructorId: 0 }, 'instructorId'],
      [{ instructorId: 'abc' }, 'instructorId'],
      [{ nombre: '' }, 'nombre'],
      [{ nombre: 'a'.repeat(101) }, 'nombre'],
      [{ extra: true }, 'extra'],
    ])('%j → 400 que nombra el campo %s (casos 29, 34)', async (cambio, campo) => {
      const response = await http().post('/api/clases').set(auth(admin)).send(body(cambio)).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, message: expect.stringContaining(campo) });
    });
  });

  describe('GET /api/clases (RF-25, RF-26, RF-59)', () => {
    it('informa inscriptos (solo ACTIVA) y cupo disponible: cupo 5, 2 activas y 1 cancelada → 2 y 3 (caso 51)', async () => {
      const yoga = await crear({ cupo: 5 });
      await inscribir(yoga.id, 2, 1);

      const page = await listar('');

      expect(page).toEqual({
        data: [{ ...yoga, inscriptos: 2, cupoDisponible: 3 }],
        total: 1,
        page: 1,
        limit: 10,
      });
      await http()
        .get(`/api/clases/${yoga.id}`)
        .set(auth(admin))
        .expect(200, { ...yoga, inscriptos: 2, cupoDisponible: 3 });
    });

    it('incluye las clases llenas; conCupo=true deja solo las que tienen lugar (A1)', async () => {
      const llena = await crear({ nombre: 'Llena', cupo: 2 });
      const conLugar = await crear({ nombre: 'Con lugar', cupo: 2 });
      await inscribir(llena.id, 2);
      await inscribir(conLugar.id, 1, 3);

      const todas = await listar('');
      expect(todas.data.map((c) => c.nombre)).toEqual(['Llena', 'Con lugar']);

      const filtradas = await listar('?conCupo=true');
      expect(filtradas).toMatchObject({ total: 1 });
      expect(filtradas.data.map((c) => c.nombre)).toEqual(['Con lugar']);

      await expect(listar('?conCupo=false')).resolves.toMatchObject({ total: 2 });
    });

    it('filtra por diaSemana e instructorId y combina los filtros', async () => {
      const otroInstructor = await insertInstructor(dataSource, 'Pablo');
      await crear({ nombre: 'Yoga lunes' });
      await crear({ nombre: 'Yoga martes', diaSemana: 'MARTES' });
      await crear({ nombre: 'Spinning lunes', instructorId: otroInstructor });

      const lunes = await listar('?diaSemana=LUNES');
      expect(lunes.data.map((c) => c.nombre)).toEqual(['Yoga lunes', 'Spinning lunes']);

      const dePablo = await listar(`?instructorId=${otroInstructor}`);
      expect(dePablo.data.map((c) => c.nombre)).toEqual(['Spinning lunes']);

      const combinados = await listar(`?diaSemana=MARTES&instructorId=${otroInstructor}`);
      expect(combinados).toEqual({ data: [], total: 0, page: 1, limit: 10 });
    });

    it('un instructorId que no existe → 200 vacío, nunca 404 (RF-59)', async () => {
      await crear();

      await expect(listar('?instructorId=999')).resolves.toEqual({ data: [], total: 0, page: 1, limit: 10 });
    });

    it('pagina por id ascendente con el total real', async () => {
      for (let i = 1; i <= 3; i++) {
        await crear({ nombre: `Clase ${i}` });
      }

      const segunda = await listar('?page=2&limit=2');
      expect(segunda).toMatchObject({ total: 3, page: 2, limit: 2 });
      expect(segunda.data.map((c) => c.nombre)).toEqual(['Clase 3']);
    });

    it.each(['diaSemana=FERIADO', 'instructorId=abc', 'instructorId=0', 'conCupo=quizas', 'limit=101', 'page=0'])(
      '?%s → 400 (casos 14 y 44)',
      async (query) => {
        const response = await http().get(`/api/clases?${query}`).set(auth(admin)).expect(400);

        expect(response.body).toMatchObject({ message: expect.stringContaining(query.split('=')[0]) });
      },
    );
  });

  describe('GET /api/clases/:id (RF-27)', () => {
    it('inexistente → 404; id inválido → 400', async () => {
      await http().get('/api/clases/999').set(auth(admin)).expect(404);
      await http().get('/api/clases/-1').set(auth(admin)).expect(400);
    });
  });

  describe('PUT /api/clases/:id (RF-29)', () => {
    it('reemplaza los datos y responde 200 con el cupo recalculado', async () => {
      const yoga = await crear({ cupo: 5 });
      await inscribir(yoga.id, 2);
      const otroInstructor = await insertInstructor(dataSource, 'Pablo');
      const datos = { nombre: 'Yoga suave', instructorId: otroInstructor, diaSemana: 'VIERNES', hora: '07:15', cupo: 3 };

      const esperado = { id: yoga.id, ...datos, inscriptos: 2, cupoDisponible: 1 };
      await http().put(`/api/clases/${yoga.id}`).set(auth(admin)).send(datos).expect(200, esperado);
      await http().get(`/api/clases/${yoga.id}`).set(auth(admin)).expect(200, esperado);
    });

    it('bajar el cupo por debajo de los activos → 409 sin cambios; igual a los activos → 200 (caso 27)', async () => {
      const yoga = await crear({ cupo: 5 });
      await inscribir(yoga.id, 3, 2);

      const response = await http().put(`/api/clases/${yoga.id}`).set(auth(admin)).send(body({ cupo: 2 })).expect(409);
      expect(response.body).toMatchObject({ statusCode: 409, message: expect.stringContaining('cupo') });
      await http().get(`/api/clases/${yoga.id}`).set(auth(admin)).expect(200, { ...yoga, inscriptos: 3, cupoDisponible: 2 });

      await http()
        .put(`/api/clases/${yoga.id}`)
        .set(auth(admin))
        .send(body({ cupo: 3 }))
        .expect(200, { ...yoga, cupo: 3, inscriptos: 3, cupoDisponible: 0 });
    });

    it('clase o instructor inexistente → 404', async () => {
      const yoga = await crear();

      await http().put('/api/clases/999').set(auth(admin)).send(body()).expect(404);
      await http().put(`/api/clases/${yoga.id}`).set(auth(admin)).send(body({ instructorId: 999 })).expect(404);
    });
  });

  describe('DELETE /api/clases/:id (RF-30)', () => {
    it('sin inscripciones → 204 y deja de existir', async () => {
      const yoga = await crear();

      await http().delete(`/api/clases/${yoga.id}`).set(auth(admin)).expect(204, '');
      await http().get(`/api/clases/${yoga.id}`).set(auth(admin)).expect(404);
    });

    it('con inscripciones activas o SOLO canceladas → 409 y no se borra (caso 28)', async () => {
      const conActiva = await crear({ nombre: 'Con activa' });
      const conCancelada = await crear({ nombre: 'Con cancelada' });
      await inscribir(conActiva.id, 1);
      await inscribir(conCancelada.id, 0, 1);

      for (const clase of [conActiva, conCancelada]) {
        const response = await http().delete(`/api/clases/${clase.id}`).set(auth(admin)).expect(409);
        expect(response.body).toMatchObject({ message: expect.stringContaining('inscripciones') });
        await http().get(`/api/clases/${clase.id}`).set(auth(admin)).expect(200);
      }
    });

    it('inexistente → 404', async () => {
      await http().delete('/api/clases/999').set(auth(admin)).expect(404);
    });
  });
});
