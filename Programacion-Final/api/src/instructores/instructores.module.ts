import { Module } from '@nestjs/common';
import { InstructoresController } from './instructores.controller.js';
import { InstructoresRepository } from './instructores.repository.js';
import { InstructoresService } from './instructores.service.js';

@Module({
  controllers: [InstructoresController],
  providers: [InstructoresService, InstructoresRepository],
})
export class InstructoresModule {}
