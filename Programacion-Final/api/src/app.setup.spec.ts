import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { OpenAPIObject } from '@nestjs/swagger';
import { DOCS_PAGE, rutasDeLaSpec } from '../test/helpers/spec-routes.js';
import { API_PREFIX, createApiDocument } from './app.setup.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { ClasesController } from './clases/clases.controller.js';
import { ClasesService } from './clases/clases.service.js';
import { CuotasController } from './cuotas/cuotas.controller.js';
import { CuotasService } from './cuotas/cuotas.service.js';
import { InscripcionesController } from './inscripciones/inscripciones.controller.js';
import { InscripcionesService } from './inscripciones/inscripciones.service.js';
import { InstructoresController } from './instructores/instructores.controller.js';
import { InstructoresService } from './instructores/instructores.service.js';
import { PlanesController } from './planes/planes.controller.js';
import { PlanesService } from './planes/planes.service.js';
import { SociosController } from './socios/socios.controller.js';
import { SociosService } from './socios/socios.service.js';

/**
 * Documento de Swagger armado en un test unitario (RF-52, caso 49): los
 * controllers reales con sus servicios simulados, sin base ni HTTP. Así lo que
 * se prueba son los decoradores de las rutas, no la app levantada (eso lo
 * prueba `test/docs.e2e-spec.ts`).
 */
describe('Documento de Swagger (RF-52)', () => {
  let app: INestApplication;
  let documento: OpenAPIObject;

  beforeAll(async () => {
    const services = [
      AuthService,
      SociosService,
      PlanesService,
      InstructoresService,
      ClasesService,
      CuotasService,
      InscripcionesService,
    ];
    const moduleRef = await Test.createTestingModule({
      controllers: [
        AuthController,
        SociosController,
        PlanesController,
        InstructoresController,
        ClasesController,
        CuotasController,
        InscripcionesController,
      ],
      providers: services.map((service) => ({ provide: service, useValue: {} })),
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix(API_PREFIX);
    documento = createApiDocument(app);
  });

  afterAll(async () => {
    await app.close();
  });

  function operaciones(): string[] {
    return Object.entries(documento.paths)
      .flatMap(([path, metodos]) =>
        Object.keys(metodos)
          .filter((clave) => ['get', 'post', 'put', 'delete'].includes(clave))
          .map((metodo) => `${metodo.toUpperCase()} ${path}`),
      )
      .sort();
  }

  it('publica exactamente las rutas de la tabla "Rutas" de la spec (caso 49)', () => {
    const esperadas = rutasDeLaSpec()
      .filter((r) => r.path !== DOCS_PAGE)
      .map((r) => `${r.metodo} ${r.path}`)
      .sort();

    expect(operaciones()).toEqual(esperadas);
    expect(esperadas).toHaveLength(30);
  });

  it('declara el esquema Bearer (JWT) para enviar el token', () => {
    expect(documento.components?.securitySchemes).toEqual({
      bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    });
  });

  it('solo las rutas de auth son públicas: todas las demás piden el token', () => {
    for (const [path, metodos] of Object.entries(documento.paths)) {
      for (const [metodo, operacion] of Object.entries(metodos)) {
        if (!['get', 'post', 'put', 'delete'].includes(metodo) || typeof operacion !== 'object') {
          continue;
        }
        const seguridad: unknown = 'security' in operacion ? operacion.security : undefined;
        if (path.startsWith('/api/auth/')) {
          expect(seguridad, `${metodo} ${path}`).toBeUndefined();
        } else {
          expect(seguridad, `${metodo} ${path}`).toEqual([{ bearer: [] }]);
        }
      }
    }
  });
});
