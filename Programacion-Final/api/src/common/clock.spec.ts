import { Clock } from './clock.js';

/**
 * RNF-8: "hoy" sale de un único reloj, en la hora de Argentina (UTC−3), y los
 * tests lo pueden fijar. Los dos casos están a ambos lados de la medianoche
 * argentina: es justo donde un reloj en UTC se equivocaría de día.
 */
describe('Clock (RNF-8)', () => {
  it('a las 23:30 de Argentina del 11/12 (02:30 UTC del 12/12) hoy es 2026-12-11', () => {
    const clock = new Clock();
    vi.spyOn(clock, 'now').mockReturnValue(
      new Date('2026-12-12T02:30:00.000Z'),
    );

    expect(clock.today()).toBe('2026-12-11');
  });

  it('a las 00:30 de Argentina del 12/12 (03:30 UTC) hoy es 2026-12-12', () => {
    const clock = new Clock();
    vi.spyOn(clock, 'now').mockReturnValue(
      new Date('2026-12-12T03:30:00.000Z'),
    );

    expect(clock.today()).toBe('2026-12-12');
  });

  it('now() devuelve la hora real del sistema cuando nadie lo fija', () => {
    const before = Date.now();
    const now = new Clock().now().getTime();

    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });

  it('today() tiene el formato AAAA-MM-DD', () => {
    expect(new Clock().today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
