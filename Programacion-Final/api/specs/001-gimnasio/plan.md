# Plan 001 — API del Gimnasio

Estado: **aprobado** (11/12/2026, Alexis Napoli; incluye la dependencia `pg`) · Spec: `specs/001-gimnasio/spec.md` (aprobada el 11/12/2026, clarify ronda 2
APROBADA)

## Dependencias nuevas

La base de configuración se copia de `nestjs-tp/` (mismas versiones, ya probadas con los 4 gates en
CI). Respecto de esa base:

- **`pg` 8.23.1** (nueva): el driver de PostgreSQL que usa TypeORM. Sin él no hay conexión a la base
  que exige la consigna. Es la dependencia que TypeORM declara para Postgres (`peerDependencies`:
  `"pg": "^8.5.1"`).
- **Se quitan** `better-sqlite3`, `@nestjs/observe` y `@nestjs/mau`: eran de los TPs (SQLite y
  observabilidad), y acá no se usan.
- **Se mantienen** (de `nestjs-tp`): `@nestjs/*` 12, `@nestjs/typeorm` 12.0.3, `typeorm` 1.1.3,
  `@nestjs/jwt` 12.0.5, `@nestjs/swagger` 12.1.2, `@nestjs/config`, `class-validator`,
  `class-transformer`, `bcryptjs` 3.0.3, `vitest` 4, `supertest` 7, `oxlint` + `oxlint-tsgolint`,
  `typescript` 6, `vite-tsconfig-paths`.

## Hallazgos que definen el diseño (verificados el 11/12/2026)

> **Corrección en T1:** se creía que se instalarían las mismas versiones de `nestjs-tp`
> (`typeorm` 1.1.3). El lockfile copiado seguía instalando `better-sqlite3` (peer opcional de
> `typeorm`), así que se regeneró desde cero dentro de los mismos rangos: quedó `typeorm` 1.1.4 y
> `@nestjs/*` 12.6.3. Se comprobó en 1.1.4 que `SelectQueryBuilder.js` sigue generando
> `FOR UPDATE` (líneas 1632–1648) y que `PostgresDriver` sigue usando `mixedDateToDateString`.

- **TypeORM 1.1.3 soporta bloqueos de fila en Postgres**: `setLock('pessimistic_write')` genera
  `FOR UPDATE` (leído en `typeorm/query-builder/SelectQueryBuilder.js`, líneas 1632–1648) → la
  concurrencia de RNF-2 se resuelve bloqueando la fila de la clase o del socio dentro de la
  transacción.
- **TypeORM convierte las columnas `date` de Postgres a texto `AAAA-MM-DD`**
  (`PostgresDriver.prepareHydratedValue` → `DateUtils.mixedDateToDateString`, con la hora local,
  coherente con cómo `pg` arma la fecha) → `periodo` y la fecha de fin se manejan como texto en
  las entidades. Ojo: las consultas "raw" no pasan por esa conversión, así que las fechas no se
  leen con consultas raw.
- **Node 24 calcula la fecha de Argentina sin librerías**: `Intl.DateTimeFormat('en-CA',
  { timeZone: 'America/Argentina/Buenos_Aires' })` da `2026-12-11` para las 02:30 UTC del 12/12 y
  `2026-12-12` para las 03:30 UTC (probado con `node -e`) → el reloj de RNF-8 no necesita
  dependencias.
- **`pg` 8.23.1 es la versión publicada** (`pnpm view pg version`).
- **A verificar en T2 con la base real** (no se pudo antes porque la contraseña de PostgreSQL está
  solo en el `.env` del usuario): que `numeric` llega como texto (se convierte a número en el DTO
  de salida) y que la violación de un índice único llega con el código `23505`.
  **Verificado en T2** (`test/database.e2e-spec.ts`, PostgreSQL 18.4): `numeric(10,2)` llega como
  `'1500.50'`, `date` como `'2026-12-11'`, el índice único da `23505` y un `CHECK` da `23514`.

## Estructura

```
Programacion-Final/api/
├── package.json, pnpm-lock.yaml, pnpm-workspace.yaml, tsconfig*.json, nest-cli.json,
│   .oxlintrc.json, vitest.config.ts, vitest.config.e2e.ts, .gitignore      (T1, copiados y ajustados)
├── .env.example                      variables sin secretos reales (T1)        RNF-3
├── README.md                         DER, endpoints, variables, pasos (T9)
├── gimnasio.http                     colección con los flujos principales (T9)
├── src/
│   ├── main.ts                       arranque
│   ├── app.module.ts                 módulos, TypeORM, guards globales
│   ├── app.setup.ts                  prefijo /api, pipe de validación, filtro, Swagger (T1) RF-52, RF-53
│   ├── config/env.validation.ts      variables obligatorias al arrancar (T1)    RNF-3
│   ├── common/
│   │   ├── clock.ts                  reloj único con "hoy" de Argentina (T1)    RNF-8
│   │   ├── pipes/id.pipe.ts          id entero ≥ 1 o 400 (T1)                   RF-53
│   │   ├── validation/…              mensajes en español que nombran el campo (T1) RF-53, RF-56
│   │   ├── filters/…                 formato de error { statusCode, message, error } (T1)
│   │   └── pagination/…              DTO de page/limit y respuesta { data, total, page, limit } (T4) RF-13
│   ├── database/
│   │   ├── data-source.ts            conexión (app, migraciones, seed y tests) (T2)
│   │   ├── migrations/…              migración inicial: 7 tablas, índices y restricciones (T2) RNF-7
│   │   ├── migrate.ts                `pnpm db:migrate` (T2)
│   │   ├── transaction.runner.ts     abre una transacción y la pasa a los repositorios (T2) RNF-1
│   │   └── seed.ts                   `pnpm seed`: borra y recarga (T9)          RF-51
│   ├── auth/                         register, login, JWT, guards de sesión y rol (T3) RF-1–9, 57, 58
│   │   ├── dto/, entities/usuario.entity.ts, auth.controller.ts, auth.service.ts,
│   │   ├── usuarios.repository.ts, guards/, decorators/, auth.module.ts
│   ├── socios/                       (T4) RF-10–18, 59
│   ├── planes/                       (T5) RF-19–22
│   ├── instructores/                 (T5) RF-23, 24
│   ├── clases/                       (T6) RF-25–30
│   ├── cuotas/                       (T7) RF-31–36, 54
│   └── inscripciones/                (T8) RF-37–50, 55, RNF-1, RNF-2
│       (cada módulo de dominio: dto/, entities/, <x>.controller.ts, <x>.service.ts,
│        <x>.repository.ts, <x>.module.ts y sus <x>.service.spec.ts)
└── test/
    ├── global-setup.ts               crea la base de tests y corre las migraciones (T2)
    ├── helpers/                      app de test, limpiar tablas, tokens, datos de prueba (T2–T3)
    └── *.e2e-spec.ts                 un archivo por módulo + concurrencia + contrato de rutas
```

Además, en la raíz del repo: `.github/workflows/ci.yml` suma el job `final-gates` (T10, RNF-6).

## Decisiones (y por qué)

1. **Copiar la configuración de `nestjs-tp`, no el código.** ESM, oxlint con `no-explicit-any` y
   `ban-ts-comment` en error, Vitest con `globals` y la separación unit/e2e ya pasaron los 4 gates en
   CI. El código del dominio se escribe de cero; de `nestjs-tp` solo se adaptan piezas genéricas
   (guards de sesión y rol, pipe de validación, filtro de errores, reloj). *Por qué:* menos riesgo a
   3 días del cierre, y cada pieza copiada se lee y se entiende antes de usarla (constitución,
   principio 4; consigna §9: explicar cada línea).

2. **Capas como pide la consigna (README §4)**: el `controller` solo traduce HTTP (pipes, DTOs,
   códigos); el `service` tiene las reglas (cupo, cuota, duplicado, orden de los errores); el
   `repository` es el único que habla con la base (TypeORM `QueryBuilder`). *Por qué:* constitución,
   principio 3, y los services se prueban con repositorios simulados, sin base.

3. **Transacciones con un `TransactionRunner`.** El service llama
   `runner.run(async (tx) => { … })` y les pasa `tx` (el `EntityManager` de la transacción) a los
   repositorios. Si algo tira error adentro, TypeORM hace rollback de todo. *Por qué:* la regla de
   negocio queda en el service y el SQL en el repositorio, sin que el service toque la base. En los
   tests unitarios, el runner se reemplaza por uno que solo llama a la función. *Descartado:*
   `@Transactional()` de librerías externas (dependencia nueva) y abrir la transacción en el
   repositorio (mezclaría las reglas con el SQL).

4. **Concurrencia con bloqueo de filas (`SELECT … FOR UPDATE`)**, siempre en el mismo orden
   (**socio → clase**, para que dos transacciones no se esperen en círculo):
   - inscribir: bloquea el socio y la clase, verifica duplicado y cupo, e inserta. Una segunda
     inscripción a la misma clase espera a que termine la primera y ve su resultado (RNF-2: 3 de 10).
   - baja de socio: bloquea el socio y cancela sus inscripciones activas. Una inscripción simultánea
     del mismo socio queda antes o después, nunca a medias.
   - cancelar: bloquea la inscripción. La segunda cancelación ya la ve `CANCELADA` → `409`.
   - editar el cupo: bloquea la clase y cuenta los inscriptos activos.
   - crear cuota: bloquea el socio antes de buscar superposiciones.

   Además, como red de seguridad, la base tiene un **índice único parcial** (`socio_id, clase_id`
   donde `estado = 'ACTIVA'`) y un índice único en `usuario.socio_id` (registro simultáneo, caso
   42): si dos pedidos llegaran a pasar, la base rechaza el segundo (`23505`) y se responde `409`.
   *Por qué:* PostgreSQL con `FOR UPDATE` serializa justo lo que hay que serializar, sin frenar el
   resto. *Descartado:* aislamiento `SERIALIZABLE` (obliga a reintentar las transacciones) y
   contadores en memoria (no sirven con más de una instancia).

5. **`cupoDisponible` se calcula, no se guarda.** `cupoDisponible = cupo − COUNT(inscripciones
   ACTIVA)` (DOMINIO §8). El `cupo` de la clase es el máximo y no cambia. *Por qué:* un contador
   guardado puede desincronizarse (justo lo que la transacción tiene que evitar), y el cálculo es lo
   que pide documentar la consigna. "Descontar el cupo" es que ese número baje (ver "Adaptaciones"
   en la spec).

6. **La cuota guarda `periodo`, `fechaFin` y `monto` al crearse** (columnas `date`, `date`,
   `numeric(10,2)`). Para `VENCIDA` se guarda `PENDIENTE` o `PAGA`, y se informa `VENCIDA` al leer
   cuando `PENDIENTE` y `fechaFin < hoy` (RF-34). El filtro `estado=VENCIDA` se traduce a esa misma
   condición. *Por qué:* un estado que depende de la fecha guardado en la base quedaría desactualizado
   al día siguiente si nadie lo recalcula, y no hay tareas programadas en el alcance.

7. **Baja lógica**: el socio tiene `fechaBaja` (nula mientras está activo en el padrón). Todas las
   búsquedas por id y los listados filtran `fechaBaja IS NULL`, salvo los filtros de historial de
   RF-59.

8. **Usuarios**: tabla `usuario` con `rol` (`ADMIN`/`CLIENTE`), `passwordHash`, `socioId` (único,
   nulo para el `ADMIN`) y `email` (solo para el `ADMIN`). El login de un `CLIENTE` busca por el
   email **actual** de su socio (RF-4, caso 32), así no hay dos copias del email que mantener
   iguales. Los emails se guardan en minúsculas (RF-57).

9. **Contraseñas con `bcryptjs`** (bcrypt, costo 10). *Por qué:* es el algoritmo bcrypt que pide la
   consigna, en JavaScript puro: no necesita compilar un módulo nativo, que en Windows sobre OneDrive
   ya dio problemas (TP-4 con `better-sqlite3`). Mismo paquete que se usó en el TP-2.

10. **JWT con `@nestjs/jwt` y guards globales propios** (sesión + rol, adaptados de `nestjs-tp`),
    con `@Public()` para registro, login y docs, y `@Roles('ADMIN')` en las escrituras. El token
    lleva `sub` (id del usuario) y `rol`; en cada pedido de un `CLIENTE`, el guard verifica que su
    socio no esté dado de baja (RF-58). Vence a los `JWT_EXPIRES_IN` segundos (3600 por defecto).
    Los guards corren antes que los pipes de validación de Nest, así que `401` y `403` salen antes
    que `400` (RF-8, RF-43). *Descartado:* Passport (más piezas para lo mismo).

11. **Reloj único (`Clock`)** con `now()` y `today()` (`AAAA-MM-DD` en Argentina). Los tests lo
    reemplazan por un reloj fijo con `overrideProvider` (RNF-8). Nadie más llama a `new Date()` para
    reglas de negocio.

12. **Validación global** con `ValidationPipe` (`whitelist` + `forbidNonWhitelisted` +
    `transform`): un campo extra da `400` (RF-53). Mensajes en español que nombran el campo
    (RF-56). Los ids de la ruta pasan por un `IdPipe` (entero ≥ 1, si no `400`).

13. **Migraciones de TypeORM, sin `synchronize`** (RNF-7): una migración inicial escrita a mano y
    leída, con tablas, claves foráneas, `CHECK` y los índices de la decisión 4. `pnpm db:migrate` la
    aplica; los tests e2e la aplican sobre una base vacía propia (`<DB_NAME>_test`).

14. **Seed (`pnpm seed`)**: en una transacción, `TRUNCATE … RESTART IDENTITY CASCADE` y carga fija;
    las fechas de las cuotas salen de `Clock.today()` (RF-51). Las contraseñas de los usuarios de
    ejemplo vienen de `SEED_ADMIN_PASSWORD` y `SEED_CLIENTE_PASSWORD` (en `.env.example` con valores
    de ejemplo, documentados en el README).
    > **Corrección en T9:** el plan listaba solo `database/seed.ts`. Se separó en `seed.ts` (los
    > datos, como función pura `buildSeedData(hoy)`, y la carga `seed(dataSource, hoy, …)`) y
    > `run-seed.ts` (el script de `pnpm seed`), igual que `migrate.ts` + `database-admin.ts`: así el
    > e2e llama a la carga sin ejecutar el script. Además, la `fechaPago` de las cuotas pagas es el
    > mediodía de su primer día y no "ahora", para que dos cargas el mismo día den el mismo
    > contenido (RF-51).

15. **Swagger en `/api/docs`** (JSON en `/api/docs-json`) con los decoradores de cada DTO y ruta, y
    el esquema Bearer. Un test e2e compara las rutas del documento con la tabla "Rutas" de la spec
    (RF-52, caso 49).
    > **Corrección en T9:** la tabla "Rutas" incluye `GET /api/docs`, pero esa ruta es la página de
    > la documentación misma y Swagger no se publica a sí mismo como operación. El test lee la tabla
    > de `spec.md`, compara las otras 30 rutas con el documento y deja `/api/docs` a `app.e2e`
    > (que verifica su `200`).

16. **CI**: un job nuevo `final-gates` en el `ci.yml` de la raíz (no un archivo aparte, así queda
    junto al de `nestjs-tp`), con un contenedor `postgres:18` como servicio y
    `working-directory: Programacion-Final/api`. Corre `pnpm install --frozen-lockfile`, `lint`,
    `build`, `test` y `test:e2e`. El usuario lo agrega como check requerido de `main` (RNF-6).

## Estrategia de tests

| Qué | Dónde |
|---|---|
| Reglas de cada service (inscripción: orden de errores, cuota que cubre hoy, duplicado, cupo; cuotas: superposición, monto y fin; clases: cupo vs inscriptos; socios: baja; auth: registro, login, baja) | unit (`*.service.spec.ts`), repositorios y runner simulados, reloj fijo |
| Reloj, `IdPipe`, validación de variables de entorno, mensajes de validación | unit |
| Cada RF de punta a punta (códigos, cuerpos, permisos) y los casos límite 1–52 | e2e con supertest contra PostgreSQL real (`<DB_NAME>_test`), una tabla limpia por test |
| Atomicidad (RNF-1, caso 11) | e2e: se reemplaza el repositorio de inscripciones por uno que inserta y después tira error; se verifica que no quedó la inscripción y que el cupo disponible no cambió |
| Concurrencia (RNF-2, casos 12, 13, 36, 37, 38, 42) | e2e: los pedidos se disparan juntos con `Promise.all` (sin `sleep`) y se cuentan las respuestas y las filas. Además, **mutación**: se saca el `FOR UPDATE` y se comprueba que el test falla (lección del TP-4: sin candado se vendieron 12 de 5) |
| Contrato de rutas (RF-52, caso 49) | e2e: `/api/docs-json` contra la tabla "Rutas" |
| Migraciones desde cero (RNF-7) | e2e: la base de tests se crea vacía y se migra en cada corrida |
| CI y bloqueo del merge (RNF-6) | corrida verde del PR + PR de prueba en rojo (evidencia en el validate) |

Los e2e corren de a un archivo por vez (`fileParallelism: false`), porque comparten la base de tests.

## Riesgos

- **La contraseña de PostgreSQL**: sin el `.env` del usuario no corren los e2e ni las migraciones.
  → Antes de cerrar T1, el usuario crea `Programacion-Final/api/.env` a partir de `.env.example`.
- **Tests de concurrencia que pasan por casualidad**: con `Promise.all` el orden real depende del
  sistema. → Mutación obligatoria en T8 (sin candado el test tiene que fallar); si no falla de forma
  estable, se registra y se busca otra forma de forzar el cruce, sin `sleep`.
- **OneDrive y `pnpm install`** (`ERR_PNPM_LOCKFILE_WRITE_FILE`). → Reintentar (trampa conocida).
- **Tiempo**: 10 tareas en 3 días, varias de más de 45 minutos. → Bloques por día; si se atrasa,
  lo primero en caerse es el bonus (ya fuera de alcance), nunca un RF.
- **Regla de `main`**: si el usuario no agrega `final-gates` como check requerido, el PR se puede
  mergear en rojo. → Se le pide en T10 y se verifica en el validate.

## Tareas (detalladas en `tasks.md`)

Bloque 1 — base: T1 esqueleto y gates · T2 base de datos y migraciones · T3 auth y roles.
Bloque 2 — dominio: T4 socios · T5 planes e instructores · T6 clases · T7 cuotas y pagos.
Bloque 3 — operación y entrega: T8 inscripción transaccional · T9 seed, Swagger, `.http` y README ·
T10 CI.
