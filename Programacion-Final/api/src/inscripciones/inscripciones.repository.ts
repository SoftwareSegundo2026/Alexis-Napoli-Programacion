import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Clase } from '../clases/entities/clase.entity.js';
import { offsetOf } from '../common/pagination/paginated.js';
import { Cuota } from '../cuotas/entities/cuota.entity.js';
import { Socio } from '../socios/entities/socio.entity.js';
import { Inscripcion, type EstadoInscripcion } from './entities/inscripcion.entity.js';

/** Filtros del listado, ya resueltos por el service (el `CLIENTE` con su socio). */
export interface InscripcionesFiltros {
  page: number;
  limit: number;
  claseId?: number;
  socioId?: number;
  estado?: EstadoInscripcion;
}

/** Datos de una inscripción nueva (nace `ACTIVA`). */
export interface InscripcionNueva {
  socioId: number;
  claseId: number;
  fecha: Date;
}

/**
 * Acceso a datos de las inscripciones (capa repository). Las reglas (orden de
 * los errores, cupo, cuota) las decide `InscripcionesService`. Los bloqueos se
 * piden siempre en el mismo orden, socio → clase (plan, decisión 4), así dos
 * transacciones nunca se esperan en círculo.
 */
@Injectable()
export class InscripcionesRepository {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Busca el socio (también si está dado de baja) y BLOQUEA su fila hasta el
   * fin de la transacción: una baja o una segunda inscripción simultánea del
   * mismo socio espera a que termine esta (RNF-2, casos 13 y 37).
   */
  lockSocio(tx: EntityManager, socioId: number): Promise<Socio | null> {
    return tx
      .createQueryBuilder(Socio, 'socio')
      .setLock('pessimistic_write')
      .where('socio.id = :socioId', { socioId })
      .getOne();
  }

  /**
   * Busca la clase y BLOQUEA su fila: entre contar los inscriptos y crear la
   * inscripción no entra ninguna otra a esta clase, ni una edición del cupo
   * (RNF-2, casos 12 y 38).
   */
  lockClase(tx: EntityManager, claseId: number): Promise<Clase | null> {
    return tx
      .createQueryBuilder(Clase, 'clase')
      .setLock('pessimistic_write')
      .where('clase.id = :claseId', { claseId })
      .getOne();
  }

  /** `true` si el socio tiene una cuota `PAGA` con `periodo ≤ hoy ≤ fechaFin` (RF-40). */
  hasCuotaPagaQueCubre(tx: EntityManager, socioId: number, hoy: string): Promise<boolean> {
    return tx
      .createQueryBuilder(Cuota, 'cuota')
      .where('cuota.socioId = :socioId', { socioId })
      .andWhere(`cuota.estado = 'PAGA'`)
      .andWhere('cuota.periodo <= :hoy', { hoy })
      .andWhere('cuota.fechaFin >= :hoy', { hoy })
      .getExists();
  }

  /** `true` si el socio ya tiene una inscripción `ACTIVA` en la clase (RF-41). */
  hasActiva(tx: EntityManager, socioId: number, claseId: number): Promise<boolean> {
    return tx.exists(Inscripcion, { where: { socioId, claseId, estado: 'ACTIVA' } });
  }

  /** Inscripciones `ACTIVA` de la clase (el cupo disponible se calcula, plan decisión 5). */
  countActivas(tx: EntityManager, claseId: number): Promise<number> {
    return tx.count(Inscripcion, { where: { claseId, estado: 'ACTIVA' } });
  }

  insert(tx: EntityManager, datos: InscripcionNueva): Promise<Inscripcion> {
    return tx.save(tx.create(Inscripcion, { ...datos, estado: 'ACTIVA' }));
  }

  /** Busca la inscripción y BLOQUEA su fila: la segunda de dos cancelaciones la ve `CANCELADA` (caso 36). */
  lockById(tx: EntityManager, id: number): Promise<Inscripcion | null> {
    return tx
      .createQueryBuilder(Inscripcion, 'inscripcion')
      .setLock('pessimistic_write')
      .where('inscripcion.id = :id', { id })
      .getOne();
  }

  async markCancelada(tx: EntityManager, id: number): Promise<void> {
    await tx.update(Inscripcion, { id }, { estado: 'CANCELADA' });
  }

  /**
   * Página de inscripciones por id con los filtros (RF-48). Incluye las de
   * socios dados de baja: es el historial que el `ADMIN` ve al filtrar (RF-59).
   */
  findPage(query: InscripcionesFiltros): Promise<[Inscripcion[], number]> {
    const qb = this.dataSource.createQueryBuilder(Inscripcion, 'inscripcion');
    if (query.claseId !== undefined) {
      qb.andWhere('inscripcion.claseId = :claseId', { claseId: query.claseId });
    }
    if (query.socioId !== undefined) {
      qb.andWhere('inscripcion.socioId = :socioId', { socioId: query.socioId });
    }
    if (query.estado !== undefined) {
      qb.andWhere('inscripcion.estado = :estado', { estado: query.estado });
    }
    return qb
      .orderBy('inscripcion.id', 'ASC')
      .skip(offsetOf(query.page, query.limit))
      .take(query.limit)
      .getManyAndCount();
  }

  findById(id: number): Promise<Inscripcion | null> {
    return this.dataSource.manager.findOneBy(Inscripcion, { id });
  }
}
