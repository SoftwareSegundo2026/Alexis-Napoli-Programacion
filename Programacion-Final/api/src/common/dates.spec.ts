import { addDays, isRealDate } from './dates.js';

describe('isRealDate (RF-32, caso 39)', () => {
  it.each(['2026-12-11', '2024-02-29', '2026-01-01', '2026-12-31'])('%s es una fecha real', (text) => {
    expect(isRealDate(text)).toBe(true);
  });

  it.each([
    '2026-02-30',
    '2025-02-29',
    '2026-13-01',
    '2026-00-10',
    '2026-04-31',
    '11/12/2026',
    '2026-1-5',
    '2026-12-11T00:00:00Z',
    '',
    'hoy',
  ])('%j no es una fecha real AAAA-MM-DD', (text) => {
    expect(isRealDate(text)).toBe(false);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-11', 0, '2026-12-11'],
    ['2026-12-11', 6, '2026-12-17'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-12-11', 365, '2027-12-11'],
    ['2026-03-01', -1, '2026-02-28'],
  ])('%s + %i días = %s', (fecha, dias, esperado) => {
    expect(addDays(fecha, dias)).toBe(esperado);
  });
});
