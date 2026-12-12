/**
 * Fechas de calendario `AAAA-MM-DD` (las columnas `date` de la base llegan así,
 * plan "Hallazgos"). Se calculan en UTC para que un cambio de horario no corra
 * el día: acá solo importa la fecha, no la hora.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** `true` si el texto es `AAAA-MM-DD` y la fecha existe (`2026-02-30` no). */
export function isRealDate(text: string): boolean {
  const match = ISO_DATE.exec(text);
  if (match === null) {
    return false;
  }
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC "corrige" las fechas que no existen (30/02 → 02/03): si cambió, no era real.
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Suma (o resta, con `days` negativo) días a una fecha `AAAA-MM-DD`. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}
