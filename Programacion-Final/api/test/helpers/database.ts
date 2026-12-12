import type { DataSource } from 'typeorm';

/**
 * Deja todas las tablas vacías y los ids empezando en 1, para que cada test
 * arranque igual sin depender de lo que dejó el anterior.
 */
export async function cleanDatabase(dataSource: DataSource): Promise<void> {
  await dataSource.query(
    `TRUNCATE usuario, inscripcion, cuota, clase, instructor, plan, socio
     RESTART IDENTITY CASCADE`,
  );
}
