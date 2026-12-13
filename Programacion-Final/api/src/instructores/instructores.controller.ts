import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BEARER_SCHEME } from '../app.setup.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';
import { InstructorBodyDto, InstructorResponseDto } from './dto/instructor.dto.js';
import { InstructoresService } from './instructores.service.js';

/** Instructores: consultan todos los autenticados (RF-9); escribe solo el `ADMIN` (RF-8). */
@ApiTags('instructores')
@ApiBearerAuth(BEARER_SCHEME)
@ApiUnauthorizedResponse({ description: 'Sin token o token inválido' })
@Controller('instructores')
export class InstructoresController {
  constructor(private readonly instructores: InstructoresService) {}

  @Get()
  @ApiOkResponse({ type: [InstructorResponseDto] })
  findAll(): Promise<InstructorResponseDto[]> {
    return this.instructores.findAll();
  }

  @Get(':id')
  @ApiOkResponse({ type: InstructorResponseDto })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'El instructor no existe' })
  findOne(@Param('id', IdPipe) id: number): Promise<InstructorResponseDto> {
    return this.instructores.findOne(id);
  }

  @Post()
  @Roles('ADMIN')
  @ApiCreatedResponse({ type: InstructorResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  create(@Body() dto: InstructorBodyDto): Promise<InstructorResponseDto> {
    return this.instructores.create(dto);
  }

  @Put(':id')
  @Roles('ADMIN')
  @ApiOkResponse({ type: InstructorResponseDto })
  @ApiBadRequestResponse({ description: 'Datos o id inválidos' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'El instructor no existe' })
  update(@Param('id', IdPipe) id: number, @Body() dto: InstructorBodyDto): Promise<InstructorResponseDto> {
    return this.instructores.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Instructor borrado' })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'El instructor no existe' })
  @ApiConflictResponse({ description: 'El instructor tiene clases' })
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.instructores.remove(id);
  }
}
