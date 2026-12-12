import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { Plan } from './entities/plan.entity.js';
import { PlanesRepository } from './planes.repository.js';
import { PlanesService } from './planes.service.js';

function plan(fields: Partial<Plan> = {}): Plan {
  return Object.assign(new Plan(), {
    id: 2,
    nombre: 'Mensual',
    precioMensual: '30000.00',
    duracionDias: 30,
    ...fields,
  });
}

function pgViolation(code: string): QueryFailedError {
  return new QueryFailedError('SQL', [], Object.assign(new Error('falla'), { code }));
}

describe('PlanesService', () => {
  const repo = {
    findAll: vi.fn(),
    findById: vi.fn(),
    nameInUse: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    hasCuotas: vi.fn(),
    delete: vi.fn(),
  };
  let service: PlanesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [PlanesService, { provide: PlanesRepository, useValue: repo }],
    }).compile();
    service = moduleRef.get(PlanesService);
  });

  describe('findAll / findOne (RF-19)', () => {
    it('devuelve los planes con el precio como número', async () => {
      repo.findAll.mockResolvedValue([plan(), plan({ id: 3, nombre: 'Diario', precioMensual: '1500.50', duracionDias: 1 })]);

      await expect(service.findAll()).resolves.toEqual([
        { id: 2, nombre: 'Mensual', precioMensual: 30000, duracionDias: 30 },
        { id: 3, nombre: 'Diario', precioMensual: 1500.5, duracionDias: 1 },
      ]);
    });

    it('devuelve el plan pedido', async () => {
      repo.findById.mockResolvedValue(plan());

      await expect(service.findOne(2)).resolves.toEqual({
        id: 2,
        nombre: 'Mensual',
        precioMensual: 30000,
        duracionDias: 30,
      });
    });

    it('inexistente → 404', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findOne(2)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create (RF-20, RF-21)', () => {
    const datos = { nombre: 'Semanal', precioMensual: 9999.9, duracionDias: 7 };

    it('guarda el precio con 2 decimales y responde con el plan', async () => {
      repo.nameInUse.mockResolvedValue(false);
      repo.insert.mockImplementation((fields: Partial<Plan>) => plan({ id: 5, ...fields }));

      const result = await service.create(datos);

      expect(repo.insert).toHaveBeenCalledWith({ nombre: 'Semanal', precioMensual: '9999.90', duracionDias: 7 });
      expect(result).toEqual({ id: 5, nombre: 'Semanal', precioMensual: 9999.9, duracionDias: 7 });
    });

    it('nombre ya usado → 409 sin insertar (RF-21)', async () => {
      repo.nameInUse.mockResolvedValue(true);

      await expect(service.create(datos)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.nameInUse).toHaveBeenCalledWith('Semanal', undefined);
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('si la base rechaza el nombre duplicado (23505) → 409', async () => {
      repo.nameInUse.mockResolvedValue(false);
      repo.insert.mockRejectedValue(pgViolation('23505'));

      await expect(service.create(datos)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update (RF-20, RF-21)', () => {
    const datos = { nombre: 'Mensual plus', precioMensual: 35000, duracionDias: 31 };

    it('reemplaza los datos y responde con el plan actualizado', async () => {
      repo.findById.mockResolvedValue(plan());
      repo.nameInUse.mockResolvedValue(false);

      const result = await service.update(2, datos);

      expect(repo.nameInUse).toHaveBeenCalledWith('Mensual plus', 2);
      expect(repo.update).toHaveBeenCalledWith(2, { nombre: 'Mensual plus', precioMensual: '35000.00', duracionDias: 31 });
      expect(result).toEqual({ id: 2, ...datos });
    });

    it('inexistente → 404 antes de mirar el nombre', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.update(2, datos)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.nameInUse).not.toHaveBeenCalled();
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('nombre de otro plan → 409 sin modificar', async () => {
      repo.findById.mockResolvedValue(plan());
      repo.nameInUse.mockResolvedValue(true);

      await expect(service.update(2, datos)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('si la base rechaza el nombre duplicado (23505) → 409', async () => {
      repo.findById.mockResolvedValue(plan());
      repo.nameInUse.mockResolvedValue(false);
      repo.update.mockRejectedValue(pgViolation('23505'));

      await expect(service.update(2, datos)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('remove (RF-22)', () => {
    it('plan sin cuotas → lo borra', async () => {
      repo.findById.mockResolvedValue(plan());
      repo.hasCuotas.mockResolvedValue(false);

      await service.remove(2);

      expect(repo.delete).toHaveBeenCalledWith(2);
    });

    it('inexistente → 404', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove(2)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('plan con cuotas → 409 sin borrar (caso 28)', async () => {
      repo.findById.mockResolvedValue(plan());
      repo.hasCuotas.mockResolvedValue(true);

      await expect(service.remove(2)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('si la base rechaza el borrado por una cuota nueva (23503) → 409 y no 500', async () => {
      repo.findById.mockResolvedValue(plan());
      repo.hasCuotas.mockResolvedValue(false);
      repo.delete.mockRejectedValue(pgViolation('23503'));

      await expect(service.remove(2)).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
