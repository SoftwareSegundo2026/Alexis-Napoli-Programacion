import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from '../../auth/dto/register.dto.js';
import { ClaseBodyDto } from '../../clases/dto/clase.dto.js';
import { ClasesQueryDto } from '../../clases/dto/clases-query.dto.js';
import { CreateCuotaDto } from '../../cuotas/dto/cuota.dto.js';
import { CuotasQueryDto } from '../../cuotas/dto/cuotas-query.dto.js';
import { CreateInscripcionDto } from '../../inscripciones/dto/inscripcion.dto.js';
import { InscripcionesQueryDto } from '../../inscripciones/dto/inscripciones-query.dto.js';
import { InstructorBodyDto } from '../../instructores/dto/instructor.dto.js';
import { PlanBodyDto } from '../../planes/dto/plan.dto.js';
import { CreateSocioDto } from '../../socios/dto/socio-body.dto.js';
import { SociosQueryDto } from '../../socios/dto/socios-query.dto.js';
import { firstValidationMessage } from './validation.pipe.js';

/**
 * Validación de los DTOs sin Nest ni base, igual que el pipe global: el JSON
 * (o la query, que llega como texto) se convierte en el DTO y se valida.
 * Devuelve el primer mensaje de error, o `undefined` si es válido.
 */
async function errorDe<T extends object>(
  dto: ClassConstructor<T>,
  datos: Record<string, unknown>,
): Promise<{ instancia: T; error?: string }> {
  const instancia = plainToInstance(dto, datos);
  const errores = await validate(instancia);
  return errores.length === 0 ? { instancia } : { instancia, error: firstValidationMessage(errores) };
}

describe('Validación de los campos (RF-56, caso 34)', () => {
  const socio = { nombre: 'Ana', email: 'ana@gym.com' };
  const plan = { nombre: 'Mensual', precioMensual: 30000, duracionDias: 30 };
  const clase = { nombre: 'Yoga', instructorId: 1, diaSemana: 'LUNES', hora: '18:00', cupo: 20 };

  it.each([
    [CreateSocioDto, socio],
    [RegisterDto, { email: 'ana@gym.com', password: '12345678' }],
    [PlanBodyDto, plan],
    [PlanBodyDto, { ...plan, nombre: 'x'.repeat(100), precioMensual: 1_000_000, duracionDias: 365 }],
    [InstructorBodyDto, { nombre: 'Laura', especialidad: 'Yoga' }],
    [ClaseBodyDto, clase],
    [ClaseBodyDto, { ...clase, cupo: 500, hora: '23:59' }],
    [CreateCuotaDto, { socioId: 1, planId: 1, periodo: '2026-12-11' }],
    [CreateInscripcionDto, { socioId: 1, claseId: 1 }],
  ])('%o válido (incluidos los extremos permitidos) → sin error', async (dto, datos) => {
    await expect(errorDe(dto, datos)).resolves.not.toHaveProperty('error');
  });

  it.each([
    ['nombre vacío', CreateSocioDto, { ...socio, nombre: '' }, 'nombre'],
    ['nombre solo espacios', CreateSocioDto, { ...socio, nombre: '   ' }, 'nombre'],
    ['nombre de 101', CreateSocioDto, { ...socio, nombre: 'x'.repeat(101) }, 'nombre'],
    ['email inválido', CreateSocioDto, { ...socio, email: 'ana-gym.com' }, 'email'],
    ['email de 255', CreateSocioDto, { ...socio, email: `${'a'.repeat(245)}@gym.com.ar` }, 'email'],
    ['password de 7', RegisterDto, { email: 'ana@gym.com', password: '1234567' }, 'password'],
    ['password de 73', RegisterDto, { email: 'ana@gym.com', password: 'x'.repeat(73) }, 'password'],
    ['precioMensual 0', PlanBodyDto, { ...plan, precioMensual: 0 }, 'precioMensual'],
    ['precioMensual con 3 decimales', PlanBodyDto, { ...plan, precioMensual: 10.123 }, 'precioMensual'],
    ['precioMensual sobre 1.000.000', PlanBodyDto, { ...plan, precioMensual: 1_000_000.01 }, 'precioMensual'],
    ['precioMensual como texto', PlanBodyDto, { ...plan, precioMensual: '1500' }, 'precioMensual'],
    ['duracionDias 0', PlanBodyDto, { ...plan, duracionDias: 0 }, 'duracionDias'],
    ['duracionDias 366', PlanBodyDto, { ...plan, duracionDias: 366 }, 'duracionDias'],
    ['especialidad vacía', InstructorBodyDto, { nombre: 'Laura', especialidad: '' }, 'especialidad'],
    ['cupo 501', ClaseBodyDto, { ...clase, cupo: 501 }, 'cupo'],
    ['cupo 0', ClaseBodyDto, { ...clase, cupo: 0 }, 'cupo'],
    ['hora 24:00', ClaseBodyDto, { ...clase, hora: '24:00' }, 'hora'],
    ['diaSemana FERIADO', ClaseBodyDto, { ...clase, diaSemana: 'FERIADO' }, 'diaSemana'],
    ['instructorId 0', ClaseBodyDto, { ...clase, instructorId: 0 }, 'instructorId'],
    ['socioId decimal', CreateCuotaDto, { socioId: 1.5, planId: 1, periodo: '2026-12-11' }, 'socioId'],
    ['planId negativo', CreateCuotaDto, { socioId: 1, planId: -1, periodo: '2026-12-11' }, 'planId'],
    ['claseId texto', CreateInscripcionDto, { socioId: 1, claseId: 'uno' }, 'claseId'],
  ])('%s → error que nombra el campo %s', async (_caso, dto, datos, campo) => {
    const { error } = await errorDe(dto, datos);

    expect(error).toContain(`campo ${campo}`);
  });
});

describe('Query de socios: búsqueda, estado y orden (RF-11, RF-12)', () => {
  it('sin parámetros ordena por id ascendente (RF-12, caso 50)', async () => {
    const { instancia, error } = await errorDe(SociosQueryDto, {});

    expect(error).toBeUndefined();
    expect(instancia).toMatchObject({ ordenarPor: 'id', orden: 'asc', page: 1, limit: 10 });
  });

  it.each([
    [{ buscar: 'ana', estado: 'MOROSO' }],
    [{ ordenarPor: 'nombre', orden: 'desc' }],
    [{ ordenarPor: 'email', orden: 'asc' }],
  ])('%j → válido (RF-11, RF-12)', async (query) => {
    await expect(errorDe(SociosQueryDto, query)).resolves.not.toHaveProperty('error');
  });

  it.each([
    [{ estado: 'BAJA' }, 'estado'],
    [{ ordenarPor: 'fechaBaja' }, 'ordenarPor'],
    [{ orden: 'arriba' }, 'orden'],
  ])('%j → error que nombra %s (RF-13)', async (query, campo) => {
    const { error } = await errorDe(SociosQueryDto, query);

    expect(error).toContain(`campo ${campo}`);
  });
});

describe('Filtros de los listados (RF-59, caso 44)', () => {
  it.each([
    [ClasesQueryDto, { diaSemana: 'MARTES', instructorId: '2', conCupo: 'true' }],
    [ClasesQueryDto, { conCupo: 'false' }],
    [CuotasQueryDto, { socioId: '3', estado: 'VENCIDA' }],
    [InscripcionesQueryDto, { claseId: '1', socioId: '2', estado: 'CANCELADA' }],
  ])('%o con filtros válidos (llegan como texto) → sin error', async (dto, query) => {
    await expect(errorDe(dto, query)).resolves.not.toHaveProperty('error');
  });

  it.each([
    [ClasesQueryDto, { diaSemana: 'FERIADO' }, 'diaSemana'],
    [ClasesQueryDto, { instructorId: 'abc' }, 'instructorId'],
    [ClasesQueryDto, { conCupo: 'quizas' }, 'conCupo'],
    [CuotasQueryDto, { estado: 'PAGADA' }, 'estado'],
    [CuotasQueryDto, { socioId: '0' }, 'socioId'],
    [InscripcionesQueryDto, { claseId: 'abc' }, 'claseId'],
    [InscripcionesQueryDto, { socioId: '-1' }, 'socioId'],
    [InscripcionesQueryDto, { estado: 'BORRADA' }, 'estado'],
  ])('%o %j → error que nombra %s', async (dto, query, campo) => {
    const { error } = await errorDe(dto, query);

    expect(error).toContain(`campo ${campo}`);
  });
});
