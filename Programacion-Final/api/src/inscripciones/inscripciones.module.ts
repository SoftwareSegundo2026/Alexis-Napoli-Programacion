import { Module } from '@nestjs/common';
import { InscripcionesController } from './inscripciones.controller.js';
import { InscripcionesRepository } from './inscripciones.repository.js';
import { InscripcionesService } from './inscripciones.service.js';

@Module({
  controllers: [InscripcionesController],
  providers: [InscripcionesService, InscripcionesRepository],
})
export class InscripcionesModule {}
