import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { DataSource, QueryFailedError } from 'typeorm';
import { Cuota } from '../src/cuotas/entities/cuota.entity.js';
import { TransactionRunner } from '../src/database/transaction.runner.js';
import { Plan } from '../src/planes/entities/plan.entity.js';
import { Socio } from '../src/socios/entities/socio.entity.js';
import { cleanDatabase } from './helpers/database.js';
import { createTestApp } from './helpers/test-app.js';

/** Código de error de PostgreSQL con el que falla la promesa (o `undefined` si no falla). */
async function pgErrorCode(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof QueryFailedError && 'code' in error.driverError) {
      return String(error.driverError.code);
    }
    throw error;
  }
  return undefined;
}

/**
 * T2: base creada desde cero con migraciones (RNF-7), restricciones que
 * protegen los datos aunque falle el código, y el runner de transacciones
 * (RNF-1). Cada corrida de e2e crea `<DB_NAME>_test` vacía y la migra
 * (`test/global-setup.ts`).
 */
describe('Base de datos (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function insertSocio(email = 'ana@gym.com'): Promise<number> {
    const rows: { id: number }[] = await dataSource.query(
      `INSERT INTO socio (nombre, email) VALUES ('Ana', $1) RETURNING id`,
      [email],
    );
    return rows[0].id;
  }

  async function insertClase(): Promise<number> {
    const instructor: { id: number }[] = await dataSource.query(
      `INSERT INTO instructor (nombre, especialidad) VALUES ('Leo', 'Yoga') RETURNING id`,
    );
    const clase: { id: number }[] = await dataSource.query(
      `INSERT INTO clase (nombre, instructor_id, dia_semana, hora, cupo)
       VALUES ('Yoga', $1, 'LUNES', '18:00', 3) RETURNING id`,
      [instructor[0].id],
    );
    return clase[0].id;
  }

  function insertInscripcion(socioId: number, claseId: number, estado: string): Promise<unknown> {
    return dataSource.query(
      `INSERT INTO inscripcion (socio_id, clase_id, fecha, estado) VALUES ($1, $2, now(), $3)`,
      [socioId, claseId, estado],
    );
  }

  it('la migración inicial crea las 7 tablas del modelo (RNF-7)', async () => {
    const rows: { table_name: string }[] = await dataSource.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name <> 'migrations'
       ORDER BY table_name`,
    );

    expect(rows.map((row) => row.table_name)).toEqual([
      'clase',
      'cuota',
      'inscripcion',
      'instructor',
      'plan',
      'socio',
      'usuario',
    ]);
  });

  it('el esquema viene de las migraciones (queda registrada la inicial)', async () => {
    const rows: { name: string }[] = await dataSource.query(`SELECT name FROM migrations`);

    expect(rows.map((row) => row.name)).toEqual([expect.stringMatching(/^Inicial\d{13}$/)]);
  });

  it('dos inscripciones ACTIVA del mismo socio a la misma clase → 23505 (índice único parcial)', async () => {
    const socioId = await insertSocio();
    const claseId = await insertClase();
    await insertInscripcion(socioId, claseId, 'ACTIVA');

    expect(await pgErrorCode(insertInscripcion(socioId, claseId, 'ACTIVA'))).toBe('23505');
  });

  it('una inscripción CANCELADA no impide otra ACTIVA a la misma clase (RF-47)', async () => {
    const socioId = await insertSocio();
    const claseId = await insertClase();
    await insertInscripcion(socioId, claseId, 'CANCELADA');

    expect(await pgErrorCode(insertInscripcion(socioId, claseId, 'ACTIVA'))).toBeUndefined();
  });

  it('dos usuarios para el mismo socio → 23505 (registro simultáneo, caso 42)', async () => {
    const socioId = await insertSocio();
    const insertUsuario = (): Promise<unknown> =>
      dataSource.query(
        `INSERT INTO usuario (password_hash, rol, socio_id) VALUES ('hash', 'CLIENTE', $1)`,
        [socioId],
      );
    await insertUsuario();

    expect(await pgErrorCode(insertUsuario())).toBe('23505');
  });

  it('el email de socio es único → 23505 (RF-17)', async () => {
    await insertSocio('ana@gym.com');

    expect(await pgErrorCode(insertSocio('ana@gym.com'))).toBe('23505');
  });

  it('un email con mayúsculas no se puede guardar → 23514 (RF-57, red de seguridad)', async () => {
    expect(await pgErrorCode(insertSocio('Ana@Gym.com'))).toBe('23514');
  });

  it('un cupo fuera de 1–500 no se puede guardar → 23514 (RF-56, red de seguridad)', async () => {
    const claseId = await insertClase();

    expect(
      await pgErrorCode(dataSource.query(`UPDATE clase SET cupo = 0 WHERE id = $1`, [claseId])),
    ).toBe('23514');
  });

  it('el runner confirma los cambios si la función termina bien', async () => {
    const runner = app.get(TransactionRunner);

    await runner.run((tx) => tx.insert(Socio, { nombre: 'Ana', email: 'ana@gym.com' }));

    expect(await dataSource.getRepository(Socio).count()).toBe(1);
  });

  it('el runner deshace todo si la función tira error (RNF-1)', async () => {
    const runner = app.get(TransactionRunner);

    await expect(
      runner.run(async (tx) => {
        await tx.insert(Socio, { nombre: 'Ana', email: 'ana@gym.com' });
        throw new Error('falla provocada');
      }),
    ).rejects.toThrow('falla provocada');

    expect(await dataSource.getRepository(Socio).count()).toBe(0);
  });

  it('numeric llega como texto y date como AAAA-MM-DD (hallazgos del plan)', async () => {
    const socioId = await insertSocio();
    const plan = await dataSource
      .getRepository(Plan)
      .save({ nombre: 'Mensual', precioMensual: '1500.50', duracionDias: 30 });
    await dataSource.getRepository(Cuota).save({
      socioId,
      planId: plan.id,
      periodo: '2026-12-11',
      fechaFin: '2027-01-09',
      monto: '1500.50',
    });

    const leidoPlan = await dataSource.getRepository(Plan).findOneByOrFail({ id: plan.id });
    const leidaCuota = await dataSource.getRepository(Cuota).findOneByOrFail({ socioId });

    expect(leidoPlan.precioMensual).toBe('1500.50');
    expect(leidaCuota.periodo).toBe('2026-12-11');
    expect(leidaCuota.fechaFin).toBe('2027-01-09');
    expect(leidaCuota.estado).toBe('PENDIENTE');
  });
});
