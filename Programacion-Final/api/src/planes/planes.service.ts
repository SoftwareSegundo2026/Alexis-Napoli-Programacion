import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isForeignKeyViolation, isUniqueViolation } from '../database/postgres-errors.js';
import type { PlanBodyDto, PlanResponseDto } from './dto/plan.dto.js';
import type { Plan } from './entities/plan.entity.js';
import { type PlanDatos, PlanesRepository } from './planes.repository.js';

export const PLAN_NOT_FOUND = 'Plan no encontrado';
export const NOMBRE_IN_USE = 'Ya existe un plan con ese nombre';
export const PLAN_CON_CUOTAS = 'El plan tiene cuotas: no se puede borrar';

/** Reglas de los planes (RF-19 a RF-22). */
@Injectable()
export class PlanesService {
  constructor(private readonly planes: PlanesRepository) {}

  async findAll(): Promise<PlanResponseDto[]> {
    return (await this.planes.findAll()).map(toResponse);
  }

  async findOne(id: number): Promise<PlanResponseDto> {
    return toResponse(await this.findExisting(id));
  }

  async create(dto: PlanBodyDto): Promise<PlanResponseDto> {
    const datos = toDatos(dto);
    await this.ensureNameFree(datos.nombre);
    return toResponse(await this.withUniqueName(() => this.planes.insert(datos)));
  }

  /** Edición: primero 404, después 409 por nombre (RF-21). */
  async update(id: number, dto: PlanBodyDto): Promise<PlanResponseDto> {
    await this.findExisting(id);
    const datos = toDatos(dto);
    await this.ensureNameFree(datos.nombre, id);
    await this.withUniqueName(() => this.planes.update(id, datos));
    return { id, nombre: dto.nombre, precioMensual: dto.precioMensual, duracionDias: dto.duracionDias };
  }

  /**
   * Borrado (RF-22): solo si el plan no tiene cuotas. Si una cuota se crea
   * entre la verificación y el borrado, la clave foránea lo impide (`23503`)
   * y también se responde 409.
   */
  async remove(id: number): Promise<void> {
    await this.findExisting(id);
    if (await this.planes.hasCuotas(id)) {
      throw new ConflictException(PLAN_CON_CUOTAS);
    }
    try {
      await this.planes.delete(id);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(PLAN_CON_CUOTAS);
      }
      throw error;
    }
  }

  private async findExisting(id: number): Promise<Plan> {
    const plan = await this.planes.findById(id);
    if (plan === null) {
      throw new NotFoundException(PLAN_NOT_FOUND);
    }
    return plan;
  }

  private async ensureNameFree(nombre: string, exceptId?: number): Promise<void> {
    if (await this.planes.nameInUse(nombre, exceptId)) {
      throw new ConflictException(NOMBRE_IN_USE);
    }
  }

  /** Red de seguridad del nombre único: `23505` → 409. */
  private async withUniqueName<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(NOMBRE_IN_USE);
      }
      throw error;
    }
  }
}

/** El precio se guarda como texto con 2 decimales: la columna es `numeric(10,2)`. */
function toDatos(dto: PlanBodyDto): PlanDatos {
  return { nombre: dto.nombre, precioMensual: dto.precioMensual.toFixed(2), duracionDias: dto.duracionDias };
}

/** PostgreSQL devuelve `numeric` como texto: se convierte a número al responder. */
function toResponse(plan: Plan): PlanResponseDto {
  return {
    id: plan.id,
    nombre: plan.nombre,
    precioMensual: Number(plan.precioMensual),
    duracionDias: plan.duracionDias,
  };
}
