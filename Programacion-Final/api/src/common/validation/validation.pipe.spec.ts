import { BadRequestException } from '@nestjs/common';
import { IsInt, IsString, Min } from 'class-validator';
import { createValidationPipe } from './validation.pipe.js';

/** DTO de prueba, solo para este test. */
class ExampleDto {
  @IsString({ message: 'El campo nombre debe ser un texto' })
  nombre: string;

  @IsInt({ message: 'El campo cupo debe ser un número entero' })
  @Min(1, { message: 'El campo cupo debe ser al menos 1' })
  cupo: number;
}

const bodyMetadata = { type: 'body' as const, metatype: ExampleDto };

async function messageOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof BadRequestException) {
      const response = error.getResponse();
      if (typeof response === 'object' && 'message' in response) {
        return String(response.message);
      }
    }
    throw error;
  }
  throw new Error('Se esperaba un 400 y la validación pasó');
}

/** RF-53 y caso 29: campos no permitidos o inválidos → 400 que nombra el campo. */
describe('createValidationPipe (RF-53, caso 29)', () => {
  const pipe = createValidationPipe();

  it('deja pasar un cuerpo válido convertido en el DTO', async () => {
    const result: unknown = await pipe.transform(
      { nombre: 'Yoga', cupo: 10 },
      bodyMetadata,
    );

    expect(result).toBeInstanceOf(ExampleDto);
    expect(result).toEqual({ nombre: 'Yoga', cupo: 10 });
  });

  it('un campo extra no permitido → 400 en español que nombra el campo', async () => {
    const message = await messageOf(
      pipe.transform({ nombre: 'Yoga', cupo: 10, admin: true }, bodyMetadata),
    );

    expect(message).toBe('El campo admin no está permitido');
  });

  it('un tipo inválido → 400 con un único mensaje que nombra el campo', async () => {
    const message = await messageOf(
      pipe.transform({ nombre: 123, cupo: 10 }, bodyMetadata),
    );

    expect(message).toBe('El campo nombre debe ser un texto');
  });

  it('si hay varios errores, informa el primero', async () => {
    const message = await messageOf(
      pipe.transform({ nombre: 'Yoga', cupo: 0 }, bodyMetadata),
    );

    expect(message).toBe('El campo cupo debe ser al menos 1');
  });
});
