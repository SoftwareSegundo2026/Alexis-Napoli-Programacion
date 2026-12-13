import { quoteIdentifier, testDatabaseName } from './database-admin.js';

/**
 * `CREATE DATABASE` no acepta parámetros (`$1`): el nombre va dentro del SQL.
 * Por eso se escapa como identificador, para que un nombre raro en el `.env`
 * no pueda romper ni cambiar la sentencia.
 */
describe('quoteIdentifier', () => {
  it('encierra el nombre entre comillas dobles', () => {
    expect(quoteIdentifier('gimnasio')).toBe('"gimnasio"');
  });

  it('duplica las comillas dobles internas', () => {
    expect(quoteIdentifier('gim"; DROP DATABASE x; --')).toBe(
      '"gim""; DROP DATABASE x; --"',
    );
  });
});

describe('testDatabaseName', () => {
  it('los e2e usan <DB_NAME>_test, nunca la base de desarrollo', () => {
    expect(testDatabaseName('gimnasio')).toBe('gimnasio_test');
  });
});
