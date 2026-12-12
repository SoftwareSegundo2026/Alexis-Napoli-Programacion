import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Instructor que dicta clases (DOMINIO §1). */
@Entity({ name: 'instructor' })
export class Instructor {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'varchar', length: 100 })
  especialidad: string;
}
