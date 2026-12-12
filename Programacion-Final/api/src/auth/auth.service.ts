import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { normalizeEmail } from '../common/validation/normalize-email.js';
import { isUniqueViolation } from '../database/postgres-errors.js';
import { TransactionRunner } from '../database/transaction.runner.js';
import type { AuthenticatedUser } from './authenticated-request.js';
import type { TokenResponseDto, UsuarioResponseDto } from './dto/auth-responses.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { Rol, Usuario } from './entities/usuario.entity.js';
import { UsuariosRepository } from './usuarios.repository.js';

/** Costo de bcrypt (plan, decisión 9). */
export const BCRYPT_ROUNDS = 10;

/** Mismo mensaje para email inexistente y contraseña incorrecta (RF-5): no revela cuál falló. */
export const INVALID_CREDENTIALS = 'Email o contraseña incorrectos';
export const INVALID_TOKEN = 'Token inválido o vencido';
export const MISSING_TOKEN = 'Falta el token de acceso (Authorization: Bearer <token>)';
const SOCIO_NOT_FOUND = 'No hay un socio con ese email';
const ALREADY_REGISTERED = 'El socio ya tiene un usuario';

/** Lo que va dentro del token: id del usuario (como texto, estándar JWT) y rol. */
interface TokenPayload {
  sub: string;
  rol: Rol;
}

/** Solo dígitos: el `sub` del token tiene que ser un id. */
const NUMERIC_ID = /^[1-9]\d*$/;

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosRepository,
    private readonly runner: TransactionRunner,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Registro de un `CLIENTE` con el email de un socio existente (RF-1 a RF-3).
   * El hash se calcula ANTES de la transacción (bcrypt es lento a propósito):
   * así el bloqueo del socio dura lo mínimo. Dentro de la transacción se
   * bloquea el socio, se verifica que no tenga usuario y se crea.
   */
  async register(dto: RegisterDto): Promise<UsuarioResponseDto> {
    const email = normalizeEmail(dto.email);
    const passwordHash = await hash(dto.password, BCRYPT_ROUNDS);
    try {
      return await this.runner.run(async (tx) => {
        const socio = await this.usuarios.lockSocioByEmail(tx, email);
        if (socio === null || socio.fechaBaja !== null) {
          throw new NotFoundException(SOCIO_NOT_FOUND);
        }
        if (await this.usuarios.existsForSocio(tx, socio.id)) {
          throw new ConflictException(ALREADY_REGISTERED);
        }
        const usuario = await this.usuarios.insertCliente(tx, socio.id, passwordHash);
        return { id: usuario.id, email: socio.email, rol: 'CLIENTE', socioId: socio.id };
      });
    } catch (error) {
      // Red de seguridad: si la base rechazó un segundo usuario para el mismo
      // socio (índice único), es el mismo caso que RF-3.
      if (isUniqueViolation(error)) {
        throw new ConflictException(ALREADY_REGISTERED);
      }
      throw error;
    }
  }

  /** Login (RF-4, RF-5, RF-57, RF-58). */
  async login(dto: LoginDto): Promise<TokenResponseDto> {
    const usuario = await this.usuarios.findByLoginEmail(normalizeEmail(dto.email));
    const valid =
      usuario !== null &&
      isEnabled(usuario) &&
      (await compare(dto.password, usuario.passwordHash));
    if (!valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    const payload: TokenPayload = { sub: String(usuario.id), rol: usuario.rol };
    return { accessToken: await this.jwt.signAsync(payload) };
  }

  /**
   * Valida el encabezado `Authorization` de un pedido (RF-7). Después de
   * verificar la firma y el vencimiento, vuelve a leer el usuario de la base:
   * si ya no existe o su socio fue dado de baja, el token deja de servir
   * aunque no haya vencido (RF-58). El rol que vale es el de la base.
   */
  async authenticate(authorization: string | undefined): Promise<AuthenticatedUser> {
    const token = bearerToken(authorization);
    if (token === undefined) {
      throw new UnauthorizedException(MISSING_TOKEN);
    }
    let payload: Partial<TokenPayload>;
    try {
      payload = await this.jwt.verifyAsync<Partial<TokenPayload>>(token);
    } catch {
      throw new UnauthorizedException(INVALID_TOKEN);
    }
    if (typeof payload.sub !== 'string' || !NUMERIC_ID.test(payload.sub)) {
      throw new UnauthorizedException(INVALID_TOKEN);
    }
    const usuario = await this.usuarios.findByIdWithSocio(Number(payload.sub));
    if (usuario === null || !isEnabled(usuario)) {
      throw new UnauthorizedException(INVALID_TOKEN);
    }
    return { id: usuario.id, rol: usuario.rol, socioId: usuario.socioId };
  }
}

/** Un `CLIENTE` solo puede usar la API mientras su socio no esté dado de baja (RF-58). */
function isEnabled(usuario: Usuario): boolean {
  if (usuario.rol === 'ADMIN') {
    return true;
  }
  return usuario.socio != null && usuario.socio.fechaBaja === null;
}

/** Token de `Authorization: Bearer <token>`, o `undefined` si no viene así. */
function bearerToken(authorization: string | undefined): string | undefined {
  const match = /^Bearer\s+(\S+)$/.exec(authorization ?? '');
  return match?.[1];
}
