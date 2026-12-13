import { Injectable } from '@nestjs/common';

/** Zona horaria de referencia del gimnasio (RNF-8). */
export const ARGENTINA_TIME_ZONE = 'America/Argentina/Buenos_Aires';

/**
 * `en-CA` formatea las fechas como `AAAA-MM-DD`, el mismo formato que usan las
 * columnas `date` de la base. Se crea una sola vez: armar un `Intl` es caro.
 */
const argentinaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: ARGENTINA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Reloj único del sistema (RNF-8, plan decisión 11). Las reglas que dependen
 * de "hoy" (cuota que cubre hoy, cuota vencida, seed) le preguntan a este
 * reloj en vez de llamar a `new Date()`, así los tests lo pueden fijar en una
 * fecha y hora concretas y dan lo mismo cualquier día que se corran.
 */
@Injectable()
export class Clock {
  /** Instante actual. */
  now(): Date {
    return new Date();
  }

  /** Fecha de hoy en Argentina, como `AAAA-MM-DD`. */
  today(): string {
    return argentinaDate.format(this.now());
  }
}
