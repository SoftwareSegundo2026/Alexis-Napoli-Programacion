/**
 * Respuesta de todo listado paginado (RF-10, RF-13): `data` es la página
 * pedida y `total`, cuántos registros cumplen los filtros sin paginar.
 */
export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

/** Cuántas filas saltear para llegar a la página pedida (la primera es la 1). */
export function offsetOf(page: number, limit: number): number {
  return (page - 1) * limit;
}
