import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { offsetOf } from '../common/pagination/paginated.js';
import { Plan } from '../planes/entities/plan.entity.js';
import { Socio } from '../socios/entities/socio.entity.js';
import type { CuotasQueryDto } from './dto/cuotas-query.dto.js';
import { Cuota } from './entities/cuota.entity.js';

/** Datos de una cuota nueva: monto y fecha de fin ya calculados (RF-31). */
export interface CuotaNueva {
  socioId: number;
  planId: number;
  periodo: string;
  fechaFin: string;
  monto: string;
}

/** Acceso a datos de las cuotas (capa repository). Las reglas, en `CuotasService`. */
@Injectable()
export class CuotasRepository {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Busca el socio (también si está dado de baja) y BLOQUEA su fila hasta el
   * fin de la transacción (plan, decisión 4): dos altas simultáneas del mismo
   * socio no pueden ver "sin superposición" las dos a la vez.
   */
  lockSocio(tx: EntityManager, socioId: number): Promise<Socio | null> {
    return tx
      .createQueryBuilder(Socio, 'socio')
      .setLock('pessimistic_write')
      .where('socio.id = :socioId', { socioId })
      .getOne();
  }

  findPlan(tx: EntityManager, planId: number): Promise<Plan | null> {
    return tx.findOneBy(Plan, { id: planId });
  }

  /**
   * `true` si otra cuota del socio cubre algún día de `periodo..fechaFin`.
   * Dos períodos con los extremos incluidos se superponen si cada uno empieza
   * antes (o el mismo día) de que termine el otro.
   */
  hasOverlap(tx: EntityManager, socioId: number, periodo: string, fechaFin: string): Promise<boolean> {
    return tx
      .createQueryBuilder(Cuota, 'cuota')
      .where('cuota.socioId = :socioId', { socioId })
      .andWhere('cuota.periodo <= :fechaFin', { fechaFin })
      .andWhere('cuota.fechaFin >= :periodo', { periodo })
      .getExists();
  }

  insert(tx: EntityManager, datos: CuotaNueva): Promise<Cuota> {
    return tx.save(tx.create(Cuota, { ...datos, estado: 'PENDIENTE', fechaPago: null }));
  }

  /**
   * Página de cuotas por id con los filtros (RF-33). `VENCIDA` no se guarda:
   * se traduce a "PENDIENTE con fecha de fin anterior a hoy" (plan, decisión 6).
   */
  findPage(query: CuotasQueryDto, hoy: string): Promise<[Cuota[], number]> {
    const qb = this.dataSource.createQueryBuilder(Cuota, 'cuota');
    if (query.socioId !== undefined) {
      qb.andWhere('cuota.socioId = :socioId', { socioId: query.socioId });
    }
    if (query.estado === 'PAGA') {
      qb.andWhere(`cuota.estado = 'PAGA'`);
    } else if (query.estado === 'PENDIENTE') {
      qb.andWhere(`cuota.estado = 'PENDIENTE'`).andWhere('cuota.fechaFin >= :hoy', { hoy });
    } else if (query.estado === 'VENCIDA') {
      qb.andWhere(`cuota.estado = 'PENDIENTE'`).andWhere('cuota.fechaFin < :hoy', { hoy });
    }
    return qb
      .orderBy('cuota.id', 'ASC')
      .skip(offsetOf(query.page, query.limit))
      .take(query.limit)
      .getManyAndCount();
  }

  findById(id: number): Promise<Cuota | null> {
    return this.dataSource.manager.findOneBy(Cuota, { id });
  }

  /** Busca la cuota y BLOQUEA su fila: dos pagos simultáneos no la pagan dos veces. */
  lockById(tx: EntityManager, id: number): Promise<Cuota | null> {
    return tx
      .createQueryBuilder(Cuota, 'cuota')
      .setLock('pessimistic_write')
      .where('cuota.id = :id', { id })
      .getOne();
  }

  findSocio(tx: EntityManager, socioId: number): Promise<Socio | null> {
    return tx.findOneBy(Socio, { id: socioId });
  }

  async markPaga(tx: EntityManager, id: number, fechaPago: Date): Promise<void> {
    await tx.update(Cuota, { id }, { estado: 'PAGA', fechaPago });
  }
}
