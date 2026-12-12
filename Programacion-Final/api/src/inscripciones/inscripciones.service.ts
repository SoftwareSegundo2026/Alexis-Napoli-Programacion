import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/authenticated-request.js';
import { Clock } from '../common/clock.js';
import type { Paginated } from '../common/pagination/paginated.js';
import { isUniqueViolation } from '../database/postgres-errors.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import type { CreateInscripcionDto, InscripcionResponseDto } from './dto/inscripcion.dto.js';
import type { InscripcionesQueryDto } from './dto/inscripciones-query.dto.js';
import type { Inscripcion } from './entities/inscripcion.entity.js';
import { InscripcionesRepository } from './inscripciones.repository.js';

export const SOCIO_NOT_FOUND = 'Socio no encontrado';
export const CLASE_NOT_FOUND = 'Clase no encontrada';
export const INSCRIPCION_NOT_FOUND = 'Inscripción no encontrada';
/** Mensajes exactos de la spec (RF-39, RF-40). */
export const SOCIO_NO_ACTIVO = 'El socio no está activo';
export const CUOTA_IMPAGA = 'El socio no tiene una cuota paga que cubra la fecha de hoy';
export const YA_INSCRIPTO = 'El socio ya está inscripto en la clase';
export const SIN_CUPO = 'La clase no tiene cupo disponible';
export const YA_CANCELADA = 'La inscripción ya está cancelada';
export const INSCRIPCION_AJENA = 'Solo podés ver tus propias inscripciones';

/** Reglas de la inscripción, la cancelación y las consultas (RF-37 a RF-50, RF-55). */
@Injectable()
export class InscripcionesService {
  constructor(
    private readonly inscripciones: InscripcionesRepository,
    private readonly runner: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  /**
   * Inscribir (operación transaccional, DOMINIO §3). Todo corre en UNA
   * transacción: si algo falla, no queda nada (RF-44, RNF-1). Bloquea el socio
   * y después la clase (plan, decisión 4), así los pedidos simultáneos a la
   * misma clase se hacen de a uno y cada uno ve lo que dejó el anterior
   * (RNF-2). Orden de los errores (RF-43): socio 404 → clase 404 → socio no
   * activo 403 → cuota 403 → duplicada 409 → sin cupo 409.
   */
  async create(dto: CreateInscripcionDto): Promise<InscripcionResponseDto> {
    const hoy = this.clock.today();
    try {
      const inscripcion = await this.runner.run(async (tx) => {
        const socio = await this.inscripciones.lockSocio(tx, dto.socioId);
        if (socio === null || socio.fechaBaja !== null) {
          throw new NotFoundException(SOCIO_NOT_FOUND);
        }
        const clase = await this.inscripciones.lockClase(tx, dto.claseId);
        if (clase === null) {
          throw new NotFoundException(CLASE_NOT_FOUND);
        }
        if (socio.estado !== 'ACTIVO') {
          throw new ForbiddenException(SOCIO_NO_ACTIVO);
        }
        if (!(await this.inscripciones.hasCuotaPagaQueCubre(tx, socio.id, hoy))) {
          throw new ForbiddenException(CUOTA_IMPAGA);
        }
        if (await this.inscripciones.hasActiva(tx, socio.id, clase.id)) {
          throw new ConflictException(YA_INSCRIPTO);
        }
        if ((await this.inscripciones.countActivas(tx, clase.id)) >= clase.cupo) {
          throw new ConflictException(SIN_CUPO);
        }
        return this.inscripciones.insert(tx, { socioId: socio.id, claseId: clase.id, fecha: this.clock.now() });
      });
      return toResponse(inscripcion);
    } catch (error) {
      // Red de seguridad: el índice único parcial rechaza una segunda ACTIVA.
      if (isUniqueViolation(error)) {
        throw new ConflictException(YA_INSCRIPTO);
      }
      throw error;
    }
  }

  /**
   * Cancelar (RF-45, RF-46) en una transacción con la inscripción bloqueada:
   * de varias cancelaciones simultáneas solo la primera la encuentra `ACTIVA`.
   * El cupo disponible se calcula, así que sube solo.
   */
  async cancel(id: number): Promise<InscripcionResponseDto> {
    const inscripcion = await this.runner.run(async (tx) => {
      const encontrada = await this.inscripciones.lockById(tx, id);
      if (encontrada === null) {
        throw new NotFoundException(INSCRIPCION_NOT_FOUND);
      }
      if (encontrada.estado === 'CANCELADA') {
        throw new ConflictException(YA_CANCELADA);
      }
      await this.inscripciones.markCancelada(tx, id);
      return Object.assign(encontrada, { estado: 'CANCELADA' });
    });
    return toResponse(inscripcion);
  }

  /**
   * Listado (RF-48 a RF-50). Un `CLIENTE` ve solo las de su socio; si pide
   * otro `socioId` (exista o no) → 403 (RF-50 manda sobre RF-59).
   */
  async list(query: InscripcionesQueryDto, user: AuthenticatedUser): Promise<Paginated<InscripcionResponseDto>> {
    const [inscripciones, total] = await this.inscripciones.findPage({
      page: query.page,
      limit: query.limit,
      claseId: query.claseId,
      socioId: user.rol === 'ADMIN' ? query.socioId : propioSocioId(query.socioId, user),
      estado: query.estado,
    });
    return { data: inscripciones.map(toResponse), total, page: query.page, limit: query.limit };
  }

  /** Consulta por id (RF-55): el `ADMIN` ve todas; el `CLIENTE`, solo las suyas (ajena → 403). */
  async findOne(id: number, user: AuthenticatedUser): Promise<InscripcionResponseDto> {
    const inscripcion = await this.inscripciones.findById(id);
    if (inscripcion === null) {
      throw new NotFoundException(INSCRIPCION_NOT_FOUND);
    }
    if (user.rol !== 'ADMIN' && inscripcion.socioId !== user.socioId) {
      throw new ForbiddenException(INSCRIPCION_AJENA);
    }
    return toResponse(inscripcion);
  }
}

/** El socio del `CLIENTE`, o 403 si pidió el de otro. */
function propioSocioId(pedido: number | undefined, user: AuthenticatedUser): number {
  if (user.socioId === null || (pedido !== undefined && pedido !== user.socioId)) {
    throw new ForbiddenException(INSCRIPCION_AJENA);
  }
  return user.socioId;
}

function toResponse(inscripcion: Inscripcion): InscripcionResponseDto {
  return {
    id: inscripcion.id,
    claseId: inscripcion.claseId,
    socioId: inscripcion.socioId,
    fecha: inscripcion.fecha.toISOString(),
    estado: inscripcion.estado,
  };
}
