import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { offsetOf } from '../common/pagination/paginated.js';
import { Inscripcion } from '../inscripciones/entities/inscripcion.entity.js';
import { Instructor } from '../instructores/entities/instructor.entity.js';
import type { ClasesQueryDto } from './dto/clases-query.dto.js';
import { Clase, type DiaSemana } from './entities/clase.entity.js';

export interface ClaseDatos {
  nombre: string;
  instructorId: number;
  diaSemana: DiaSemana;
  hora: string;
  cupo: number;
}

/** Inscripciones ACTIVA de la clase `clase` (para usar dentro de un WHERE). */
const ACTIVAS_DE_LA_CLASE = `(SELECT COUNT(*) FROM inscripcion i
  WHERE i.clase_id = clase.id AND i.estado = 'ACTIVA')`;

/**
 * Acceso a datos de las clases (capa repository). El cupo disponible no se
 * guarda: se cuenta (plan, decisión 5). Las reglas, en `ClasesService`.
 */
@Injectable()
export class ClasesRepository {
  constructor(private readonly dataSource: DataSource) {}

  /** Página de clases por id con los filtros pedidos, y el total sin paginar (RF-25, RF-26). */
  findPage(query: ClasesQueryDto): Promise<[Clase[], number]> {
    const qb = this.dataSource.createQueryBuilder(Clase, 'clase');
    if (query.diaSemana !== undefined) {
      qb.andWhere('clase.diaSemana = :diaSemana', { diaSemana: query.diaSemana });
    }
    if (query.instructorId !== undefined) {
      qb.andWhere('clase.instructorId = :instructorId', { instructorId: query.instructorId });
    }
    if (query.conCupo === 'true') {
      qb.andWhere(`clase.cupo > ${ACTIVAS_DE_LA_CLASE}`);
    }
    return qb
      .orderBy('clase.id', 'ASC')
      .skip(offsetOf(query.page, query.limit))
      .take(query.limit)
      .getManyAndCount();
  }

  findById(id: number): Promise<Clase | null> {
    return this.dataSource.manager.findOneBy(Clase, { id });
  }

  /**
   * Inscripciones ACTIVA por clase, para las clases pedidas (las que no
   * tienen ninguna no aparecen en el mapa). Con `tx`, dentro de la transacción.
   */
  async countActivas(claseIds: number[], tx?: EntityManager): Promise<Map<number, number>> {
    if (claseIds.length === 0) {
      return new Map();
    }
    const rows = await (tx ?? this.dataSource.manager)
      .createQueryBuilder(Inscripcion, 'inscripcion')
      .select('inscripcion.claseId', 'claseId')
      .addSelect('COUNT(*)', 'cantidad')
      .where({ claseId: In(claseIds), estado: 'ACTIVA' })
      .groupBy('inscripcion.claseId')
      .getRawMany<{ claseId: number; cantidad: string }>();
    // COUNT(*) de PostgreSQL es bigint: `pg` lo entrega como texto.
    return new Map(rows.map((row) => [Number(row.claseId), Number(row.cantidad)]));
  }

  instructorExists(instructorId: number, tx?: EntityManager): Promise<boolean> {
    return (tx ?? this.dataSource.manager).exists(Instructor, { where: { id: instructorId } });
  }

  insert(datos: ClaseDatos): Promise<Clase> {
    const manager = this.dataSource.manager;
    return manager.save(manager.create(Clase, datos));
  }

  /**
   * Busca la clase y BLOQUEA su fila hasta el fin de la transacción (`FOR
   * UPDATE`, plan decisión 4): mientras se compara el cupo nuevo con los
   * inscriptos, ninguna inscripción a esta clase puede colarse (RNF-2).
   */
  lockById(tx: EntityManager, id: number): Promise<Clase | null> {
    return tx
      .createQueryBuilder(Clase, 'clase')
      .setLock('pessimistic_write')
      .where('clase.id = :id', { id })
      .getOne();
  }

  async update(tx: EntityManager, id: number, datos: ClaseDatos): Promise<void> {
    await tx.update(Clase, { id }, datos);
  }

  /** `true` si la clase tiene alguna inscripción, activa o cancelada (RF-30). */
  hasInscripciones(id: number): Promise<boolean> {
    return this.dataSource.manager.exists(Inscripcion, { where: { claseId: id } });
  }

  async delete(id: number): Promise<void> {
    await this.dataSource.manager.delete(Clase, { id });
  }
}
