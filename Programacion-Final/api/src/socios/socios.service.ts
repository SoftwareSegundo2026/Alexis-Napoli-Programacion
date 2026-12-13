import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Paginated } from '../common/pagination/paginated.js';
import { normalizeEmail } from '../common/validation/normalize-email.js';
import { isUniqueViolation } from '../database/postgres-errors.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import type { CreateSocioDto, UpdateSocioDto } from './dto/socio-body.dto.js';
import type { SocioResponseDto } from './dto/socio-response.dto.js';
import type { SociosQueryDto } from './dto/socios-query.dto.js';
import type { Socio } from './entities/socio.entity.js';
import { type SocioDatos, SociosRepository } from './socios.repository.js';

export const SOCIO_NOT_FOUND = 'Socio no encontrado';
export const EMAIL_IN_USE = 'Ya existe un socio con ese email';

/** Reglas de los socios (RF-10 a RF-18). */
@Injectable()
export class SociosService {
  constructor(
    private readonly socios: SociosRepository,
    private readonly runner: TransactionRunner,
  ) {}

  async list(query: SociosQueryDto): Promise<Paginated<SocioResponseDto>> {
    const [socios, total] = await this.socios.findPage(query);
    return { data: socios.map(toResponse), total, page: query.page, limit: query.limit };
  }

  async findOne(id: number): Promise<SocioResponseDto> {
    return toResponse(await this.findActive(id));
  }

  /** Alta (RF-14): `ACTIVO` si no se indica; email único entre TODOS los socios (RF-17). */
  async create(dto: CreateSocioDto): Promise<SocioResponseDto> {
    const datos: SocioDatos = {
      nombre: dto.nombre,
      email: normalizeEmail(dto.email),
      estado: dto.estado ?? 'ACTIVO',
    };
    await this.ensureEmailFree(datos.email);
    const socio = await this.withUniqueEmail(() => this.socios.insert(datos));
    return toResponse(socio);
  }

  /** Edición (RF-16): primero 404 (socio inexistente o dado de baja), después 409 (RF-17). */
  async update(id: number, dto: UpdateSocioDto): Promise<SocioResponseDto> {
    await this.findActive(id);
    const datos: SocioDatos = {
      nombre: dto.nombre,
      email: normalizeEmail(dto.email),
      estado: dto.estado,
    };
    await this.ensureEmailFree(datos.email, id);
    await this.withUniqueEmail(() => this.socios.update(id, datos));
    return { id, ...datos };
  }

  /**
   * Baja lógica (RF-18) en UNA transacción (RNF-1): bloquea el socio, marca
   * la fecha de baja y cancela sus inscripciones activas (eso libera los
   * cupos, que se calculan contando las activas). Si algo falla, no cambia
   * nada. Un socio ya dado de baja responde 404 (caso 18).
   */
  async remove(id: number): Promise<void> {
    await this.runner.run(async (tx) => {
      const socio = await this.socios.lockById(tx, id);
      if (socio === null || socio.fechaBaja !== null) {
        throw new NotFoundException(SOCIO_NOT_FOUND);
      }
      await this.socios.markBaja(tx, id);
      await this.socios.cancelActiveInscripciones(tx, id);
    });
  }

  private async findActive(id: number): Promise<Socio> {
    const socio = await this.socios.findActiveById(id);
    if (socio === null) {
      throw new NotFoundException(SOCIO_NOT_FOUND);
    }
    return socio;
  }

  private async ensureEmailFree(email: string, exceptId?: number): Promise<void> {
    if (await this.socios.emailInUse(email, exceptId)) {
      throw new ConflictException(EMAIL_IN_USE);
    }
  }

  /**
   * Red de seguridad: si entre la verificación y la escritura otro pedido
   * guardó el mismo email, la base lo rechaza (`23505`) y se responde 409.
   */
  private async withUniqueEmail<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(EMAIL_IN_USE);
      }
      throw error;
    }
  }
}

function toResponse(socio: Socio): SocioResponseDto {
  return { id: socio.id, nombre: socio.nombre, email: socio.email, estado: socio.estado };
}
