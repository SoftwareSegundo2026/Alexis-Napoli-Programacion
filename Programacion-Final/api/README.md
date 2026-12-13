# API Gimnasio

Trabajo Final de Programación: API REST en NestJS para administrar un gimnasio (socios, planes,
cuotas, instructores, clases e inscripciones). Su operación central, **inscribir un socio a una
clase**, es transaccional y resiste pedidos simultáneos.

- Consigna: [`../README.md`](../README.md), dominio en [`../DOMINIO.md`](../DOMINIO.md).
- Flujo SDD: [spec](specs/001-gimnasio/spec.md) · [clarify](specs/001-gimnasio/clarify.md) ·
  [plan](specs/001-gimnasio/plan.md) · [tareas](specs/001-gimnasio/tasks.md) ·
  [constitución](docs/constitution.md) · [MEMORY.md](MEMORY.md) (decisiones y declaración del uso
  de IA).

**Stack:** NestJS 12 · TypeScript estricto · pnpm · TypeORM · PostgreSQL · class-validator · JWT ·
bcryptjs · Swagger · Vitest + supertest.

## Diagrama entidad-relación

```mermaid
erDiagram
    SOCIO ||--o{ CUOTA : "paga"
    PLAN ||--o{ CUOTA : "define monto y duración"
    INSTRUCTOR ||--o{ CLASE : "dicta"
    CLASE ||--o{ INSCRIPCION : "recibe"
    SOCIO ||--o{ INSCRIPCION : "se inscribe"
    SOCIO |o--o| USUARIO : "accede como CLIENTE"

    SOCIO {
        int id PK
        varchar nombre
        varchar email UK "en minúsculas"
        varchar estado "ACTIVO | MOROSO | SUSPENDIDO"
        timestamptz fecha_baja "baja lógica (null = en el padrón)"
    }
    PLAN {
        int id PK
        varchar nombre UK
        numeric precio_mensual "precio por toda la duración"
        int duracion_dias "1, 7, 30…"
    }
    CUOTA {
        int id PK
        int socio_id FK
        int plan_id FK
        date periodo "primer día cubierto"
        date fecha_fin "periodo + duracion_dias − 1"
        numeric monto "copiado del plan al crearla"
        varchar estado "PENDIENTE | PAGA (VENCIDA se calcula)"
        timestamptz fecha_pago
    }
    INSTRUCTOR {
        int id PK
        varchar nombre
        varchar especialidad
    }
    CLASE {
        int id PK
        varchar nombre
        int instructor_id FK
        varchar dia_semana "LUNES … DOMINGO"
        varchar hora "HH:MM"
        int cupo "máximo, no cambia al inscribir"
    }
    INSCRIPCION {
        int id PK
        int clase_id FK
        int socio_id FK
        timestamptz fecha
        varchar estado "ACTIVA | CANCELADA"
    }
    USUARIO {
        int id PK
        varchar email UK "solo ADMIN"
        varchar password_hash
        varchar rol "ADMIN | CLIENTE"
        int socio_id FK, UK "solo CLIENTE"
    }
```

- **1-N:** Plan → Cuota, Instructor → Clase, Socio → Cuota.
- **N-N:** Socio ↔ Clase, a través de `Inscripcion` (que además guarda fecha y estado).
- Índice único parcial `(socio_id, clase_id) WHERE estado = 'ACTIVA'`: la base misma impide que un
  socio tenga dos inscripciones activas en la misma clase.
- Claves foráneas sin cascada: no se borra un plan con cuotas, un instructor con clases ni una
  clase con inscripciones (se conserva el historial → `409`).

## Reglas de negocio importantes

### Cupo disponible (cómo se calcula)

```
cupoDisponible = cupo − (cantidad de inscripciones ACTIVA de la clase)
```

El `cupo` es el máximo de la clase y **no cambia** al inscribir. Lo que "se descuenta" es el cupo
disponible, que **no se guarda**: se cuenta cada vez que se lee. Un contador guardado se podría
desincronizar (justo lo que la transacción tiene que evitar). Las inscripciones `CANCELADA` no
ocupan lugar. `GET /api/clases` informa `cupo`, `inscriptos` y `cupoDisponible`, y con
`conCupo=true` muestra solo las clases con lugar.

### Inscripción (transaccional)

`POST /api/inscripciones` corre en **una sola transacción**: si cualquier verificación falla (o
algo explota a mitad de camino), no queda ninguna inscripción creada. Verifica en este orden y
responde el primer error:

| # | Condición | Respuesta |
|---|---|---|
| 1 | El socio existe y no está dado de baja | `404` |
| 2 | La clase existe | `404` |
| 3 | El socio está `ACTIVO` | `403` "El socio no está activo" |
| 4 | Tiene una cuota `PAGA` que cubre hoy (`periodo ≤ hoy ≤ fechaFin`) | `403` "El socio no tiene una cuota paga que cubra la fecha de hoy" |
| 5 | No tiene ya una inscripción `ACTIVA` en esa clase | `409` |
| 6 | La clase tiene cupo disponible | `409` |

**Concurrencia:** la transacción bloquea la fila del socio y después la de la clase
(`SELECT … FOR UPDATE`, siempre en ese orden para que dos transacciones no se esperen en círculo).
Así, si llegan 10 pedidos a la vez por los 3 últimos lugares, se atienden de a uno y entran
exactamente 3. Cancelar (`DELETE /api/inscripciones/:id`) bloquea la inscripción: de varias
cancelaciones simultáneas solo una responde `200`.

### Cuotas

Cada cuota cubre desde `periodo` hasta `periodo + duracionDias − 1` (los dos extremos incluidos).
Una cuota `PENDIENTE` cuyo período ya terminó se informa `VENCIDA` (se calcula al leer). "Hoy" es
la fecha de Argentina (UTC−3) y sale de un único reloj que los tests fijan.

## Endpoints

Todas las rutas empiezan con `/api`. Documentación interactiva en
**http://localhost:3000/api/docs** (JSON en `/api/docs-json`): pedí un token con
`POST /api/auth/login` y cargalo con el botón **Authorize**.

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| `POST` | `/api/auth/register` | público | Registro de un CLIENTE con el email de un socio existente |
| `POST` | `/api/auth/login` | público | Login → `accessToken` (JWT) |
| `GET` | `/api/socios` | ADMIN | Listado con `buscar`, `estado`, `ordenarPor`, `orden`, `page`, `limit` |
| `GET` | `/api/socios/:id` | ADMIN | Consulta |
| `POST` | `/api/socios` | ADMIN | Alta |
| `PUT` | `/api/socios/:id` | ADMIN | Edición |
| `DELETE` | `/api/socios/:id` | ADMIN | Baja lógica (cancela sus inscripciones activas) |
| `GET` | `/api/planes` · `/api/planes/:id` | autenticado | Listado y consulta |
| `POST` · `PUT` · `DELETE` | `/api/planes` · `/api/planes/:id` | ADMIN | Alta, edición y borrado |
| `GET` | `/api/instructores` · `/api/instructores/:id` | autenticado | Listado y consulta |
| `POST` · `PUT` · `DELETE` | `/api/instructores` · `/api/instructores/:id` | ADMIN | Alta, edición y borrado |
| `GET` | `/api/clases` | autenticado | Listado paginado con cupo disponible; filtros `diaSemana`, `instructorId`, `conCupo` |
| `GET` | `/api/clases/:id` | autenticado | Consulta con cupo disponible |
| `POST` · `PUT` · `DELETE` | `/api/clases` · `/api/clases/:id` | ADMIN | Alta, edición (no baja el cupo por debajo de los inscriptos) y borrado |
| `GET` | `/api/cuotas` | ADMIN | Listado paginado; filtros `socioId`, `estado` |
| `GET` | `/api/cuotas/:id` | ADMIN | Consulta |
| `POST` | `/api/cuotas` | ADMIN | Alta (monto y fecha de fin tomados del plan) |
| `POST` | `/api/cuotas/:id/pago` | ADMIN | Registrar el pago |
| `GET` | `/api/inscripciones` | ADMIN / CLIENTE (las suyas) | Listado paginado; filtros `claseId`, `socioId`, `estado` |
| `GET` | `/api/inscripciones/:id` | ADMIN / CLIENTE (la suya) | Consulta |
| `POST` | `/api/inscripciones` | ADMIN | Inscribir (transaccional) |
| `DELETE` | `/api/inscripciones/:id` | ADMIN | Cancelar (libera el lugar) |

Los listados paginados responden `{ data, total, page, limit }` (por defecto `page=1`, `limit=10`,
máximo 100). Los errores responden `{ statusCode, message, error }` con el motivo en español.

La colección [`gimnasio.http`](gimnasio.http) (extensión REST Client de VS Code) recorre los flujos
principales: login, socios, cuotas y pagos, inscripción con cada uno de sus errores, cancelación y
listados.

## Variables de entorno

Copiá [`.env.example`](.env.example) como `.env` y completalo. **El `.env` no se commitea.**

| Variable | Obligatoria | Por defecto | Para qué |
|---|---|---|---|
| `PORT` | no | `3000` | Puerto de la API |
| `DB_HOST` | no | `localhost` | Servidor de PostgreSQL |
| `DB_PORT` | no | `5432` | Puerto de PostgreSQL |
| `DB_USER` | no | `postgres` | Usuario de PostgreSQL |
| `DB_PASSWORD` | **sí** | — | Contraseña de PostgreSQL |
| `DB_NAME` | no | `gimnasio` | Base de la app (los e2e usan `<DB_NAME>_test`) |
| `JWT_SECRET` | **sí** | — | Secreto para firmar los tokens (mínimo 32 caracteres) |
| `JWT_EXPIRES_IN` | no | `3600` | Vida del token, en segundos |
| `SEED_ADMIN_PASSWORD` | solo para `pnpm seed` | — | Contraseña de `admin@gym.com` (8 a 72 caracteres) |
| `SEED_CLIENTE_PASSWORD` | solo para `pnpm seed` | — | Contraseña de `ana.lopez@gym.com` (8 a 72 caracteres) |

Si falta una variable obligatoria, la app no arranca y el mensaje dice cuál.

## Cómo correrlo

Requisitos: Node 24, pnpm 12 y PostgreSQL (probado con 18).

```bash
cd Programacion-Final/api
pnpm install
cp .env.example .env          # y completá DB_PASSWORD y JWT_SECRET
pnpm db:migrate               # crea la base si no existe y aplica las migraciones
pnpm seed                     # datos de ejemplo (ver el aviso de abajo)
pnpm start:dev                # http://localhost:3000/api — docs en /api/docs
```

> ⚠️ **`pnpm seed` BORRA TODOS LOS DATOS** de la base `DB_NAME` y la recarga desde cero (los ids
> vuelven a empezar en 1). Es para desarrollo y pruebas, nunca para una base con datos reales.

Datos de ejemplo: 3 planes (Diario, Semanal, Mensual), 2 instructores, 3 clases con cupos 10, 5 y
3, 4 socios (Ana y Bruno al día, Carla `MOROSO` con una cuota vencida, Diego `SUSPENDIDO`), cuotas
pagas y pendientes calculadas a partir del día de la carga, y dos usuarios:

| Usuario | Rol | Contraseña |
|---|---|---|
| `admin@gym.com` | ADMIN | `SEED_ADMIN_PASSWORD` |
| `ana.lopez@gym.com` | CLIENTE (socia Ana) | `SEED_CLIENTE_PASSWORD` |

Correrlo dos veces el mismo día deja exactamente el mismo contenido.

### Tests y gates

| Comando | Qué corre |
|---|---|
| `pnpm lint` | oxlint con chequeo de tipos (sin `any` ni `@ts-ignore`) |
| `pnpm build` | compilación |
| `pnpm test` | tests unitarios (services con repositorios simulados y reloj fijo) |
| `pnpm test:e2e` | la app completa contra PostgreSQL real, incluida la concurrencia |

Los e2e **borran y recrean** su propia base `<DB_NAME>_test` y le aplican las migraciones en cada
corrida: nunca tocan la base de desarrollo.

### Integración continua

La CI de este proyecto es el job **`final-gates`** de
[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml): en cada pull request y en cada push a
`main` levanta un PostgreSQL 18 y corre los 4 gates (`lint`, `build`, `test`, `test:e2e`) dentro
de `Programacion-Final/api`. La rama `main` lo exige en verde para poder mergear: un PR con un test
en rojo queda bloqueado (probado en el PR #8; evidencia en
[`validate.md`](specs/001-gimnasio/validate.md)).

Los otros checks que aparecen en los PR son de los TPs anteriores de la carpeta `nestjs-tp/`, no
de este proyecto: `gates` (CI del TP-6) y `Docker / image`, `publish` y `deploy`
(`.github/workflows/docker.yml`, imagen y despliegue del TP-7).

## Decisiones técnicas

- **PostgreSQL** (no SQLite): permite bloquear filas (`FOR UPDATE`) dentro de transacciones
  concurrentes, que es lo que garantiza el cupo con pedidos simultáneos.
- **`bcryptjs` para las contraseñas:** es el algoritmo bcrypt que pide la consigna (costo 10),
  escrito en JavaScript puro, así que no necesita compilar un módulo nativo. En Windows sobre
  OneDrive los módulos nativos ya dieron problemas en los TPs (`better-sqlite3`). Mismo formato de
  hash que `bcrypt`.
- **Capas:** el controller solo traduce HTTP, el service tiene las reglas y el repository el
  acceso a datos. Las transacciones las abre un `TransactionRunner` que el service usa y que le
  pasa la transacción a los repositorios.
- **Migraciones escritas a mano**, sin `synchronize`: la estructura de la base se arma siempre
  desde cero con `pnpm db:migrate`.
