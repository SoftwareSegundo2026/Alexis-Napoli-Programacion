import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { ClasesModule } from './clases/clases.module.js';
import { CommonModule } from './common/common.module.js';
import { CuotasModule } from './cuotas/cuotas.module.js';
import { validateEnv } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { InscripcionesModule } from './inscripciones/inscripciones.module.js';
import { InstructoresModule } from './instructores/instructores.module.js';
import { PlanesModule } from './planes/planes.module.js';
import { SociosModule } from './socios/socios.module.js';

/**
 * Módulo raíz. `ConfigModule` lee el `.env` y lo valida al arrancar (RNF-3):
 * sin `DB_PASSWORD` o sin un `JWT_SECRET` válido, la app no arranca. Las
 * variables del proceso tienen prioridad sobre las del `.env` (así las define
 * el CI y así los e2e apuntan a su propia base). Los módulos del dominio se
 * suman en sus tareas.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    CommonModule,
    DatabaseModule,
    AuthModule,
    SociosModule,
    PlanesModule,
    InstructoresModule,
    ClasesModule,
    CuotasModule,
    InscripcionesModule,
  ],
})
export class AppModule {}
