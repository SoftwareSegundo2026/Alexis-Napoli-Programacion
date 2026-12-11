import {
  DEFAULT_DB_HOST,
  DEFAULT_DB_NAME,
  DEFAULT_DB_PORT,
  DEFAULT_DB_USER,
  DEFAULT_JWT_EXPIRES_IN,
  DEFAULT_PORT,
  MIN_JWT_SECRET_LENGTH,
  validateEnv,
} from './env.validation.js';

/** Secreto de prueba válido (32 caracteres). No es un secreto real. */
const SECRET = 's'.repeat(MIN_JWT_SECRET_LENGTH);

/** Lo mínimo obligatorio: la contraseña de la base y el secreto del token. */
const required = { DB_PASSWORD: 'clave-de-prueba', JWT_SECRET: SECRET };

/** RNF-3: los secretos llegan solo por variables de entorno, validadas al arrancar. */
describe('validateEnv (RNF-3)', () => {
  it('con lo obligatorio usa los valores por defecto para el resto', () => {
    expect(validateEnv(required)).toEqual({
      ...required,
      PORT: DEFAULT_PORT,
      DB_HOST: DEFAULT_DB_HOST,
      DB_PORT: DEFAULT_DB_PORT,
      DB_USER: DEFAULT_DB_USER,
      DB_NAME: DEFAULT_DB_NAME,
      JWT_EXPIRES_IN: DEFAULT_JWT_EXPIRES_IN,
    });
  });

  it('el token vence a los 60 minutos por defecto (RNF-3)', () => {
    expect(DEFAULT_JWT_EXPIRES_IN).toBe(3600);
  });

  it('respeta los valores definidos y convierte los números', () => {
    expect(
      validateEnv({
        ...required,
        PORT: '3300',
        DB_HOST: 'db',
        DB_PORT: '5433',
        DB_USER: 'gym',
        DB_NAME: 'otra',
        JWT_EXPIRES_IN: '120',
      }),
    ).toEqual({
      ...required,
      PORT: 3300,
      DB_HOST: 'db',
      DB_PORT: 5433,
      DB_USER: 'gym',
      DB_NAME: 'otra',
      JWT_EXPIRES_IN: 120,
    });
  });

  it.each([undefined, '', '   '])(
    'sin DB_PASSWORD (%j) no arranca y nombra la variable',
    (value) => {
      expect(() => validateEnv({ ...required, DB_PASSWORD: value })).toThrow(
        /DB_PASSWORD/,
      );
    },
  );

  it.each([undefined, '', 'corto'])(
    'sin JWT_SECRET o con uno corto (%j) no arranca y nombra la variable',
    (value) => {
      expect(() => validateEnv({ ...required, JWT_SECRET: value })).toThrow(
        /JWT_SECRET/,
      );
    },
  );

  it.each([
    ['PORT', 'abc'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['DB_PORT', '1.5'],
    ['JWT_EXPIRES_IN', '0'],
    ['JWT_EXPIRES_IN', '-60'],
  ])('%s="%s" es inválido: no arranca y nombra la variable', (name, value) => {
    expect(() => validateEnv({ ...required, [name]: value })).toThrow(
      new RegExp(name),
    );
  });

  it('ignora las variables que no valida', () => {
    expect(validateEnv({ ...required, OTRA: 'x' })).not.toHaveProperty('OTRA');
  });
});
