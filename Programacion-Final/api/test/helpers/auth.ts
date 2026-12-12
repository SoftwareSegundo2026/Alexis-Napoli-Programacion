import type { INestApplication } from '@nestjs/common';
import { hash } from 'bcryptjs';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { DataSource } from 'typeorm';

/** Contraseña de los usuarios de prueba (no es un secreto real). */
export const TEST_PASSWORD = 'clave-segura-123';
export const ADMIN_EMAIL = 'admin@gym.com';

/**
 * Crea el usuario ADMIN directo en la base (la API no da de alta ADMIN, spec
 * "Fuera de alcance"). Costo 4 de bcrypt: más rápido y `compare` funciona igual.
 */
export async function insertAdmin(dataSource: DataSource, email = ADMIN_EMAIL): Promise<void> {
  await dataSource.query(
    `INSERT INTO usuario (email, password_hash, rol) VALUES ($1, $2, 'ADMIN')`,
    [email, await hash(TEST_PASSWORD, 4)],
  );
}

/** Crea un socio directo en la base y devuelve su id. */
export async function insertSocio(
  dataSource: DataSource,
  email: string,
  nombre = 'Socio de prueba',
): Promise<number> {
  const rows: { id: number }[] = await dataSource.query(
    `INSERT INTO socio (nombre, email) VALUES ($1, $2) RETURNING id`,
    [nombre, email],
  );
  return rows[0].id;
}

/** Da de baja a un socio directo en la base (la baja por la API llega en T4). */
export async function darDeBajaSocio(dataSource: DataSource, socioId: number): Promise<void> {
  await dataSource.query(`UPDATE socio SET fecha_baja = now() WHERE id = $1`, [socioId]);
}

export function register(
  app: INestApplication<App>,
  email: string,
  password = TEST_PASSWORD,
): request.Test {
  return request(app.getHttpServer()).post('/api/auth/register').send({ email, password });
}

export function login(
  app: INestApplication<App>,
  email: string,
  password = TEST_PASSWORD,
): request.Test {
  return request(app.getHttpServer()).post('/api/auth/login').send({ email, password });
}

/** Inicia sesión y devuelve el token (falla el test si el login no da 200). */
export async function tokenFor(
  app: INestApplication<App>,
  email: string,
  password = TEST_PASSWORD,
): Promise<string> {
  const response = await login(app, email, password).expect(200);
  const body: { accessToken: string } = response.body;
  return body.accessToken;
}
