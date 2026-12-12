import { Global, Module } from '@nestjs/common';
import { Clock } from './clock.js';

/**
 * Piezas comunes a todos los módulos. El reloj es global y único (RNF-8,
 * plan decisión 11): los e2e lo reemplazan por uno fijo con `overrideProvider`.
 */
@Global()
@Module({
  providers: [Clock],
  exports: [Clock],
})
export class CommonModule {}
