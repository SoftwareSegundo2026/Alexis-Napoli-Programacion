import { Injectable, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource, type EntityManager } from 'typeorm';
import { SociosRepository } from '../src/socios/socios.repository.js';
import {
  ADMIN_EMAIL,
  insertAdmin,
  insertSocio,
  login,
  register,
  tokenFor,
} from './helpers/auth.js';
import { cleanDatabase } from './helpers/database.js';
import { estadosInscripciones, insertClase, insertInscripcion } from './helpers/domain.js';
import { createTestApp } from './helpers/test-app.js';

interface SocioBody {
  id: number;
  nombre: string;
  email: string;
  estado: string;
}

interface PageBody {
  data: SocioBody[];
  total: number;
  page: number;
  limit: number;
}

describe('Socios (e2e)', () => {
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

  /** Alta por la API como ADMIN; devuelve el socio creado. */
  async function crear(nombre: string, email: string, estado?: string): Promise<SocioBody> {
    const response = await http()
      .post('/api/socios')
      .set(auth(admin))
      .send(estado === undefined ? { nombre, email } : { nombre, email, estado })
      .expect(201);
    const body: SocioBody = response.body;
    return body;
  }

  async function listar(query: string): Promise<PageBody> {
    const response = await http().get(`/api/socios${query}`).set(auth(admin)).expect(200);
    const body: PageBody = response.body;
    return body;
  }

  /** Socio con usuario CLIENTE; devuelve su id y su token. */
  async function cliente(email = 'cliente@gym.com'): Promise<{ socioId: number; token: string }> {
    const socioId = await insertSocio(dataSource, email);
    await register(app, email).expect(201);
    return { socioId, token: await tokenFor(app, email) };
  }

  describe('permisos (RF-8)', () => {
    it('sin token → 401', async () => {
      await http().get('/api/socios').expect(401);
      await http().post('/api/socios').send({ nombre: 'Ana', email: 'ana@gym.com' }).expect(401);
    });

    it('un CLIENTE no puede consultar socios → 403', async () => {
      const { socioId, token } = await cliente();

      await http().get('/api/socios').set(auth(token)).expect(403);
      await http().get(`/api/socios/${socioId}`).set(auth(token)).expect(403);
    });

    it('un CLIENTE no puede crear, editar ni dar de baja socios → 403 (caso 23)', async () => {
      const { socioId, token } = await cliente();
      const datos = { nombre: 'Ana', email: 'ana@gym.com', estado: 'ACTIVO' };

      await http().post('/api/socios').set(auth(token)).send(datos).expect(403);
      await http().put(`/api/socios/${socioId}`).set(auth(token)).send(datos).expect(403);
      await http().delete(`/api/socios/${socioId}`).set(auth(token)).expect(403);
    });

    it('un CLIENTE que manda un cuerpo inválido recibe 403, no 400 (caso 47)', async () => {
      const { token } = await cliente();

      await http().post('/api/socios').set(auth(token)).send({ nombre: '' }).expect(403);
    });
  });

  describe('POST /api/socios (RF-14, RF-17, RF-56, RF-57)', () => {
    it('crea el socio ACTIVO por defecto y responde 201 sin la fecha de baja', async () => {
      const response = await http()
        .post('/api/socios')
        .set(auth(admin))
        .send({ nombre: 'Ana Pérez', email: 'ana@gym.com' })
        .expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        nombre: 'Ana Pérez',
        email: 'ana@gym.com',
        estado: 'ACTIVO',
      });
    });

    it('respeta el estado indicado', async () => {
      const socio = await crear('Beto', 'beto@gym.com', 'SUSPENDIDO');

      expect(socio.estado).toBe('SUSPENDIDO');
    });

    it('guarda el email en minúsculas (RF-57)', async () => {
      const socio = await crear('Ana', 'Ana@Gym.COM');

      expect(socio.email).toBe('ana@gym.com');
    });

    it('ANA@gym.com existiendo ana@gym.com → 409; el login con mayúsculas funciona (caso 41)', async () => {
      await crear('Ana', 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);

      const response = await http()
        .post('/api/socios')
        .set(auth(admin))
        .send({ nombre: 'Otra Ana', email: 'ANA@gym.com' })
        .expect(409);
      expect(response.body).toMatchObject({ statusCode: 409, message: expect.stringContaining('email') });
      await login(app, 'ANA@GYM.com').expect(200);
    });

    it('email de un socio dado de baja → 409 (RF-17, caso 17)', async () => {
      const socio = await crear('Ana', 'ana@gym.com');
      await http().delete(`/api/socios/${socio.id}`).set(auth(admin)).expect(204);

      await http()
        .post('/api/socios')
        .set(auth(admin))
        .send({ nombre: 'Ana', email: 'ana@gym.com' })
        .expect(409);
    });

    it('nombre de 100 caracteres → 201 (límite incluido)', async () => {
      await crear('a'.repeat(100), 'largo@gym.com');
    });

    it.each([
      [{ nombre: '', email: 'ana@gym.com' }, 'nombre'],
      [{ nombre: '   ', email: 'ana@gym.com' }, 'nombre'],
      [{ nombre: 'a'.repeat(101), email: 'ana@gym.com' }, 'nombre'],
      [{ nombre: 5, email: 'ana@gym.com' }, 'nombre'],
      [{ email: 'ana@gym.com' }, 'nombre'],
      [{ nombre: 'Ana', email: 'no-es-un-email' }, 'email'],
      [{ nombre: 'Ana', email: `${'a'.repeat(247)}@gym.com` }, 'email'],
      [{ nombre: 'Ana' }, 'email'],
      [{ nombre: 'Ana', email: 'ana@gym.com', estado: 'BAJA' }, 'estado'],
      [{ nombre: 'Ana', email: 'ana@gym.com', fechaBaja: null }, 'fechaBaja'],
    ])('%j → 400 que nombra el campo %s (casos 29, 34)', async (body, campo) => {
      const response = await http().post('/api/socios').set(auth(admin)).send(body).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, message: expect.stringContaining(campo) });
    });
  });

  describe('GET /api/socios (RF-10 a RF-13, casos 14–16, 50)', () => {
    it('sin parámetros: page 1, limit 10, por id ascendente y el total sin paginar', async () => {
      for (const nombre of ['Carla', 'Ana', 'Beto']) {
        await crear(nombre, `${nombre.toLowerCase()}@gym.com`);
      }

      const page = await listar('');

      expect(page).toMatchObject({ total: 3, page: 1, limit: 10 });
      expect(page.data.map((s) => s.nombre)).toEqual(['Carla', 'Ana', 'Beto']);
      expect(page.data[0]).toEqual({ id: 1, nombre: 'Carla', email: 'carla@gym.com', estado: 'ACTIVO' });
    });

    it('pagina con page y limit; una página posterior a la última da data vacía y el total real (caso 15)', async () => {
      for (let i = 1; i <= 12; i++) {
        await crear(`Socio ${i}`, `socio${i}@gym.com`);
      }

      const segunda = await listar('?page=2&limit=5');
      expect(segunda).toMatchObject({ total: 12, page: 2, limit: 5 });
      expect(segunda.data.map((s) => s.id)).toEqual([6, 7, 8, 9, 10]);

      const tercera = await listar('?page=3&limit=5');
      expect(tercera.data.map((s) => s.id)).toEqual([11, 12]);

      await expect(listar('?page=4&limit=5')).resolves.toEqual({ data: [], total: 12, page: 4, limit: 5 });
    });

    it('buscar encuentra por nombre o por email sin distinguir mayúsculas (RF-11)', async () => {
      await crear('Ana Pérez', 'aperez@gym.com');
      await crear('Beto', 'beto@gym.com');
      await crear('Carla', 'carla.mariana@gym.com');

      const page = await listar('?buscar=ANA');

      expect(page.total).toBe(2);
      expect(page.data.map((s) => s.nombre)).toEqual(['Ana Pérez', 'Carla']);
    });

    it('buscar toma % y _ como texto, no como comodines', async () => {
      await crear('Ana', 'ana@gym.com');
      await crear('Beto', 'beto_b@gym.com');

      await expect(listar('?buscar=%25')).resolves.toMatchObject({ data: [], total: 0 });
      const guionBajo = await listar('?buscar=_');
      expect(guionBajo.data.map((s) => s.nombre)).toEqual(['Beto']);
    });

    it('buscar sin coincidencias → 200 con data vacía y total 0 (caso 16)', async () => {
      await crear('Ana', 'ana@gym.com');

      await expect(listar('?buscar=zzz')).resolves.toEqual({ data: [], total: 0, page: 1, limit: 10 });
    });

    it('filtra por estado y combina los filtros (RF-11)', async () => {
      await crear('Ana', 'ana@gym.com', 'MOROSO');
      await crear('Anabel', 'anabel@gym.com');
      await crear('Beto', 'beto@gym.com', 'MOROSO');

      const morosos = await listar('?estado=MOROSO');
      expect(morosos.data.map((s) => s.nombre)).toEqual(['Ana', 'Beto']);

      const combinados = await listar('?estado=MOROSO&buscar=ana');
      expect(combinados).toMatchObject({ total: 1 });
      expect(combinados.data.map((s) => s.nombre)).toEqual(['Ana']);

      await expect(listar('?estado=SUSPENDIDO')).resolves.toMatchObject({ data: [], total: 0 });
    });

    it('ordena por nombre desc (de la Z a la A), por email y por id (RF-12, caso 50)', async () => {
      await crear('Beto', 'zeta@gym.com');
      await crear('Ana', 'yolanda@gym.com');
      await crear('Carla', 'xavier@gym.com');

      const porNombreDesc = await listar('?ordenarPor=nombre&orden=desc');
      expect(porNombreDesc.data.map((s) => s.nombre)).toEqual(['Carla', 'Beto', 'Ana']);

      const porEmail = await listar('?ordenarPor=email');
      expect(porEmail.data.map((s) => s.email)).toEqual(['xavier@gym.com', 'yolanda@gym.com', 'zeta@gym.com']);

      const porIdDesc = await listar('?orden=desc');
      expect(porIdDesc.data.map((s) => s.id)).toEqual([3, 2, 1]);
    });

    it.each([
      'limit=0',
      'limit=101',
      'page=-1',
      'page=abc',
      'page=1.5',
      'estado=BAJA',
      'estado=PAGADA',
      'ordenarPor=fechaBaja',
      'orden=arriba',
    ])('?%s → 400 (casos 14 y 44)', async (query) => {
      const response = await http().get(`/api/socios?${query}`).set(auth(admin)).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, message: expect.stringContaining(query.split('=')[0]) });
    });

    it('limit=100 está permitido', async () => {
      await expect(listar('?limit=100')).resolves.toMatchObject({ limit: 100 });
    });
  });

  describe('GET /api/socios/:id (RF-15)', () => {
    it('devuelve el socio', async () => {
      const socio = await crear('Ana', 'ana@gym.com');

      const response = await http().get(`/api/socios/${socio.id}`).set(auth(admin)).expect(200);

      expect(response.body).toEqual(socio);
    });

    it('inexistente → 404', async () => {
      await http().get('/api/socios/999').set(auth(admin)).expect(404);
    });

    it.each(['abc', '0', '-1'])('id %s → 400 (caso 10)', async (id) => {
      await http().get(`/api/socios/${id}`).set(auth(admin)).expect(400);
    });
  });

  describe('PUT /api/socios/:id (RF-16, RF-17)', () => {
    it('reemplaza nombre, email y estado y responde 200 con el socio actualizado', async () => {
      const socio = await crear('Ana', 'ana@gym.com');

      const response = await http()
        .put(`/api/socios/${socio.id}`)
        .set(auth(admin))
        .send({ nombre: 'Ana María', email: 'Ana.Maria@gym.com', estado: 'MOROSO' })
        .expect(200);

      const esperado = { id: socio.id, nombre: 'Ana María', email: 'ana.maria@gym.com', estado: 'MOROSO' };
      expect(response.body).toEqual(esperado);
      await http().get(`/api/socios/${socio.id}`).set(auth(admin)).expect(200, esperado);
    });

    it('puede conservar su propio email', async () => {
      const socio = await crear('Ana', 'ana@gym.com');

      await http()
        .put(`/api/socios/${socio.id}`)
        .set(auth(admin))
        .send({ nombre: 'Ana', email: 'ANA@gym.com', estado: 'ACTIVO' })
        .expect(200);
    });

    it('email de otro socio, activo o dado de baja → 409 sin cambios (RF-17, caso 17)', async () => {
      const ana = await crear('Ana', 'ana@gym.com');
      await crear('Beto', 'beto@gym.com');
      const carla = await crear('Carla', 'carla@gym.com');
      await http().delete(`/api/socios/${carla.id}`).set(auth(admin)).expect(204);

      for (const email of ['beto@gym.com', 'carla@gym.com']) {
        await http()
          .put(`/api/socios/${ana.id}`)
          .set(auth(admin))
          .send({ nombre: 'Ana', email, estado: 'ACTIVO' })
          .expect(409);
      }
      await http().get(`/api/socios/${ana.id}`).set(auth(admin)).expect(200, ana);
    });

    it('PUT reemplaza todo: sin estado → 400 que nombra el campo', async () => {
      const socio = await crear('Ana', 'ana@gym.com');

      const response = await http()
        .put(`/api/socios/${socio.id}`)
        .set(auth(admin))
        .send({ nombre: 'Ana', email: 'ana@gym.com' })
        .expect(400);
      expect(response.body).toMatchObject({ message: expect.stringContaining('estado') });
    });

    it('inexistente → 404', async () => {
      await http()
        .put('/api/socios/999')
        .set(auth(admin))
        .send({ nombre: 'Ana', email: 'ana@gym.com', estado: 'ACTIVO' })
        .expect(404);
    });

    it('cambiar el email de un socio con usuario: login con el nuevo 200, con el viejo 401 (RF-4, caso 32)', async () => {
      const { socioId } = await cliente('viejo@gym.com');

      await http()
        .put(`/api/socios/${socioId}`)
        .set(auth(admin))
        .send({ nombre: 'Cliente', email: 'nuevo@gym.com', estado: 'ACTIVO' })
        .expect(200);

      await login(app, 'nuevo@gym.com').expect(200);
      await login(app, 'viejo@gym.com').expect(401);
    });
  });

  describe('DELETE /api/socios/:id (RF-18, RF-58)', () => {
    it('responde 204 y desde ahí el socio no aparece ni se puede consultar, editar o dar de baja (casos 18)', async () => {
      const ana = await crear('Ana', 'ana@gym.com');
      const beto = await crear('Beto', 'beto@gym.com');

      await http().delete(`/api/socios/${ana.id}`).set(auth(admin)).expect(204, '');

      await expect(listar('')).resolves.toEqual({ data: [beto], total: 1, page: 1, limit: 10 });
      await expect(listar('?buscar=ana')).resolves.toMatchObject({ data: [], total: 0 });
      await http().get(`/api/socios/${ana.id}`).set(auth(admin)).expect(404);
      await http()
        .put(`/api/socios/${ana.id}`)
        .set(auth(admin))
        .send({ nombre: 'Ana', email: 'ana@gym.com', estado: 'ACTIVO' })
        .expect(404);
      await http().delete(`/api/socios/${ana.id}`).set(auth(admin)).expect(404);
    });

    it('inexistente → 404; id inválido → 400', async () => {
      await http().delete('/api/socios/999').set(auth(admin)).expect(404);
      await http().delete('/api/socios/abc').set(auth(admin)).expect(400);
    });

    it('cancela sus inscripciones activas y conserva el historial; las de otros socios no cambian (caso 30)', async () => {
      const ana = await crear('Ana', 'ana@gym.com');
      const beto = await crear('Beto', 'beto@gym.com');
      const yoga = await insertClase(dataSource, 2, 'Yoga');
      const spinning = await insertClase(dataSource, 5, 'Spinning');
      const activaYoga = await insertInscripcion(dataSource, ana.id, yoga);
      const activaSpinning = await insertInscripcion(dataSource, ana.id, spinning);
      const vieja = await insertInscripcion(dataSource, ana.id, spinning, 'CANCELADA');
      const deBeto = await insertInscripcion(dataSource, beto.id, yoga);

      await http().delete(`/api/socios/${ana.id}`).set(auth(admin)).expect(204);

      await expect(estadosInscripciones(dataSource, ana.id)).resolves.toEqual([
        { id: activaYoga, estado: 'CANCELADA' },
        { id: activaSpinning, estado: 'CANCELADA' },
        { id: vieja, estado: 'CANCELADA' },
      ]);
      await expect(estadosInscripciones(dataSource, beto.id)).resolves.toEqual([
        { id: deBeto, estado: 'ACTIVA' },
      ]);
      // Cupo liberado: en Yoga (cupo 2) queda una sola inscripción activa, la de Beto.
      const activas: { cantidad: string }[] = await dataSource.query(
        `SELECT count(*) AS cantidad FROM inscripcion WHERE clase_id = $1 AND estado = 'ACTIVA'`,
        [yoga],
      );
      expect(activas[0].cantidad).toBe('1');
    });

    it('su usuario CLIENTE queda inhabilitado: token viejo, login y registro → 401/401/404 (RF-58, casos 19 y 35)', async () => {
      const { socioId, token } = await cliente('cliente@gym.com');
      await http().get('/api/socios').set(auth(token)).expect(403);

      await http().delete(`/api/socios/${socioId}`).set(auth(admin)).expect(204);

      await http().get('/api/socios').set(auth(token)).expect(401);
      await login(app, 'cliente@gym.com').expect(401);
      await register(app, 'cliente@gym.com').expect(404);
    });
  });
});

/**
 * Repositorio que cancela las inscripciones y DESPUÉS falla: simula un error
 * inesperado en medio de la baja (RNF-1).
 */
@Injectable()
class FailingSociosRepository extends SociosRepository {
  override async cancelActiveInscripciones(tx: EntityManager, socioId: number): Promise<number> {
    await super.cancelActiveInscripciones(tx, socioId);
    throw new Error('falla provocada a propósito');
  }
}

describe('Socios (e2e) — atomicidad de la baja (RNF-1)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp({
      customize: (builder) =>
        builder.overrideProvider(SociosRepository).useClass(FailingSociosRepository),
    });
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('si la baja falla a mitad de camino, no queda nada a medias: socio activo e inscripciones ACTIVA', async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
    const admin = await tokenFor(app, ADMIN_EMAIL);
    const socioId = await insertSocio(dataSource, 'ana@gym.com');
    const clase = await insertClase(dataSource, 3);
    const inscripcion = await insertInscripcion(dataSource, socioId, clase);

    await request(app.getHttpServer())
      .delete(`/api/socios/${socioId}`)
      .set({ Authorization: `Bearer ${admin}` })
      .expect(500);

    await expect(estadosInscripciones(dataSource, socioId)).resolves.toEqual([
      { id: inscripcion, estado: 'ACTIVA' },
    ]);
    const socios: { fecha_baja: Date | null }[] = await dataSource.query(
      `SELECT fecha_baja FROM socio WHERE id = $1`,
      [socioId],
    );
    expect(socios[0].fecha_baja).toBeNull();
  });
});
