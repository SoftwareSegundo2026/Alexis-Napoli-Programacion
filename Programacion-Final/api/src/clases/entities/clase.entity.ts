import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Instructor } from '../../instructores/entities/instructor.entity.js';

export const DIAS_SEMANA = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
] as const;
export type DiaSemana = (typeof DIAS_SEMANA)[number];

/**
 * Clase semanal (DOMINIO §1). `cupo` es el máximo y no cambia al inscribir:
 * el cupo disponible se calcula (`cupo − inscripciones ACTIVA`, plan decisión 5).
 */
@Entity({ name: 'clase' })
export class Clase {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ name: 'instructor_id', type: 'integer' })
  instructorId: number;

  /** Relación 1-N Instructor → Clase (DOMINIO §2). */
  @ManyToOne(() => Instructor)
  @JoinColumn({ name: 'instructor_id' })
  instructor?: Instructor;

  @Column({ name: 'dia_semana', type: 'varchar', length: 9 })
  diaSemana: DiaSemana;

  /** `HH:MM`, de 00:00 a 23:59. */
  @Column({ type: 'char', length: 5 })
  hora: string;

  @Column({ type: 'integer' })
  cupo: number;
}
