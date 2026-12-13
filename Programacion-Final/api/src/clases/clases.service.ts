import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Paginated } from '../common/pagination/paginated.js';
import { isForeignKeyViolation } from '../database/postgres-errors.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import { type ClaseDatos, ClasesRepository } from './clases.repository.js';
import type { ClaseBodyDto, ClaseResponseDto } from './dto/clase.dto.js';
import type { ClasesQueryDto } from './dto/clases-query.dto.js';
import type { Clase } from './entities/clase.entity.js';

export const CLASE_NOT_FOUND = 'Clase no encontrada';
export const INSTRUCTOR_NOT_FOUND = 'Instructor no encontrado';
export const CUPO_MENOR_QUE_INSCRIPTOS =
  'El cupo no puede ser menor que la cantidad de inscripciones activas de la clase';
export const CLASE_CON_INSCRIPCIONES = 'La clase tiene inscripciones: no se puede borrar';

/** Reglas de las clases (RF-25 a RF-30). */
@Injectable()
export class ClasesService {
  constructor(
    private readonly clases: ClasesRepository,
    private readonly runner: TransactionRunner,
  ) {}

  async list(query: ClasesQueryDto): Promise<Paginated<ClaseResponseDto>> {
    const [clases, total] = await this.clases.findPage(query);
    const activas = await this.clases.countActivas(clases.map((clase) => clase.id));
    return {
      data: clases.map((clase) => toResponse(clase, activas.get(clase.id) ?? 0)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findOne(id: number): Promise<ClaseResponseDto> {
    const clase = await this.clases.findById(id);
    if (clase === null) {
      throw new NotFoundException(CLASE_NOT_FOUND);
    }
    const activas = await this.clases.countActivas([id]);
    return toResponse(clase, activas.get(id) ?? 0);
  }

  /** Alta (RF-28): el instructor tiene que existir (404). Una clase nueva no tiene inscriptos. */
  async create(dto: ClaseBodyDto): Promise<ClaseResponseDto> {
    const datos = toDatos(dto);
    if (!(await this.clases.instructorExists(datos.instructorId))) {
      throw new NotFoundException(INSTRUCTOR_NOT_FOUND);
    }
    return toResponse(await this.clases.insert(datos), 0);
  }

  /**
   * Edición (RF-29) en una transacción con la clase bloqueada: así, entre
   * contar los inscriptos y guardar el cupo nuevo no entra ninguna
   * inscripción (RNF-2, caso 38). Orden: clase (404) → instructor (404) →
   * cupo menor que los activos (409).
   */
  async update(id: number, dto: ClaseBodyDto): Promise<ClaseResponseDto> {
    const datos = toDatos(dto);
    return this.runner.run(async (tx) => {
      if ((await this.clases.lockById(tx, id)) === null) {
        throw new NotFoundException(CLASE_NOT_FOUND);
      }
      if (!(await this.clases.instructorExists(datos.instructorId, tx))) {
        throw new NotFoundException(INSTRUCTOR_NOT_FOUND);
      }
      const inscriptos = (await this.clases.countActivas([id], tx)).get(id) ?? 0;
      if (datos.cupo < inscriptos) {
        throw new ConflictException(CUPO_MENOR_QUE_INSCRIPTOS);
      }
      await this.clases.update(tx, id, datos);
      return { id, ...datos, inscriptos, cupoDisponible: datos.cupo - inscriptos };
    });
  }

  /**
   * Borrado (RF-30): solo si la clase no tuvo nunca inscripciones (se
   * conserva el historial). Si una se crea en el medio, la clave foránea lo
   * impide (`23503`) → 409.
   */
  async remove(id: number): Promise<void> {
    if ((await this.clases.findById(id)) === null) {
      throw new NotFoundException(CLASE_NOT_FOUND);
    }
    if (await this.clases.hasInscripciones(id)) {
      throw new ConflictException(CLASE_CON_INSCRIPCIONES);
    }
    try {
      await this.clases.delete(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(CLASE_CON_INSCRIPCIONES);
      }
      throw error;
    }
  }
}

function toDatos(dto: ClaseBodyDto): ClaseDatos {
  return {
    nombre: dto.nombre,
    instructorId: dto.instructorId,
    diaSemana: dto.diaSemana,
    hora: dto.hora,
    cupo: dto.cupo,
  };
}

/** `cupoDisponible = cupo − inscriptos` (DOMINIO §8, plan decisión 5). */
function toResponse(clase: Clase, inscriptos: number): ClaseResponseDto {
  return {
    id: clase.id,
    nombre: clase.nombre,
    instructorId: clase.instructorId,
    diaSemana: clase.diaSemana,
    hora: clase.hora,
    cupo: clase.cupo,
    inscriptos,
    cupoDisponible: clase.cupo - inscriptos,
  };
}
