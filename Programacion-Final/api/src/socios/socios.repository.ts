import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, Not } from 'typeorm';
import { offsetOf } from '../common/pagination/paginated.js';
import { Inscripcion } from '../inscripciones/entities/inscripcion.entity.js';
import type { SociosQueryDto } from './dto/socios-query.dto.js';
import { Socio, type EstadoSocio } from './entities/socio.entity.js';

/** Datos que se guardan en el alta o la edición. */
export interface SocioDatos {
  nombre: string;
  email: string;
  estado: EstadoSocio;
}

/**
 * En `LIKE`/`ILIKE`, `%` y `_` son comodines. Se escapan (con `\`, el escape
 * por defecto de PostgreSQL) para que `buscar` encuentre el texto tal cual.
 */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

/**
 * Acceso a datos de los socios (capa repository, constitución principio 3).
 * Solo consulta y guarda: las reglas (404, 409, baja) las decide
 * `SociosService`. Las consultas "del padrón" filtran `fechaBaja IS NULL`
 * (plan, decisión 7); la unicidad del email mira a todos (RF-17).
 */
@Injectable()
export class SociosRepository {
  constructor(private readonly dataSource: DataSource) {}

  /** Página de socios en el padrón con los filtros y el orden pedidos, y el total sin paginar. */
  findPage(query: SociosQueryDto): Promise<[Socio[], number]> {
    const qb = this.dataSource
      .createQueryBuilder(Socio, 'socio')
      .where('socio.fechaBaja IS NULL');
    if (query.buscar !== undefined) {
      qb.andWhere('(socio.nombre ILIKE :patron OR socio.email ILIKE :patron)', {
        patron: `%${escapeLike(query.buscar)}%`,
      });
    }
    if (query.estado !== undefined) {
      qb.andWhere('socio.estado = :estado', { estado: query.estado });
    }
    qb.orderBy(`socio.${query.ordenarPor}`, query.orden === 'desc' ? 'DESC' : 'ASC');
    if (query.ordenarPor !== 'id') {
      // Desempate fijo: dos socios con el mismo nombre no cambian de página entre pedidos.
      qb.addOrderBy('socio.id', 'ASC');
    }
    return qb.skip(offsetOf(query.page, query.limit)).take(query.limit).getManyAndCount();
  }

  findActiveById(id: number): Promise<Socio | null> {
    return this.dataSource.manager.findOne(Socio, { where: { id, fechaBaja: IsNull() } });
  }

  /** `true` si otro socio (en el padrón o dado de baja) ya usa ese email (RF-17). */
  emailInUse(email: string, exceptId?: number): Promise<boolean> {
    return this.dataSource.manager.exists(Socio, {
      where: exceptId === undefined ? { email } : { email, id: Not(exceptId) },
    });
  }

  insert(datos: SocioDatos): Promise<Socio> {
    const manager = this.dataSource.manager;
    return manager.save(manager.create(Socio, datos));
  }

  async update(id: number, datos: SocioDatos): Promise<void> {
    await this.dataSource.manager.update(Socio, { id }, datos);
  }

  /**
   * Busca el socio (también si está dado de baja) y BLOQUEA su fila hasta el
   * fin de la transacción (`FOR UPDATE`, plan decisión 4): una segunda baja o
   * una inscripción simultánea del mismo socio espera a que termine esta.
   */
  lockById(tx: EntityManager, id: number): Promise<Socio | null> {
    return tx
      .createQueryBuilder(Socio, 'socio')
      .setLock('pessimistic_write')
      .where('socio.id = :id', { id })
      .getOne();
  }

  async markBaja(tx: EntityManager, id: number): Promise<void> {
    await tx.update(Socio, { id }, { fechaBaja: () => 'now()' });
  }

  /** Pasa a `CANCELADA` las inscripciones `ACTIVA` del socio; devuelve cuántas. */
  async cancelActiveInscripciones(tx: EntityManager, socioId: number): Promise<number> {
    const result = await tx.update(
      Inscripcion,
      { socioId, estado: 'ACTIVA' },
      { estado: 'CANCELADA' },
    );
    return result.affected ?? 0;
  }
}
