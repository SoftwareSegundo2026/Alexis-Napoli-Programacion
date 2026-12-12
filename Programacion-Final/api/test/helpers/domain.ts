import type { DataSource } from 'typeorm';

/**
 * Datos del dominio insertados directo en la base, para preparar escenarios
 * antes de que existan sus rutas (clases en T6, inscripciones en T8).
 */

/** Crea un instructor y una clase con ese cupo; devuelve el id de la clase. */
export async function insertClase(dataSource: DataSource, cupo = 10, nombre = 'Funcional'): Promise<number> {
  const instructores: { id: number }[] = await dataSource.query(
    `INSERT INTO instructor (nombre, especialidad) VALUES ('Instructor de prueba', 'Funcional') RETURNING id`,
  );
  const clases: { id: number }[] = await dataSource.query(
    `INSERT INTO clase (nombre, instructor_id, dia_semana, hora, cupo)
     VALUES ($1, $2, 'LUNES', '18:00', $3) RETURNING id`,
    [nombre, instructores[0].id, cupo],
  );
  return clases[0].id;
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
