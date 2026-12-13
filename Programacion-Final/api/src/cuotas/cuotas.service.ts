import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import { addDays } from '../common/dates.js';
import type { Paginated } from '../common/pagination/paginated.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import { estadoInformado } from './cuota-estado.js';
import { CuotasRepository } from './cuotas.repository.js';
import type { CreateCuotaDto, CuotaResponseDto } from './dto/cuota.dto.js';
import type { CuotasQueryDto } from './dto/cuotas-query.dto.js';
import type { Cuota } from './entities/cuota.entity.js';

/** Hasta cuántos días después de hoy puede empezar una cuota (RF-32). */
export const MAX_DIAS_ADELANTE = 365;

export const PERIODO_MUY_LEJANO = `El campo periodo no puede empezar más de ${MAX_DIAS_ADELANTE} días después de hoy`;
export const SOCIO_NOT_FOUND = 'Socio no encontrado';
export const PLAN_NOT_FOUND = 'Plan no encontrado';
export const CUOTA_NOT_FOUND = 'Cuota no encontrada';
export const PERIODO_SUPERPUESTO = 'El período se superpone con otra cuota del socio';
export const CUOTA_YA_PAGA = 'La cuota ya está paga';

/** Reglas de las cuotas y los pagos (RF-31 a RF-36, RF-54). */
@Injectable()
export class CuotasService {
  constructor(
    private readonly cuotas: CuotasRepository,
    private readonly runner: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  /**
   * Alta (RF-31, RF-32). Orden: período a más de 365 días (400) → socio
   * inexistente o dado de baja (404) → plan inexistente (404) → superposición
   * (409). Corre en una transacción con el socio bloqueado, así dos altas
   * simultáneas no se superponen. Monto y fecha de fin quedan fijos.
   */
  async create(dto: CreateCuotaDto): Promise<CuotaResponseDto> {
    const hoy = this.clock.today();
    if (dto.periodo > addDays(hoy, MAX_DIAS_ADELANTE)) {
      throw new BadRequestException(PERIODO_MUY_LEJANO);
    }
    const cuota = await this.runner.run(async (tx) => {
      const socio = await this.cuotas.lockSocio(tx, dto.socioId);
      if (socio === null || socio.fechaBaja !== null) {
        throw new NotFoundException(SOCIO_NOT_FOUND);
      }
      const plan = await this.cuotas.findPlan(tx, dto.planId);
      if (plan === null) {
        throw new NotFoundException(PLAN_NOT_FOUND);
      }
      // La cobertura incluye los dos extremos: un plan de 1 día termina el mismo día.
      const fechaFin = addDays(dto.periodo, plan.duracionDias - 1);
      if (await this.cuotas.hasOverlap(tx, socio.id, dto.periodo, fechaFin)) {
        throw new ConflictException(PERIODO_SUPERPUESTO);
      }
      return this.cuotas.insert(tx, {
        socioId: socio.id,
        planId: plan.id,
        periodo: dto.periodo,
        fechaFin,
        monto: plan.precioMensual,
      });
    });
    return toResponse(cuota, hoy);
  }

  async list(query: CuotasQueryDto): Promise<Paginated<CuotaResponseDto>> {
    const hoy = this.clock.today();
    const [cuotas, total] = await this.cuotas.findPage(query, hoy);
    return { data: cuotas.map((cuota) => toResponse(cuota, hoy)), total, page: query.page, limit: query.limit };
  }

  async findOne(id: number): Promise<CuotaResponseDto> {
    const cuota = await this.cuotas.findById(id);
    if (cuota === null) {
      throw new NotFoundException(CUOTA_NOT_FOUND);
    }
    return toResponse(cuota, this.clock.today());
  }

  /**
   * Pago (RF-35, RF-36) en una transacción con la cuota bloqueada: el segundo
   * de dos pagos simultáneos ya la ve `PAGA` → 409. Una cuota de un socio dado
   * de baja responde 404 (RF-18).
   */
  async pay(id: number): Promise<CuotaResponseDto> {
    const cuota = await this.runner.run(async (tx) => {
      const encontrada = await this.cuotas.lockById(tx, id);
      if (encontrada === null) {
        throw new NotFoundException(CUOTA_NOT_FOUND);
      }
      const socio = await this.cuotas.findSocio(tx, encontrada.socioId);
      if (socio === null || socio.fechaBaja !== null) {
        throw new NotFoundException(CUOTA_NOT_FOUND);
      }
      if (encontrada.estado === 'PAGA') {
        throw new ConflictException(CUOTA_YA_PAGA);
      }
      const fechaPago = this.clock.now();
      await this.cuotas.markPaga(tx, id, fechaPago);
      return Object.assign(encontrada, { estado: 'PAGA', fechaPago });
    });
    return toResponse(cuota, this.clock.today());
  }
}

/** `numeric` llega como texto: el monto se responde como número. */
function toResponse(cuota: Cuota, hoy: string): CuotaResponseDto {
  return {
    id: cuota.id,
    socioId: cuota.socioId,
    planId: cuota.planId,
    periodo: cuota.periodo,
    fechaFin: cuota.fechaFin,
    monto: Number(cuota.monto),
    estado: estadoInformado(cuota.estado, cuota.fechaFin, hoy),
    fechaPago: cuota.fechaPago === null ? null : cuota.fechaPago.toISOString(),
  };
}
