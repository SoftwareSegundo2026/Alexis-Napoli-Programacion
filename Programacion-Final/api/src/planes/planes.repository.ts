import { Injectable } from '@nestjs/common';
import { DataSource, Not } from 'typeorm';
import { Cuota } from '../cuotas/entities/cuota.entity.js';
import { Plan } from './entities/plan.entity.js';

/** Datos que se guardan: el precio va como texto (columna `numeric`, ver `Plan`). */
export interface PlanDatos {
  nombre: string;
  precioMensual: string;
  duracionDias: number;
}

/** Acceso a datos de los planes (capa repository). Las reglas, en `PlanesService`. */
@Injectable()
export class PlanesRepository {
  constructor(private readonly dataSource: DataSource) {}

  findAll(): Promise<Plan[]> {
    return this.dataSource.manager.find(Plan, { order: { id: 'ASC' } });
  }

  findById(id: number): Promise<Plan | null> {
    return this.dataSource.manager.findOneBy(Plan, { id });
  }

  /** `true` si otro plan ya tiene ese nombre (RF-21). */
  nameInUse(nombre: string, exceptId?: number): Promise<boolean> {
    return this.dataSource.manager.exists(Plan, {
      where: exceptId === undefined ? { nombre } : { nombre, id: Not(exceptId) },
    });
  }

  insert(datos: PlanDatos): Promise<Plan> {
    const manager = this.dataSource.manager;
    return manager.save(manager.create(Plan, datos));
  }

  async update(id: number, datos: PlanDatos): Promise<void> {
    await this.dataSource.manager.update(Plan, { id }, datos);
  }

  hasCuotas(id: number): Promise<boolean> {
    return this.dataSource.manager.exists(Cuota, { where: { planId: id } });
  }

  async delete(id: number): Promise<void> {
    await this.dataSource.manager.delete(Plan, { id });
  }
}
