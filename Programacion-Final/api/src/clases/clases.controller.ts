import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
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
import { ClasesService } from './clases.service.js';
import { ClaseBodyDto, ClaseResponseDto } from './dto/clase.dto.js';
import { ClasesPageDto, ClasesQueryDto } from './dto/clases-query.dto.js';

/** Clases: consultan todos los autenticados (RF-9); escribe solo el `ADMIN` (RF-8). */
@ApiTags('clases')
@ApiBearerAuth(BEARER_SCHEME)
@ApiUnauthorizedResponse({ description: 'Sin token o token inválido' })
@Controller('clases')
export class ClasesController {
  constructor(private readonly clases: ClasesService) {}

  @Get()
  @ApiOkResponse({ type: ClasesPageDto, description: 'Cada clase con inscriptos y cupoDisponible' })
  @ApiBadRequestResponse({ description: 'Filtros o paginación inválidos' })
  list(@Query() query: ClasesQueryDto): Promise<ClasesPageDto> {
    return this.clases.list(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: ClaseResponseDto })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'La clase no existe' })
  findOne(@Param('id', IdPipe) id: number): Promise<ClaseResponseDto> {
    return this.clases.findOne(id);
  }

  @Post()
  @Roles('ADMIN')
  @ApiCreatedResponse({ type: ClaseResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'El instructor no existe' })
  create(@Body() dto: ClaseBodyDto): Promise<ClaseResponseDto> {
    return this.clases.create(dto);
  }

  @Put(':id')
  @Roles('ADMIN')
  @ApiOkResponse({ type: ClaseResponseDto })
  @ApiBadRequestResponse({ description: 'Datos o id inválidos' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'La clase o el instructor no existen' })
  @ApiConflictResponse({ description: 'El cupo nuevo es menor que las inscripciones activas' })
  update(@Param('id', IdPipe) id: number, @Body() dto: ClaseBodyDto): Promise<ClaseResponseDto> {
    return this.clases.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Clase borrada' })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'La clase no existe' })
  @ApiConflictResponse({ description: 'La clase tiene inscripciones (activas o canceladas)' })
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.clases.remove(id);
  }
}
