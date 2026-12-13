import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const ESTADOS_SOCIO = ['ACTIVO', 'MOROSO', 'SUSPENDIDO'] as const;
export type EstadoSocio = (typeof ESTADOS_SOCIO)[number];

/** Socio del gimnasio (DOMINIO §1). La baja es lógica: `fechaBaja` (plan, decisión 7). */
@Entity({ name: 'socio' })
export class Socio {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  /** Único y siempre en minúsculas (RF-17, RF-57). */
  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ type: 'varchar', length: 10, default: 'ACTIVO' })
  estado: EstadoSocio;

  /** Nula mientras el socio está en el padrón. */
  @Column({ name: 'fecha_baja', type: 'timestamptz', nullable: true })
  fechaBaja: Date | null;
}
