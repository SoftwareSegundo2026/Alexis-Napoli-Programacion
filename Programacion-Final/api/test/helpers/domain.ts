import type { DataSource } from 'typeorm';

/**
 * Datos del dominio insertados directo en la base, para preparar escenarios
 * antes de que existan sus rutas (clases en T6, inscripciones en T8).
 */

/** Crea un instructor y devuelve su id. */
export async function insertInstructor(dataSource: DataSource, nombre = 'Instructor de prueba'): Promise<number> {
  const rows: { id: number }[] = await dataSource.query(
    `INSERT INTO instructor (nombre, especialidad) VALUES ($1, 'Funcional') RETURNING id`,
    [nombre],
  );
  return rows[0].id;
}

/**
 * Crea una clase con ese cupo; devuelve su id. Sin `instructorId`, crea
 * también un instructor para ella.
 */
export async function insertClase(
  dataSource: DataSource,
  cupo = 10,
  nombre = 'Funcional',
  instructorId?: number,
): Promise<number> {
  const clases: { id: number }[] = await dataSource.query(
    `INSERT INTO clase (nombre, instructor_id, dia_semana, hora, cupo)
     VALUES ($1, $2, 'LUNES', '18:00', $3) RETURNING id`,
    [nombre, instructorId ?? (await insertInstructor(dataSource)), cupo],
  );
  return clases[0].id;
}

/** Crea un plan y devuelve su id. */
export async function insertPlan(
  dataSource: DataSource,
  nombre = 'Mensual',
  precioMensual = '30000.00',
  duracionDias = 30,
): Promise<number> {
  const rows: { id: number }[] = await dataSource.query(
    `INSERT INTO plan (nombre, precio_mensual, duracion_dias) VALUES ($1, $2, $3) RETURNING id`,
    [nombre, precioMensual, duracionDias],
  );
  return rows[0].id;
}

/** Crea una cuota `PENDIENTE` del socio con ese plan, que empieza en `periodo`; devuelve su id. */
export async function insertCuota(
  dataSource: DataSource,
  socioId: number,
  planId: number,
  periodo = '2026-12-01',
): Promise<number> {
  const rows: { id: number }[] = await dataSource.query(
    `INSERT INTO cuota (socio_id, plan_id, periodo, fecha_fin, monto)
     SELECT $1, p.id, $3::date, $3::date + p.duracion_dias - 1, p.precio_mensual
     FROM plan p WHERE p.id = $2
     RETURNING id`,
    [socioId, planId, periodo],
  );
  return rows[0].id;
}

/** Marca `PAGA` una cuota (como si se hubiera pagado ahora). */
export async function pagarCuota(dataSource: DataSource, cuotaId: number): Promise<void> {
  await dataSource.query(`UPDATE cuota SET estado = 'PAGA', fecha_pago = now() WHERE id = $1`, [cuotaId]);
}

/** Cambia el estado de un socio (`ACTIVO`, `MOROSO`, `SUSPENDIDO`). */
export async function setEstadoSocio(dataSource: DataSource, socioId: number, estado: string): Promise<void> {
  await dataSource.query(`UPDATE socio SET estado = $2 WHERE id = $1`, [socioId, estado]);
}

/** Inscribe a un socio en una clase (por defecto `ACTIVA`); devuelve el id. */
export async function insertInscripcion(
  dataSource: DataSource,
  socioId: number,
  claseId: number,
  estado: 'ACTIVA' | 'CANCELADA' = 'ACTIVA',
): Promise<number> {
  const rows: { id: number }[] = await dataSource.query(
    `INSERT INTO inscripcion (socio_id, clase_id, fecha, estado) VALUES ($1, $2, now(), $3) RETURNING id`,
    [socioId, claseId, estado],
  );
  return rows[0].id;
}

/** Estado de cada inscripción del socio, por id. */
export async function estadosInscripciones(
  dataSource: DataSource,
  socioId: number,
): Promise<{ id: number; estado: string }[]> {
  return dataSource.query(
    `SELECT id, estado FROM inscripcion WHERE socio_id = $1 ORDER BY id`,
    [socioId],
  );
}
