import { buildSeedData, readSeedPasswords } from './seed.js';

describe('buildSeedData (RF-51)', () => {
  const data = buildSeedData('2026-12-11');

  it('3 planes (Diario 1, Semanal 7, Mensual 30), 2 instructores y 3 clases con cupos distintos', () => {
    expect(data.planes.map((p) => [p.nombre, p.duracionDias])).toEqual([
      ['Diario', 1],
      ['Semanal', 7],
      ['Mensual', 30],
    ]);
    expect(data.instructores).toHaveLength(2);
    expect(data.clases).toHaveLength(3);
    expect(new Set(data.clases.map((c) => c.cupo)).size).toBe(3);
  });

  it('4 socios: 2 ACTIVO, 1 MOROSO y 1 SUSPENDIDO, con emails en minúsculas', () => {
    expect(data.socios.map((s) => s.estado)).toEqual(['ACTIVO', 'ACTIVO', 'MOROSO', 'SUSPENDIDO']);
    for (const socio of data.socios) {
      expect(socio.email).toBe(socio.email.toLowerCase());
    }
  });

  it('las fechas salen del día de la carga: los 2 ACTIVO tienen una cuota PAGA que cubre hoy', () => {
    for (const socio of [1, 2]) {
      const cubren = data.cuotas.filter(
        (c) => c.socio === socio && c.pagada && c.periodo <= '2026-12-11' && c.fechaFin >= '2026-12-11',
      );
      expect(cubren).toHaveLength(1);
    }
  });

  it('el MOROSO tiene una cuota PENDIENTE ya terminada (VENCIDA) y hay alguna PENDIENTE sin vencer', () => {
    const delMoroso = data.cuotas.filter((c) => c.socio === 3);
    expect(delMoroso).toEqual([expect.objectContaining({ pagada: false })]);
    expect(delMoroso[0].fechaFin < '2026-12-11').toBe(true);
    expect(data.cuotas.some((c) => !c.pagada && c.fechaFin >= '2026-12-11')).toBe(true);
  });

  it('cada cuota cubre periodo..periodo + duración − 1 y las de un socio no se superponen', () => {
    for (const cuota of data.cuotas) {
      const plan = data.planes[cuota.plan - 1];
      const fin = new Date(`${cuota.periodo}T00:00:00Z`);
      fin.setUTCDate(fin.getUTCDate() + plan.duracionDias - 1);
      expect(cuota.fechaFin).toBe(fin.toISOString().slice(0, 10));
    }
    for (const socio of [1, 2, 3, 4]) {
      const propias = data.cuotas.filter((c) => c.socio === socio);
      for (const a of propias) {
        for (const b of propias) {
          if (a !== b) {
            expect(a.periodo <= b.fechaFin && a.fechaFin >= b.periodo).toBe(false);
          }
        }
      }
    }
  });

  it('el mismo día da exactamente los mismos datos (reproducible)', () => {
    expect(buildSeedData('2026-12-11')).toEqual(data);
  });

  it('el CLIENTE está vinculado a un socio al día', () => {
    expect(data.socios[data.clienteSocio - 1].estado).toBe('ACTIVO');
  });
});

describe('readSeedPasswords', () => {
  it('lee las dos contraseñas del entorno', () => {
    expect(
      readSeedPasswords({ SEED_ADMIN_PASSWORD: 'admin-1234', SEED_CLIENTE_PASSWORD: 'cliente-1234' }),
    ).toEqual({ admin: 'admin-1234', cliente: 'cliente-1234' });
  });

  it.each([
    [{ SEED_CLIENTE_PASSWORD: 'cliente-1234' }, 'SEED_ADMIN_PASSWORD'],
    [{ SEED_ADMIN_PASSWORD: 'admin-1234', SEED_CLIENTE_PASSWORD: 'corta' }, 'SEED_CLIENTE_PASSWORD'],
    [{ SEED_ADMIN_PASSWORD: 'x'.repeat(73), SEED_CLIENTE_PASSWORD: 'cliente-1234' }, 'SEED_ADMIN_PASSWORD'],
  ])('%j → error que nombra %s', (env, variable) => {
    expect(() => readSeedPasswords(env)).toThrow(variable);
  });
});
