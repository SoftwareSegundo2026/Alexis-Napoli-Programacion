/**
 * PR DE PRUEBA — NO MERGEAR. Test en rojo a propósito para demostrar que la
 * regla de `main` bloquea el merge cuando `final-gates` falla (RNF-6).
 */
describe('Prueba de CI en rojo (RNF-6)', () => {
  it('falla a propósito', () => {
    expect(1 + 1).toBe(3);
  });
});
