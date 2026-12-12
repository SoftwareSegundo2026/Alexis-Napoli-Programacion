import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Socio } from '../socios/entities/socio.entity.js';
import { Usuario } from './entities/usuario.entity.js';

/**
 * Acceso a datos de los usuarios (capa repository, constitución principio 3).
 * Solo consulta y guarda: las reglas (socio dado de baja, duplicado, rol)
 * las decide `AuthService`. Los métodos que reciben `tx` corren dentro de la
 * transacción que abrió el service.
 */
@Injectable()
export class UsuariosRepository {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Busca el socio de ese email (también si está dado de baja) y BLOQUEA su
   * fila hasta el fin de la transacción (`FOR UPDATE`). Dos registros
   * simultáneos del mismo socio quedan en fila: el segundo espera y ve el
   * usuario que creó el primero (RNF-2, caso 42).
   */
  lockSocioByEmail(tx: EntityManager, email: string): Promise<Socio | null> {
    return tx
      .createQueryBuilder(Socio, 'socio')
      .setLock('pessimistic_write')
      .where('socio.email = :email', { email })
      .getOne();
  }

  async existsForSocio(tx: EntityManager, socioId: number): Promise<boolean> {
    return tx.exists(Usuario, { where: { socioId } });
  }

  async insertCliente(tx: EntityManager, socioId: number, passwordHash: string): Promise<Usuario> {
    return tx.save(tx.create(Usuario, { rol: 'CLIENTE', socioId, email: null, passwordHash }));
  }

  /**
   * Usuario que inicia sesión con ese email: el `ADMIN` por su propio email,
   * el `CLIENTE` por el email ACTUAL de su socio (RF-4, plan decisión 8). Trae
   * el socio para que el service pueda ver si está dado de baja.
   */
  findByLoginEmail(email: string): Promise<Usuario | null> {
    return this.dataSource
      .createQueryBuilder(Usuario, 'usuario')
      .leftJoinAndSelect('usuario.socio', 'socio')
      .where('usuario.email = :email', { email })
      .orWhere('socio.email = :email', { email })
      .orderBy('usuario.id')
      .getOne();
  }

  findByIdWithSocio(id: number): Promise<Usuario | null> {
    return this.dataSource.manager.findOne(Usuario, {
      where: { id },
      relations: { socio: true },
    });
  }
}
