import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { ADMIN_EMAIL, darDeBajaSocio, insertAdmin, insertSocio, register, tokenFor } from './helpers/auth.js';
import { withFixedClock } from './helpers/clock.js';
import { cleanDatabase } from './helpers/database.js';
import {
  insertClase,
  insertCuota,
  insertInscripcion,
  insertPlan,
  pagarCuota,
  setEstadoSocio,
} from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

/** "Ahora" en los tests: 11/12/2026 a las 12:00 de Argentina (RNF-8). */
const AHORA = new Date('2026-12-11T15:00:00.000Z');

const SOCIO_NO_ACTIVO = 'El socio no está activo';
const CUOTA_IMPAGA = 'El socio no tiene una cuota paga que cubra la fecha de hoy';

interface InscripcionBody {
  id: number;
  claseId: number;
  socioId: number;
  fecha: string;
  estado: string;
}

interface PageBody {
  data: InscripcionBody[];
  total: number;
  page: number;
  limit: number;
}

describe('Inscripciones (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let admin: string;
  let mensual: number;
  let diario: number;

  beforeAll(async () => {
    app = await createTestApp({ customize: withFixedClock(AHORA) });
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    admin = await tokenFor(app, ADMIN_EMAIL);
    mensual = await insertPlan(dataSource, 'Mensual', '30000.00', 30);
    diario = await insertPlan(dataSource, 'Diario', '1500.00', 1);
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  /** Socio ACTIVO con una cuota Mensual PAGA del 01/12 al 30/12 (cubre hoy). */
  async function socioAlDia(email: string): Promise<number> {
    const socioId = await insertSocio(dataSource, email);
    await pagarCuota(dataSource, await insertCuota(dataSource, socioId, mensual, '2026-12-01'));
    return socioId;
  }

  function inscribir(socioId: number, claseId: number, token = admin): request.Test {
    return http().post('/api/inscripciones').set(auth(token)).send({ socioId, claseId });
  }

  async function cupoDisponible(claseId: number): Promise<number> {
    const response = await http().get(`/api/clases/${claseId}`).set(auth(admin)).expect(200);
    const body: { cupoDisponible: number } = response.body;
    return body.cupoDisponible;
  }

  async function cantidadInscripciones(): Promise<number> {
    const rows: { n: string }[] = await dataSource.query(`SELECT COUNT(*) AS n FROM inscripcion`);
    return Number(rows[0].n);
  }

  /** Registra al socio como CLIENTE y devuelve su token. */
  async function clienteDe(email: string): Promise<string> {
    await register(app, email).expect(201);
    return tokenFor(app, email);
  }

  describe('POST /api/inscripciones (RF-37 a RF-44)', () => {
    it('socio al día, con cupo → 201 ACTIVA con la fecha del reloj y el cupo disponible baja 1 (RF-37)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource, 3);

      const response = await inscribir(socioId, claseId).expect(201);

      expect(response.body).toEqual({
        id: 1,
        claseId,
        socioId,
        fecha: AHORA.toISOString(),
        estado: 'ACTIVA',
      });
      await expect(cupoDisponible(claseId)).resolves.toBe(2);
    });

    it('clase sin cupo disponible → 409, sin inscripción nueva y cupo igual (RF-42, caso 1)', async () => {
      const claseId = await insertClase(dataSource, 1);
      await insertInscripcion(dataSource, await socioAlDia('otro@gym.com'), claseId);
      const socioId = await socioAlDia('ana@gym.com');

      const response = await inscribir(socioId, claseId).expect(409);

      expect(response.body).toMatchObject({ statusCode: 409, message: 'La clase no tiene cupo disponible' });
      await expect(cantidadInscripciones()).resolves.toBe(1);
      await expect(cupoDisponible(claseId)).resolves.toBe(0);
    });

    it('las inscripciones CANCELADA no ocupan lugar', async () => {
      const claseId = await insertClase(dataSource, 1);
      await insertInscripcion(dataSource, await socioAlDia('otro@gym.com'), claseId, 'CANCELADA');

      await inscribir(await socioAlDia('ana@gym.com'), claseId).expect(201);
    });

    it.each([
      ['cuota PENDIENTE que cubre hoy', '2026-12-01', false],
      ['cuota PAGA cuyo período ya terminó (caso 3)', '2026-11-01', true],
      ['cuota PAGA que empieza mañana (caso 4)', '2026-12-12', true],
    ])('%s → 403 con el mensaje de RF-40 (caso 2)', async (_caso, periodo, paga) => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      const cuotaId = await insertCuota(dataSource, socioId, mensual, periodo);
      if (paga) {
        await pagarCuota(dataSource, cuotaId);
      }
      const claseId = await insertClase(dataSource);

      const response = await inscribir(socioId, claseId).expect(403);

      expect(response.body).toMatchObject({ statusCode: 403, message: CUOTA_IMPAGA });
      await expect(cantidadInscripciones()).resolves.toBe(0);
    });

    it('socio sin ninguna cuota → 403 (caso 2)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');

      const response = await inscribir(socioId, await insertClase(dataSource)).expect(403);

      expect(response.body).toMatchObject({ message: CUOTA_IMPAGA });
    });

    it('cuota Diaria con periodo = hoy, paga → 201 (extremos incluidos, caso 31)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await pagarCuota(dataSource, await insertCuota(dataSource, socioId, diario, '2026-12-11'));

      await inscribir(socioId, await insertClase(dataSource)).expect(201);
    });

    it('cuota PAGA cuyo último día es hoy → 201 (extremo final incluido)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      // Mensual del 12/11 al 11/12.
      await pagarCuota(dataSource, await insertCuota(dataSource, socioId, mensual, '2026-11-12'));

      await inscribir(socioId, await insertClase(dataSource)).expect(201);
    });

    it.each(['MOROSO', 'SUSPENDIDO'])('socio %s aunque tenga cuota paga → 403 "El socio no está activo" (caso 5)', async (estado) => {
      const socioId = await socioAlDia('ana@gym.com');
      await setEstadoSocio(dataSource, socioId, estado);

      const response = await inscribir(socioId, await insertClase(dataSource)).expect(403);

      expect(response.body).toMatchObject({ statusCode: 403, message: SOCIO_NO_ACTIVO });
    });

    it('socio MOROSO sin cuota paga → mensaje de RF-39, no el de RF-40 (caso 48)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await setEstadoSocio(dataSource, socioId, 'MOROSO');

      const response = await inscribir(socioId, await insertClase(dataSource)).expect(403);

      expect(response.body).toMatchObject({ message: SOCIO_NO_ACTIVO });
    });

    it('inscripción duplicada (ya ACTIVA en esa clase) → 409 (RF-41, caso 6)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource, 5);
      await inscribir(socioId, claseId).expect(201);

      const response = await inscribir(socioId, claseId).expect(409);

      expect(response.body).toMatchObject({ message: 'El socio ya está inscripto en la clase' });
      await expect(cantidadInscripciones()).resolves.toBe(1);
    });

    it('duplicada en una clase llena → 409 de duplicada, no de cupo (RF-43)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource, 1);
      await inscribir(socioId, claseId).expect(201);

      const response = await inscribir(socioId, claseId).expect(409);

      expect(response.body).toMatchObject({ message: 'El socio ya está inscripto en la clase' });
    });

    it('socio inexistente, dado de baja, o clase inexistente → 404 (RF-38, caso 9)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource);

      await inscribir(999, claseId).expect(404);
      await inscribir(socioId, 999).expect(404);
      await darDeBajaSocio(dataSource, socioId);
      const response = await inscribir(socioId, claseId).expect(404);

      expect(response.body).toMatchObject({ message: 'Socio no encontrado' });
      await expect(cantidadInscripciones()).resolves.toBe(0);
    });

    it('socio inexistente y clase inexistente → 404 del socio (RF-43)', async () => {
      const response = await inscribir(998, 999).expect(404);

      expect(response.body).toMatchObject({ message: 'Socio no encontrado' });
    });

    it('socio no activo en una clase inexistente → 404 de la clase (RF-43)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      await setEstadoSocio(dataSource, socioId, 'SUSPENDIDO');

      const response = await inscribir(socioId, 999).expect(404);

      expect(response.body).toMatchObject({ message: 'Clase no encontrada' });
    });

    it.each([
      [{ socioId: 1 }, 'claseId'],
      [{ claseId: 1 }, 'socioId'],
      [{ socioId: 0, claseId: 1 }, 'socioId'],
      [{ socioId: 1, claseId: 'uno' }, 'claseId'],
      [{ socioId: 1, claseId: 1, extra: true }, 'extra'],
    ])('cuerpo inválido %j → 400 que nombra %s (RF-53, RF-56)', async (body, campo) => {
      const response = await http().post('/api/inscripciones').set(auth(admin)).send(body).expect(400);

      expect(JSON.stringify(response.body)).toContain(campo);
    });

    it('sin token → 401; CLIENTE (aun con un cuerpo inválido) → 403 (RF-8, RF-43, caso 23)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource);
      const cliente = await clienteDe('ana@gym.com');

      await http().post('/api/inscripciones').send({ socioId, claseId }).expect(401);
      await inscribir(socioId, claseId, cliente).expect(403);
      await http().post('/api/inscripciones').set(auth(cliente)).send({ nada: 1 }).expect(403);
      await expect(cantidadInscripciones()).resolves.toBe(0);
    });
  });

  describe('DELETE /api/inscripciones/:id (RF-45 a RF-47)', () => {
    it('cancela: 200 con la inscripción CANCELADA y el cupo disponible sube 1 (RF-45)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource, 2);
      const id = await insertInscripcion(dataSource, socioId, claseId);
      await expect(cupoDisponible(claseId)).resolves.toBe(1);

      const response = await http().delete(`/api/inscripciones/${id}`).set(auth(admin)).expect(200);

      expect(response.body).toMatchObject({ id, claseId, socioId, estado: 'CANCELADA' });
      await expect(cupoDisponible(claseId)).resolves.toBe(2);
    });

    it('cancelar una ya cancelada → 409 y el cupo no cambia (RF-46, caso 8)', async () => {
      const claseId = await insertClase(dataSource, 2);
      const id = await insertInscripcion(dataSource, await socioAlDia('ana@gym.com'), claseId, 'CANCELADA');

      await http().delete(`/api/inscripciones/${id}`).set(auth(admin)).expect(409);

      await expect(cupoDisponible(claseId)).resolves.toBe(2);
    });

    it('reinscribirse después de cancelar → 201 (RF-47, caso 7)', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const claseId = await insertClase(dataSource, 2);
      const response = await inscribir(socioId, claseId).expect(201);
      const primera: InscripcionBody = response.body;
      await http().delete(`/api/inscripciones/${primera.id}`).set(auth(admin)).expect(200);

      await inscribir(socioId, claseId).expect(201);

      await expect(cupoDisponible(claseId)).resolves.toBe(1);
    });

    it('inexistente → 404; id inválido → 400; CLIENTE → 403; sin token → 401', async () => {
      const socioId = await socioAlDia('ana@gym.com');
      const id = await insertInscripcion(dataSource, socioId, await insertClase(dataSource));
      const cliente = await clienteDe('ana@gym.com');

      await http().delete('/api/inscripciones/999').set(auth(admin)).expect(404);
      await http().delete('/api/inscripciones/abc').set(auth(admin)).expect(400);
      await http().delete(`/api/inscripciones/${id}`).set(auth(cliente)).expect(403);
      await http().delete(`/api/inscripciones/${id}`).expect(401);
    });
  });

  describe('GET /api/inscripciones (RF-48 a RF-50, RF-59)', () => {
    let ana: number;
    let beto: number;
    let yoga: number;
    let spinning: number;

    beforeEach(async () => {
      ana = await socioAlDia('ana@gym.com');
      beto = await socioAlDia('beto@gym.com');
      yoga = await insertClase(dataSource, 10, 'Yoga');
      spinning = await insertClase(dataSource, 10, 'Spinning');
      await insertInscripcion(dataSource, ana, yoga); // 1
      await insertInscripcion(dataSource, ana, spinning, 'CANCELADA'); // 2
      await insertInscripcion(dataSource, beto, yoga); // 3
      await insertInscripcion(dataSource, beto, spinning); // 4
    });

    async function listar(query: string, token = admin): Promise<PageBody> {
      const response = await http().get(`/api/inscripciones${query}`).set(auth(token)).expect(200);
      const body: PageBody = response.body;
      return body;
    }

    const ids = (page: PageBody): number[] => page.data.map((i) => i.id);

    it('ADMIN: todas, paginadas y ordenadas por id (RF-48)', async () => {
      const page = await listar('');

      expect(page).toMatchObject({ total: 4, page: 1, limit: 10 });
      expect(ids(page)).toEqual([1, 2, 3, 4]);
      expect(page.data[0]).toEqual({ id: 1, claseId: yoga, socioId: ana, fecha: expect.any(String), estado: 'ACTIVA' });
    });

    it('ADMIN: filtros claseId, socioId y estado combinados (RF-48)', async () => {
      expect(ids(await listar(`?claseId=${yoga}`))).toEqual([1, 3]);
      expect(ids(await listar(`?socioId=${ana}`))).toEqual([1, 2]);
      expect(ids(await listar('?estado=CANCELADA'))).toEqual([2]);
      expect(ids(await listar(`?claseId=${spinning}&socioId=${beto}&estado=ACTIVA`))).toEqual([4]);
    });

    it('paginación: limit=1&page=2 → la segunda con el total real; página de más → data vacío', async () => {
      const page = await listar('?limit=1&page=2');
      expect(page).toMatchObject({ total: 4, page: 2, limit: 1 });
      expect(ids(page)).toEqual([2]);

      await expect(listar('?page=9')).resolves.toMatchObject({ data: [], total: 4 });
    });

    it('filtros por un socioId o claseId inexistentes → 200 vacío (caso 45)', async () => {
      await expect(listar('?socioId=999')).resolves.toMatchObject({ data: [], total: 0 });
      await expect(listar('?claseId=999')).resolves.toMatchObject({ data: [], total: 0 });
    });

    it('ADMIN ve el historial de un socio dado de baja al filtrar por su socioId (RF-18, RF-59)', async () => {
      await http().delete(`/api/socios/${ana}`).set(auth(admin)).expect(204);

      const page = await listar(`?socioId=${ana}`);

      expect(page.data.map((i) => i.estado)).toEqual(['CANCELADA', 'CANCELADA']);
    });

    it.each(['?estado=PAGADA', '?claseId=abc', '?socioId=0', '?limit=101', '?page=-1'])(
      'filtro inválido %s → 400 (RF-59, casos 14 y 44)',
      async (query) => {
        await http().get(`/api/inscripciones${query}`).set(auth(admin)).expect(400);
      },
    );

    it('CLIENTE: solo las de su socio, con filtros de clase y estado (RF-49)', async () => {
      const cliente = await clienteDe('ana@gym.com');

      expect(ids(await listar('', cliente))).toEqual([1, 2]);
      expect(ids(await listar(`?claseId=${yoga}`, cliente))).toEqual([1]);
      expect(ids(await listar('?estado=CANCELADA', cliente))).toEqual([2]);
      expect(ids(await listar(`?socioId=${ana}`, cliente))).toEqual([1, 2]);
    });

    it('CLIENTE con un socioId ajeno o inexistente → 403 (RF-50, casos 24 y 52)', async () => {
      const cliente = await clienteDe('ana@gym.com');

      await http().get(`/api/inscripciones?socioId=${beto}`).set(auth(cliente)).expect(403);
      await http().get('/api/inscripciones?socioId=999').set(auth(cliente)).expect(403);
    });

    it('sin token → 401', async () => {
      await http().get('/api/inscripciones').expect(401);
    });
  });

  describe('GET /api/inscripciones/:id (RF-55)', () => {
    it('ADMIN: cualquiera; CLIENTE: la suya 200 y la ajena 403; inexistente 404 (caso 46)', async () => {
      const ana = await socioAlDia('ana@gym.com');
      const beto = await socioAlDia('beto@gym.com');
      const claseId = await insertClase(dataSource);
      const deAna = await insertInscripcion(dataSource, ana, claseId);
      const deBeto = await insertInscripcion(dataSource, beto, claseId);
      const cliente = await clienteDe('ana@gym.com');

      const response = await http().get(`/api/inscripciones/${deBeto}`).set(auth(admin)).expect(200);
      expect(response.body).toMatchObject({ id: deBeto, socioId: beto, claseId, estado: 'ACTIVA' });
      await http().get(`/api/inscripciones/${deAna}`).set(auth(cliente)).expect(200);
      await http().get(`/api/inscripciones/${deBeto}`).set(auth(cliente)).expect(403);
      await http().get('/api/inscripciones/999').set(auth(admin)).expect(404);
      await http().get('/api/inscripciones/0').set(auth(admin)).expect(400);
      await http().get(`/api/inscripciones/${deAna}`).expect(401);
    });
  });
});
