import { Body, Controller, Get, type INestApplication, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IsInt, Min } from 'class-validator';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import type { AuthenticatedUser } from '../src/auth/authenticated-request.js';
import { CurrentUser } from '../src/auth/decorators/current-user.decorator.js';
import { Roles } from '../src/auth/decorators/roles.decorator.js';
import {
  ADMIN_EMAIL,
  darDeBajaSocio,
  insertAdmin,
  insertSocio,
  login,
  register,
  TEST_PASSWORD,
  tokenFor,
} from './helpers/auth.js';
import { cleanDatabase } from './helpers/database.js';
import { createTestApp } from './helpers/test-app.js';

class ProbeDto {
  @IsInt({ message: 'El campo cupo debe ser un número entero' })
  @Min(1, { message: 'El campo cupo debe ser al menos 1' })
  cupo: number;
}

/**
 * Controller que existe SOLO en este test: las rutas reales de escritura
 * llegan en T4–T8, pero los guards globales ya se pueden probar de punta a
 * punta con una ruta "cualquier autenticado" y otra "solo ADMIN".
 */
@Controller('prueba')
class ProbeController {
  @Get('autenticado')
  autenticado(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }

  @Roles('ADMIN')
  @Post('admin')
  admin(@Body() body: ProbeDto): ProbeDto {
    return body;
  }
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [ProbeController] });
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
    await insertAdmin(dataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());

  describe('POST /api/auth/register', () => {
    it('con el email de un socio crea un CLIENTE y responde 201 sin la contraseña (RF-1, RF-6)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');

      const response = await register(app, 'ana@gym.com').expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        email: 'ana@gym.com',
        rol: 'CLIENTE',
        socioId,
      });
      expect(JSON.stringify(response.body)).not.toMatch(/password/i);
      const rows: { password_hash: string }[] = await dataSource.query(
        `SELECT password_hash FROM usuario WHERE socio_id = $1`,
        [socioId],
      );
      expect(rows[0].password_hash).not.toBe(TEST_PASSWORD);
    });

    it('acepta el email con mayúsculas (RF-57)', async () => {
      await insertSocio(dataSource, 'ana@gym.com');

      await register(app, 'ANA@Gym.com').expect(201);
    });

    it('email que no es de ningún socio → 404 (RF-2, caso 19)', async () => {
      const response = await register(app, 'nadie@gym.com').expect(404);

      expect(response.body).toMatchObject({ statusCode: 404, message: expect.any(String) });
    });

    it('email de un socio dado de baja → 404 (RF-18, caso 19)', async () => {
      await darDeBajaSocio(dataSource, await insertSocio(dataSource, 'ana@gym.com'));

      await register(app, 'ana@gym.com').expect(404);
    });

    it('socio que ya tiene usuario → 409 (RF-3, caso 20)', async () => {
      await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);

      await register(app, 'ana@gym.com', 'otra-clave-456').expect(409);
    });

    it('2 registros simultáneos del mismo socio → exactamente 1 201 y 1 409 (RNF-2, caso 42)', async () => {
      await insertSocio(dataSource, 'ana@gym.com');

      const responses = await Promise.all([
        register(app, 'ana@gym.com'),
        register(app, 'ana@gym.com'),
      ]);

      expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
      const rows: unknown[] = await dataSource.query(`SELECT id FROM usuario WHERE rol = 'CLIENTE'`);
      expect(rows).toHaveLength(1);
    });
    it.each([
      [{ email: 'ana@gym.com', password: 'corta' }, 'password'],
      [{ email: 'ana@gym.com', password: 'x'.repeat(73) }, 'password'],
      [{ email: 'no-es-un-email', password: TEST_PASSWORD }, 'email'],
      [{ password: TEST_PASSWORD }, 'email'],
      [{ email: 'ana@gym.com', password: TEST_PASSWORD, rol: 'ADMIN' }, 'rol'],
    ])('cuerpo inválido %j → 400 que nombra el campo %s (RF-56, caso 29)', async (body, campo) => {
      const response = await http().post('/api/auth/register').send(body).expect(400);

      expect(response.body.message).toContain(campo);
    });
  });

  describe('POST /api/auth/login', () => {
    it('ADMIN con email y contraseña correctos → 200 con accessToken (RF-4)', async () => {
      const response = await login(app, ADMIN_EMAIL).expect(200);

      expect(response.body).toEqual({ accessToken: expect.any(String) });
    });

    it('CLIENTE registrado inicia sesión, también con el email en mayúsculas (RF-4, RF-57, caso 41)', async () => {
      await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);

      await login(app, 'ana@gym.com').expect(200);
      await login(app, 'ANA@GYM.COM').expect(200);
    });

    it('el CLIENTE inicia sesión con el email ACTUAL de su socio (RF-4, caso 32)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);
      await dataSource.query(`UPDATE socio SET email = 'ana.nueva@gym.com' WHERE id = $1`, [
        socioId,
      ]);

      await login(app, 'ana.nueva@gym.com').expect(200);
      await login(app, 'ana@gym.com').expect(401);
    });

    it('contraseña incorrecta y email inexistente → 401 con el mismo mensaje (RF-5, caso 21)', async () => {
      const malaClave = await login(app, ADMIN_EMAIL, 'otra-clave-123').expect(401);
      const noExiste = await login(app, 'nadie@gym.com').expect(401);

      expect(malaClave.body.message).toBe(noExiste.body.message);
    });

    it('CLIENTE cuyo socio fue dado de baja → 401 con el mismo mensaje (RF-58, caso 35)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);
      await darDeBajaSocio(dataSource, socioId);

      const baja = await login(app, 'ana@gym.com').expect(401);
      const noExiste = await login(app, 'nadie@gym.com').expect(401);
      expect(baja.body.message).toBe(noExiste.body.message);
    });
  });

  describe('Rutas protegidas (guards globales)', () => {
    it('sin token → 401 (RF-7, caso 22)', async () => {
      await http().get('/api/prueba/autenticado').expect(401);
    });

    it('token alterado → 401 (caso 22)', async () => {
      const token = await tokenFor(app, ADMIN_EMAIL);

      await http()
        .get('/api/prueba/autenticado')
        .set('Authorization', `Bearer ${token.slice(0, -2)}xx`)
        .expect(401);
    });

    it('token vencido → 401 (caso 22)', async () => {
      const users: { id: number }[] = await dataSource.query(`SELECT id FROM usuario`);
      const secret = String(process.env.JWT_SECRET);
      const expired = new JwtService({ secret }).sign({
        sub: String(users[0].id),
        rol: 'ADMIN',
        exp: Math.floor(Date.now() / 1000) - 60,
      });

      await http()
        .get('/api/prueba/autenticado')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
    });

    it('con token válido, cualquier autenticado pasa y ve su usuario (RF-9)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);
      const token = await tokenFor(app, 'ana@gym.com');

      const response = await http()
        .get('/api/prueba/autenticado')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual({ id: expect.any(Number), rol: 'CLIENTE', socioId });
    });

    it('CLIENTE en una ruta de ADMIN → 403 (RF-8, caso 23)', async () => {
      await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);
      const token = await tokenFor(app, 'ana@gym.com');

      await http()
        .post('/api/prueba/admin')
        .set('Authorization', `Bearer ${token}`)
        .send({ cupo: 5 })
        .expect(403);
    });

    it('CLIENTE con un cuerpo inválido en una ruta de ADMIN → 403, no 400 (RF-8, caso 47)', async () => {
      await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);
      const token = await tokenFor(app, 'ana@gym.com');

      await http()
        .post('/api/prueba/admin')
        .set('Authorization', `Bearer ${token}`)
        .send({ cupo: 'mucho', extra: true })
        .expect(403);
    });

    it('sin token y con cuerpo inválido → 401, no 400 (RF-43)', async () => {
      await http().post('/api/prueba/admin').send({ cupo: 'mucho' }).expect(401);
    });

    it('ADMIN en una ruta de ADMIN → pasa; con cuerpo inválido → 400', async () => {
      const token = await tokenFor(app, ADMIN_EMAIL);

      await http()
        .post('/api/prueba/admin')
        .set('Authorization', `Bearer ${token}`)
        .send({ cupo: 5 })
        .expect(201);
      await http()
        .post('/api/prueba/admin')
        .set('Authorization', `Bearer ${token}`)
        .send({ cupo: 0 })
        .expect(400);
    });

    it('token de un CLIENTE cuyo socio fue dado de baja → 401 (RF-58, caso 35)', async () => {
      const socioId = await insertSocio(dataSource, 'ana@gym.com');
      await register(app, 'ana@gym.com').expect(201);
      const token = await tokenFor(app, 'ana@gym.com');
      await darDeBajaSocio(dataSource, socioId);

      await http()
        .get('/api/prueba/autenticado')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('la documentación sigue siendo pública (RF-52)', async () => {
      await http().get('/api/docs').expect(200);
    });
  });
});
