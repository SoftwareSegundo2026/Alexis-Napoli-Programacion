import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Plan de pago (DOMINIO §1): diario, semanal o mensual. */
@Entity({ name: 'plan' })
export class Plan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  /**
   * Precio del plan por toda su duración (spec, decisión 4). PostgreSQL
   * devuelve `numeric` como texto (`'1500.50'`) para no perder decimales:
   * se convierte a número en el DTO de salida.
   */
  @Column({ name: 'precio_mensual', type: 'numeric', precision: 10, scale: 2 })
  precioMensual: string;

  @Column({ name: 'duracion_dias', type: 'integer' })
  duracionDias: number;
}
