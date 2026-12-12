import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { BEARER_SCHEME } from '../app.setup.js';
import type { AuthenticatedUser } from '../auth/authenticated-request.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';
import { CreateInscripcionDto, InscripcionResponseDto } from './dto/inscripcion.dto.js';
import { InscripcionesPageDto, InscripcionesQueryDto } from './dto/inscripciones-query.dto.js';
import { InscripcionesService } from './inscripciones.service.js';

/**
 * Inscripciones. Consultar: `ADMIN` o el `CLIENTE` dueño (RF-48 a RF-50,
 * RF-55); inscribir y cancelar: solo `ADMIN`. Solo traduce HTTP.
 */
@ApiTags('inscripciones')
@ApiBearerAuth(BEARER_SCHEME)
@ApiUnauthorizedResponse({ description: 'Sin token o token inválido' })
@Controller('inscripciones')
export class InscripcionesController {
  constructor(private readonly inscripciones: InscripcionesService) {}

  @Get()
  @ApiOkResponse({ type: InscripcionesPageDto, description: 'Un CLIENTE recibe solo las suyas' })
  @ApiBadRequestResponse({ description: 'Filtros o paginación inválidos' })
  @ApiForbiddenResponse({ description: 'Un CLIENTE pidió el socioId de otro socio' })
  list(
    @Query() query: InscripcionesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InscripcionesPageDto> {
    return this.inscripciones.list(query, user);
  }

  @Get(':id')
  @ApiOkResponse({ type: InscripcionResponseDto })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiForbiddenResponse({ description: 'Un CLIENTE pidió una inscripción de otro socio' })
  @ApiNotFoundResponse({ description: 'La inscripción no existe' })
  findOne(
    @Param('id', IdPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<InscripcionResponseDto> {
    return this.inscripciones.findOne(id, user);
  }

  @Post()
  @Roles('ADMIN')
  @ApiCreatedResponse({ type: InscripcionResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiForbiddenResponse({
    description: 'El usuario no es ADMIN, el socio no está activo o no tiene una cuota paga que cubra hoy',
  })
  @ApiNotFoundResponse({ description: 'El socio o la clase no existen' })
  @ApiConflictResponse({ description: 'El socio ya está inscripto o la clase no tiene cupo' })
  create(@Body() dto: CreateInscripcionDto): Promise<InscripcionResponseDto> {
    return this.inscripciones.create(dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: InscripcionResponseDto, description: 'Inscripción cancelada' })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'La inscripción no existe' })
  @ApiConflictResponse({ description: 'La inscripción ya está cancelada' })
  cancel(@Param('id', IdPipe) id: number): Promise<InscripcionResponseDto> {
    return this.inscripciones.cancel(id);
  }
}
