VEREDICTO: APROBADO (la corrida de CI en `main` se confirma después del merge del PR #7)

# Validación 001 — API del Gimnasio

Fecha: 13/12/2026 · Rol: revisor · Rama `final-gimnasio` (PR #7 hacia `main`)
Insumos: `spec.md`, `clarify.md`, `plan.md`, `tasks.md`, `MEMORY.md`, `docs/constitution.md`, la
consigna (`../README.md`, `../DOMINIO.md`, `../RUBRICA.md`, `../ENTREGA.md`), el código y `git log`.

> **Hallazgo durante la validación (ya corregido):** la rúbrica (ítem 6) pide "≥ 1 unitario y
> ≥ 1 e2e por RF", y la RNF-5 de la spec pedía menos (e2e por RF; unitarios solo para las reglas).
> Al recorrer la spec RF por RF, RF-11, RF-12, RF-47, RF-52, RF-56 y RF-59 tenían e2e pero ningún
> test unitario propio. Con aprobación del usuario se agregó **T11** y una "Precisión tras la
> validación" de RNF-5 (commit `f2d4a1e`); T11 se implementó en `a9fc22d` (54 tests unitarios
> nuevos, probados con 6 mutaciones). Las tablas de abajo son posteriores a T11.

## Gates (ejecutados en esta validación, 13/12)

| Gate | Local | CI (PR #7, `final-gates`, PostgreSQL 18) |
|---|---|---|
| `pnpm lint` | 0 errores, 0 avisos | 0 errores, 0 avisos |
| `pnpm build` | OK | OK |
| `pnpm test` | 271/271 (20 archivos) | 271/271 (corrida del PR #7 tras el validate y corrida en `main`) |
| `pnpm test:e2e` | 259/259 (13 archivos) | 259/259 |

Corrida en verde: https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/actions/runs/49154092554

## Requisitos → tests → resultado

Generado a partir de los nombres reales de los tests (cada RF tiene al menos un test unitario y
uno e2e que lo nombran). Todos en verde en las corridas de arriba.

| RF | Unitario | e2e |
|---|---|---|
| RF-1 | `auth.service.spec.ts` "register (RF-1 a RF-3, RF-6, RF-57)" | `auth.e2e-spec.ts` "con el email de un socio crea un CLIENTE y responde 201 sin la contraseña (RF-1, RF-6)" |
| RF-2 | `auth.service.spec.ts` "email que no es de ningún socio → 404 (RF-2, caso 19)" | `auth.e2e-spec.ts` "email que no es de ningún socio → 404 (RF-2, caso 19)" |
| RF-3 | `auth.service.spec.ts` "register (RF-1 a RF-3, RF-6, RF-57)" | `auth.e2e-spec.ts` "socio que ya tiene usuario → 409 (RF-3, caso 20)" |
| RF-4 | `auth.service.spec.ts` "login (RF-4, RF-5, RF-57, RF-58)" | `auth.e2e-spec.ts` "ADMIN con email y contraseña correctos → 200 con accessToken (RF-4)" |
| RF-5 | `auth.service.spec.ts` "login (RF-4, RF-5, RF-57, RF-58)" | `auth.e2e-spec.ts` "contraseña incorrecta y email inexistente → 401 con el mismo mensaje (RF-5, caso 21)" |
| RF-6 | `auth.service.spec.ts` "register (RF-1 a RF-3, RF-6, RF-57)" | `auth.e2e-spec.ts` "con el email de un socio crea un CLIENTE y responde 201 sin la contraseña (RF-1, RF-6)" |
| RF-7 | `auth.service.spec.ts` "authenticate (RF-7, RF-58)" | `auth.e2e-spec.ts` "sin token → 401 (RF-7, caso 22)" |
| RF-8 | `guards.spec.ts` "RolesGuard (RF-8, RF-9)" | `auth.e2e-spec.ts` "CLIENTE en una ruta de ADMIN → 403 (RF-8, caso 23)" |
| RF-9 | `guards.spec.ts` "RolesGuard (RF-8, RF-9)" | `auth.e2e-spec.ts` "con token válido, cualquier autenticado pasa y ve su usuario (RF-9)" |
| RF-10 | `socios.service.spec.ts` "list (RF-10 a RF-13)" | `socios.e2e-spec.ts` "GET /api/socios (RF-10 a RF-13, casos 14–16, 50)" |
| RF-11 | `dtos.spec.ts` "Query de socios: búsqueda, estado y orden (RF-11, RF-12)" | `socios.e2e-spec.ts` "buscar encuentra por nombre o por email sin distinguir mayúsculas (RF-11)" |
| RF-12 | `dtos.spec.ts` "Query de socios: búsqueda, estado y orden (RF-11, RF-12)" | `socios.e2e-spec.ts` "ordena por nombre desc (de la Z a la A), por email y por id (RF-12, caso 50)" |
| RF-13 | `pagination-query.dto.spec.ts` "PaginationQueryDto (RF-13)" | `socios.e2e-spec.ts` "GET /api/socios (RF-10 a RF-13, casos 14–16, 50)" |
| RF-14 | `socios.service.spec.ts` "create (RF-14, RF-17, RF-57)" | `socios.e2e-spec.ts` "POST /api/socios (RF-14, RF-17, RF-56, RF-57)" |
| RF-15 | `socios.service.spec.ts` "findOne (RF-15, RF-18)" | `socios.e2e-spec.ts` "GET /api/socios/:id (RF-15)" |
| RF-16 | `socios.service.spec.ts` "update (RF-16, RF-17, RF-18)" | `socios.e2e-spec.ts` "PUT /api/socios/:id (RF-16, RF-17)" |
| RF-17 | `socios.service.spec.ts` "create (RF-14, RF-17, RF-57)" | `database.e2e-spec.ts` "el email de socio es único → 23505 (RF-17)" |
| RF-18 | `auth.service.spec.ts` "email de un socio dado de baja → 404 (RF-18, caso 19)" | `auth.e2e-spec.ts` "email de un socio dado de baja → 404 (RF-18, caso 19)" |
| RF-19 | `planes.service.spec.ts` "findAll / findOne (RF-19)" | `planes.e2e-spec.ts` "POST y GET (RF-19, RF-20)" |
| RF-20 | `planes.service.spec.ts` "create (RF-20, RF-21)" | `planes.e2e-spec.ts` "POST y GET (RF-19, RF-20)" |
| RF-21 | `planes.service.spec.ts` "create (RF-20, RF-21)" | `planes.e2e-spec.ts` "nombre repetido → 409 (RF-21)" |
| RF-22 | `planes.service.spec.ts` "remove (RF-22)" | `planes.e2e-spec.ts` "DELETE /api/planes/:id (RF-22)" |
| RF-23 | `instructores.service.spec.ts` "findAll devuelve los instructores (RF-23)" | `instructores.e2e-spec.ts` "CRUD (RF-23)" |
| RF-24 | `instructores.service.spec.ts` "remove (RF-24)" | `instructores.e2e-spec.ts` "DELETE /api/instructores/:id (RF-24)" |
| RF-25 | `clases.service.spec.ts` "list (RF-25, RF-26)" | `clases.e2e-spec.ts` "GET /api/clases (RF-25, RF-26, RF-59)" |
| RF-26 | `clases.service.spec.ts` "list (RF-25, RF-26)" | `clases.e2e-spec.ts` "GET /api/clases (RF-25, RF-26, RF-59)" |
| RF-27 | `clases.service.spec.ts` "findOne (RF-27)" | `clases.e2e-spec.ts` "GET /api/clases/:id (RF-27)" |
| RF-28 | `clases.service.spec.ts` "create (RF-28)" | `clases.e2e-spec.ts` "POST /api/clases (RF-28, RF-56)" |
| RF-29 | `clases.service.spec.ts` "update (RF-29, RNF-2)" | `clases.e2e-spec.ts` "PUT /api/clases/:id (RF-29)" |
| RF-30 | `clases.service.spec.ts` "remove (RF-30)" | `clases.e2e-spec.ts` "DELETE /api/clases/:id (RF-30)" |
| RF-31 | `cuotas.service.spec.ts` "create (RF-31, RF-32)" | `cuotas.e2e-spec.ts` "POST /api/cuotas (RF-31, RF-32)" |
| RF-32 | `dates.spec.ts` "isRealDate (RF-32, caso 39)" | `cuotas.e2e-spec.ts` "POST /api/cuotas (RF-31, RF-32)" |
| RF-33 | `cuotas.service.spec.ts` "findOne y list (RF-33, RF-54)" | `cuotas.e2e-spec.ts` "GET /api/cuotas y /api/cuotas/:id (RF-33, RF-34, RF-54, RF-59)" |
| RF-34 | `cuotas.service.spec.ts` "estado al leer (RF-34)" | `cuotas.e2e-spec.ts` "GET /api/cuotas y /api/cuotas/:id (RF-33, RF-34, RF-54, RF-59)" |
| RF-35 | `cuotas.service.spec.ts` "pay (RF-35, RF-36)" | `cuotas.e2e-spec.ts` "POST /api/cuotas/:id/pago (RF-35, RF-36)" |
| RF-36 | `cuotas.service.spec.ts` "pay (RF-35, RF-36)" | `cuotas.e2e-spec.ts` "POST /api/cuotas/:id/pago (RF-35, RF-36)" |
| RF-37 | `inscripciones.service.spec.ts` "create (RF-37 a RF-44)" | `inscripciones.e2e-spec.ts` "POST /api/inscripciones (RF-37 a RF-44)" |
| RF-38 | `inscripciones.service.spec.ts` "socio inexistente o dado de baja → 404 sin bloquear la clase (RF-38, caso 9)" | `inscripciones.e2e-spec.ts` "socio inexistente, dado de baja, o clase inexistente → 404 (RF-38, caso 9)" |
| RF-39 | `inscripciones.service.spec.ts` "socio %s con cuota paga → 403 "El socio no está activo" (RF-39, caso 5)" | `inscripciones.e2e-spec.ts` "socio MOROSO sin cuota paga → mensaje de RF-39, no el de RF-40 (caso 48)" |
| RF-40 | `inscripciones.service.spec.ts` "sin cuota PAGA que cubra hoy → 403 con el mensaje de RF-40 (casos 2, 3, 4)" | `inscripciones.e2e-spec.ts` "%s → 403 con el mensaje de RF-40 (caso 2)" |
| RF-41 | `inscripciones.service.spec.ts` "ya tiene una inscripción ACTIVA en la clase → 409 (RF-41, caso 6)" | `inscripciones.e2e-spec.ts` "inscripción duplicada (ya ACTIVA en esa clase) → 409 (RF-41, caso 6)" |
| RF-42 | `inscripciones.service.spec.ts` "clase sin cupo disponible → 409 (RF-42, caso 1)" | `inscripciones.e2e-spec.ts` "clase sin cupo disponible → 409, sin inscripción nueva y cupo igual (RF-42, caso 1)" |
| RF-43 | `inscripciones.service.spec.ts` "orden de los errores (RF-43)" | `auth.e2e-spec.ts` "sin token y con cuerpo inválido → 401, no 400 (RF-43)" |
| RF-44 | `inscripciones.service.spec.ts` "create (RF-37 a RF-44)" | `inscripciones-atomicidad.e2e-spec.ts` "Inscripciones (e2e) — atomicidad (RNF-1, RF-44)" |
| RF-45 | `inscripciones.service.spec.ts` "cancel (RF-45, RF-46)" | `inscripciones.e2e-spec.ts` "DELETE /api/inscripciones/:id (RF-45 a RF-47)" |
| RF-46 | `inscripciones.service.spec.ts` "cancel (RF-45, RF-46)" | `inscripciones.e2e-spec.ts` "cancelar una ya cancelada → 409 y el cupo no cambia (RF-46, caso 8)" |
| RF-47 | `inscripciones.service.spec.ts` "reinscribirse tras cancelar: la inscripción CANCELADA no cuenta como duplicada → crea otra ACTIVA (RF-47, caso 7)" | `inscripciones.e2e-spec.ts` "reinscribirse después de cancelar → 201 (RF-47, caso 7)" |
| RF-48 | `inscripciones.service.spec.ts` "list (RF-48 a RF-50, RF-59)" | `inscripciones.e2e-spec.ts` "GET /api/inscripciones (RF-48 a RF-50, RF-59)" |
| RF-49 | `inscripciones.service.spec.ts` "CLIENTE sin socioId: ve solo las de su socio (RF-49)" | `inscripciones.e2e-spec.ts` "CLIENTE: solo las de su socio, con filtros de clase y estado (RF-49)" |
| RF-50 | `inscripciones.service.spec.ts` "list (RF-48 a RF-50, RF-59)" | `inscripciones.e2e-spec.ts` "GET /api/inscripciones (RF-48 a RF-50, RF-59)" |
| RF-51 | `seed.spec.ts` "buildSeedData (RF-51)" | `seed.e2e-spec.ts` "Seed (e2e) — RF-51" |
| RF-52 | `app.setup.spec.ts` "Documento de Swagger (RF-52)" | `docs.e2e-spec.ts` "Documentación (e2e) — contrato de rutas (RF-52, caso 49)" |
| RF-53 | `id.pipe.spec.ts` "IdPipe (RF-53, caso 10)" | `inscripciones.e2e-spec.ts` "cuerpo inválido %j → 400 que nombra %s (RF-53, RF-56)" |
| RF-54 | `cuotas.service.spec.ts` "findOne y list (RF-33, RF-54)" | `cuotas.e2e-spec.ts` "GET /api/cuotas y /api/cuotas/:id (RF-33, RF-34, RF-54, RF-59)" |
| RF-55 | `inscripciones.service.spec.ts` "findOne (RF-55)" | `inscripciones.e2e-spec.ts` "GET /api/inscripciones/:id (RF-55)" |
| RF-56 | `dtos.spec.ts` "Validación de los campos (RF-56, caso 34)" | `auth.e2e-spec.ts` "cuerpo inválido %j → 400 que nombra el campo %s (RF-56, caso 29)" |
| RF-57 | `auth.service.spec.ts` "register (RF-1 a RF-3, RF-6, RF-57)" | `auth.e2e-spec.ts` "acepta el email con mayúsculas (RF-57)" |
| RF-58 | `auth.service.spec.ts` "login (RF-4, RF-5, RF-57, RF-58)" | `auth.e2e-spec.ts` "CLIENTE cuyo socio fue dado de baja → 401 con el mismo mensaje (RF-58, caso 35)" |
| RF-59 | `dtos.spec.ts` "Filtros de los listados (RF-59, caso 44)" | `clases.e2e-spec.ts` "GET /api/clases (RF-25, RF-26, RF-59)" |

## Requisitos no funcionales

| RNF | Evidencia | Resultado |
|---|---|---|
| RNF-1 atomicidad | `inscripciones-atomicidad.e2e` (inscribir y cancelar con un repositorio que escribe y después falla → 500, sin cambios); `socios.e2e` "atomicidad de la baja"; `database.e2e` (el runner deshace todo) | OK |
| RNF-2 concurrencia | `inscripciones-concurrencia.e2e` (3 de 10, 1 de 5, 5 cancelaciones, baja + inscripción, cupo editado), `auth.e2e` (2 registros, caso 42). Mutación sin `FOR UPDATE` detectada (ver abajo) | OK |
| RNF-3 seguridad | `env.validation.spec` (variables obligatorias, secreto ≥ 32); `.env` fuera del repo (`git ls-files`), `.env.example` sin valores reales; token de 3600 s por defecto | OK |
| RNF-4 código | lint con `--type-aware` en 0; `grep`: sin `any`, `@ts-ignore`, `eslint/oxlint-disable` ni casts `as` | OK |
| RNF-5 calidad | los 59 RF con unitario y e2e (tabla de arriba, tras T11); 4 gates en verde local y en CI | OK |
| RNF-6 CI | job `final-gates` en verde en el PR #7 (link arriba); ruleset `main protegida` con `final-gates` y `gates` requeridos; PR de prueba #8 con un test en rojo → `BLOCKED`, botón de merge deshabilitado (captura del usuario), cerrado sin mergear: https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/pull/8 | OK |
| RNF-7 base reproducible | `global-setup` borra y recrea `gimnasio_test` y aplica las migraciones en cada corrida (local y CI); `synchronize: false`; `pnpm db:migrate` probado en la base de desarrollo | OK |
| RNF-8 fecha de referencia | `Clock` único; `clock.spec` (23:30 y 00:30 de Argentina); e2e con `withFixedClock` | OK |

## Casos límite

| # | Test |
|---|---|
| 1 | `inscripciones.e2e-spec.ts` "clase sin cupo disponible → 409, sin inscripción nueva y cupo igual (RF-42, caso 1)" |
| 2 | `inscripciones.e2e-spec.ts` "%s → 403 con el mensaje de RF-40 (caso 2)" |
| 3 | `inscripciones.e2e-spec.ts` mismo `it.each`, fila "cuota PAGA cuyo período ya terminó (caso 3)"; unit `inscripciones.service.spec.ts` "(casos 2, 3, 4)" |
| 4 | `inscripciones.e2e-spec.ts` mismo `it.each`, fila "cuota PAGA que empieza mañana (caso 4)"; unit `inscripciones.service.spec.ts` "(casos 2, 3, 4)" |
| 5 | `inscripciones.e2e-spec.ts` "socio %s aunque tenga cuota paga → 403 "El socio no está activo" (caso 5)" |
| 6 | `inscripciones.e2e-spec.ts` "inscripción duplicada (ya ACTIVA en esa clase) → 409 (RF-41, caso 6)" |
| 7 | `inscripciones.e2e-spec.ts` "reinscribirse después de cancelar → 201 (RF-47, caso 7)" |
| 8 | `inscripciones.e2e-spec.ts` "cancelar una ya cancelada → 409 y el cupo no cambia (RF-46, caso 8)" |
| 9 | `inscripciones.e2e-spec.ts` "socio inexistente, dado de baja, o clase inexistente → 404 (RF-38, caso 9)" |
| 10 | `planes.e2e-spec.ts` "inexistente → 404; id inválido → 400 (caso 10)" |
| 11 | `inscripciones-atomicidad.e2e-spec.ts` "falla después de crear la inscripción → 500, sin inscripción y con el cupo igual (caso 11)" |
| 12 | `inscripciones-concurrencia.e2e-spec.ts` "10 socios distintos a una clase con cupo 3 → exactamente 3 × 201, 7 × 409 y cupo disponible 0 (caso 12)" |
| 13 | `inscripciones-concurrencia.e2e-spec.ts` "5 inscripciones del mismo socio a la misma clase → exactamente 1 × 201 (caso 13)" |
| 14 | `clases.e2e-spec.ts` "?%s → 400 (casos 14 y 44)" |
| 15 | `socios.e2e-spec.ts` "pagina con page y limit; una página posterior a la última da data vacía y el total real (caso 15)" |
| 16 | `socios.e2e-spec.ts` "buscar sin coincidencias → 200 con data vacía y total 0 (caso 16)" |
| 17 | `socios.e2e-spec.ts` "email de un socio dado de baja → 409 (RF-17, caso 17)" |
| 18 | `socios.e2e-spec.ts` "responde 204 y desde ahí el socio no aparece ni se puede consultar, editar o dar de baja (casos 18)" |
| 19 | `auth.e2e-spec.ts` "email que no es de ningún socio → 404 (RF-2, caso 19)" |
| 20 | `auth.e2e-spec.ts` "socio que ya tiene usuario → 409 (RF-3, caso 20)" |
| 21 | `auth.e2e-spec.ts` "contraseña incorrecta y email inexistente → 401 con el mismo mensaje (RF-5, caso 21)" |
| 22 | `auth.e2e-spec.ts` "sin token → 401 (RF-7, caso 22)" |
| 23 | `auth.e2e-spec.ts` "CLIENTE en una ruta de ADMIN → 403 (RF-8, caso 23)" |
| 24 | `inscripciones.e2e-spec.ts` "CLIENTE con un socioId ajeno o inexistente → 403 (RF-50, casos 24 y 52)" |
| 25 | `cuotas.e2e-spec.ts` "pagar una cuota ya paga → 409 y la fecha de pago no cambia (caso 25)" |
| 26 | `cuotas.e2e-spec.ts` "período superpuesto con otra cuota del socio → 409; contiguo u otro socio → 201 (caso 26)" |
| 27 | `clases.e2e-spec.ts` "bajar el cupo por debajo de los activos → 409 sin cambios; igual a los activos → 200 (caso 27)" |
| 28 | `clases.e2e-spec.ts` "con inscripciones activas o SOLO canceladas → 409 y no se borra (caso 28)" |
| 29 | `auth.e2e-spec.ts` "cuerpo inválido %j → 400 que nombra el campo %s (RF-56, caso 29)" |
| 30 | `socios.e2e-spec.ts` "cancela sus inscripciones activas y conserva el historial; las de otros socios no cambian (caso 30)" |
| 31 | `inscripciones.e2e-spec.ts` "cuota Diaria con periodo = hoy, paga → 201 (extremos incluidos, caso 31)" |
| 32 | `auth.e2e-spec.ts` "el CLIENTE inicia sesión con el email ACTUAL de su socio (RF-4, caso 32)" |
| 33 | `cuotas.e2e-spec.ts` "editar el plan después no cambia el monto ni la fecha de fin de las cuotas existentes (caso 33)" |
| 34 | `clases.e2e-spec.ts` "%j → 400 que nombra el campo %s (casos 29, 34)"; unit `dtos.spec.ts` "Validación de los campos (RF-56, caso 34)" |
| 35 | `auth.e2e-spec.ts` "CLIENTE cuyo socio fue dado de baja → 401 con el mismo mensaje (RF-58, caso 35)" |
| 36 | `inscripciones-concurrencia.e2e-spec.ts` "5 cancelaciones de la misma inscripción → 1 × 200, 4 × 409 y el cupo sube 1 (caso 36)" |
| 37 | `inscripciones-concurrencia.e2e-spec.ts` "baja de socio e inscripción suya a la vez → el socio queda sin inscripciones ACTIVA (caso 37)" |
| 38 | `inscripciones-concurrencia.e2e-spec.ts` "bajar el cupo mientras llegan inscripciones → nunca más ACTIVA que el cupo final (caso 38)" |
| 39 | `cuotas.e2e-spec.ts` "periodo a 365 días de hoy → 201; a 366 → 400 (caso 39)" |
| 40 | `cuotas.e2e-spec.ts` "socio SUSPENDIDO → 201 (caso 40)" |
| 41 | `auth.e2e-spec.ts` "CLIENTE registrado inicia sesión, también con el email en mayúsculas (RF-4, RF-57, caso 41)" |
| 42 | `auth.e2e-spec.ts` "2 registros simultáneos del mismo socio → exactamente 1 201 y 1 409 (RNF-2, caso 42)" |
| 43 | `seed.e2e-spec.ts` "correrlo dos veces el mismo día deja el mismo contenido: cantidades, ids, nombres, estados y fechas (caso 43)" |
| 44 | `clases.e2e-spec.ts` "?%s → 400 (casos 14 y 44)"; unit `dtos.spec.ts` "Filtros de los listados (RF-59, caso 44)" |
| 45 | `cuotas.e2e-spec.ts` "socioId inexistente o sin cuotas → 200 vacío (caso 45); el ADMIN ve las cuotas de un socio dado de baja (RF-18)" |
| 46 | `cuotas.e2e-spec.ts` "inexistente → 404 (caso 46); id inválido → 400" |
| 47 | `auth.e2e-spec.ts` "CLIENTE con un cuerpo inválido en una ruta de ADMIN → 403, no 400 (RF-8, caso 47)" |
| 48 | `inscripciones.e2e-spec.ts` "socio MOROSO sin cuota paga → mensaje de RF-39, no el de RF-40 (caso 48)" |
| 49 | `docs.e2e-spec.ts` "Documentación (e2e) — contrato de rutas (RF-52, caso 49)"; unit `app.setup.spec.ts` |
| 50 | `socios.e2e-spec.ts` "ordena por nombre desc (de la Z a la A), por email y por id (RF-12, caso 50)" |
| 51 | `clases.e2e-spec.ts` "informa inscriptos (solo ACTIVA) y cupo disponible: cupo 5, 2 activas y 1 cancelada → 2 y 3 (caso 51)" |
| 52 | `inscripciones.e2e-spec.ts` "CLIENTE con un socioId ajeno o inexistente → 403 (RF-50, casos 24 y 52)" |

## Pruebas de mutación

Se rompió el código a propósito, se vio fallar el test y se revirtió (detalle en `MEMORY.md`):

- T2: índice no único → falla el test del `23505`; runner sin transacción → falla el del rollback.
- T3: rol ignorado y socio dado de baja habilitado → detectadas; sin la red del `23505` → detectada.
- T4: listado sin `fechaBaja IS NULL`, búsqueda sin escapar `%`/`_`, baja partida en dos
  transacciones → detectadas.
- T5: `POST /planes` sin `@Roles`, precio sin límite de decimales → detectadas.
- T6: ignorar `conCupo`, contar las `CANCELADA`, no comparar cupo con activos → detectadas.
- T7: superposición sin extremos, `VENCIDA` desde el mismo día, reloj real → detectadas.
- T8 (la exigida por la tarea): **sin `FOR UPDATE` en la clase** → el caso 38 falló 8 de 8
  corridas y el caso 12 4 de 8 (llegó a dar 5 × 201 con cupo 3); sin `FOR UPDATE` en el socio →
  el caso 37 falló 3 de 3.
- T9: `fechaPago = new Date()` y sin `RESTART IDENTITY` en el seed; sin `@ApiForbiddenResponse` y
  `@ApiExcludeEndpoint` en Swagger → detectadas.
- T11: 6 mutaciones a la vez (`MAX_CUPO` 600, orden por defecto `desc`, sin `@IsIn` en dos
  queries, duplicado invertido, sin `@ApiBearerAuth`) → todas detectadas.

## Constitución

1. **La spec manda:** cada ruta publicada coincide con la tabla "Rutas" (`docs.e2e` y
   `app.setup.spec` la leen de `spec.md`); no hay código fuera de la spec. Cambios de requisito:
   solo la precisión de RNF-5 (aprobada). Cumplido.
2. **Los tests son la puerta:** ningún test borrado ni salteado (`git log --diff-filter=D` vacío;
   `grep` sin `.skip`/`.only`). Tests modificados después de creados: `postgres-errors.spec`
   (T5, solo agrega tests), `docs.e2e` (T11, importa el parser desde un helper) y 4 nombres de
   `inscripciones.e2e` (T11, se agregó la etiqueta del RF; lo que verifican no cambió). Cumplido.
3. **Capas:** `grep` sin `DataSource`, `createQueryBuilder` ni `.query(` en los controllers; las
   reglas en los services, el SQL en los repositories; entrada y salida por DTOs. Cumplido.
4. **TypeScript estricto:** sin `any`, `@ts-ignore` ni casts forzados (`grep` y lint). Cumplido.
5. **Seguridad:** `.env` ignorado y nunca commiteado; contraseñas con bcrypt (costo 10) y nunca
   en una respuesta (`auth.e2e`); toda escritura con `@Roles('ADMIN')` (`guards.spec`, e2e de cada
   módulo, `docs.e2e` exige el 403 en las rutas de ADMIN). Las variables de la CI son valores de
   prueba de un contenedor descartable. SQL con parámetros; las únicas interpolaciones son una
   subconsulta constante y el nombre de la base escapado con `quoteIdentifier`. Cumplido.
6. **Dominio de `DOMINIO.md`:** entidades, campos, estados y rutas en español como allí; el
   código en inglés. Cumplido.
7. **La consigna no se toca:** `git log` sin cambios en `Programacion-Final/*.md` (fuera de
   `api/`). Cumplido.

## Consigna → evidencia

| Exigencia (README / RUBRICA / ENTREGA / DOMINIO) | Evidencia |
|---|---|
| Stack: NestJS 12, TS estricto, pnpm, TypeORM + PostgreSQL, class-validator, JWT + bcrypt, Swagger, Vitest + supertest, GitHub Actions | `package.json`, `README.md` ("Decisiones técnicas": `bcryptjs` es bcrypt en JS puro) |
| 4+ entidades, 1-N y N-N | 7 tablas; 1-N Plan→Cuota, Instructor→Clase, Clase→Inscripcion; N-N Socio↔Clase por `Inscripcion` (DER en el README) |
| Migraciones y seed reproducible | `pnpm db:migrate`; e2e desde una base vacía; `pnpm seed` + `seed.e2e` (caso 43) |
| CRUD con DTOs y códigos 200/201/204/400/401/403/404/409 | tabla RF de arriba; DTOs de entrada y salida en cada módulo |
| Registro, login, JWT, hash, 2 roles y guards | RF-1 a RF-9, RF-58 |
| Búsqueda + filtros + paginación con `total`, `page`, `limit`; ordenamiento | RF-10 a RF-13, RF-25, RF-26, RF-33, RF-48, RF-59 |
| Operación transaccional atómica con rollback | RF-37 a RF-44, RNF-1 (`inscripciones-atomicidad.e2e`) |
| Casos de concurrencia del dominio | RNF-2 (`inscripciones-concurrencia.e2e`, mutación del candado) |
| 2+ reglas de negocio documentadas y testeadas | DOMINIO §4: cuota impaga (RF-40), cupo (RF-42), duplicado (RF-41); README "Reglas de negocio importantes" |
| Casos límite de DOMINIO §5 | sin cupo 409 (caso 1), cuota 403 documentado (RF-40, decisión 2 de la entrevista), duplicada 409 (caso 6), cancelar cancelada 409 (caso 8), inexistente 404 (caso 9), id no numérico 400 (caso 10) |
| Cálculo del cupo disponible documentado (DOMINIO §8) | README "Cupo disponible (cómo se calcula)"; Swagger (`cupoDisponible`: "cupo − inscriptos") |
| ≥ 1 unitario y ≥ 1 e2e por RF, mínimo 6 tests | 59/59 RF (tabla de arriba); 271 unitarios y 259 e2e |
| Swagger sincronizado | `docs.e2e` y `app.setup.spec` contra la tabla "Rutas" |
| README con DER, endpoints, variables y pasos | `Programacion-Final/api/README.md` |
| `.env.example` sin secretos | `Programacion-Final/api/.env.example` (las contraseñas del seed son valores de ejemplo para desarrollo, documentados) |
| Colección `.http` | `gimnasio.http`: 35 pedidos, verificados 35/35 contra la app levantada (T9) |
| CI con los 4 gates en push/PR que bloquea el merge | RNF-6 |
| Arquitectura controller → service → repository, `<dominio>.module.ts` | cada módulo en `src/` (README §4); constitución, principio 3 |
| Spec, plan, tasks, `MEMORY.md` con el uso de IA; un commit por tarea | `specs/001-gimnasio/`, `MEMORY.md` ("Uso de IA"), `git log` (sección "Proceso") |
| Proyecto en subcarpeta `api/`, consigna intacta | `Programacion-Final/api/`; los 4 archivos del docente sin cambios |

## Proceso

Configuración `21dd79c` → spec + clarify `60a72e3` → plan y tareas `808a5aa` → T1 `43ecfdb` ·
T2 `87d231b` · T3 `2ad04e3` · T4 `f478f83` · T5 `d7be9c4` · T6 `5c63d8a` · T7 `5f26bd2` ·
T8 `8d38a02` · T9 `ffa08f2` · T10 `9ac1991` + cierre `d3e7e4a` · T11 aprobada `f2d4a1e` +
`a9fc22d` → este validate. `MEMORY.md` actualizado en cada fase y tarea.

## Observaciones (no bloquean)

1. **Desvío de T3:** el cruce de 2 registros simultáneos no se pudo forzar (bcrypt serializa los
   pedidos); el test del caso 42 verifica el resultado y la mutación del candado se hizo en T8.
2. **Desvío de T8:** sin el candado de la clase, el test de "3 de 10" (caso 12) falla solo la mitad
   de las veces (los pedidos llegan algo escalonados por HTTP); la suite de concurrencia detecta la
   mutación siempre por el caso 38.
3. **Correcciones registradas:** plan "Corrección en T1" (versiones del lockfile), dos
   "Corrección en T9" (seed en dos archivos y `fechaPago` fija; `/api/docs` no es una operación del
   documento) y la de T10: `main` no tenía ninguna regla (se creía protegida desde el TP-6); el
   usuario creó el ruleset `main protegida`.
4. **Bonus** (Docker, CD, `/health`, logs estructurados): fuera de alcance de esta spec.
5. **Después del merge:** verificar la corrida de CI en `main` y entregar en Classroom (link,
   hash corto del último commit de `main` y el dominio) antes del lunes 14/12/2026 a las 13:00.

## Actualización tras el merge (13/12/2026)

- El usuario mergeó el PR #7 (`final-gimnasio` → `main`) con un merge común: `main` quedó en
  `76a8c88` con un commit por tarea.
- Corrida de CI del PR con el validate y el README: `final-gates` lint 0 avisos, build OK, unit
  271/271, e2e 259/259:
  https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/actions/runs/49159012139
- **Corrida en `main` en verde** (`final-gates` y `gates`, mismos números):
  https://github.com/SoftwareSegundo2026/Alexis-Napoli-Programacion/actions/runs/49160361454
- Esta nota entra a `main` por un PR chico (la rama está protegida). Feature **cerrada**.
