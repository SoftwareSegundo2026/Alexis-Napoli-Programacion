import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** Mayor id posible: las claves primarias son `integer` de PostgreSQL. */
export const MAX_ID = 2_147_483_647;

/** Solo dígitos, sin ceros adelante ni signos, puntos o espacios. */
const POSITIVE_INTEGER = /^[1-9]\d*$/;

/**
 * Valida el `:id` de la ruta (RF-53, caso 10): tiene que ser un entero ≥ 1.
 * `abc`, `0`, `-1` o `1.5` responden 400 antes de llegar al service. Se usa
 * una expresión regular en vez de `Number()` porque `Number('1e3')` y
 * `Number(' 1')` "parecen" válidos.
 */
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = Number(value);
    if (!POSITIVE_INTEGER.test(value) || id > MAX_ID) {
      throw new BadRequestException('El id debe ser un número entero positivo');
    }
    return id;
  }
}
