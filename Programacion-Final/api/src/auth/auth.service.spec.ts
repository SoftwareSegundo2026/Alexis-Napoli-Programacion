import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { compare, hash } from 'bcryptjs';
import { QueryFailedError } from 'typeorm';
import { TransactionRunner } from '../database/transaction.runner.js';
import { Socio } from '../socios/entities/socio.entity.js';
import { AuthService, INVALID_CREDENTIALS, INVALID_TOKEN } from './auth.service.js';
import { Usuario } from './entities/usuario.entity.js';
import { UsuariosRepository } from './usuarios.repository.js';

const SECRET = 's'.repeat(32);
const PASSWORD = 'clave-segura-123';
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

async function usuario(fields: Partial<Usuario> = {}): Promise<Usuario> {
  return Object.assign(new Usuario(), {
    id: 3,
    email: null,
    passwordHash: await hash(PASSWORD, 4),
    rol: 'CLIENTE',
    socioId: 7,
    socio: socio(),
    ...fields,
  });
}

function uniqueViolation(): QueryFailedError {
  return new QueryFailedError('INSERT', [], Object.assign(new Error('dup'), { code: '23505' }));
}

describe('AuthService', () => {
  const repo = {
    lockSocioByEmail: vi.fn(),
    existsForSocio: vi.fn(),
    insertCliente: vi.fn(),
    findByLoginEmail: vi.fn(),
    findByIdWithSocio: vi.fn(),
  };
  // Runner de unit test: no abre transacciones, solo llama a la función (plan, decisión 3).
  const runner = { run: vi.fn((work: (tx: string) => Promise<unknown>) => work(TX)) };
  let service: AuthService;
  let jwt: JwtService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: SECRET, signOptions: { expiresIn: 3600 } })],
      providers: [
        AuthService,
        { provide: UsuariosRepository, useValue: repo },
        { provide: TransactionRunner, useValue: runner },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
    jwt = moduleRef.get(JwtService);
  });

  describe('register (RF-1 a RF-3, RF-6, RF-57)', () => {
    it('crea un CLIENTE vinculado al socio y responde sin la contraseña ni el hash', async () => {
      repo.lockSocioByEmail.mockResolvedValue(socio());
      repo.existsForSocio.mockResolvedValue(false);
      repo.insertCliente.mockImplementation((_tx: string, socioId: number, passwordHash: string) =>
        usuario({ id: 11, socioId, passwordHash }),
      );

      const result = await service.register({ email: 'ana@gym.com', password: PASSWORD });

      expect(result).toEqual({ id: 11, email: 'ana@gym.com', rol: 'CLIENTE', socioId: 7 });
      expect(JSON.stringify(result)).not.toContain('password');
      expect(repo.lockSocioByEmail).toHaveBeenCalledWith(TX, 'ana@gym.com');
      const storedHash: unknown = repo.insertCliente.mock.calls[0][2];
      expect(storedHash).not.toBe(PASSWORD);
      expect(await compare(PASSWORD, String(storedHash))).toBe(true);
    });

    it('busca el socio con el email en minúsculas (RF-57)', async () => {
      repo.lockSocioByEmail.mockResolvedValue(null);

      await expect(
        service.register({ email: 'Ana@Gym.COM', password: PASSWORD }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.lockSocioByEmail).toHaveBeenCalledWith(TX, 'ana@gym.com');
    });

    it('email que no es de ningún socio → 404 (RF-2, caso 19)', async () => {
      repo.lockSocioByEmail.mockResolvedValue(null);

      await expect(
        service.register({ email: 'nadie@gym.com', password: PASSWORD }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.insertCliente).not.toHaveBeenCalled();
    });

    it('email de un socio dado de baja → 404 (RF-18, caso 19)', async () => {
      repo.lockSocioByEmail.mockResolvedValue(socio({ fechaBaja: new Date() }));

      await expect(
        service.register({ email: 'ana@gym.com', password: PASSWORD }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repo.insertCliente).not.toHaveBeenCalled();
    });

    it('socio que ya tiene usuario → 409 (RF-3, caso 20)', async () => {
      repo.lockSocioByEmail.mockResolvedValue(socio());
      repo.existsForSocio.mockResolvedValue(true);

      await expect(
        service.register({ email: 'ana@gym.com', password: PASSWORD }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repo.insertCliente).not.toHaveBeenCalled();
    });

    it('si la base rechaza el duplicado (23505), responde 409 y no 500 (caso 42)', async () => {
      repo.lockSocioByEmail.mockResolvedValue(socio());
      repo.existsForSocio.mockResolvedValue(false);
      repo.insertCliente.mockRejectedValue(uniqueViolation());

      await expect(
        service.register({ email: 'ana@gym.com', password: PASSWORD }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('todo el registro corre dentro de una transacción (RNF-2)', async () => {
      repo.lockSocioByEmail.mockResolvedValue(null);

      await service.register({ email: 'ana@gym.com', password: PASSWORD }).catch(() => undefined);

      expect(runner.run).toHaveBeenCalledTimes(1);
    });
  });

  describe('login (RF-4, RF-5, RF-57, RF-58)', () => {
    it('con email y contraseña correctos devuelve un token con sub y rol', async () => {
      repo.findByLoginEmail.mockResolvedValue(await usuario());

      const { accessToken } = await service.login({ email: 'ana@gym.com', password: PASSWORD });

      expect(await jwt.verifyAsync(accessToken)).toMatchObject({ sub: '3', rol: 'CLIENTE' });
    });

    it('un ADMIN (sin socio) también inicia sesión', async () => {
      repo.findByLoginEmail.mockResolvedValue(
        await usuario({ id: 1, rol: 'ADMIN', email: 'admin@gym.com', socioId: null, socio: undefined }),
      );

      const { accessToken } = await service.login({ email: 'admin@gym.com', password: PASSWORD });

      expect(await jwt.verifyAsync(accessToken)).toMatchObject({ sub: '1', rol: 'ADMIN' });
    });

    it('busca el email en minúsculas (RF-57, caso 41)', async () => {
      repo.findByLoginEmail.mockResolvedValue(await usuario());

      await service.login({ email: 'ANA@GYM.COM', password: PASSWORD });

      expect(repo.findByLoginEmail).toHaveBeenCalledWith('ana@gym.com');
    });

    it('email inexistente y contraseña incorrecta → 401 con el MISMO mensaje (RF-5, caso 21)', async () => {
      repo.findByLoginEmail.mockResolvedValue(null);
      const noExiste = service.login({ email: 'nadie@gym.com', password: PASSWORD });
      await expect(noExiste).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));

      repo.findByLoginEmail.mockResolvedValue(await usuario());
      const malaClave = service.login({ email: 'ana@gym.com', password: 'otra-clave-123' });
      await expect(malaClave).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));
    });

    it('CLIENTE cuyo socio fue dado de baja → 401 con el mismo mensaje (RF-58, caso 35)', async () => {
      repo.findByLoginEmail.mockResolvedValue(
        await usuario({ socio: socio({ fechaBaja: new Date() }) }),
      );

      await expect(
        service.login({ email: 'ana@gym.com', password: PASSWORD }),
      ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS));
    });
  });

  describe('authenticate (RF-7, RF-58)', () => {
    async function tokenFor(sub: string, rol = 'CLIENTE'): Promise<string> {
      return jwt.signAsync({ sub, rol });
    }

    it('con un token válido devuelve el usuario con su rol ACTUAL y su socio', async () => {
      repo.findByIdWithSocio.mockResolvedValue(await usuario());

      await expect(service.authenticate(`Bearer ${await tokenFor('3')}`)).resolves.toEqual({
        id: 3,
        rol: 'CLIENTE',
        socioId: 7,
      });
      expect(repo.findByIdWithSocio).toHaveBeenCalledWith(3);
    });

    it.each([undefined, '', 'Basic abc', 'Bearer', 'Bearer '])(
      'sin token o con un encabezado mal formado (%j) → 401 (caso 22)',
      async (header) => {
        await expect(service.authenticate(header)).rejects.toBeInstanceOf(UnauthorizedException);
      },
    );

    it('token alterado → 401 (caso 22)', async () => {
      const token = await tokenFor('3');
      const altered = `${token.slice(0, -2)}xx`;

      await expect(service.authenticate(`Bearer ${altered}`)).rejects.toThrow(
        new UnauthorizedException(INVALID_TOKEN),
      );
    });

    it('token firmado con otro secreto → 401', async () => {
      const foreign = new JwtService({ secret: 'x'.repeat(32) }).sign({ sub: '3', rol: 'ADMIN' });

      await expect(service.authenticate(`Bearer ${foreign}`)).rejects.toThrow(
        new UnauthorizedException(INVALID_TOKEN),
      );
    });

    it('token vencido → 401 (caso 22)', async () => {
      const expired = new JwtService({ secret: SECRET }).sign({
        sub: '3',
        rol: 'CLIENTE',
        exp: Math.floor(Date.now() / 1000) - 60,
      });

      await expect(service.authenticate(`Bearer ${expired}`)).rejects.toThrow(
        new UnauthorizedException(INVALID_TOKEN),
      );
    });

    it('token con un sub que no es un id → 401', async () => {
      await expect(
        service.authenticate(`Bearer ${await tokenFor('abc')}`),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(repo.findByIdWithSocio).not.toHaveBeenCalled();
    });

    it('usuario que ya no existe → 401', async () => {
      repo.findByIdWithSocio.mockResolvedValue(null);

      await expect(service.authenticate(`Bearer ${await tokenFor('3')}`)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('CLIENTE cuyo socio fue dado de baja → 401 aunque el token sea válido (RF-58, caso 35)', async () => {
      repo.findByIdWithSocio.mockResolvedValue(
        await usuario({ socio: socio({ fechaBaja: new Date() }) }),
      );

      await expect(service.authenticate(`Bearer ${await tokenFor('3')}`)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });
});
