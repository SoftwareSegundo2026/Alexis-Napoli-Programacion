import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Socio } from '../../socios/entities/socio.entity.js';

export const ROLES = ['ADMIN', 'CLIENTE'] as const;
export type Rol = (typeof ROLES)[number];

/**
 * Usuario de la API (plan, decisión 8). El `CLIENTE` está vinculado a un socio
 * (uno solo por socio) e inicia sesión con el email ACTUAL de ese socio, así
 * no hay dos copias del email. El `ADMIN` no tiene socio y guarda su email acá.
 */
@Entity({ name: 'usuario' })
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  /** Solo para el `ADMIN`; nulo para el `CLIENTE`. */
  @Column({ type: 'varchar', length: 254, nullable: true })
  email: string | null;

  /** Hash bcrypt: nunca sale en una respuesta (RF-6). */
  @Column({ name: 'password_hash', type: 'varchar', length: 100 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 7 })
  rol: Rol;

  /** Solo para el `CLIENTE`; nulo para el `ADMIN`. */
  @Column({ name: 'socio_id', type: 'integer', nullable: true })
  socioId: number | null;

  /** Se carga solo cuando se pide; `null` si el usuario no tiene socio (ADMIN). */
  @OneToOne(() => Socio)
  @JoinColumn({ name: 'socio_id' })
  socio?: Socio | null;
}
