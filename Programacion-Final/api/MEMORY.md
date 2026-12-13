# MEMORY.md — lo que este proyecto aprendió

> Se actualiza **al cerrar cada fase y cada tarea** (lo exige el flujo SDD). Es el historial que
> lee una sesión nueva y el docente: qué se hizo, **qué se decidió y por qué**, y qué trampas no
> hay que repetir. Entradas cortas, en orden cronológico.

## Estado de las features

- 000 configuración: hecha.
- 001-gimnasio: **en curso** (spec, plan y tareas aprobados; bloques 1 (T1–T3) y 2 (T4–T7) hechos, T1–T11 hechas), validada (VEREDICTO: APROBADO) y **cerrada** (13/12): PR #7 mergeado, CI en
  `main` en verde. Rama `final-gimnasio`.

## Uso de IA (declaración exigida por la consigna, README §9)

- **Herramienta:** Claude Code (asistente de IA de Anthropic), usado desde VS Code.
- **Para qué:** redactar los borradores de la spec, el clarify, el plan y las tareas a partir de
  la consigna y de mis respuestas en la entrevista; revisar la spec como QA; escribir el código y
  los tests de cada tarea; correr los gates y explicarme cada decisión; armar el job de CI, subir
  la rama y abrir los PR (con mi autorización en cada push); revisar la feature entera contra la
  spec y la consigna en el validate (de ahí salió T11).
- **Cómo lo controlé:** cada fase se detuvo a esperar mi aprobación explícita; las decisiones de
  dominio (vínculo usuario–socio, 403 para cuota impaga, planes diario/semanal/mensual, baja
  lógica, alta de cuotas) las tomé yo en la entrevista; cada tarea se cierra con los 4 gates en
  verde corridos de verdad.
- Las entradas de abajo registran, fase por fase, qué hizo la IA y qué decidí yo.

## Entradas

- 11/12 · 000: configuración del flujo SDD para el Final. Decisiones: el proyecto vive en
  `Programacion-Final/api/` (Classroom pide trabajar "dentro de Programacion-Final/" y el README
  permite "una subcarpeta `api/`"; así los 4 archivos del docente quedan intactos y nuestro
  `README.md` no pisa el de la consigna). PostgreSQL (el de la consigna) en vez de SQLite: permite
  bloquear filas en transacciones concurrentes; en el TP-4 `better-sqlite3`, con una sola conexión,
  mezclaba transacciones. Una sola feature, `001-gimnasio`, porque la consigna pide
  `specs/001-<dominio>/`; los 3 días se reflejan en bloques de tareas. Flujo y fases del kit SDD
  (las mismas del final de Diseño Web). Commits por fase sin marcas de agua; push con OK.
- 11/12 · 001 spec + clarify: entrevista de 6 preguntas. Decisiones: el `CLIENTE` se registra con
  el email de un socio ya cargado (evita usuarios sin socio); cuota impaga → `403` (el `409` queda
  para cupo y duplicado, así el código distingue los casos); planes diario/semanal/mensual como en
  un gimnasio real, y cada cuota cubre `periodo`..`periodo + duracionDias − 1`; se exige una cuota
  `PAGA` que cubra hoy; se mantiene `precioMensual` (nombre del DOMINIO); baja lógica de socio;
  el `ADMIN` crea y lista cuotas. Clarify: 21 detecciones en la ronda 1, todas resueltas (las más
  importantes: orden de errores con `401/403` antes que `400`, monto y fecha de fin de la cuota
  fijos al crearla, concurrencia de cancelaciones y de cambios de cupo, reloj fijable en los
  tests, seed que borra y recarga). La ronda 2 encontró y corrigió una contradicción nueva (RF-59
  contra RF-50). Spec final: 59 RF, 8 RNF, 52 casos límite, 31 rutas.
- 11/12 · 001 plan + tareas: configuración copiada de `nestjs-tp` (ya probada en CI), código nuevo.
  Decisiones: capas controller → service → repository con un `TransactionRunner` (la regla en el
  service, el SQL en el repositorio); concurrencia con `SELECT … FOR UPDATE` en orden socio → clase
  más índices únicos como red de seguridad; `cupoDisponible` y `VENCIDA` se calculan al leer (un
  valor guardado se desincroniza); reloj único fijable en los tests; `bcryptjs` (bcrypt sin módulo
  nativo). Verificado antes de diseñar: TypeORM 1.1.3 genera `FOR UPDATE` y devuelve las columnas
  `date` como texto; Node calcula el día de Argentina con `Intl`. Dependencia nueva aprobada: `pg`
  8.23.1. 10 tareas en 3 bloques (59/59 RF y 52/52 casos asignados, comprobado con un script).
  Para no alargar las sesiones: una sesión por bloque, con el pase de `/sdd-siguiente`.
- 11/12 · 001-T1: esqueleto y gates. Configuración copiada de `nestjs-tp` (tsconfig, nest-cli,
  oxlint, prettier) y ajustada (`package.json` con `pg` 8.23.1 y sin SQLite/observe/mau, vitest
  unit/e2e separados, `.gitignore` que excluye `.env*` salvo `.env.example`). Código: `main.ts`,
  `app.module.ts` (`ConfigModule` con `validateEnv`), `app.setup.ts` (prefijo `/api`, pipe de
  validación, filtro de errores, Swagger en `/api/docs`), `Clock` (`today()` en Argentina con
  `Intl`), `IdPipe` (regex: `Number()` acepta `1e3` y `" 1"`), pipe de validación con un único
  mensaje en español (traduce el de campo no permitido) y filtro `{ statusCode, message, error }`
  (500 genérico sin detalle). Decisiones: `DB_PASSWORD` y `JWT_SECRET` (≥ 32) obligatorias,
  `JWT_EXPIRES_IN` en segundos (3600). El cuerpo del error se arma en una función pura
  (`toErrorResponse`) para testearla sin un `ArgumentsHost` falso: evita un cast forzado
  (principio 4). Trampas: el lockfile copiado seguía instalando `better-sqlite3` (peer opcional de
  `typeorm`) → se regeneró; las versiones subieron un parche (`typeorm` 1.1.4, Nest 12.6.3), con
  `FOR UPDATE` y fechas como texto revisados de nuevo ("Corrección en T1" en el plan). Rojo visto
  ("Cannot find module", código nuevo); mutación del reloj (UTC en vez de Argentina) detectada por
  el caso de las 23:30. App real verificada con el `.env` del usuario: `/api/docs` y
  `/api/docs-json` 200, ruta inexistente 404 con el formato de error. Gates: lint 0 errores, build
  OK, unit 40/40 (5 archivos), e2e 3/3 (1 archivo).
- 11/12 · 001-T2: base de datos. Entidades de las 7 tablas (cada una en la carpeta de su módulo,
  con `ManyToOne` para las relaciones del DOMINIO §2 y la columna de la clave foránea a la vista).
  Migración inicial escrita a mano: claves foráneas sin cascada (el historial no se borra),
  `CHECK` de estados, cupo, hora, precio, duración y emails en minúsculas, índice único parcial
  `(socio_id, clase_id) WHERE estado = 'ACTIVA'` y únicos de `usuario.socio_id` y de emails; el
  usuario `ADMIN` tiene email y no socio, el `CLIENTE` al revés (un `CHECK` lo exige).
  `TransactionRunner` sobre `dataSource.transaction`. `pnpm db:migrate` crea la base si no existe
  y migra. Decisiones: los e2e **borran y recrean** `<DB_NAME>_test` en cada corrida
  (`globalSetup`) y le pasan el nombre a cada archivo con `provide/inject` de Vitest: prueban las
  migraciones desde cero y nunca tocan la base de desarrollo. Para crear la base se usa un
  `DataSource` de TypeORM contra la base `postgres` (no hizo falta `pg` directo ni `@types/pg`,
  que no está en el plan); como `CREATE DATABASE` no acepta parámetros, el nombre se escapa con
  `quoteIdentifier`. Hallazgos del plan verificados con la base real: `numeric` → texto, `date` →
  `AAAA-MM-DD`, único → `23505`, `CHECK` → `23514`. Los tests pasaron en verde de entrada, así
  que se probaron con 2 mutaciones, las dos detectadas: índice no único → falla el test del
  `23505`; runner sin transacción → falla el test del rollback. Gates: lint 0 errores, build OK,
  unit 43/43 (6 archivos), e2e 14/14 (2 archivos); `pnpm db:migrate` en `gimnasio`: aplicó
  `Inicial1796947200000` y la segunda vez "sin migraciones pendientes"; la app real arranca
  conectada.
- 11/12 · 001-T3: registro, login, JWT y roles. `auth/`: DTOs (email normalizado a minúsculas
  antes de validar, RF-57; `password` 8–72 en el registro; en el login no se valida el largo,
  para que una contraseña mala sea 401 y no 400), `UsuariosRepository`, `AuthService`,
  controller público, guards globales de sesión y de rol (en ese orden), `@Public()`,
  `@Roles()`, `@CurrentUser()`. Decisiones: el registro hace el hash ANTES de la transacción y
  adentro bloquea el socio (`FOR UPDATE`), verifica que no tenga usuario y lo crea; si igual la
  base rechaza un duplicado (`23505`) se responde 409 (dos defensas). El token lleva `sub` (id como
  texto, estándar JWT) y `rol`, con HS256 fijo; en cada pedido el guard vuelve a leer el usuario:
  si ya no existe o su socio está dado de baja → 401 (RF-58), y el rol que vale es el de la base.
  Las reglas (baja, duplicado) están en el service; el repositorio solo consulta. Los tests de
  guards usan `ExecutionContextHost` (el contexto real de Nest, de `@nestjs/core/internal`) y los
  services se arman con `Test.createTestingModule` + `useValue`: así no hacen falta casts
  (principio 4). Para probar los guards de punta a punta sin rutas de escritura todavía, el e2e
  usa un controller que existe solo en `test/` (no entra a la app ni a Swagger). Mutaciones: rol
  ignorado y socio dado de baja habilitado → detectadas (unit y e2e); sin la red del `23505` →
  detectada por el unit. **Desvío:** sacar el `FOR UPDATE` y la red del `23505` a la vez NO hace
  fallar el e2e de registros simultáneos (ni con 2 ni con 10 pedidos, 3 corridas cada uno): bcrypt
  ocupa casi todo el tiempo de cada pedido y los deja en fila, así que el cruce no se produce y no
  se puede forzar sin `sleep`. Se dejó el test del caso 42 (verifica el resultado) y se descartó el
  de 10 (no probaba nada más); la mutación obligatoria del candado queda para T8, donde no hay
  bcrypt. Lint: 9 advertencias corregidas (`unbound-method` con `this: void`, `sort` con
  comparador). App real: register 404, login 401 con el mensaje genérico, 400 que nombra el campo;
  Swagger publica las 2 rutas de auth. Gates: lint 0 avisos, build OK, unit 78/78 (9 archivos),
  e2e 40/40 (3 archivos).
- 11/12 · 001-T4: socios. `common/pagination/` (`PaginationQueryDto` con `page` 1 y `limit` 10
  por defecto, máximo 100, convertidos de texto con `@Type`; `Paginated<T>`) y `socios/` completo
  (repository, service, controller con `@Roles('ADMIN')` en toda la clase, DTOs de alta, edición,
  query y respuesta). Decisiones: `buscar` usa `ILIKE` con `%` y `_` escapados (si no, `buscar=%`
  devolvía todos); al ordenar por nombre o email se desempata por `id` (paginación estable); el
  listado y el `GET`/`PUT` por id filtran `fechaBaja IS NULL`, pero la unicidad del email mira a
  todos los socios (RF-17); edición: primero 404, después 409; `PUT` exige los 3 campos; la
  respuesta no incluye `fechaBaja`. Baja en una transacción: bloquea el socio (`FOR UPDATE`), 404
  si ya estaba dado de baja, marca `fecha_baja = now()` (fecha de auditoría, no regla de negocio:
  por eso no hizo falta registrar el `Clock`) y cancela sus inscripciones `ACTIVA` (el cupo
  disponible se calcula, así que se libera solo). La cancelación vive en `SociosRepository`
  porque el módulo de inscripciones llega en T8. Helper de e2e nuevo: `test/helpers/domain.ts`
  (clases e inscripciones insertadas directo). Rojo: "Cannot find module" (código nuevo). Los e2e
  no se vieron en rojo antes del código: se probaron con 3 mutaciones, todas detectadas por su
  test (listado sin `fechaBaja IS NULL`, búsqueda sin escapar, baja partida en dos transacciones
  → falla el test de atomicidad, que usa un repositorio que cancela y después tira error).
  **Trampa:** una primera mutación (hacer `markBaja` fuera de la transacción) colgó los e2e: el
  `UPDATE` de afuera espera el candado que tiene la propia transacción. Era una mala mutación,
  no un test malo; se reemplazó. Gates: lint 0 avisos, build OK, unit 106/106 (11 archivos), e2e
  93/93 (4 archivos).
- 11/12 · 001-T5: planes e instructores. CRUD completo en `planes/` e `instructores/`: los `GET`
  son para cualquier autenticado (RF-9) y las escrituras llevan `@Roles('ADMIN')` por ruta.
  Decisiones: los listados devuelven un arreglo ordenado por `id`, sin paginar (RF-19 y RF-23 no
  piden paginación, a diferencia de RF-10/25/33/48). `precioMensual` se valida como número JSON
  (`"1500"` como texto → 400) con `maxDecimalPlaces: 2`, `> 0` y `≤ 1.000.000`; se guarda con
  `toFixed(2)` (la columna es `numeric`) y se responde con `Number(...)`. El nombre de plan único
  distingue mayúsculas (como el `UNIQUE` de la base; la spec no pide otra cosa). Borrar un plan con
  cuotas o un instructor con clases → 409, con dos defensas: la verificación en el service y, si
  algo se crea en el medio, la clave foránea de la base (`23503`, nuevo `isForeignKeyViolation`)
  también da 409 en vez de 500. Nuevo `IsShortText(campo)` (texto de 1 a 100 sin solo espacios,
  RF-56) para nombre y especialidad; el DTO de socios no se tocó (ya validaba lo mismo). Helpers de
  e2e nuevos: `insertInstructor`, `insertPlan`, `insertCuota`. Rojo: 404 de rutas inexistentes en
  e2e y "Cannot find module"/"is not a function" en unit. Mutaciones detectadas: `POST /planes`
  sin `@Roles` (falla el 403 del CLIENTE) y precio sin límite de decimales (falla `10.123`).
  Gates: lint 0 avisos, build OK, unit 130/130 (13 archivos), e2e 134/134 (6 archivos).
- 12/12 · 001-T6: clases con cupo disponible. `clases/` completo. Listado paginado por `id`
  (RF-25) con filtros `diaSemana`, `instructorId` y `conCupo` combinables (RF-26); sin `conCupo`
  salen también las llenas (A1); `conCupo=false` equivale a no mandarlo; un `instructorId`
  inexistente da `200` vacío (RF-59). Decisiones: `inscriptos` y `cupoDisponible` se calculan en
  dos pasos (la página de clases y después un `COUNT … GROUP BY` de las `ACTIVA` de esas clases),
  así el repositorio devuelve entidades tipadas sin consultas raw para las filas; `conCupo=true`
  compara `cupo` con una subconsulta `COUNT` en el `WHERE` (el `total` respeta el filtro). El
  `COUNT` llega como texto (`bigint`) y se convierte. La edición corre en una transacción con la
  clase bloqueada (`FOR UPDATE`): contar los activos y guardar el cupo nuevo no se puede cruzar
  con una inscripción (prepara el caso 38 de T8); orden: clase 404 → instructor 404 → cupo menor
  que los activos 409 (igual a los activos se permite). El borrado da 409 con cualquier
  inscripción, también solo canceladas (historial, RF-30), con la red de la clave foránea. La
  respuesta incluye `instructorId` (no el instructor anidado: la spec no lo pide). Rojo: 404 de
  la ruta inexistente y "Cannot find module". Mutaciones detectadas: ignorar `conCupo`, contar
  también las `CANCELADA` (caso 51) y no comparar el cupo con los activos (caso 27, unit y e2e).
  Lint marcó 2 avisos en el test (spread de una instancia de clase) → objeto literal. Gates: lint
  0 avisos, build OK, unit 143/143 (14 archivos), e2e 170/170 (7 archivos).
- 12/12 · 001-T7: cuotas y pagos. `cuotas/` completo y el `Clock` registrado como provider
  global (`CommonModule`); los e2e lo fijan con `withFixedClock` (`test/helpers/clock.ts`), así
  "hoy" es el 11/12/2026 cualquier día que se corran (RNF-8). `common/dates.ts`: `isRealDate`
  (`2026-02-30` y `11/12/2026` no pasan) y `addDays`, en UTC para que un cambio de horario no
  corra el día; sin librerías. Decisiones: el alta corre en una transacción con el socio
  bloqueado (dos altas simultáneas no se superponen); orden: período a más de 365 días (400) →
  socio inexistente o dado de baja (404) → plan (404) → superposición (409); dos períodos con
  extremos incluidos se superponen si `a.periodo <= b.fin` y `a.fin >= b.periodo`. Monto y
  `fechaFin` se copian del plan al crear (caso 33). `VENCIDA` se calcula al leer y el filtro
  `estado=VENCIDA` se traduce a `PENDIENTE` con `fecha_fin < hoy`; las fechas `AAAA-MM-DD` se
  comparan como texto. El pago bloquea la cuota (`FOR UPDATE`): ya `PAGA` → 409 sin tocar la
  fecha; cuota de un socio dado de baja → 404 (RF-18). El listado sin `socioId` incluye las cuotas
  de socios dados de baja (historial; la spec solo pide sacarlos del listado de socios).
  `fechaPago` se responde en ISO 8601. Rojo: 404 de rutas inexistentes y "Cannot find module".
  Tropiezo: 2 unit fallaron por un mock mal escrito (`insert` recibe `(tx, datos)`, el mock
  tomaba `(datos)`); se corrigió el test, no el código. Mutaciones: superposición sin extremos,
  `VENCIDA` desde el mismo día y reloj real en vez del inyectado → detectadas; la de `VENCIDA`
  solo la vio el listado porque el test de RF-34 comparaba contra la respuesta del alta (también
  mutada): se endureció para exigir los literales. App real: arranca con el reloj global,
  publica las 13 rutas de los bloques 1–2 y `GET /api/cuotas` sin token → 401. Gates: lint 0
  avisos, build OK, unit 182/182 (16 archivos), e2e 200/200 (8 archivos).
- 12/12 · 001-T8: inscripción transaccional, cancelación y listado. `inscripciones/` completo
  (DTOs, repository, service, controller, module). Inscribir corre en UNA transacción: bloquea el
  socio y después la clase (`FOR UPDATE`, siempre en ese orden para que dos transacciones no se
  esperen en círculo) y verifica en el orden de RF-43: socio inexistente o dado de baja 404 →
  clase 404 → socio no `ACTIVO` 403 → sin cuota `PAGA` con `periodo ≤ hoy ≤ fechaFin` 403 →
  duplicada 409 → sin cupo 409 (`activas ≥ cupo`). La fecha sale del `Clock` (RNF-8). Si igual la
  base rechaza una segunda `ACTIVA` (`23505`, índice único parcial) se responde 409: se captura
  FUERA del `runner.run`, así la transacción ya se deshizo. Cancelar bloquea la inscripción (la
  segunda de 5 cancelaciones simultáneas la ve `CANCELADA` → 409); el cupo disponible se calcula,
  así que sube solo. Listado y consulta por id para `ADMIN` y `CLIENTE`: el `CLIENTE` ve solo las
  de su socio y un `socioId` ajeno (exista o no) da 403 (RF-50 sobre RF-59). Decisiones: el módulo
  tiene su propio repositorio con `lockSocio`/`lockClase`/`countActivas` en vez de importar los
  repositorios de socios y clases (mismo criterio que cuotas en T7: cada módulo no depende de las
  piezas internas de otro); el listado incluye inscripciones de socios dados de baja (historial,
  como cuotas); el service arma un objeto de filtros literal (`InscripcionesFiltros`) en vez de
  hacer spread del DTO (lint `no-misused-spread`). Tests: `inscripciones.service.spec` (24),
  `inscripciones.e2e` (41), `inscripciones-atomicidad.e2e` (inscribir y cancelar con un
  repositorio que escribe y después falla → 500 sin cambios, caso 11) e
  `inscripciones-concurrencia.e2e` (3 de 10, 1 de 5, 5 cancelaciones, baja + inscripción, cupo
  editado + inscripciones; todo con `Promise.all`, sin `sleep`). Helpers nuevos: `pagarCuota`,
  `setEstadoSocio`. Rojo: "Cannot find module" en unit y 404 de ruta inexistente en e2e (45 en
  rojo). **Mutaciones** (las exige la tarea): sin `FOR UPDATE` en la clase → el caso 38 falló 8 de
  8 corridas (5 activas con cupo 2) y el caso 12 falló 4 de 8 (llegó a dar 4 y 5 × 201 con cupo
  3); sin `FOR UPDATE` en el socio → el caso 37 falló 3 de 3 (5 inscripciones activas de socios
  dados de baja). **Desvío (honesto):** el test de "3 de 10" por sí solo detecta la mutación solo
  la mitad de las veces (los pedidos llegan algo escalonados por HTTP); la suite de concurrencia
  la detecta siempre por el caso 38. El caso 13 (mismo socio) no cae con una sola mutación: lo
  protegen los dos candados y el índice único. App real: arranca y publica 30 operaciones (las 31
  rutas de la spec menos `/api/docs`); `POST`/`GET /api/inscripciones` sin token → 401. Gates:
  lint 0 avisos, build OK, unit 206/206 (17 archivos), e2e 248/248 (11 archivos).
- 12/12 · 001-T9: seed, Swagger, colección `.http` y README. `database/seed.ts`:
  `buildSeedData(hoy)` (función pura: 3 planes Diario/Semanal/Mensual, 2 instructores, 3 clases con
  cupos 10/5/3, 4 socios ACTIVO/ACTIVO/MOROSO/SUSPENDIDO, 5 cuotas con fechas relativas a hoy:
  pagas que cubren hoy para los 2 al día, una pendiente futura, una vencida del MOROSO y una vieja
  paga) y `seed(dataSource, hoy, contraseñas)`, que en una transacción hace `TRUNCATE … RESTART
  IDENTITY CASCADE` y recarga; `run-seed.ts` es el script de `pnpm seed` (reloj de la app y
  contraseñas de `SEED_ADMIN_PASSWORD`/`SEED_CLIENTE_PASSWORD`, 8 a 72 caracteres, agregadas a
  `.env.example`). Decisiones: separar datos, carga y script (el e2e prueba la carga sin correr el
  script; "Corrección en T9" en el plan); `fechaPago` fija al mediodía del primer día de la cuota
  y no "ahora", si no dos cargas el mismo día no dan lo mismo (RF-51); el hash usa
  `BCRYPT_ROUNDS` del registro. `test/docs.e2e`: **lee la tabla "Rutas" de `spec.md`** (no una
  copia) y exige que el documento OpenAPI publique exactamente esas rutas, con su respuesta
  exitosa, el esquema Bearer y el 401 en las protegidas, el 403 en las de ADMIN y 400/404 en las
  de `:id`; `GET /api/docs` no se compara porque es la página misma (lo prueba `app.e2e`;
  "Corrección en T9" en el plan). `gimnasio.http` (REST Client): 35 pedidos en orden después de
  un seed, cada uno con `# Esperado: <código>`. `README.md`: DER en Mermaid, cálculo del cupo
  disponible, reglas y orden de errores de la inscripción, endpoints, variables, pasos, aviso de
  que el seed borra todo, usuarios de ejemplo y justificación de `bcryptjs`. Rojo: "Cannot find
  module" (seed). **`docs.e2e` pasó en verde de entrada** (el Swagger ya estaba completo desde
  T3–T8), así que se probó con mutaciones, todas detectadas: sin `@ApiForbiddenResponse` en
  cuotas → falla "ADMIN documenta el 403"; `@ApiExcludeEndpoint` en cancelar → falla "coinciden
  exactamente". Mutaciones del seed detectadas: `fechaPago = new Date()` → falla "dos veces dan lo
  mismo"; sin `RESTART IDENTITY` → fallan los ids y el resto. Verificación real: `pnpm seed` en la
  base `gimnasio` (fecha 2026-12-12; sin contraseñas falla nombrando la variable) y la colección
  `.http` ejecutada contra la app levantada con un script del scratchpad que compara cada código:
  35/35 OK, cada error con su mensaje (y la cuota del MOROSO informada `VENCIDA`). Gates: lint 0
  avisos, build OK, unit 217/217 (18 archivos), e2e 259/259 (13 archivos).
- 13/12 · 001-T10: CI con PostgreSQL. Job nuevo `final-gates` en `.github/workflows/ci.yml` (junto
  al `gates` del TP, sin tocarlo): servicio `postgres:18` con chequeo de salud, Node 24, pnpm del
  `packageManager`, `working-directory: Programacion-Final/api`, `pnpm install --frozen-lockfile`
  y los 4 gates. Decisiones: las variables de la base y del token van escritas en el workflow
  porque valen solo para el contenedor descartable de la corrida (no son secretos reales; un
  secreto de GitHub agregaba un paso manual sin proteger nada); el workflow corre en PR y push a
  `main`, así que la corrida sale del PR #7 (`final-gimnasio` → `main`). Commit `9ac1991` sin
  `[x]` (tarea que solo se verifica en CI) y push con el OK del usuario. Corrida en verde:
  https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/actions/runs/49154092554
  (final-gates: lint 0 avisos, build, unit 217/217, e2e 259/259 contra PostgreSQL 18, en ~1 min).
  **Corrección:** se creía que `main` ya estaba protegida con el check `gates` (TP-6); `gh api`
  mostró que el repo no tenía ninguna regla (`protected: false`; el usuario cree que la armó en el
  repo de Diseño Web). El usuario creó el ruleset `main protegida` (activo, sin bypass, rama por
  defecto, PR obligatorio con 0 aprobaciones, checks `final-gates` y `gates`), verificado con la
  API. Prueba del bloqueo: PR #8 con un test unitario que falla a propósito → `final-gates` en
  rojo en el paso "Unit tests" (`expected 2 to be 3`, 1 falla y 217 pasan), PR `BLOCKED` y botón
  de merge deshabilitado (captura del usuario); se cerró sin mergear y se borró la rama.
  https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/pull/8 · corrida en rojo:
  https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/actions/runs/49155798562
- 13/12 · 001-T11: tests unitarios por RF (hallazgo del validate). Al recorrer la spec RF por RF
  contra la consigna se vio que la rúbrica (ítem 6) pide "≥ 1 unitario y ≥ 1 e2e por RF" y
  nuestra RNF-5 pedía menos (e2e por RF, unit solo para las reglas): RF-11, RF-12, RF-47, RF-52,
  RF-56 y RF-59 tenían e2e pero ningún unitario propio. Con aprobación del usuario: tarea T11 y
  "Precisión tras la validación" de RNF-5 en la spec (commit `f2d4a1e`). Tests nuevos:
  `common/validation/dtos.spec.ts` (cada DTO de entrada con sus límites y extremos válidos, RF-56
  y caso 34; query de socios con orden por defecto `id asc` y valores permitidos, RF-11/12; filtros
  inválidos de clases, cuotas e inscripciones, RF-59 y caso 44; todo con `plainToInstance` +
  `validate` + `firstValidationMessage`, igual que el pipe global), RF-47 en
  `inscripciones.service.spec` y `app.setup.spec.ts` (RF-52: el documento de Swagger armado con
  los controllers reales y servicios simulados, sin base ni HTTP, comparado con la tabla "Rutas"
  de la spec, y el esquema Bearer en todas las rutas salvo auth). Para eso se extrajo
  `createApiDocument(app)` de `setupDocs` en `app.setup.ts` (mismo documento: el `docs.e2e` sigue
  en verde) y el parser de la tabla pasó a `test/helpers/spec-routes.ts`, que usan los dos tests.
  **Tests modificados (no borrados):** `docs.e2e` (solo importa el parser del helper) y 4 nombres
  de `inscripciones.e2e` (se agregó la etiqueta RF-38, RF-41, RF-42 y RF-46 a los casos 9, 6, 1 y
  8; lo que verifican no cambió). Los tests nuevos pasaron en verde de entrada (caracterizan código
  existente): 6 mutaciones aplicadas a la vez, todas detectadas por su test (`MAX_CUPO` 600,
  orden por defecto `desc`, sin `@IsIn` en el estado de socios y de inscripciones, duplicado
  invertido en el service, sin `@ApiBearerAuth` en cuotas). Trazabilidad (script del validate):
  los 59 RF con al menos un unitario y un e2e que los nombran. Gates: lint 0 avisos, build OK,
  unit 271/271 (20 archivos), e2e 259/259 (13 archivos).
- 13/12 · 001 validate — **VEREDICTO: APROBADO** (la CI en `main` se confirma después del merge).
  `specs/001-gimnasio/validate.md`: gates corridos de nuevo, tabla RF → test unitario y e2e (59/59,
  generada desde los nombres reales de los tests con un script, no de memoria), RNF, los 52 casos
  límite, mutaciones de todas las tareas, constitución principio por principio y una tabla
  "consigna → evidencia" (README, RUBRICA, ENTREGA y DOMINIO). Chequeos con `grep`: sin `any`,
  `@ts-ignore`, casts, `sleep`, `.skip/.only`, `console` en la app, `synchronize`, `.env`
  commiteado ni SQL en controllers; la consigna sin cambios (`git diff` desde `ebf5de2`). Hallazgo:
  la rúbrica pide unit + e2e por RF → T11 (ver arriba). Lección: comparar la spec con la rúbrica
  en el clarify, no recién en el validate (la RNF-5 era más laxa que el ítem 6). Trampa: al contar
  tests con `find -name "*.spec.ts"` se pierden los e2e (`*.e2e-spec.ts`): usar `"*spec.ts"`.
- 13/12 · 001 cierre: el usuario mergeó el PR #7 (merge común, `main` en `76a8c88`). CI en `main`
  en verde (lint 0 avisos, unit 271/271, e2e 259/259):
  https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/actions/runs/49160361454 —
  nota "Actualización tras el merge" en el validate por un PR chico. Feature cerrada.
