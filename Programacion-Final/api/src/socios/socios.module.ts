import { Module } from '@nestjs/common';
import { SociosController } from './socios.controller.js';
import { SociosRepository } from './socios.repository.js';
import { SociosService } from './socios.service.js';

@Module({
  controllers: [SociosController],
  providers: [SociosService, SociosRepository],
})
export class SociosModule {}
