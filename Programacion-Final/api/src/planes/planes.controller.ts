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
import { PlanBodyDto, PlanResponseDto } from './dto/plan.dto.js';
import { PlanesService } from './planes.service.js';

/** Planes: consultan todos los autenticados (RF-9); escribe solo el `ADMIN` (RF-8). */
@ApiTags('planes')
@ApiBearerAuth(BEARER_SCHEME)
@ApiUnauthorizedResponse({ description: 'Sin token o token inválido' })
@Controller('planes')
export class PlanesController {
  constructor(private readonly planes: PlanesService) {}

  @Get()
  @ApiOkResponse({ type: [PlanResponseDto] })
  findAll(): Promise<PlanResponseDto[]> {
    return this.planes.findAll();
  }

  @Get(':id')
  @ApiOkResponse({ type: PlanResponseDto })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'El plan no existe' })
  findOne(@Param('id', IdPipe) id: number): Promise<PlanResponseDto> {
    return this.planes.findOne(id);
  }

  @Post()
  @Roles('ADMIN')
  @ApiCreatedResponse({ type: PlanResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiConflictResponse({ description: 'Ya existe un plan con ese nombre' })
  create(@Body() dto: PlanBodyDto): Promise<PlanResponseDto> {
    return this.planes.create(dto);
  }

  @Put(':id')
  @Roles('ADMIN')
  @ApiOkResponse({ type: PlanResponseDto })
  @ApiBadRequestResponse({ description: 'Datos o id inválidos' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'El plan no existe' })
  @ApiConflictResponse({ description: 'Ya existe un plan con ese nombre' })
  update(@Param('id', IdPipe) id: number, @Body() dto: PlanBodyDto): Promise<PlanResponseDto> {
    return this.planes.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Plan borrado' })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
  @ApiNotFoundResponse({ description: 'El plan no existe' })
  @ApiConflictResponse({ description: 'El plan tiene cuotas' })
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.planes.remove(id);
  }
}
