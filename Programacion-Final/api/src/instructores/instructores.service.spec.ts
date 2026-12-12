import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { Instructor } from './entities/instructor.entity.js';
import { InstructoresRepository } from './instructores.repository.js';
import { InstructoresService } from './instructores.service.js';

function instructor(fields: Partial<Instructor> = {}): Instructor {
  return Object.assign(new Instructor(), { id: 4, nombre: 'Laura', especialidad: 'Yoga', ...fields });
}

describe('InstructoresService', () => {
  const repo = {
    findAll: vi.fn(),
    findById: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    hasClases: vi.fn(),
    delete: vi.fn(),
  };
  let service: InstructoresService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [InstructoresService, { provide: InstructoresRepository, useValue: repo }],
    }).compile();
    service = moduleRef.get(InstructoresService);
  });

  it('findAll devuelve los instructores (RF-23)', async () => {
    repo.findAll.mockResolvedValue([instructor(), instructor({ id: 5, nombre: 'Pablo' })]);

    await expect(service.findAll()).resolves.toEqual([
      { id: 4, nombre: 'Laura', especialidad: 'Yoga' },
      { id: 5, nombre: 'Pablo', especialidad: 'Yoga' },
    ]);
  });

  it('findOne devuelve el instructor; inexistente → 404', async () => {
    repo.findById.mockResolvedValueOnce(instructor()).mockResolvedValueOnce(null);

    await expect(service.findOne(4)).resolves.toEqual({ id: 4, nombre: 'Laura', especialidad: 'Yoga' });
    await expect(service.findOne(9)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create guarda y responde con el instructor', async () => {
    repo.insert.mockImplementation((fields: Partial<Instructor>) => instructor({ id: 6, ...fields }));

    await expect(service.create({ nombre: 'Sol', especialidad: 'Pilates' })).resolves.toEqual({
      id: 6,
      nombre: 'Sol',
      especialidad: 'Pilates',
    });
    expect(repo.insert).toHaveBeenCalledWith({ nombre: 'Sol', especialidad: 'Pilates' });
  });

  it('update reemplaza los datos; inexistente → 404 sin modificar', async () => {
    repo.findById.mockResolvedValueOnce(instructor()).mockResolvedValueOnce(null);
    const datos = { nombre: 'Laura G.', especialidad: 'Funcional' };

    await expect(service.update(4, datos)).resolves.toEqual({ id: 4, ...datos });
    expect(repo.update).toHaveBeenCalledWith(4, datos);

    repo.update.mockClear();
    await expect(service.update(9, datos)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  describe('remove (RF-24)', () => {
    it('instructor sin clases → lo borra', async () => {
      repo.findById.mockResolvedValue(instructor());
      repo.hasClases.mockResolvedValue(false);

      await service.remove(4);

      expect(repo.delete).toHaveBeenCalledWith(4);
    });

    it('inexistente → 404', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove(4)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('instructor con clases → 409 sin borrar (caso 28)', async () => {
      repo.findById.mockResolvedValue(instructor());
      repo.hasClases.mockResolvedValue(true);

      await expect(service.remove(4)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('si la base rechaza el borrado por una clase nueva (23503) → 409', async () => {
      repo.findById.mockResolvedValue(instructor());
      repo.hasClases.mockResolvedValue(false);
      repo.delete.mockRejectedValue(
        new QueryFailedError('DELETE', [], Object.assign(new Error('fk'), { code: '23503' })),
      );

      await expect(service.remove(4)).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
