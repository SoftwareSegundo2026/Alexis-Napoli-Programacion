import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { TransactionRunner } from '../database/transaction.runner.js';
import { Socio } from './entities/socio.entity.js';
import type { SociosQueryDto } from './dto/socios-query.dto.js';
import { SociosRepository } from './socios.repository.js';
import { SociosService } from './socios.service.js';

/** Lo que el runner falso le pasa a la función como "transacción". */
const TX = 'tx';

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

function query(fields: Partial<SociosQueryDto> = {}): SociosQueryDto {
  return { page: 1, limit: 10, ordenarPor: 'id', orden: 'asc', ...fields };
}

function uniqueViolation(): QueryFailedError {
  return new QueryFailedError('INSERT', [], Object.assign(new Error('dup'), { code: '23505' }));
}

describe('SociosService', () => {
  const repo = {
    findPage: vi.fn(),
    findActiveById: vi.fn(),
    emailInUse: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    lockById: vi.fn(),
    markBaja: vi.fn(),
    cancelActiveInscripciones: vi.fn(),
  };
  // Runner de unit test: no abre transacciones, solo llama a la función (plan, decisión 3).
  const runner = { run: vi.fn((work: (tx: string) => Promise<unknown>) => work(TX)) };
  let service: SociosService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        SociosService,
        { provide: SociosRepository, useValue: repo },
        { provide: TransactionRunner, useValue: runner },
      ],
    }).compile();
    service = moduleRef.get(SociosService);
  });

  describe('list (RF-10 a RF-13)', () => {
    it('responde { data, total, page, limit } sin la fecha de baja', async () => {
      repo.findPage.mockResolvedValue([[socio(), socio({ id: 8, nombre: 'Beto' })], 12]);

      const result = await service.list(query({ page: 2, limit: 2 }));

      expect(result).toEqual({
        data: [
          { id: 7, nombre: 'Ana', email: 'ana@gym.com', estado: 'ACTIVO' },
          { id: 8, nombre: 'Beto', email: 'ana@gym.com', estado: 'ACTIVO' },
        ],
        total: 12,
        page: 2,
        limit: 2,
      });
    });

    it('le pasa al repositorio los filtros, el orden y la página', async () => {
      repo.findPage.mockResolvedValue([[], 0]);
      const filtros = query({ buscar: 'an', estado: 'MOROSO', ordenarPor: 'nombre', orden: 'desc' });

      await service.list(filtros);

      expect(repo.findPage).toHaveBeenCalledWith(filtros);
    });

    it('página posterior a la última → data vacía y el total real (caso 15)', async () => {
      repo.findPage.mockResolvedValue([[], 3]);

      await expect(service.list(query({ page: 9 }))).resolves.toEqual({
        data: [],
        total: 3,
        page: 9,
        limit: 10,
      });
    });
  });

  describe('findOne (RF-15, RF-18)', () => {
    it('devuelve el socio', async () => {
      repo.findActiveById.mockResolvedValue(socio());

      await expect(service.findOne(7)).resolves.toEqual({
        id: 7,
        nombre: 'Ana',
        email: 'ana@gym.com',
        estado: 'ACTIVO',
      });
      expect(repo.findActiveById).toHaveBeenCalledWith(7);
    });

    it('inexistente o dado de baja → 404', async () => {
      repo.findActiveById.mockResolvedValue(null);

      await expect(service.findOne(7)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create (RF-14, RF-17, RF-57)', () => {
    it('crea el socio con estado ACTIVO si no se indica', async () => {
      repo.emailInUse.mockResolvedValue(false);
      repo.insert.mockImplementation((data: Partial<Socio>) => socio({ id: 9, ...data }));

      const result = await service.create({ nombre: 'Ana', email: 'ana@gym.com' });

      expect(repo.insert).toHaveBeenCalledWith({ nombre: 'Ana', email: 'ana@gym.com', estado: 'ACTIVO' });
      expect(result).toEqual({ id: 9, nombre: 'Ana', email: 'ana@gym.com', estado: 'ACTIVO' });
    });

    it('respeta el estado indicado', async () => {
      repo.emailInUse.mockResolvedValue(false);
      repo.insert.mockImplementation((data: Partial<Socio>) => socio({ id: 9, ...data }));

      const result = await service.create({ nombre: 'Ana', email: 'ana@gym.com', estado: 'MOROSO' });

      expect(result.estado).toBe('MOROSO');
    });

    it('guarda y compara el email en minúsculas (RF-57, caso 41)', async () => {
      repo.emailInUse.mockResolvedValue(false);
      repo.insert.mockImplementation((data: Partial<Socio>) => socio({ id: 9, ...data }));

      await service.create({ nombre: 'Ana', email: ' ANA@Gym.com ' });

      expect(repo.emailInUse).toHaveBeenCalledWith('ana@gym.com', undefined);
      expect(repo.insert).toHaveBeenCalledWith(expect.objectContaining({ email: 'ana@gym.com' }));
    });

    it('email ya usado (también por un socio dado de baja) → 409 sin insertar (RF-17, caso 17)', async () => {
      repo.emailInUse.mockResolvedValue(true);

      await expect(
        service.create({ nombre: 'Ana', email: 'ana@gym.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('si la base rechaza el email duplicado (23505), responde 409 y no 500', async () => {
      repo.emailInUse.mockResolvedValue(false);
      repo.insert.mockRejectedValue(uniqueViolation());

      await expect(
        service.create({ nombre: 'Ana', email: 'ana@gym.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update (RF-16, RF-17, RF-18)', () => {
    const datos = { nombre: 'Ana María', email: 'Ana.Maria@gym.com', estado: 'SUSPENDIDO' as const };

    it('reemplaza nombre, email (en minúsculas) y estado y devuelve el socio actualizado', async () => {
      repo.findActiveById.mockResolvedValue(socio());
      repo.emailInUse.mockResolvedValue(false);

      const result = await service.update(7, datos);

      expect(repo.emailInUse).toHaveBeenCalledWith('ana.maria@gym.com', 7);
      expect(repo.update).toHaveBeenCalledWith(7, {
        nombre: 'Ana María',
        email: 'ana.maria@gym.com',
        estado: 'SUSPENDIDO',
      });
      expect(result).toEqual({ id: 7, nombre: 'Ana María', email: 'ana.maria@gym.com', estado: 'SUSPENDIDO' });
    });

    it('socio inexistente o dado de baja → 404 antes de mirar el email', async () => {
      repo.findActiveById.mockResolvedValue(null);

      await expect(service.update(7, datos)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.emailInUse).not.toHaveBeenCalled();
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('email de otro socio → 409 sin modificar nada (RF-17)', async () => {
      repo.findActiveById.mockResolvedValue(socio());
      repo.emailInUse.mockResolvedValue(true);

      await expect(service.update(7, datos)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('si la base rechaza el email duplicado (23505), responde 409', async () => {
      repo.findActiveById.mockResolvedValue(socio());
      repo.emailInUse.mockResolvedValue(false);
      repo.update.mockRejectedValue(uniqueViolation());

      await expect(service.update(7, datos)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('remove (RF-18, RNF-1)', () => {
    it('dentro de UNA transacción: bloquea el socio, lo da de baja y cancela sus inscripciones activas', async () => {
      repo.lockById.mockResolvedValue(socio());

      await service.remove(7);

      expect(runner.run).toHaveBeenCalledTimes(1);
      expect(repo.lockById).toHaveBeenCalledWith(TX, 7);
      expect(repo.markBaja).toHaveBeenCalledWith(TX, 7);
      expect(repo.cancelActiveInscripciones).toHaveBeenCalledWith(TX, 7);
    });

    it('socio inexistente → 404 sin cambios', async () => {
      repo.lockById.mockResolvedValue(null);

      await expect(service.remove(7)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.markBaja).not.toHaveBeenCalled();
      expect(repo.cancelActiveInscripciones).not.toHaveBeenCalled();
    });

    it('socio ya dado de baja → 404 sin cambios (caso 18)', async () => {
      repo.lockById.mockResolvedValue(socio({ fechaBaja: new Date() }));

      await expect(service.remove(7)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.markBaja).not.toHaveBeenCalled();
      expect(repo.cancelActiveInscripciones).not.toHaveBeenCalled();
    });

    it('si cancelar las inscripciones falla, el error sale de la transacción (para el rollback)', async () => {
      repo.lockById.mockResolvedValue(socio());
      repo.cancelActiveInscripciones.mockRejectedValue(new Error('falla'));

      await expect(service.remove(7)).rejects.toThrow('falla');
    });
  });
});
