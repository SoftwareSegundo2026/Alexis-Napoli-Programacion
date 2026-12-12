import { QueryFailedError } from 'typeorm';
import { isUniqueViolation } from './postgres-errors.js';

/** Error del driver de PostgreSQL con su código (como lo arma `pg`). */
function pgError(code: string): Error {
  return Object.assign(new Error('falla de la base'), { code });
}

describe('isUniqueViolation', () => {
  it('reconoce la violación de un índice único (23505)', () => {
    expect(isUniqueViolation(new QueryFailedError('INSERT', [], pgError('23505')))).toBe(true);
  });

  it('otro código de PostgreSQL no es violación de único', () => {
    expect(isUniqueViolation(new QueryFailedError('INSERT', [], pgError('23514')))).toBe(false);
  });

  it('un error que no viene de la base no es violación de único', () => {
    expect(isUniqueViolation(new Error('otra cosa'))).toBe(false);
    expect(isUniqueViolation('23505')).toBe(false);
  });
});
