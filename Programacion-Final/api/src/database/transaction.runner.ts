import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

/**
 * Abre una transacción y le pasa su `EntityManager` (`tx`) a la función (plan,
 * decisión 3; RNF-1). El service escribe la regla y les pasa `tx` a los
 * repositorios; si algo tira error adentro, se deshace todo (rollback). Así
 * la regla queda en el service y el SQL en el repositorio. En los tests
 * unitarios se reemplaza por uno que solo llama a la función.
 */
@Injectable()
export class TransactionRunner {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.dataSource.transaction(work);
  }
}
