import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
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
import { Roles } from '../auth/decorators/roles.decorator.js';
import { IdPipe } from '../common/pipes/id.pipe.js';
import { CuotasService } from './cuotas.service.js';
import { CreateCuotaDto, CuotaResponseDto } from './dto/cuota.dto.js';
import { CuotasPageDto, CuotasQueryDto } from './dto/cuotas-query.dto.js';

/** Cuotas y pagos: todo es solo para `ADMIN` (RF-8, spec "Rutas"). Solo traduce HTTP. */
@ApiTags('cuotas')
@ApiBearerAuth(BEARER_SCHEME)
@ApiUnauthorizedResponse({ description: 'Sin token o token inválido' })
@ApiForbiddenResponse({ description: 'El usuario no es ADMIN' })
@Roles('ADMIN')
@Controller('cuotas')
export class CuotasController {
  constructor(private readonly cuotas: CuotasService) {}

  @Get()
  @ApiOkResponse({ type: CuotasPageDto })
  @ApiBadRequestResponse({ description: 'Filtros o paginación inválidos' })
  list(@Query() query: CuotasQueryDto): Promise<CuotasPageDto> {
    return this.cuotas.list(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: CuotaResponseDto })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'La cuota no existe' })
  findOne(@Param('id', IdPipe) id: number): Promise<CuotaResponseDto> {
    return this.cuotas.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({ type: CuotaResponseDto })
  @ApiBadRequestResponse({ description: 'Datos inválidos o período a más de 365 días' })
  @ApiNotFoundResponse({ description: 'El socio o el plan no existen' })
  @ApiConflictResponse({ description: 'El período se superpone con otra cuota del socio' })
  create(@Body() dto: CreateCuotaDto): Promise<CuotaResponseDto> {
    return this.cuotas.create(dto);
  }

  @Post(':id/pago')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CuotaResponseDto, description: 'Cuota marcada PAGA' })
  @ApiBadRequestResponse({ description: 'Id inválido' })
  @ApiNotFoundResponse({ description: 'La cuota no existe o es de un socio dado de baja' })
  @ApiConflictResponse({ description: 'La cuota ya está paga' })
  pay(@Param('id', IdPipe) id: number): Promise<CuotaResponseDto> {
    return this.cuotas.pay(id);
  }
}
