import { BadRequestException } from '@nestjs/common';
import { IdPipe } from './id.pipe.js';

/** RF-53 y caso 10: un `:id` que no es un entero positivo responde 400. */
describe('IdPipe (RF-53, caso 10)', () => {
  const pipe = new IdPipe();

  it.each(['1', '42', '2147483647'])('acepta "%s" y lo convierte a número', (value) => {
    expect(pipe.transform(value)).toBe(Number(value));
  });

  it.each(['abc', '0', '-1', '1.5', '', ' 1', '1e3', '01', '2147483648'])(
    'rechaza "%s" con 400 que nombra el id',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(BadRequestException);
      expect(() => pipe.transform(value)).toThrow(
        'El id debe ser un número entero positivo',
      );
    },
  );
});
