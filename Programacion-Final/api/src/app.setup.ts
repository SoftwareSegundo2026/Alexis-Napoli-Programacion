import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { ApiExceptionFilter } from './common/filters/http-exception.filter.js';
import { createValidationPipe } from './common/validation/validation.pipe.js';

/** Todas las rutas empiezan con `/api` (spec, "Rutas"). */
export const API_PREFIX = 'api';

/** Documentación interactiva (RF-52); el JSON queda en `/api/docs-json`. */
export const DOCS_PATH = 'api/docs';

/** Nombre del esquema de autenticación en Swagger (botón Authorize). */
export const BEARER_SCHEME = 'bearer';

/**
 * Configuración global. La usan `main.ts` y los tests e2e, así lo que se
 * prueba es exactamente lo que corre. Se llama antes de `init()`/`listen()`.
 * La autenticación y los roles no van acá: son guards globales (T3).
 */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  setupDocs(app);
  return app;
}

function setupDocs(app: INestApplication): void {
  // La ruta es absoluta (no suma el prefijo global): queda en /api/docs.
  SwaggerModule.setup(DOCS_PATH, app, () => createApiDocument(app));
}

/**
 * Arma el documento OpenAPI de la app (RF-52). Separado de `setupDocs` para
 * poder probarlo en un test unitario, sin base ni HTTP.
 */
export function createApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('API Gimnasio')
    .setDescription(
      'Socios, planes, cuotas, instructores, clases e inscripciones. ' +
        'Obtené un token con POST /api/auth/login y envialo como ' +
        '"Authorization: Bearer <token>" (botón Authorize).',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      BEARER_SCHEME,
    )
    .build();
  return SwaggerModule.createDocument(app, config);
}
