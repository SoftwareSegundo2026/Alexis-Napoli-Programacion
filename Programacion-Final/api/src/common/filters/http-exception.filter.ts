import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/** Cuerpo de todo error de la API (spec: `statusCode` y `message` en español). */
export interface ErrorResponse {
  statusCode: number;
  message: string;
  error: string;
}

/**
 * Arma el cuerpo de error:
 * - `HttpException` (400, 401, 403, 404, 409): conserva el código y el mensaje
 *   (si es una lista, el primero);
 * - cualquier otro error: 500 genérico; el detalle no se envía al cliente
 *   (podría revelar datos internos), queda en el log.
 */
export function toErrorResponse(exception: unknown): ErrorResponse {
  if (!(exception instanceof HttpException)) {
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Error interno del servidor',
      error: 'Internal Server Error',
    };
  }
  const statusCode = exception.getStatus();
  const response = exception.getResponse();
  let message = exception.message;
  let error = exception.name;
  if (typeof response === 'string') {
    message = response;
  } else {
    if ('message' in response) {
      const value = response.message;
      if (typeof value === 'string') {
        message = value;
      } else if (Array.isArray(value) && typeof value[0] === 'string') {
        message = value[0];
      }
    }
    if ('error' in response && typeof response.error === 'string') {
      error = response.error;
    }
  }
  return { statusCode, message, error };
}

/** Filtro global: todo error sale con el formato `{ statusCode, message, error }`. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = toErrorResponse(exception);
    if (body.statusCode === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        exception instanceof Error
          ? (exception.stack ?? exception.message)
          : String(exception),
      );
    }
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }
}
