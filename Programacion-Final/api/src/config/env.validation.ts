/** Variables de entorno que la aplicación valida al arrancar (RNF-3). */
export interface EnvironmentVariables {
  PORT: number;
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  /** Contraseña de PostgreSQL. Obligatoria. */
  DB_PASSWORD: string;
  DB_NAME: string;
  /** Secreto con el que se firman los tokens. Obligatorio. */
  JWT_SECRET: string;
  /** Segundos de vida del token. */
  JWT_EXPIRES_IN: number;
}

export const DEFAULT_PORT = 3000;
export const DEFAULT_DB_HOST = 'localhost';
export const DEFAULT_DB_PORT = 5432;
export const DEFAULT_DB_USER = 'postgres';
export const DEFAULT_DB_NAME = 'gimnasio';
/** 60 minutos (RNF-3). */
export const DEFAULT_JWT_EXPIRES_IN = 3600;
export const MIN_JWT_SECRET_LENGTH = 32;

/**
 * Se pasa a `ConfigModule.forRoot({ validate })`. Si tira error, la app no
 * arranca: es mejor fallar al inicio con un mensaje que nombra la variable que
 * arrancar sin poder conectarse a la base o con un secreto adivinable.
 * Devuelve solo las variables que valida.
 */
export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  return {
    PORT: readInteger('PORT', config.PORT, DEFAULT_PORT, 1, 65535),
    DB_HOST: readText(config.DB_HOST) ?? DEFAULT_DB_HOST,
    DB_PORT: readInteger('DB_PORT', config.DB_PORT, DEFAULT_DB_PORT, 1, 65535),
    DB_USER: readText(config.DB_USER) ?? DEFAULT_DB_USER,
    DB_PASSWORD: readRequired('DB_PASSWORD', config.DB_PASSWORD),
    DB_NAME: readText(config.DB_NAME) ?? DEFAULT_DB_NAME,
    JWT_SECRET: readJwtSecret(config.JWT_SECRET),
    JWT_EXPIRES_IN: readInteger(
      'JWT_EXPIRES_IN',
      config.JWT_EXPIRES_IN,
      DEFAULT_JWT_EXPIRES_IN,
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

/** Texto recortado, o `undefined` si no viene o queda vacío. */
function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function readRequired(name: string, value: unknown): string {
  const text = readText(value);
  if (text === undefined) {
    throw new Error(
      `${name} es obligatoria: definila en el archivo .env (ver .env.example).`,
    );
  }
  return text;
}

/**
 * El secreto tiene que existir y ser largo: con uno corto, alguien podría
 * probar secretos hasta dar con el que firma los tokens y fabricarse uno.
 */
function readJwtSecret(value: unknown): string {
  const secret = readText(value);
  if (secret === undefined || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET falta o es demasiado corto: tiene que tener al menos ${MIN_JWT_SECRET_LENGTH} ` +
        'caracteres. Definilo en el archivo .env (ver .env.example).',
    );
  }
  return secret;
}

function readInteger(
  name: string,
  value: unknown,
  defaultValue: number,
  min: number,
  max: number,
): number {
  const text = readText(value);
  if (text === undefined) {
    return defaultValue;
  }
  const number = Number(text);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(
      `${name} inválido ("${text}"): tiene que ser un entero entre ${min} y ${max}.`,
    );
  }
  return number;
}
