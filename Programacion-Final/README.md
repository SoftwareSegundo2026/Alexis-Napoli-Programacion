# Trabajo Final — Programación (NestJS)

> **Modalidad:** individual · **Cierre:** lunes **14/12/2026, 13:00 hs** · **Sin prórroga**

Este trabajo integra todo lo visto en la materia: arquitectura en capas y patrones (Facade, DAO, DTO), APIs REST, ORM y relaciones, autenticación JWT, búsqueda y paginación, transacciones, testing, CI y Spec-Driven Development.

Tu dominio asignado está en [`DOMINIO.md`](./DOMINIO.md). **No se puede cambiar.**

---

## 1. Objetivo

Construir una API REST en **NestJS** para el dominio asignado, con persistencia real, autenticación, reglas de negocio y tests, aplicando el flujo SDD y dejando evidencia del proceso.

## 2. Stack obligatorio

| Área | Requisito |
|---|---|
| Framework | NestJS 11 o 12 + TypeScript estricto |
| Paquete | pnpm |
| Persistencia | TypeORM o Prisma + PostgreSQL (se acepta SQLite si se justifica en el README) |
| Validación | class-validator / class-transformer |
| Auth | JWT + hash de contraseña (bcrypt o argon2) |
| Documentación | Swagger (`@nestjs/swagger`) |
| Tests | Vitest o Jest + supertest |
| CI | GitHub Actions |

No se permite `any`, `@ts-ignore` ni casts forzados sin justificación escrita.

## 3. Alcance obligatorio

1. **Modelo:** al menos 4 entidades, una relación **1-N** y una **N-N**, migraciones y `seed` reproducible.
2. **CRUD** de las entidades principales, con DTOs de entrada/salida y códigos `200/201/204/400/401/403/404/409`.
3. **Auth:** registro, login, JWT, contraseña hasheada, 2 roles (`ADMIN`, `CLIENTE`) y guards.
4. **Búsqueda + filtros + paginación** con metadatos (`total`, `page`, `limit`).
5. **Operación transaccional** del dominio (ver `DOMINIO.md`): atómica y con rollback ante error.
6. **2 reglas de negocio** del dominio, documentadas y testeadas.
7. **Tests:** al menos 1 unitario y 1 e2e por requisito funcional (mínimo 6 en total).
8. **Swagger** sincronizado + `README.md` + `.env.example`.
9. **CI** que ejecute lint, build, test y e2e en cada push o PR.
10. **SDD:** `specs/001-<dominio>/spec.md`, `plan.md`, `tasks.md` y `MEMORY.md` actualizado; **un commit por tarea**.

**Bonus (+10):** Docker multi-stage + `docker-compose`, CD y logs estructurados con `/health`.

## 4. Arquitectura esperada

```
src/
├── main.ts
├── app.module.ts
├── auth/                 # login, registro, JWT, guards, roles
├── common/               # filtros, interceptores, decoradores
└── <dominio>/
    ├── dto/              # entrada y salida
    ├── entities/         # entidades del ORM
    ├── <dominio>.controller.ts
    ├── <dominio>.service.ts
    ├── <dominio>.repository.ts
    └── <dominio>.module.ts
```

- El `controller` solo traduce HTTP.
- La lógica de negocio vive en el `service`.
- El acceso a datos vive en el `repository` (no hay SQL en el controller).
- Toda entrada y salida pasa por DTOs.

El proyecto puede ir en la raíz del repo o en una subcarpeta `api/`. La carpeta `Programacion-Final/` contiene esta consigna y **no se borra**.

## 5. Entregables

1. Repositorio con historial de commits por tarea.
2. Artefactos SDD: `spec.md`, `plan.md`, `tasks.md` y `MEMORY.md`.
3. `README.md` con DER, endpoints, variables de entorno y pasos para correr.
4. `.env.example` (sin secretos reales).
5. Colección `.http` o Postman/Insomnia con los flujos principales.
6. Workflow de CI en `.github/workflows/`.
7. Link del repositorio entregado en Classroom **antes del cierre**.

## 6. Gates eliminatorios

La entrega no se corrige si alguno falla:

```bash
pnpm lint
pnpm build
pnpm test
pnpm test:e2e
```

## 7. Rúbrica

Ver [`RUBRICA.md`](./RUBRICA.md). Total: **100 puntos** + hasta **10 de bonus**.

## 8. Defensa oral (condicional)

No es obligatoria para todas las entregas. Se convoca **solo si**:

- algún gate falla o la entrega no cumple los estándares;
- los artefactos SDD no coinciden con el código;
- hay indicios de copia o de código generado sin comprensión;
- el docente lo solicita.

En la defensa se pide explicar decisiones, recorrer el código y resolver un cambio de requisito en vivo. Puede reducir la nota del ítem correspondiente o anular la entrega si no se puede justificar la autoría.

## 9. Uso de IA

Se permite usar asistentes de IA como herramienta, pero:

- debés declararlo en `MEMORY.md` (qué usaste y para qué);
- tenés que poder explicar **cada línea** que entregás;
- si no podés explicarla, se aplica la defensa oral condicional.

## 10. Cómo entregar

1. Hacé los commits en tu repositorio de la organización.
2. Verificá que los 4 gates estén en verde.
3. Entrá a Classroom y pegá el **link del repositorio** y el **hash del último commit**.
4. Cerrá la entrega antes del **lunes 14/12/2026 a las 13:00**.

> No se aceptan entregas posteriores al cierre. Classroom puede permitir subir algo después, pero se considera **no presentado**.

## 11. Checklist rápido

- [ ] Dominio respetado (ver `DOMINIO.md`).
- [ ] 4+ entidades, 1-N y N-N.
- [ ] Migraciones y seed.
- [ ] CRUD con DTOs y códigos correctos.
- [ ] JWT + roles + guards.
- [ ] Búsqueda, filtros y paginación.
- [ ] Operación transaccional + 2 reglas.
- [ ] 6+ tests (unit + e2e).
- [ ] Swagger, README y `.env.example`.
- [ ] CI en verde.
- [ ] Spec, plan, tasks y `MEMORY.md`.
- [ ] Link entregado en Classroom.
