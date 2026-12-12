import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migración inicial (RNF-7, plan decisión 13): las 7 tablas del modelo, con
 * sus claves foráneas, `CHECK` e índices. Está escrita a mano (no generada)
 * para que cada restricción se lea y se entienda. Las restricciones son la
 * red de seguridad de la base: aunque el código tuviera un error, los datos
 * inválidos no se pueden guardar.
 *
 * Las claves foráneas no borran en cascada (`RESTRICT` por defecto): borrar
 * un plan con cuotas, una clase con inscripciones o un instructor con clases
 * falla, y el historial se conserva (RF-22, RF-24, RF-30).
 */
export class Inicial1796947200000 implements MigrationInterface {
  name = 'Inicial1796947200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE socio (
        id serial PRIMARY KEY,
        nombre varchar(100) NOT NULL,
        email varchar(254) NOT NULL,
        estado varchar(10) NOT NULL DEFAULT 'ACTIVO',
        fecha_baja timestamptz NULL,
        CONSTRAINT uq_socio_email UNIQUE (email),
        CONSTRAINT ck_socio_email_minusculas CHECK (email = lower(email)),
        CONSTRAINT ck_socio_estado CHECK (estado IN ('ACTIVO', 'MOROSO', 'SUSPENDIDO'))
      )`);

    await queryRunner.query(`
      CREATE TABLE plan (
        id serial PRIMARY KEY,
        nombre varchar(100) NOT NULL,
        precio_mensual numeric(10, 2) NOT NULL,
        duracion_dias integer NOT NULL,
        CONSTRAINT uq_plan_nombre UNIQUE (nombre),
        CONSTRAINT ck_plan_precio CHECK (precio_mensual > 0 AND precio_mensual <= 1000000),
        CONSTRAINT ck_plan_duracion CHECK (duracion_dias BETWEEN 1 AND 365)
      )`);

    await queryRunner.query(`
      CREATE TABLE instructor (
        id serial PRIMARY KEY,
        nombre varchar(100) NOT NULL,
        especialidad varchar(100) NOT NULL
      )`);

    await queryRunner.query(`
      CREATE TABLE clase (
        id serial PRIMARY KEY,
        nombre varchar(100) NOT NULL,
        instructor_id integer NOT NULL,
        dia_semana varchar(9) NOT NULL,
        hora char(5) NOT NULL,
        cupo integer NOT NULL,
        CONSTRAINT fk_clase_instructor FOREIGN KEY (instructor_id) REFERENCES instructor (id),
        CONSTRAINT ck_clase_dia_semana CHECK (dia_semana IN
          ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO')),
        CONSTRAINT ck_clase_hora CHECK (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
        CONSTRAINT ck_clase_cupo CHECK (cupo BETWEEN 1 AND 500)
      )`);
    await queryRunner.query(`CREATE INDEX ix_clase_instructor ON clase (instructor_id)`);

    // VENCIDA no se guarda: se calcula al leer (plan, decisión 6).
    await queryRunner.query(`
      CREATE TABLE cuota (
        id serial PRIMARY KEY,
        socio_id integer NOT NULL,
        plan_id integer NOT NULL,
        periodo date NOT NULL,
        fecha_fin date NOT NULL,
        monto numeric(10, 2) NOT NULL,
        fecha_pago timestamptz NULL,
        estado varchar(9) NOT NULL DEFAULT 'PENDIENTE',
        CONSTRAINT fk_cuota_socio FOREIGN KEY (socio_id) REFERENCES socio (id),
        CONSTRAINT fk_cuota_plan FOREIGN KEY (plan_id) REFERENCES plan (id),
        CONSTRAINT ck_cuota_estado CHECK (estado IN ('PENDIENTE', 'PAGA')),
        CONSTRAINT ck_cuota_fechas CHECK (fecha_fin >= periodo),
        CONSTRAINT ck_cuota_monto CHECK (monto > 0),
        CONSTRAINT ck_cuota_pago CHECK ((estado = 'PAGA') = (fecha_pago IS NOT NULL))
      )`);
    await queryRunner.query(`CREATE INDEX ix_cuota_socio ON cuota (socio_id)`);
    await queryRunner.query(`CREATE INDEX ix_cuota_plan ON cuota (plan_id)`);

    await queryRunner.query(`
      CREATE TABLE inscripcion (
        id serial PRIMARY KEY,
        clase_id integer NOT NULL,
        socio_id integer NOT NULL,
        fecha timestamptz NOT NULL,
        estado varchar(9) NOT NULL DEFAULT 'ACTIVA',
        CONSTRAINT fk_inscripcion_clase FOREIGN KEY (clase_id) REFERENCES clase (id),
        CONSTRAINT fk_inscripcion_socio FOREIGN KEY (socio_id) REFERENCES socio (id),
        CONSTRAINT ck_inscripcion_estado CHECK (estado IN ('ACTIVA', 'CANCELADA'))
      )`);
    // Regla 3 (sin duplicados) también en la base: a lo sumo una inscripción
    // ACTIVA por socio y clase. Las CANCELADA no cuentan (RF-47).
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_inscripcion_activa
        ON inscripcion (socio_id, clase_id) WHERE estado = 'ACTIVA'`);
    await queryRunner.query(`CREATE INDEX ix_inscripcion_clase ON inscripcion (clase_id)`);

    // ADMIN: con email y sin socio. CLIENTE: con socio y sin email (inicia
    // sesión con el email actual de su socio, plan decisión 8).
    await queryRunner.query(`
      CREATE TABLE usuario (
        id serial PRIMARY KEY,
        email varchar(254) NULL,
        password_hash varchar(100) NOT NULL,
        rol varchar(7) NOT NULL,
        socio_id integer NULL,
        CONSTRAINT fk_usuario_socio FOREIGN KEY (socio_id) REFERENCES socio (id),
        CONSTRAINT uq_usuario_email UNIQUE (email),
        CONSTRAINT uq_usuario_socio UNIQUE (socio_id),
        CONSTRAINT ck_usuario_email_minusculas CHECK (email = lower(email)),
        CONSTRAINT ck_usuario_rol CHECK (
          (rol = 'ADMIN' AND socio_id IS NULL AND email IS NOT NULL)
          OR (rol = 'CLIENTE' AND socio_id IS NOT NULL AND email IS NULL)
        )
      )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE usuario`);
    await queryRunner.query(`DROP TABLE inscripcion`);
    await queryRunner.query(`DROP TABLE cuota`);
    await queryRunner.query(`DROP TABLE clase`);
    await queryRunner.query(`DROP TABLE instructor`);
    await queryRunner.query(`DROP TABLE plan`);
    await queryRunner.query(`DROP TABLE socio`);
  }
}
