import { hash } from 'bcryptjs';
import type { DataSource } from 'typeorm';
import { BCRYPT_ROUNDS } from '../auth/auth.service.js';
import { addDays } from '../common/dates.js';
import type { EstadoSocio } from '../socios/entities/socio.entity.js';

/** Email del usuario ADMIN de ejemplo (se documenta en el README). */
export const SEED_ADMIN_EMAIL = 'admin@gym.com';

/** Largo permitido de las contraseñas (el mismo que el registro, RF-56). */
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;

export interface SeedPasswords {
  admin: string;
  cliente: string;
}

/** Cuota de ejemplo; `socio` y `plan` son ids (los ids empiezan en 1). */
export interface SeedCuota {
  socio: number;
  plan: number;
  periodo: string;
  fechaFin: string;
  pagada: boolean;
}

/** Todo lo que carga el seed, ya con las fechas calculadas. */
export interface SeedData {
  planes: { nombre: string; precioMensual: string; duracionDias: number }[];
  instructores: { nombre: string; especialidad: string }[];
  clases: { nombre: string; instructor: number; diaSemana: string; hora: string; cupo: number }[];
  socios: { nombre: string; email: string; estado: EstadoSocio }[];
  cuotas: SeedCuota[];
  /** Id del socio al que se vincula el usuario CLIENTE. */
  clienteSocio: number;
}

/**
 * Datos de ejemplo de RF-51 (DOMINIO §7). Función pura: las fechas salen de
 * `hoy`, así dos cargas el mismo día dan exactamente lo mismo (caso 43).
 * Planes (ids): 1 Diario, 2 Semanal, 3 Mensual.
 */
export function buildSeedData(hoy: string): SeedData {
  const planes = [
    { nombre: 'Diario', precioMensual: '1500.00', duracionDias: 1 },
    { nombre: 'Semanal', precioMensual: '9000.00', duracionDias: 7 },
    { nombre: 'Mensual', precioMensual: '30000.00', duracionDias: 30 },
  ];
  const cuota = (socio: number, plan: number, periodo: string, pagada: boolean): SeedCuota => ({
    socio,
    plan,
    periodo,
    fechaFin: addDays(periodo, planes[plan - 1].duracionDias - 1),
    pagada,
  });
  return {
    planes,
    instructores: [
      { nombre: 'Laura Gómez', especialidad: 'Yoga' },
      { nombre: 'Martín Pérez', especialidad: 'Funcional' },
    ],
    clases: [
      { nombre: 'Yoga', instructor: 1, diaSemana: 'LUNES', hora: '18:00', cupo: 10 },
      { nombre: 'Funcional', instructor: 2, diaSemana: 'MIERCOLES', hora: '19:30', cupo: 5 },
      { nombre: 'Spinning', instructor: 2, diaSemana: 'VIERNES', hora: '08:00', cupo: 3 },
    ],
    socios: [
      { nombre: 'Ana López', email: 'ana.lopez@gym.com', estado: 'ACTIVO' },
      { nombre: 'Bruno Díaz', email: 'bruno.diaz@gym.com', estado: 'ACTIVO' },
      { nombre: 'Carla Ruiz', email: 'carla.ruiz@gym.com', estado: 'MOROSO' },
      { nombre: 'Diego Sosa', email: 'diego.sosa@gym.com', estado: 'SUSPENDIDO' },
    ],
    cuotas: [
      // Ana: Mensual paga que cubre hoy, y la siguiente ya creada y pendiente.
      cuota(1, 3, addDays(hoy, -10), true),
      cuota(1, 3, addDays(hoy, 20), false),
      // Bruno: Semanal paga que empieza hoy.
      cuota(2, 2, hoy, true),
      // Carla: Mensual sin pagar que terminó hace 11 días → se informa VENCIDA.
      cuota(3, 3, addDays(hoy, -40), false),
      // Diego: una cuota vieja paga (historial).
      cuota(4, 3, addDays(hoy, -70), true),
    ],
    clienteSocio: 1,
  };
}

/**
 * Contraseñas de los usuarios de ejemplo, de `SEED_ADMIN_PASSWORD` y
 * `SEED_CLIENTE_PASSWORD` (plan, decisión 14): nunca escritas en el código.
 */
export function readSeedPasswords(env: Record<string, string | undefined>): SeedPasswords {
  return {
    admin: readPassword('SEED_ADMIN_PASSWORD', env.SEED_ADMIN_PASSWORD),
    cliente: readPassword('SEED_CLIENTE_PASSWORD', env.SEED_CLIENTE_PASSWORD),
  };
}

function readPassword(name: string, value: string | undefined): string {
  if (value === undefined || value.length < MIN_PASSWORD || value.length > MAX_PASSWORD) {
    throw new Error(
      `${name} falta o es inválida: tiene que tener entre ${MIN_PASSWORD} y ${MAX_PASSWORD} caracteres. ` +
        'Definila en el archivo .env (ver .env.example).',
    );
  }
  return value;
}

/**
 * Carga los datos de ejemplo (RF-51). **Borra todo lo que había**
 * (`TRUNCATE … RESTART IDENTITY`, así los ids vuelven a empezar en 1) y
 * recarga, en una sola transacción: si algo falla, la base queda como estaba.
 * La `fechaPago` de las cuotas pagas es el mediodía de su primer día, no
 * "ahora": así dos cargas el mismo día dejan exactamente lo mismo.
 */
export async function seed(dataSource: DataSource, hoy: string, passwords: SeedPasswords): Promise<void> {
  const data = buildSeedData(hoy);
  // Mismo costo que el registro. El hash va antes de abrir la transacción: bcrypt es lento a propósito.
  const adminHash = await hash(passwords.admin, BCRYPT_ROUNDS);
  const clienteHash = await hash(passwords.cliente, BCRYPT_ROUNDS);

  await dataSource.transaction(async (tx) => {
    await tx.query(
      `TRUNCATE usuario, inscripcion, cuota, clase, instructor, plan, socio RESTART IDENTITY CASCADE`,
    );
    for (const plan of data.planes) {
      await tx.query(`INSERT INTO plan (nombre, precio_mensual, duracion_dias) VALUES ($1, $2, $3)`, [
        plan.nombre,
        plan.precioMensual,
        plan.duracionDias,
      ]);
    }
    for (const instructor of data.instructores) {
      await tx.query(`INSERT INTO instructor (nombre, especialidad) VALUES ($1, $2)`, [
        instructor.nombre,
        instructor.especialidad,
      ]);
    }
    for (const clase of data.clases) {
      await tx.query(
        `INSERT INTO clase (nombre, instructor_id, dia_semana, hora, cupo) VALUES ($1, $2, $3, $4, $5)`,
        [clase.nombre, clase.instructor, clase.diaSemana, clase.hora, clase.cupo],
      );
    }
    for (const socio of data.socios) {
      await tx.query(`INSERT INTO socio (nombre, email, estado) VALUES ($1, $2, $3)`, [
        socio.nombre,
        socio.email,
        socio.estado,
      ]);
    }
    for (const cuota of data.cuotas) {
      await tx.query(
        `INSERT INTO cuota (socio_id, plan_id, periodo, fecha_fin, monto, estado, fecha_pago)
         SELECT $1, p.id, $3, $4, p.precio_mensual, $5, $6 FROM plan p WHERE p.id = $2`,
        [
          cuota.socio,
          cuota.plan,
          cuota.periodo,
          cuota.fechaFin,
          cuota.pagada ? 'PAGA' : 'PENDIENTE',
          cuota.pagada ? `${cuota.periodo}T12:00:00-03:00` : null,
        ],
      );
    }
    await tx.query(`INSERT INTO usuario (email, password_hash, rol) VALUES ($1, $2, 'ADMIN')`, [
      SEED_ADMIN_EMAIL,
      adminHash,
    ]);
    await tx.query(`INSERT INTO usuario (password_hash, rol, socio_id) VALUES ($1, 'CLIENTE', $2)`, [
      clienteHash,
      data.clienteSocio,
    ]);
  });
}
