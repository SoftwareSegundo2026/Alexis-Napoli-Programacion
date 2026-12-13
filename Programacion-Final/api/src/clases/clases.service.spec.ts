import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { TransactionRunner } from '../database/transaction.runner.js';
import { ClasesRepository } from './clases.repository.js';
import { ClasesService } from './clases.service.js';
import type { ClasesQueryDto } from './dto/clases-query.dto.js';
import { Clase } from './entities/clase.entity.js';

/** Lo que el runner falso le pasa a la función como "transacción". */
const TX = 'tx';

function clase(fields: Partial<Clase> = {}): Clase {
  return Object.assign(new Clase(), {
    id: 3,
    nombre: 'Yoga',
    instructorId: 1,
    diaSemana: 'LUNES',
    hora: '18:00',
    cupo: 5,
    ...fields,
  });
}

/** Objeto literal (no instancia del DTO): se puede copiar con spread sin perder nada. */
const BODY = { nombre: 'Yoga', instructorId: 1, diaSemana: 'MARTES' as const, hora: '09:30', cupo: 4 };

describe('ClasesService', () => {
  const repo = {
    findPage: vi.fn(),
    findById: vi.fn(),
    countActivas: vi.fn(),
    instructorExists: vi.fn(),
    insert: vi.fn(),
    lockById: vi.fn(),
    update: vi.fn(),
    hasInscripciones: vi.fn(),
    delete: vi.fn(),
  };
  const runner = { run: vi.fn((work: (tx: string) => Promise<unknown>) => work(TX)) };
  let service: ClasesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ClasesService,
        { provide: ClasesRepository, useValue: repo },
        { provide: TransactionRunner, useValue: runner },
      ],
    }).compile();
    service = moduleRef.get(ClasesService);
  });

  describe('list (RF-25, RF-26)', () => {
    it('cada clase trae inscriptos y cupoDisponible = cupo − inscriptos (caso 51)', async () => {
      repo.findPage.mockResolvedValue([[clase(), clase({ id: 4, nombre: 'Spinning', cupo: 2 })], 7]);
      repo.countActivas.mockResolvedValue(new Map([[3, 2]]));
      const query: ClasesQueryDto = { page: 1, limit: 2, diaSemana: 'LUNES' };

      const result = await service.list(query);

      expect(repo.findPage).toHaveBeenCalledWith(query);
      expect(repo.countActivas).toHaveBeenCalledWith([3, 4]);
      expect(result).toEqual({
        data: [
          { id: 3, nombre: 'Yoga', instructorId: 1, diaSemana: 'LUNES', hora: '18:00', cupo: 5, inscriptos: 2, cupoDisponible: 3 },
          { id: 4, nombre: 'Spinning', instructorId: 1, diaSemana: 'LUNES', hora: '18:00', cupo: 2, inscriptos: 0, cupoDisponible: 2 },
        ],
        total: 7,
        page: 1,
        limit: 2,
      });
    });
  });

  describe('findOne (RF-27)', () => {
    it('devuelve la clase con su cupo disponible', async () => {
      repo.findById.mockResolvedValue(clase());
      repo.countActivas.mockResolvedValue(new Map([[3, 5]]));

      await expect(service.findOne(3)).resolves.toMatchObject({ id: 3, inscriptos: 5, cupoDisponible: 0 });
    });

    it('inexistente → 404', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findOne(3)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create (RF-28)', () => {
    it('con instructor existente crea la clase (0 inscriptos)', async () => {
      repo.instructorExists.mockResolvedValue(true);
      repo.insert.mockImplementation((datos: Partial<Clase>) => clase({ id: 9, ...datos }));

      const result = await service.create(BODY);

      expect(repo.insert).toHaveBeenCalledWith(BODY);
      expect(result).toEqual({ id: 9, ...BODY, inscriptos: 0, cupoDisponible: 4 });
    });

    it('instructor inexistente → 404 sin crear', async () => {
      repo.instructorExists.mockResolvedValue(false);

      await expect(service.create(BODY)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.insert).not.toHaveBeenCalled();
    });
  });

  describe('update (RF-29, RNF-2)', () => {
    it('dentro de una transacción: bloquea la clase, cuenta los activos y la actualiza', async () => {
      repo.lockById.mockResolvedValue(clase());
      repo.instructorExists.mockResolvedValue(true);
      repo.countActivas.mockResolvedValue(new Map([[3, 4]]));

      const result = await service.update(3, BODY);

      expect(runner.run).toHaveBeenCalledTimes(1);
      expect(repo.lockById).toHaveBeenCalledWith(TX, 3);
      expect(repo.countActivas).toHaveBeenCalledWith([3], TX);
      expect(repo.update).toHaveBeenCalledWith(TX, 3, BODY);
      expect(result).toEqual({ id: 3, ...BODY, inscriptos: 4, cupoDisponible: 0 });
    });

    it('clase inexistente → 404', async () => {
      repo.lockById.mockResolvedValue(null);

      await expect(service.update(3, BODY)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('instructor inexistente → 404', async () => {
      repo.lockById.mockResolvedValue(clase());
      repo.instructorExists.mockResolvedValue(false);

      await expect(service.update(3, BODY)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('cupo nuevo menor que los inscriptos activos → 409 sin modificar (caso 27)', async () => {
      repo.lockById.mockResolvedValue(clase());
      repo.instructorExists.mockResolvedValue(true);
      repo.countActivas.mockResolvedValue(new Map([[3, 5]]));

      await expect(service.update(3, BODY)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  describe('remove (RF-30)', () => {
    it('sin inscripciones → la borra', async () => {
      repo.findById.mockResolvedValue(clase());
      repo.hasInscripciones.mockResolvedValue(false);

      await service.remove(3);

      expect(repo.delete).toHaveBeenCalledWith(3);
    });

    it('inexistente → 404', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove(3)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('con inscripciones (activas o canceladas) → 409 sin borrar (caso 28)', async () => {
      repo.findById.mockResolvedValue(clase());
      repo.hasInscripciones.mockResolvedValue(true);

      await expect(service.remove(3)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('si la base rechaza el borrado por una inscripción nueva (23503) → 409', async () => {
      repo.findById.mockResolvedValue(clase());
      repo.hasInscripciones.mockResolvedValue(false);
      repo.delete.mockRejectedValue(
        new QueryFailedError('DELETE', [], Object.assign(new Error('fk'), { code: '23503' })),
      );

      await expect(service.remove(3)).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
