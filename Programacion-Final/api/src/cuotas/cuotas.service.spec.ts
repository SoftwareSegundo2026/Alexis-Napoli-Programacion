import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Clock } from '../common/clock.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import { Plan } from '../planes/entities/plan.entity.js';
import { Socio } from '../socios/entities/socio.entity.js';
import { CuotasRepository } from './cuotas.repository.js';
import { CuotasService } from './cuotas.service.js';
import { Cuota } from './entities/cuota.entity.js';

/** Lo que el runner falso le pasa a la función como "transacción". */
const TX = 'tx';
const HOY = '2026-12-11';
const AHORA = new Date('2026-12-11T15:00:00.000Z');

/** Reloj fijo (RNF-8): "hoy" es el 11/12/2026 en Argentina. */
class FixedClock extends Clock {
  override now(): Date {
    return AHORA;
  }
}

function socio(fields: Partial<Socio> = {}): Socio {
  return Object.assign(new Socio(), {
    id: 7,
    nombre: 'Ana',
    email: 'ana@gym.com',
    estado: 'ACTIVO',
    fechaBaja: null,
    ...fields,
  });
}

function plan(fields: Partial<Plan> = {}): Plan {
  return Object.assign(new Plan(), { id: 2, nombre: 'Semanal', precioMensual: '9000.50', duracionDias: 7, ...fields });
}

function cuota(fields: Partial<Cuota> = {}): Cuota {
  return Object.assign(new Cuota(), {
    id: 5,
    socioId: 7,
    planId: 2,
    periodo: '2026-12-10',
    fechaFin: '2026-12-16',
    monto: '9000.50',
    fechaPago: null,
    estado: 'PENDIENTE',
    ...fields,
  });
}

describe('CuotasService', () => {
  const repo = {
    lockSocio: vi.fn(),
    findPlan: vi.fn(),
    hasOverlap: vi.fn(),
    insert: vi.fn(),
    findPage: vi.fn(),
    findById: vi.fn(),
    lockById: vi.fn(),
    findSocio: vi.fn(),
    markPaga: vi.fn(),
  };
  const runner = { run: vi.fn((work: (tx: string) => Promise<unknown>) => work(TX)) };
  let service: CuotasService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        CuotasService,
        { provide: CuotasRepository, useValue: repo },
        { provide: TransactionRunner, useValue: runner },
        { provide: Clock, useClass: FixedClock },
      ],
    }).compile();
    service = moduleRef.get(CuotasService);
  });

  describe('create (RF-31, RF-32)', () => {
    function prepararAlta(): void {
      repo.lockSocio.mockResolvedValue(socio());
      repo.findPlan.mockResolvedValue(plan());
      repo.hasOverlap.mockResolvedValue(false);
      repo.insert.mockImplementation((_tx: string, datos: Partial<Cuota>) => cuota({ id: 9, ...datos }));
    }

    it('en una transacción: bloquea el socio, fija monto y fecha de fin (extremos incluidos) y crea PENDIENTE', async () => {
      prepararAlta();

      const result = await service.create({ socioId: 7, planId: 2, periodo: '2026-12-11' });

      expect(runner.run).toHaveBeenCalledTimes(1);
      expect(repo.lockSocio).toHaveBeenCalledWith(TX, 7);
      expect(repo.hasOverlap).toHaveBeenCalledWith(TX, 7, '2026-12-11', '2026-12-17');
      expect(repo.insert).toHaveBeenCalledWith(TX, {
        socioId: 7,
        planId: 2,
        periodo: '2026-12-11',
        fechaFin: '2026-12-17',
        monto: '9000.50',
      });
      expect(result).toEqual({
        id: 9,
        socioId: 7,
        planId: 2,
        periodo: '2026-12-11',
        fechaFin: '2026-12-17',
        monto: 9000.5,
        estado: 'PENDIENTE',
        fechaPago: null,
      });
    });

    it('un plan Diario cubre solo el día periodo (fechaFin = periodo)', async () => {
      prepararAlta();
      repo.findPlan.mockResolvedValue(plan({ duracionDias: 1 }));

      const result = await service.create({ socioId: 7, planId: 2, periodo: '2026-12-11' });

      expect(result.fechaFin).toBe('2026-12-11');
    });

    it('se pueden crear cuotas a socios MOROSO o SUSPENDIDO (caso 40)', async () => {
      prepararAlta();
      repo.lockSocio.mockResolvedValue(socio({ estado: 'SUSPENDIDO' }));

      await expect(service.create({ socioId: 7, planId: 2, periodo: HOY })).resolves.toMatchObject({ id: 9 });
    });

    it('periodo exactamente a 365 días de hoy → se permite', async () => {
      prepararAlta();

      await expect(service.create({ socioId: 7, planId: 2, periodo: '2027-12-11' })).resolves.toMatchObject({ id: 9 });
    });

    it('periodo a más de 365 días de hoy → 400 antes de tocar la base (caso 39)', async () => {
      prepararAlta();

      await expect(
        service.create({ socioId: 7, planId: 2, periodo: '2027-12-12' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repo.lockSocio).not.toHaveBeenCalled();
    });

    it('socio inexistente o dado de baja → 404 sin crear (RF-18, RF-32)', async () => {
      prepararAlta();
      repo.lockSocio.mockResolvedValueOnce(null).mockResolvedValueOnce(socio({ fechaBaja: new Date() }));

      for (let i = 0; i < 2; i++) {
        await expect(service.create({ socioId: 7, planId: 2, periodo: HOY })).rejects.toBeInstanceOf(NotFoundException);
      }
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('plan inexistente → 404 sin crear', async () => {
      prepararAlta();
      repo.findPlan.mockResolvedValue(null);

      await expect(service.create({ socioId: 7, planId: 2, periodo: HOY })).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('período superpuesto con otra cuota del socio → 409 sin crear (caso 26)', async () => {
      prepararAlta();
      repo.hasOverlap.mockResolvedValue(true);

      await expect(service.create({ socioId: 7, planId: 2, periodo: HOY })).rejects.toBeInstanceOf(ConflictException);
      expect(repo.insert).not.toHaveBeenCalled();
    });
  });

  describe('estado al leer (RF-34)', () => {
    it.each([
      ['PENDIENTE', '2026-12-10', 'VENCIDA'],
      ['PENDIENTE', '2026-12-11', 'PENDIENTE'],
      ['PENDIENTE', '2026-12-20', 'PENDIENTE'],
      ['PAGA', '2026-12-10', 'PAGA'],
    ] as const)('%s con fin %s (hoy 2026-12-11) → %s', async (estado, fechaFin, esperado) => {
      repo.findById.mockResolvedValue(
        cuota({ estado, fechaFin, fechaPago: estado === 'PAGA' ? AHORA : null }),
      );

      await expect(service.findOne(5)).resolves.toMatchObject({ estado: esperado });
    });
  });

  describe('findOne y list (RF-33, RF-54)', () => {
    it('cuota inexistente → 404 (caso 46)', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findOne(5)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('list pasa los filtros y la fecha de hoy al repositorio y arma la página', async () => {
      repo.findPage.mockResolvedValue([[cuota({ fechaFin: '2026-12-01' })], 4]);
      const query = { page: 2, limit: 1, socioId: 7, estado: 'VENCIDA' as const };

      const result = await service.list(query);

      expect(repo.findPage).toHaveBeenCalledWith(query, HOY);
      expect(result).toMatchObject({ total: 4, page: 2, limit: 1, data: [{ id: 5, estado: 'VENCIDA' }] });
    });
  });

  describe('pay (RF-35, RF-36)', () => {
    it('en una transacción: bloquea la cuota y la marca PAGA con la fecha del reloj', async () => {
      repo.lockById.mockResolvedValue(cuota());
      repo.findSocio.mockResolvedValue(socio());

      const result = await service.pay(5);

      expect(repo.lockById).toHaveBeenCalledWith(TX, 5);
      expect(repo.markPaga).toHaveBeenCalledWith(TX, 5, AHORA);
      expect(result).toMatchObject({ id: 5, estado: 'PAGA', fechaPago: AHORA.toISOString() });
    });

    it('una cuota VENCIDA también se puede pagar', async () => {
      repo.lockById.mockResolvedValue(cuota({ fechaFin: '2026-11-30' }));
      repo.findSocio.mockResolvedValue(socio());

      await expect(service.pay(5)).resolves.toMatchObject({ estado: 'PAGA' });
    });

    it('cuota inexistente → 404', async () => {
      repo.lockById.mockResolvedValue(null);

      await expect(service.pay(5)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.markPaga).not.toHaveBeenCalled();
    });

    it('cuota de un socio dado de baja → 404 (RF-18, caso 40)', async () => {
      repo.lockById.mockResolvedValue(cuota());
      repo.findSocio.mockResolvedValue(socio({ fechaBaja: new Date() }));

      await expect(service.pay(5)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.markPaga).not.toHaveBeenCalled();
    });

    it('cuota ya PAGA → 409 sin cambiar la fecha de pago (caso 25)', async () => {
      repo.lockById.mockResolvedValue(cuota({ estado: 'PAGA', fechaPago: new Date('2026-12-01T10:00:00Z') }));
      repo.findSocio.mockResolvedValue(socio());

      await expect(service.pay(5)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.markPaga).not.toHaveBeenCalled();
    });
  });
});
