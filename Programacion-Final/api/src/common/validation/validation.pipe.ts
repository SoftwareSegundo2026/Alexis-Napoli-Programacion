import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

const FALLBACK_MESSAGE = 'La solicitud tiene datos inválidos';

/**
 * Pipe de validación global (plan, decisión 12; RF-53, caso 29):
 * - `transform`: convierte el JSON plano en la instancia del DTO;
 * - `whitelist` + `forbidNonWhitelisted`: un campo que el DTO no declara → 400;
 * - un único mensaje en español que nombra el campo (RF-56). Los mensajes de
 *   cada regla los define cada DTO con la opción `message`.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) =>
      new BadRequestException(firstValidationMessage(errors)),
  });
}

/**
 * class-validator devuelve un árbol de errores: se recorre en orden y se
 * devuelve la primera regla incumplida. El mensaje del campo no permitido lo
 * genera class-validator en inglés, por eso se traduce acá.
 */
export function firstValidationMessage(errors: ValidationError[]): string {
  for (const error of errors) {
    const constraints = error.constraints ?? {};
    if ('whitelistValidation' in constraints) {
      return `El campo ${error.property} no está permitido`;
    }
    const ownMessage = Object.values(constraints)[0];
    if (ownMessage !== undefined) {
      return ownMessage;
    }
    const nestedMessage = firstValidationMessage(error.children ?? []);
    if (nestedMessage !== FALLBACK_MESSAGE) {
      return nestedMessage;
    }
  }
  return FALLBACK_MESSAGE;
}
