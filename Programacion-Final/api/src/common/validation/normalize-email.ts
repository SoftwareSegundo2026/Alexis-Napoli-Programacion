import { Transform } from 'class-transformer';

/**
 * Los emails se guardan y se comparan en minúsculas y sin espacios en los
 * extremos (RF-57): `Ana@Gym.com` y `ana@gym.com` son el mismo email.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Normaliza el email del cuerpo antes de validarlo. Si no es texto lo deja
 * igual, para que la validación responda 400 nombrando el campo.
 */
export function NormalizeEmail(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  );
}
