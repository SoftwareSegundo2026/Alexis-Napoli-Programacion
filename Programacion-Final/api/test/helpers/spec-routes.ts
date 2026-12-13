import { readFileSync } from 'node:fs';

/** Fila de la tabla "Rutas" de la spec. */
export interface RutaDeLaSpec {
  metodo: string;
  path: string;
  rol: string;
}

/**
 * Lee la tabla "Rutas" de `spec.md` (la fuente de verdad, RF-52): así los
 * tests comparan la documentación con la spec tal como está, sin una copia.
 * Las rutas `:id` se escriben `{id}` como en OpenAPI. Se corre desde
 * `Programacion-Final/api/` (la raíz de Vitest).
 */
export function rutasDeLaSpec(): RutaDeLaSpec[] {
  const spec = readFileSync('specs/001-gimnasio/spec.md', 'utf8');
  const seccion = spec.split('## Rutas')[1].split('\n## ')[0];
  return seccion
    .split('\n')
    .map((linea) => /^\| `(GET|POST|PUT|DELETE)` \| `([^`]+)` \| ([^|]+) \|/.exec(linea))
    .filter((match) => match !== null)
    .map(([, metodo, path, rol]) => ({ metodo, path: path.replace(':id', '{id}'), rol: rol.trim() }));
}

/** `/api/docs` es la página de la documentación misma: no se publica como operación del documento. */
export const DOCS_PAGE = '/api/docs';
