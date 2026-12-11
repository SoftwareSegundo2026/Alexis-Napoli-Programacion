import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation.js';

/**
 * Módulo raíz. `ConfigModule` lee el `.env` y lo valida al arrancar (RNF-3):
 * sin `DB_PASSWORD` o sin un `JWT_SECRET` válido, la app no arranca. Las
 * variables del proceso tienen prioridad sobre las del `.env` (así las define
 * el CI). La base (T2) y los módulos del dominio se suman en sus tareas.
 */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })],
})
export class AppModule {}
