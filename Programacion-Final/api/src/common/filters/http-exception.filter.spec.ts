import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { toErrorResponse } from './http-exception.filter.js';

/**
 * Todos los errores salen como `{ statusCode, message, error }` (spec,
 * "Rutas"). El envío por HTTP lo cubre `test/app.e2e-spec.ts` (404).
 */
describe('toErrorResponse', () => {
  it('un 404 conserva el código y el mensaje en español', () => {
    expect(toErrorResponse(new NotFoundException('Socio no encontrado'))).toEqual({
      statusCode: 404,
      message: 'Socio no encontrado',
      error: 'Not Found',
    });
  });

  it('si el mensaje viene como lista, envía solo el primero', () => {
    expect(toErrorResponse(new BadRequestException(['primero', 'segundo']))).toEqual({
      statusCode: 400,
      message: 'primero',
      error: 'Bad Request',
    });
  });

  it('un 409 conserva el código', () => {
    expect(toErrorResponse(new ConflictException('La clase no tiene cupo'))).toMatchObject({
      statusCode: 409,
      message: 'La clase no tiene cupo',
    });
  });

  it('un error inesperado → 500 genérico sin revelar el detalle', () => {
    const body = toErrorResponse(new Error('contraseña de la base: 1234'));

    expect(body).toEqual({
      statusCode: 500,
      message: 'Error interno del servidor',
      error: 'Internal Server Error',
    });
    expect(JSON.stringify(body)).not.toContain('1234');
  });
});
