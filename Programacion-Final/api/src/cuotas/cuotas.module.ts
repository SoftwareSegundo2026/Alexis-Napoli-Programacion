import { Module } from '@nestjs/common';
import { CuotasController } from './cuotas.controller.js';
import { CuotasRepository } from './cuotas.repository.js';
import { CuotasService } from './cuotas.service.js';

@Module({
  controllers: [CuotasController],
  providers: [CuotasService, CuotasRepository],
})
export class CuotasModule {}
