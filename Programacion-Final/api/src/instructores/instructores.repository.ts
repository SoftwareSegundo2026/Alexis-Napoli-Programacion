import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Clase } from '../clases/entities/clase.entity.js';
import { Instructor } from './entities/instructor.entity.js';

export interface InstructorDatos {
  nombre: string;
  especialidad: string;
}

/** Acceso a datos de los instructores (capa repository). Las reglas, en `InstructoresService`. */
@Injectable()
export class InstructoresRepository {
  constructor(private readonly dataSource: DataSource) {}

  findAll(): Promise<Instructor[]> {
    return this.dataSource.manager.find(Instructor, { order: { id: 'ASC' } });
  }

  findById(id: number): Promise<Instructor | null> {
    return this.dataSource.manager.findOneBy(Instructor, { id });
  }

  insert(datos: InstructorDatos): Promise<Instructor> {
    const manager = this.dataSource.manager;
    return manager.save(manager.create(Instructor, datos));
  }

  async update(id: number, datos: InstructorDatos): Promise<void> {
    await this.dataSource.manager.update(Instructor, { id }, datos);
  }

  hasClases(id: number): Promise<boolean> {
    return this.dataSource.manager.exists(Clase, { where: { instructorId: id } });
  }

  async delete(id: number): Promise<void> {
    await this.dataSource.manager.delete(Instructor, { id });
  }
}
