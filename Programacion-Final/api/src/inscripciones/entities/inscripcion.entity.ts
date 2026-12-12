import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Clase } from '../../clases/entities/clase.entity.js';
import { Socio } from '../../socios/entities/socio.entity.js';

export const ESTADOS_INSCRIPCION = ['ACTIVA', 'CANCELADA'] as const;
export type EstadoInscripcion = (typeof ESTADOS_INSCRIPCION)[number];

/**
 * Inscripción de un socio a una clase (DOMINIO §1). Es la tabla intermedia de
 * la relación N-N Clase ↔ Socio (DOMINIO §2). La base impide dos `ACTIVA` del
 * mismo socio en la misma clase (índice único parcial, plan decisión 4).
 */
@Entity({ name: 'inscripcion' })
export class Inscripcion {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'clase_id', type: 'integer' })
  claseId: number;

  /** Relación 1-N Clase → Inscripcion (DOMINIO §2). */
  @ManyToOne(() => Clase)
  @JoinColumn({ name: 'clase_id' })
  clase?: Clase;

  @Column({ name: 'socio_id', type: 'integer' })
  socioId: number;

  @ManyToOne(() => Socio)
  @JoinColumn({ name: 'socio_id' })
  socio?: Socio;

  /** Momento de la inscripción. */
  @Column({ type: 'timestamptz' })
  fecha: Date;

  @Column({ type: 'varchar', length: 9, default: 'ACTIVA' })
  estado: EstadoInscripcion;
}
