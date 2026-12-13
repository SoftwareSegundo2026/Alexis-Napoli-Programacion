import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { seed } from '../src/database/seed.js';
import { tokenFor } from './helpers/auth.js';
import { withFixedClock } from './helpers/clock.js';
import { createTestApp } from './helpers/test-app.js';

/** "Ahora": 11/12/2026 a las 12:00 de Argentina (RNF-8). */
const AHORA = new Date('2026-12-11T15:00:00.000Z');
const HOY = '2026-12-11';
const PASSWORDS = { admin: 'admin-de-prueba', cliente: 'cliente-de-prueba' };

interface Page<T> {
  data: T[];
}

describe('Seed (e2e) — RF-51', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp({ customize: withFixedClock(AHORA) });
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  const http = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  async function contar(tabla: string): Promise<number> {
    const rows: { n: string }[] = await dataSource.query(`SELECT COUNT(*) AS n FROM ${tabla}`);
    return Number(rows[0].n);
  }

  /** Todo el contenido de la base, sin los hashes (bcrypt usa una sal distinta cada vez). */
  async function contenido(): Promise<Record<string, unknown[]>> {
    const tablas = ['plan', 'instructor', 'clase', 'socio', 'cuota', 'inscripcion'];
    const result: Record<string, unknown[]> = {};
    for (const tabla of tablas) {
      result[tabla] = await dataSource.query(`SELECT * FROM ${tabla} ORDER BY id`);
    }
    result.usuario = await dataSource.query(`SELECT id, email, rol, socio_id FROM usuario ORDER BY id`);
    return result;
  }

  it('borra lo que había y carga las cantidades de RF-51, con ids desde 1', async () => {
    await dataSource.query(`INSERT INTO plan (nombre, precio_mensual, duracion_dias) VALUES ('Viejo', 1, 1)`);

    await seed(dataSource, HOY, PASSWORDS);

    await expect(contar('plan')).resolves.toBe(3);
    await expect(contar('instructor')).resolves.toBe(2);
    await expect(contar('clase')).resolves.toBe(3);
    await expect(contar('socio')).resolves.toBe(4);
    await expect(contar('usuario')).resolves.toBe(2);
    const planes: { id: number; nombre: string }[] = await dataSource.query(`SELECT id, nombre FROM plan ORDER BY id`);
    expect(planes).toEqual([
      { id: 1, nombre: 'Diario' },
      { id: 2, nombre: 'Semanal' },
      { id: 3, nombre: 'Mensual' },
    ]);
  });

  it('por la API: socios, cuotas pagas/pendientes/vencida y clases con cupos distintos', async () => {
    await seed(dataSource, HOY, PASSWORDS);
    const admin = await tokenFor(app, 'admin@gym.com', PASSWORDS.admin);

    const socios: Page<{ estado: string }> = (await http().get('/api/socios').set(auth(admin)).expect(200)).body;
    expect(socios.data.map((s) => s.estado)).toEqual(['ACTIVO', 'ACTIVO', 'MOROSO', 'SUSPENDIDO']);

    const cuotas: Page<{ estado: string }> = (await http().get('/api/cuotas').set(auth(admin)).expect(200)).body;
    const estadosCuotas = cuotas.data.map((c) => c.estado);
    expect(estadosCuotas).toContain('PAGA');
    expect(estadosCuotas).toContain('PENDIENTE');
    expect(estadosCuotas).toContain('VENCIDA');

    const clases: Page<{ cupo: number }> = (await http().get('/api/clases').set(auth(admin)).expect(200)).body;
    expect(new Set(clases.data.map((c) => c.cupo)).size).toBe(3);
  });

  it('los 2 socios al día se pueden inscribir; el MOROSO y el SUSPENDIDO no (403)', async () => {
    await seed(dataSource, HOY, PASSWORDS);
    const admin = await tokenFor(app, 'admin@gym.com', PASSWORDS.admin);
    const inscribir = (socioId: number): request.Test =>
      http().post('/api/inscripciones').set(auth(admin)).send({ socioId, claseId: 1 });

    await inscribir(1).expect(201);
    await inscribir(2).expect(201);
    await inscribir(3).expect(403);
    await inscribir(4).expect(403);
  });

  it('el usuario CLIENTE inicia sesión con el email de su socio al día y ve sus inscripciones', async () => {
    await seed(dataSource, HOY, PASSWORDS);
    const usuarios: { email: string }[] = await dataSource.query(
      `SELECT s.email FROM usuario u JOIN socio s ON s.id = u.socio_id WHERE u.rol = 'CLIENTE'`,
    );
    const cliente = await tokenFor(app, usuarios[0].email, PASSWORDS.cliente);

    await http().get('/api/inscripciones').set(auth(cliente)).expect(200);
    await http().get('/api/socios').set(auth(cliente)).expect(403);
  });

  it('correrlo dos veces el mismo día deja el mismo contenido: cantidades, ids, nombres, estados y fechas (caso 43)', async () => {
    await seed(dataSource, HOY, PASSWORDS);
    const primera = await contenido();
    // Algo cambiado en el medio, que la segunda carga tiene que borrar.
    await dataSource.query(`UPDATE socio SET nombre = 'Otro' WHERE id = 1`);

    await seed(dataSource, HOY, PASSWORDS);

    await expect(contenido()).resolves.toEqual(primera);
  });
});
