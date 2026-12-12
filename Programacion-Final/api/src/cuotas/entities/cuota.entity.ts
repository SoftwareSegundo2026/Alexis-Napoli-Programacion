import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Plan } from '../../planes/entities/plan.entity.js';
import { Socio } from '../../socios/entities/socio.entity.js';

/**
 * Estados que se GUARDAN. `VENCIDA` no se guarda: se informa al leer cuando
 * la cuota está `PENDIENTE` y su `fechaFin` ya pasó (RF-34, plan decisión 6).
 */
export const ESTADOS_CUOTA_GUARDADOS = ['PENDIENTE', 'PAGA'] as const;
export type EstadoCuotaGuardado = (typeof ESTADOS_CUOTA_GUARDADOS)[number];

/** Cuota de un socio (DOMINIO §1). Monto y fecha de fin quedan fijos al crearla (RF-31). */
@Entity({ name: 'cuota' })
export class Cuota {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'socio_id', type: 'integer' })
  socioId: number;

  @ManyToOne(() => Socio)
  @JoinColumn({ name: 'socio_id' })
  socio?: Socio;

  @Column({ name: 'plan_id', type: 'integer' })
  planId: number;

  /** Relación 1-N Plan → Cuota (DOMINIO §2). */
  @ManyToOne(() => Plan)
  @JoinColumn({ name: 'plan_id' })
  plan?: Plan;

  /** Primer día cubierto, `AAAA-MM-DD` (TypeORM devuelve `date` como texto). */
  @Column({ type: 'date' })
  periodo: string;

  /** Último día cubierto (`periodo + duracionDias − 1`), `AAAA-MM-DD`. */
  @Column({ name: 'fecha_fin', type: 'date' })
  fechaFin: string;

  /** `numeric` llega como texto (ver `Plan.precioMensual`). */
  @Column({ type: 'numeric', precision: 10, scale: 2 })
  monto: string;

  @Column({ name: 'fecha_pago', type: 'timestamptz', nullable: true })
  fechaPago: Date | null;

  @Column({ type: 'varchar', length: 9, default: 'PENDIENTE' })
  estado: EstadoCuotaGuardado;
}
