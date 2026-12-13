import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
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
import { CreateSocioDto, UpdateSocioDto } from './dto/socio-body.dto.js';
import { SocioResponseDto, SociosPageDto } from './dto/socio-response.dto.js';
import { SociosQueryDto } from './dto/socios-query.dto.js';
import { SociosService } from './socios.service.js';

/** Socios: todo es solo para `ADMIN` (RF-8, spec "Rutas"). Solo traduce HTTP. */
@ApiTags('socios')
@ApiBearerAuth(BEARER_SCHEME)
@ApiUnauthorizedResponse({ description: 'Sin token o token inválido' })
@ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
@Roles('ADMIN')
@Controller('socios')
export class SociosController {
  constructor(private readonly socios: SociosService) {}

  @Get()
  @ApiOkResponse({ type: SociosPageDto })
  @ApiBadRequestResponse({ description: 'Parámetros de búsqueda o paginación inválidos' })
  list(@Query() query: SociosQueryDto): Promise<SociosPageDto> {
    return this.socios.list(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: SocioResponseDto })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'El socio no existe o fue dado de baja' })
  findOne(@Param('id', IdPipe) id: number): Promise<SocioResponseDto> {
    return this.socios.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({ type: SocioResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiConflictResponse({ description: 'Ya existe un socio con ese email' })
  create(@Body() dto: CreateSocioDto): Promise<SocioResponseDto> {
    return this.socios.create(dto);
  }

  @Put(':id')
  @ApiOkResponse({ type: SocioResponseDto })
  @ApiBadRequestResponse({ description: 'Datos o id inválidos' })
  @ApiNotFoundResponse({ description: 'El socio no existe o fue dado de baja' })
  @ApiConflictResponse({ description: 'Ya existe un socio con ese email' })
  update(@Param('id', IdPipe) id: number, @Body() dto: UpdateSocioDto): Promise<SocioResponseDto> {
    return this.socios.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Socio dado de baja; sus inscripciones activas, canceladas' })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'El socio no existe o ya fue dado de baja' })
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.socios.remove(id);
  }
}
