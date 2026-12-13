import type { TestingModuleBuilder } from '@nestjs/testing';
import { Clock } from '../../src/common/clock.js';

/** Reloj que siempre da el mismo instante (RNF-8). */
export class FixedClock extends Clock {
  constructor(private readonly instant: Date) {
    super();
  }

  override now(): Date {
    return new Date(this.instant);
  }
}

/**
 * Para `createTestApp({ customize })`: reemplaza el reloj de la app por uno
 * fijo, así "hoy" no depende del día en que se corren los tests.
 */
export function withFixedClock(instant: Date): (builder: TestingModuleBuilder) => TestingModuleBuilder {
  return (builder) => builder.overrideProvider(Clock).useValue(new FixedClock(instant));
}
