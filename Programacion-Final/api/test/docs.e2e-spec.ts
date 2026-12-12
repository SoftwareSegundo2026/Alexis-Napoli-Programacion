import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp } from './helpers/test-app.js';

/** Fila de la tabla "Rutas" de la spec. */
interface Ruta {
  metodo: string;
  path: string;
  rol: string;
}

/**
 * Lee la tabla "Rutas" de `spec.md` (la fuente de verdad, RF-52): así el
 * test compara la documentación con la spec tal como está, sin una copia.
 * Las rutas `:id` se escriben `{id}` como en OpenAPI.
 */
function rutasDeLaSpec(): Ruta[] {
  const spec = readFileSync('specs/001-gimnasio/spec.md', 'utf8');
  const seccion = spec.split('## Rutas')[1].split('\n## ')[0];
  return seccion
    .split('\n')
    .map((linea) => /^\| `(GET|POST|PUT|DELETE)` \| `([^`]+)` \| ([^|]+) \|/.exec(linea))
    .filter((match) => match !== null)
    .map(([, metodo, path, rol]) => ({ metodo, path: path.replace(':id', '{id}'), rol: rol.trim() }));
}

interface Operacion {
  security?: Record<string, string[]>[];
  responses: Record<string, unknown>;
}

type Documento = { paths: Record<string, Record<string, Operacion>> };

describe('Documentación (e2e) — contrato de rutas (RF-52, caso 49)', () => {
  let app: INestApplication<App>;
  let documento: Documento;
  const rutas = rutasDeLaSpec();
  // `/api/docs` es la página de la documentación misma: no se publica como
  // operación del documento (su 200 lo prueba app.e2e).
  const operacionesEsperadas = rutas.filter((r) => r.path !== '/api/docs');

  beforeAll(async () => {
    app = await createTestApp();
    documento = (await request(app.getHttpServer()).get('/api/docs-json').expect(200)).body;
  });

  afterAll(async () => {
    await app?.close();
  });

  function operacion(ruta: Ruta): Operacion {
    return documento.paths[ruta.path][ruta.metodo.toLowerCase()];
  }

  it('la tabla de la spec se leyó entera (31 rutas)', () => {
    expect(rutas).toHaveLength(31);
  });

  it('las rutas publicadas coinciden exactamente con la tabla "Rutas" (ni una más, ni una menos)', () => {
    const publicadas = Object.entries(documento.paths)
      .flatMap(([path, metodos]) => Object.keys(metodos).map((metodo) => `${metodo.toUpperCase()} ${path}`))
      .sort();
    const esperadas = operacionesEsperadas.map((r) => `${r.metodo} ${r.path}`).sort();

    expect(publicadas).toEqual(esperadas);
  });

  it('cada operación documenta su respuesta exitosa con su cuerpo (salvo 204)', () => {
    for (const ruta of operacionesEsperadas) {
      const exitosas = Object.entries(operacion(ruta).responses).filter(([codigo]) => codigo.startsWith('2'));
      expect(exitosas, `${ruta.metodo} ${ruta.path}`).toHaveLength(1);
      const [codigo, respuesta] = exitosas[0];
      if (codigo !== '204') {
        expect(respuesta, `${ruta.metodo} ${ruta.path}`).toHaveProperty('content');
      }
    }
  });

  it('las rutas públicas no piden token; todas las demás muestran el esquema Bearer y el 401', () => {
    for (const ruta of operacionesEsperadas) {
      const op = operacion(ruta);
      const nombre = `${ruta.metodo} ${ruta.path}`;
      if (ruta.rol === 'público') {
        expect(op.security, nombre).toBeUndefined();
      } else {
        expect(op.security, nombre).toEqual([{ bearer: [] }]);
        expect(op.responses, nombre).toHaveProperty('401');
      }
    }
  });

  it('las rutas solo para ADMIN documentan el 403', () => {
    for (const ruta of operacionesEsperadas.filter((r) => r.rol.startsWith('ADMIN'))) {
      expect(operacion(ruta).responses, `${ruta.metodo} ${ruta.path}`).toHaveProperty('403');
    }
  });

  it('las rutas con :id documentan el 400 del id inválido y el 404', () => {
    for (const ruta of operacionesEsperadas.filter((r) => r.path.includes('{id}'))) {
      const responses = operacion(ruta).responses;
      expect(responses, `${ruta.metodo} ${ruta.path}`).toHaveProperty('400');
      expect(responses, `${ruta.metodo} ${ruta.path}`).toHaveProperty('404');
    }
  });
});
