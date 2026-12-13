import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isForeignKeyViolation } from '../database/postgres-errors.js';
import type { InstructorBodyDto, InstructorResponseDto } from './dto/instructor.dto.js';
import type { Instructor } from './entities/instructor.entity.js';
import { InstructoresRepository } from './instructores.repository.js';

export const INSTRUCTOR_NOT_FOUND = 'Instructor no encontrado';
export const INSTRUCTOR_CON_CLASES = 'El instructor tiene clases: no se puede borrar';

/** Reglas de los instructores (RF-23, RF-24). */
@Injectable()
export class InstructoresService {
  constructor(private readonly instructores: InstructoresRepository) {}

  async findAll(): Promise<InstructorResponseDto[]> {
    return (await this.instructores.findAll()).map(toResponse);
  }

  async findOne(id: number): Promise<InstructorResponseDto> {
    return toResponse(await this.findExisting(id));
  }

  async create(dto: InstructorBodyDto): Promise<InstructorResponseDto> {
    const datos = { nombre: dto.nombre, especialidad: dto.especialidad };
    return toResponse(await this.instructores.insert(datos));
  }

  async update(id: number, dto: InstructorBodyDto): Promise<InstructorResponseDto> {
    await this.findExisting(id);
    const datos = { nombre: dto.nombre, especialidad: dto.especialidad };
    await this.instructores.update(id, datos);
    return { id, ...datos };
  }

  /**
   * Borrado (RF-24): solo si no tiene clases. Si una clase se crea entre la
   * verificación y el borrado, la clave foránea lo impide (`23503`) → 409.
   */
  async remove(id: number): Promise<void> {
    await this.findExisting(id);
    if (await this.instructores.hasClases(id)) {
      throw new ConflictException(INSTRUCTOR_CON_CLASES);
    }
    try {
      await this.instructores.delete(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(INSTRUCTOR_CON_CLASES);
      }
      throw error;
    }
  }

  private async findExisting(id: number): Promise<Instructor> {
    const instructor = await this.instructores.findById(id);
    if (instructor === null) {
      throw new NotFoundException(INSTRUCTOR_NOT_FOUND);
    }
    return instructor;
  }
}

function toResponse(instructor: Instructor): InstructorResponseDto {
  return { id: instructor.id, nombre: instructor.nombre, especialidad: instructor.especialidad };
}
