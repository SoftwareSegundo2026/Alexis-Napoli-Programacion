# Tareas 001 — API del Gimnasio

Estado: **aprobado** (11/12/2026, Alexis Napoli) · Plan: `specs/001-gimnasio/plan.md`

Reglas: una tarea por vez, tests primero (en rojo), los 4 gates en verde (`pnpm lint`, `pnpm build`,
`pnpm test`, `pnpm test:e2e`, desde `Programacion-Final/api/`), un commit `001-Tn: …` en la rama
`final-gimnasio`, `[x]` y entrada en `MEMORY.md`. Push con OK; entra a `main` por PR.

Las tareas superan en varios casos los 45 minutos que sugiere el kit: la consigna fija una sola
spec (`specs/001-<dominio>/`) y partirla no conviene a 3 días del cierre. Se agrupan en 3 bloques,
uno por día.

## Bloque 1 — Base (viernes 11 y sábado 12)

- [x] **T1. Esqueleto del proyecto y gates.** RF-53 (ids), RNF-3, RNF-4, RNF-8 · casos 10, 29
      Configuración copiada de `nestjs-tp` y ajustada (`package.json` con `pg` y sin SQLite,
      tsconfig, oxlint, vitest unit/e2e, `.gitignore`, `.env.example`); `main.ts`, `app.module.ts`,
      `app.setup.ts` (prefijo `/api`, `ValidationPipe` con `forbidNonWhitelisted`, filtro de errores,
      Swagger en `/api/docs`); `config/env.validation.ts`; `common/clock.ts` (`today()` en Argentina);
      `common/pipes/id.pipe.ts`. **Antes de cerrar: el usuario crea `.env` con su contraseña.**
      Hecho cuando: `pnpm test` pasa `clock.spec` (23:30 y 00:30 de Argentina, reloj fijo),
      `id.pipe.spec` (`abc`, `0`, `-1`, `1.5` → 400) y `env.validation.spec`; `pnpm test:e2e` pasa
      `app.e2e` (`GET /api/docs` 200); `pnpm lint` y `pnpm build` en verde.
      Estimación: 45 min · depende de: —

- [x] **T2. Base de datos, migración inicial y entorno de e2e.** RNF-7, RNF-1 (runner)
      Entidades de las 7 tablas, migración inicial (claves foráneas, `CHECK`, índice único parcial de
      inscripción activa, único de `usuario.socio_id` y de emails), `data-source.ts`, `pnpm db:migrate`,
      `TransactionRunner`, y en `test/`: `global-setup.ts` (crea `<DB_NAME>_test` vacía y migra) y los
      helpers (app de test, limpiar tablas). Verifica los hallazgos pendientes del plan (`numeric` como
      texto, error `23505`).
      Hecho cuando: `pnpm test:e2e` pasa `database.e2e` (base nueva migrada desde cero: existen las 7
      tablas; insertar dos inscripciones `ACTIVA` iguales falla con `23505`; el runner deshace todo si
      la función tira error) y `pnpm db:migrate` corre en la base de desarrollo.
      Estimación: 60 min · depende de: T1

- [x] **T3. Registro, login, JWT y roles.** RF-1 a RF-9, RF-56 (`password`), RF-57 (login), RF-58,
      RNF-2 (registro simultáneo), RNF-3 · casos 19, 20, 21, 22, 23, 42
      `auth/`: entidad y repositorio de usuarios, `register` (con email de socio existente y sin
      usuario), `login` (mismo mensaje para email o contraseña incorrectos), JWT, guards globales de
      sesión y rol, `@Public()`, `@Roles()`, `@CurrentUser()`; el guard rechaza a un `CLIENTE` con
      socio dado de baja.
      Hecho cuando: `pnpm test` pasa `auth.service.spec` y `guards.spec`; `pnpm test:e2e` pasa
      `auth.e2e` (casos 19–23 y 42, y que ninguna respuesta incluye `password` ni `passwordHash`).
      Estimación: 60 min · depende de: T2

## Bloque 2 — Dominio (sábado 12 y domingo 13)

- [x] **T4. Socios: búsqueda, paginación, alta, edición y baja.** RF-10 a RF-18, RF-56 (`nombre`,
      `email`), RF-57, RF-58 (de punta a punta), RF-59 (`estado`) · casos 14, 15, 16, 17, 18, 30, 32,
      34 (socio), 35, 41, 47, 50
      `common/pagination/` (DTO y respuesta `{ data, total, page, limit }`), `socios/` completo. La
      baja corre en el `TransactionRunner`: bloquea el socio, marca `fechaBaja` y cancela sus
      inscripciones activas.
      Hecho cuando: `pnpm test` pasa `socios.service.spec`; `pnpm test:e2e` pasa `socios.e2e` con
      esos casos (búsqueda sin mayúsculas, filtros combinados, orden, límites de `page`/`limit`, `409`
      de email, baja que cancela inscripciones y bloquea el login).
      Estimación: 75 min · depende de: T3

- [x] **T5. Planes e instructores.** RF-19 a RF-24, RF-56 (`precioMensual`, `duracionDias`,
      `especialidad`) · casos 28 (plan con cuotas, instructor con clases), 34 (plan e instructor)
      `planes/` e `instructores/` completos (CRUD, nombre de plan único, borrado con `409` si está en
      uso).
      Hecho cuando: `pnpm test` pasa `planes.service.spec` e `instructores.service.spec`;
      `pnpm test:e2e` pasa `planes.e2e` e `instructores.e2e`.
      Estimación: 45 min · depende de: T3

- [x] **T6. Clases con cupo disponible.** RF-25 a RF-30, RF-56 (`cupo`, `hora`), RF-59 (`diaSemana`,
      `instructorId`, `conCupo`) · casos 27, 28 (clase con inscripciones), 34 (cupo), 44 (filtros de
      clases), 51
      `clases/` completo: listado paginado con `inscriptos` y `cupoDisponible` calculados, filtros
      combinados, alta con instructor existente, edición que no baja el cupo por debajo de los activos
      (bloqueando la clase), borrado con `409` si tiene inscripciones.
      Hecho cuando: `pnpm test` pasa `clases.service.spec`; `pnpm test:e2e` pasa `clases.e2e`.
      Estimación: 60 min · depende de: T5

- [x] **T7. Cuotas y pagos.** RF-31 a RF-36, RF-54, RF-59 (`socioId`, `estado`) · casos 25, 26, 33,
      39, 40, 44 (`estado=PAGADA`), 45 (cuotas), 46 (cuota inexistente)
      `cuotas/` completo: alta con monto y fecha de fin fijos (bloqueando el socio para la
      superposición), `VENCIDA` calculada al leer, pago, listado y consulta por id.
      Hecho cuando: `pnpm test` pasa `cuotas.service.spec` (superposición, extremos, vencida con reloj
      fijo, fechas inválidas, más de 365 días); `pnpm test:e2e` pasa `cuotas.e2e`.
      Estimación: 60 min · depende de: T4, T5

## Bloque 3 — Operación y entrega (domingo 13 y lunes 14 hasta las 12:00)

- [x] **T8. Inscripción transaccional, cancelación y listado.** RF-37 a RF-50, RF-55, RF-59
      (`claseId`, `socioId`), RNF-1, RNF-2 · casos 1–9, 11, 12, 13, 24, 31, 36, 37, 38, 45
      (inscripciones), 46 (inscripción ajena), 48, 52
      `inscripciones/` completo: `POST` en una transacción (bloquea socio → clase; orden de errores de
      RF-43), `DELETE` (bloquea la inscripción), `GET` listado y por id con las reglas del `CLIENTE`.
      Hecho cuando: `pnpm test` pasa `inscripciones.service.spec` (orden de errores, cuota que cubre
      hoy con reloj fijo, duplicado, cupo); `pnpm test:e2e` pasa `inscripciones.e2e`,
      `inscripciones-atomicidad.e2e` (falla provocada → sin cambios) e `inscripciones-concurrencia.e2e`
      (3 de 10, 1 de 5, cancelaciones, baja simultánea, cupo editado); **y la mutación** (sacar el
      `FOR UPDATE`) hace fallar el test de concurrencia (se registra en `MEMORY.md`).
      Estimación: 90 min · depende de: T4, T6, T7

- [x] **T9. Seed, Swagger completo, colección `.http` y README.** RF-51, RF-52 · casos 43, 49
      `database/seed.ts` y `pnpm seed`; decoradores de Swagger que falten; `test/docs.e2e`
      (contrato de rutas); `gimnasio.http` (login, socios, cuotas, inscripción y sus errores);
      `README.md` (DER en Mermaid, endpoints, variables, cómo correr, aviso de que el seed borra todo,
      cálculo del cupo disponible, justificación de `bcryptjs`).
      Hecho cuando: `pnpm test:e2e` pasa `seed.e2e` (cantidades y estados de RF-51; correrlo dos veces
      da lo mismo) y `docs.e2e`; `pnpm seed` corre en la base de desarrollo y los flujos del `.http`
      responden lo esperado con la app levantada (`pnpm start:dev`).
      Estimación: 60 min · depende de: T8

- [x] **T10. CI con PostgreSQL.** RNF-6
      Job `final-gates` en `.github/workflows/ci.yml` (servicio `postgres:18`, Node 24, pnpm del
      `packageManager`, `working-directory: Programacion-Final/api`, los 4 gates). **Solo se verifica
      en CI: necesita push de la rama** (se pide el OK). El usuario agrega `final-gates` como check
      requerido de `main`.
      Hecho cuando: la corrida del PR está en verde con los 4 pasos (link en `MEMORY.md`) y un PR de
      prueba con un test en rojo queda bloqueado para mergear (link y captura en el validate). Se
      commitea sin `[x]` y se marca después de la corrida.
      Estimación: 30 min + espera de CI · depende de: T9

## Hallazgo del validate (13/12)

- [x] **T11. Tests unitarios por RF.** RNF-5 (precisión tras la validación), RF-11, RF-12, RF-47,
      RF-52, RF-56, RF-59 · casos 34, 44, 7, 49
      La rúbrica (ítem 6) pide ≥ 1 unitario y ≥ 1 e2e por RF; el validate encontró 6 RF con solo
      e2e. Tests unitarios nuevos (sin cambiar el comportamiento): query de socios (valores
      permitidos, orden por defecto `id asc`), validación de cada DTO de entrada (límites de
      RF-56) y de las queries de clases, cuotas e inscripciones (filtros inválidos de RF-59),
      reinscripción tras cancelar en `inscripciones.service.spec` y el documento de Swagger
      armado sin base ni HTTP (rutas publicadas y esquema Bearer).
      Hecho cuando: cada RF-1 a RF-59 tiene al menos un test unitario y uno e2e que lo nombran
      (script de trazabilidad del validate); los tests nuevos se prueban con mutaciones (pasan en
      verde de entrada: caracterizan código existente); los 4 gates en verde.
      Estimación: 45 min · depende de: T10

Después de T11: `validate.md`, push con OK, PR, merge del usuario, CI en `main` y entrega en
Classroom (link del repo + hash corto + dominio) **antes del lunes 14/12 a las 13:00**.

## Cobertura

**RF → tarea:** RF-1–9 T3 · RF-10–18 T4 · RF-19–24 T5 · RF-25–30 T6 · RF-31–36 T7 · RF-37–50 T8 ·
RF-51–52 T9 · RF-53 T1 · RF-54 T7 · RF-55 T8 · RF-56 T3 (password), T4 (nombre, email), T5 (precio,
duración, especialidad), T6 (cupo, hora) · RF-57 T3 (login), T4 (alta y edición) · RF-58 T3 (guard),
T4 (de punta a punta) · RF-59 T4, T6, T7, T8.

**RNF → tarea:** RNF-1 T2 (runner), T4 (baja), T8 · RNF-2 T3 (registro), T8 · RNF-3 T1, T3 · RNF-4
todas (lint) · RNF-5 todas, T11 (unit por RF) · RNF-6 T10 · RNF-7 T2 · RNF-8 T1 (reloj), T7, T8.

**Casos → tarea:** 1–9 T8 · 10 T1 · 11–13 T8 · 14–18 T4 · 19–23 T3 · 24 T8 · 25–26 T7 · 27 T6 ·
28 T5, T6 · 29 T1 · 30 T4 · 31 T8 · 32 T4 · 33 T7 · 34 T4, T5, T6 · 35 T4 · 36–38 T8 · 39–40 T7 ·
41 T4 · 42 T3 · 43 T9 · 44 T6, T7 · 45 T7, T8 · 46 T7, T8 · 47 T4 · 48 T8 · 49 T9 · 50 T4 · 51 T6 ·
52 T8.
