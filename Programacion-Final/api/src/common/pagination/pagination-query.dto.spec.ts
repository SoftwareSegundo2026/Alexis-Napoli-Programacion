import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { firstValidationMessage } from '../validation/validation.pipe.js';
import { PaginationQueryDto } from './pagination-query.dto.js';

/** Igual que el pipe global: la query llega como texto y se convierte. */
async function parse(query: Record<string, unknown>): Promise<{ dto: PaginationQueryDto; error?: string }> {
  const dto = plainToInstance(PaginationQueryDto, query);
  const errors = await validate(dto);
  return errors.length === 0 ? { dto } : { dto, error: firstValidationMessage(errors) };
}

describe('PaginationQueryDto (RF-13)', () => {
  it('sin parámetros usa page = 1 y limit = 10', async () => {
    const { dto, error } = await parse({});

    expect(error).toBeUndefined();
    expect(dto).toMatchObject({ page: 1, limit: 10 });
  });

  it('convierte los textos de la query a números', async () => {
    const { dto, error } = await parse({ page: '3', limit: '100' });

    expect(error).toBeUndefined();
    expect(dto).toMatchObject({ page: 3, limit: 100 });
  });

  it.each([
    [{ page: '-1' }, 'page'],
    [{ page: '0' }, 'page'],
    [{ page: 'abc' }, 'page'],
    [{ page: '1.5' }, 'page'],
    [{ page: '' }, 'page'],
    [{ limit: '0' }, 'limit'],
    [{ limit: '101' }, 'limit'],
    [{ limit: 'diez' }, 'limit'],
  ])('%j → error que nombra el campo %s (caso 14)', async (input, campo) => {
    const { error } = await parse(input);

    expect(error).toContain(`campo ${campo}`);
  });
});
