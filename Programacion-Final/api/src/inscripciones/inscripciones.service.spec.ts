import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import type { AuthenticatedUser } from '../auth/authenticated-request.js';
import { Clase } from '../clases/entities/clase.entity.js';
import { Clock } from '../common/clock.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import { Socio } from '../socios/entities/socio.entity.js';
import { Inscripcion } from './entities/inscripcion.entity.js';
import { InscripcionesRepository } from './inscripciones.repository.js';
import {
  CUOTA_IMPAGA,
  InscripcionesService,
  SOCIO_NO_ACTIVO,
} from './inscripciones.service.js';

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

const ADMIN: AuthenticatedUser = { id: 1, rol: 'ADMIN', socioId: null };
const CLIENTE: AuthenticatedUser = { id: 2, rol: 'CLIENTE', socioId: 7 };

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

function clase(fields: Partial<Clase> = {}): Clase {
  return Object.assign(new Clase(), {
    id: 3,
    nombre: 'Yoga',
    instructorId: 1,
    diaSemana: 'LUNES',
    hora: '18:00',
    cupo: 2,
    ...fields,
  });
}

function inscripcion(fields: Partial<Inscripcion> = {}): Inscripcion {
  return Object.assign(new Inscripcion(), {
    id: 9,
    claseId: 3,
    socioId: 7,
    fecha: AHORA,
    estado: 'ACTIVA',
    ...fields,
  });
}

function uniqueViolation(): QueryFailedError {
  return new QueryFailedError('INSERT', [], Object.assign(new Error('duplicada'), { code: '23505' }));
}

describe('InscripcionesService', () => {
  const repo = {
    lockSocio: vi.fn(),
    lockClase: vi.fn(),
    hasCuotaPagaQueCubre: vi.fn(),
    hasActiva: vi.fn(),
    countActivas: vi.fn(),
    insert: vi.fn(),
    lockById: vi.fn(),
    markCancelada: vi.fn(),
    findPage: vi.fn(),
    findById: vi.fn(),
  };
  const runner = { run: vi.fn((work: (tx: string) => Promise<unknown>) => work(TX)) };
  let service: InscripcionesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        InscripcionesService,
        { provide: InscripcionesRepository, useValue: repo },
        { provide: TransactionRunner, useValue: runner },
        { provide: Clock, useClass: FixedClock },
      ],
    }).compile();
    service = moduleRef.get(InscripcionesService);
  });

  describe('create (RF-37 a RF-44)', () => {
    /** Todo en orden: el socio y la clase existen, socio ACTIVO al día, sin duplicado y con lugar. */
    function prepararAlta(): void {
      repo.lockSocio.mockResolvedValue(socio());
      repo.lockClase.mockResolvedValue(clase());
      repo.hasCuotaPagaQueCubre.mockResolvedValue(true);
      repo.hasActiva.mockResolvedValue(false);
      repo.countActivas.mockResolvedValue(1);
      repo.insert.mockImplementation((_tx: string, datos: Partial<Inscripcion>) =>
        inscripcion({ id: 9, ...datos }),
      );
    }

    it('en una transacción: bloquea socio → clase y crea la inscripción ACTIVA con la fecha del reloj', async () => {
      prepararAlta();

      const result = await service.create({ claseId: 3, socioId: 7 });

      expect(runner.run).toHaveBeenCalledTimes(1);
      expect(repo.lockSocio).toHaveBeenCalledWith(TX, 7);
      expect(repo.lockClase).toHaveBeenCalledWith(TX, 3);
      expect(repo.lockSocio.mock.invocationCallOrder[0]).toBeLessThan(
        repo.lockClase.mock.invocationCallOrder[0],
      );
      expect(repo.hasCuotaPagaQueCubre).toHaveBeenCalledWith(TX, 7, HOY);
      expect(repo.hasActiva).toHaveBeenCalledWith(TX, 7, 3);
      expect(repo.countActivas).toHaveBeenCalledWith(TX, 3);
      expect(repo.insert).toHaveBeenCalledWith(TX, { socioId: 7, claseId: 3, fecha: AHORA });
      expect(result).toEqual({
        id: 9,
        claseId: 3,
        socioId: 7,
        fecha: AHORA.toISOString(),
        estado: 'ACTIVA',
      });
    });

    it('socio inexistente o dado de baja → 404 sin bloquear la clase (RF-38, caso 9)', async () => {
      prepararAlta();
      repo.lockSocio.mockResolvedValueOnce(null).mockResolvedValueOnce(socio({ fechaBaja: new Date() }));

      for (let i = 0; i < 2; i++) {
        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toBeInstanceOf(NotFoundException);
      }
      expect(repo.lockClase).not.toHaveBeenCalled();
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('clase inexistente → 404 (RF-38)', async () => {
      prepararAlta();
      repo.lockClase.mockResolvedValue(null);

      await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it.each(['MOROSO', 'SUSPENDIDO'] as const)(
      'socio %s con cuota paga → 403 "El socio no está activo" (RF-39, caso 5)',
      async (estado) => {
        prepararAlta();
        repo.lockSocio.mockResolvedValue(socio({ estado }));

        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow(
          new ForbiddenException(SOCIO_NO_ACTIVO),
        );
        expect(repo.insert).not.toHaveBeenCalled();
      },
    );

    it('sin cuota PAGA que cubra hoy → 403 con el mensaje de RF-40 (casos 2, 3, 4)', async () => {
      prepararAlta();
      repo.hasCuotaPagaQueCubre.mockResolvedValue(false);

      await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow(
        new ForbiddenException(CUOTA_IMPAGA),
      );
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('ya tiene una inscripción ACTIVA en la clase → 409 (RF-41, caso 6)', async () => {
      prepararAlta();
      repo.hasActiva.mockResolvedValue(true);

      await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toBeInstanceOf(ConflictException);
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('clase sin cupo disponible → 409 (RF-42, caso 1)', async () => {
      prepararAlta();
      repo.countActivas.mockResolvedValue(2);

      await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toBeInstanceOf(ConflictException);
      expect(repo.insert).not.toHaveBeenCalled();
    });

    it('reinscribirse tras cancelar: la inscripción CANCELADA no cuenta como duplicada → crea otra ACTIVA (RF-47, caso 7)', async () => {
      prepararAlta();
      // El socio tuvo una inscripción en la clase, pero está CANCELADA: no hay ninguna ACTIVA.
      repo.hasActiva.mockResolvedValue(false);

      const result = await service.create({ claseId: 3, socioId: 7 });

      expect(repo.hasActiva).toHaveBeenCalledWith(TX, 7, 3);
      expect(repo.insert).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ socioId: 7, claseId: 3, estado: 'ACTIVA' });
    });

    it('si la base rechaza un duplicado (23505) → 409, no 500 (red de seguridad)', async () => {
      prepararAlta();
      repo.insert.mockRejectedValue(uniqueViolation());

      await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toBeInstanceOf(ConflictException);
    });

    describe('orden de los errores (RF-43)', () => {
      it('socio inexistente gana sobre clase inexistente', async () => {
        prepararAlta();
        repo.lockSocio.mockResolvedValue(null);
        repo.lockClase.mockResolvedValue(null);

        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow('Socio no encontrado');
      });

      it('clase inexistente gana sobre socio no activo', async () => {
        prepararAlta();
        repo.lockSocio.mockResolvedValue(socio({ estado: 'MOROSO' }));
        repo.lockClase.mockResolvedValue(null);

        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow('Clase no encontrada');
      });

      it('MOROSO sin cuota paga → mensaje de RF-39, no el de RF-40 (caso 48)', async () => {
        prepararAlta();
        repo.lockSocio.mockResolvedValue(socio({ estado: 'MOROSO' }));
        repo.hasCuotaPagaQueCubre.mockResolvedValue(false);

        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow(SOCIO_NO_ACTIVO);
      });

      it('cuota impaga gana sobre duplicada y sin cupo', async () => {
        prepararAlta();
        repo.hasCuotaPagaQueCubre.mockResolvedValue(false);
        repo.hasActiva.mockResolvedValue(true);
        repo.countActivas.mockResolvedValue(2);

        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow(CUOTA_IMPAGA);
      });

      it('duplicada gana sobre sin cupo', async () => {
        prepararAlta();
        repo.hasActiva.mockResolvedValue(true);
        repo.countActivas.mockResolvedValue(2);

        await expect(service.create({ claseId: 3, socioId: 7 })).rejects.toThrow(
          'El socio ya está inscripto en la clase',
        );
      });
    });
  });

  describe('cancel (RF-45, RF-46)', () => {
    it('en una transacción: bloquea la inscripción y la marca CANCELADA', async () => {
      repo.lockById.mockResolvedValue(inscripcion());

      const result = await service.cancel(9);

      expect(repo.lockById).toHaveBeenCalledWith(TX, 9);
      expect(repo.markCancelada).toHaveBeenCalledWith(TX, 9);
      expect(result).toMatchObject({ id: 9, estado: 'CANCELADA' });
    });

    it('inscripción inexistente → 404', async () => {
      repo.lockById.mockResolvedValue(null);

      await expect(service.cancel(9)).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.markCancelada).not.toHaveBeenCalled();
    });

    it('ya CANCELADA → 409 sin tocarla (caso 8)', async () => {
      repo.lockById.mockResolvedValue(inscripcion({ estado: 'CANCELADA' }));

      await expect(service.cancel(9)).rejects.toBeInstanceOf(ConflictException);
      expect(repo.markCancelada).not.toHaveBeenCalled();
    });
  });

  describe('list (RF-48 a RF-50, RF-59)', () => {
    beforeEach(() => {
      repo.findPage.mockResolvedValue([[inscripcion()], 1]);
    });

    it('ADMIN: pasa los filtros tal cual y arma la página', async () => {
      const query = { page: 1, limit: 10, claseId: 3, socioId: 8, estado: 'ACTIVA' as const };

      const result = await service.list(query, ADMIN);

      expect(repo.findPage).toHaveBeenCalledWith(query);
      expect(result).toMatchObject({ total: 1, page: 1, limit: 10, data: [{ id: 9 }] });
    });

    it('CLIENTE sin socioId: ve solo las de su socio (RF-49)', async () => {
      await service.list({ page: 1, limit: 10, claseId: 3 }, CLIENTE);

      expect(repo.findPage).toHaveBeenCalledWith({ page: 1, limit: 10, claseId: 3, socioId: 7 });
    });

    it('CLIENTE con su propio socioId → se permite', async () => {
      await service.list({ page: 1, limit: 10, socioId: 7 }, CLIENTE);

      expect(repo.findPage).toHaveBeenCalledWith({ page: 1, limit: 10, socioId: 7 });
    });

    it('CLIENTE con un socioId ajeno (exista o no) → 403 (RF-50, casos 24 y 52)', async () => {
      await expect(service.list({ page: 1, limit: 10, socioId: 8 }, CLIENTE)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(repo.findPage).not.toHaveBeenCalled();
    });
  });

  describe('findOne (RF-55)', () => {
    it('ADMIN ve cualquiera', async () => {
      repo.findById.mockResolvedValue(inscripcion({ socioId: 8 }));

      await expect(service.findOne(9, ADMIN)).resolves.toMatchObject({ id: 9, socioId: 8 });
    });

    it('CLIENTE dueño → 200; ajena → 403 (caso 46)', async () => {
      repo.findById.mockResolvedValueOnce(inscripcion()).mockResolvedValueOnce(inscripcion({ socioId: 8 }));

      await expect(service.findOne(9, CLIENTE)).resolves.toMatchObject({ id: 9 });
      await expect(service.findOne(9, CLIENTE)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('inexistente → 404', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findOne(9, ADMIN)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
