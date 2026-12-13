# Instrucciones del proyecto — Trabajo Final de Programación (flujo SDD)

> Claude Code lee este archivo al empezar cada sesión. Se aplica al **Trabajo Final**
> (`Programacion-Final/api/`). Los TPs anteriores (`nestjs-tp/` y demás) están cerrados: no se
> tocan (solo se leen o se copia configuración de ellos).

## Antes de hacer cualquier cosa

1. Leé el archivo de tarea `.claude/tareas/trabajo-final.md` **entero**: ahí está el estado de la
   última sesión y qué sigue.
2. Leé `Programacion-Final/api/MEMORY.md` (decisiones y lecciones) y
   `Programacion-Final/api/docs/constitution.md` (las reglas que no se negocian).
3. **La consigna del docente manda**: `Programacion-Final/README.md`, `DOMINIO.md`, `RUBRICA.md`
   y `ENTREGA.md`. Toda spec, plan y validación se basa en ella y la cita. Ante una duda de
   alcance, primero se relee la consigna; si sigue sin estar claro, se pregunta. **Esos 4 archivos
   no se modifican ni se borran.**

## Idioma y forma de explicar

- Respondé en español.
- **Explicá las decisiones importantes en simple**: el usuario está aprendiendo y quiere entender
  el porqué, no solo recibir código.
- Si cometiste un error o una suposición resultó falsa, decilo claramente y registrá la
  corrección (ver "Correcciones"). No lo escondas.

## Tamaño de la tarea: decidilo primero

- **Chica** (un archivo, cambio obvio, pregunta puntual): hacela directo, sin ceremonia.
- **Mediana o grande**: seguí el flujo SDD de abajo, con su archivo de tarea.
- Si no sabés en qué tamaño cae, preguntá.

## El flujo SDD: la spec manda

```
spec ─PARA─ → clarify ─PARA─ → plan ─PARA─ → tasks ─PARA─
     → implement T1 ─PARA─ … Tn ─PARA─ → validate → PR → merge
```

- Cada fase deja un archivo en `Programacion-Final/api/specs/001-gimnasio/` y **para a esperar la
  aprobación explícita** del usuario. Nunca se pasa de fase sin un "sí, aprobado" (o equivalente
  claro). Una pregunta del usuario no es una aprobación.
- Los procedimientos de cada fase están en `.claude/skills/sdd/fases/`. Los comandos `/sdd-*`
  solo los invocan. Si el usuario pide lo mismo en lenguaje natural ("seguí con T3"), seguí **el
  mismo procedimiento**.
- **Rutas del kit**: lo que las fases llaman `docs/constitution.md`, `specs/` y `MEMORY.md` está
  dentro de `Programacion-Final/api/`. Las plantillas y el ejemplo (`docs/plantillas/`,
  `docs/ejemplo/`) están en `.claude/sdd-docs/`.
- **Una sola feature**: `001-gimnasio` (la consigna pide `specs/001-<dominio>/`). Las tareas se
  agrupan en 3 bloques (uno por día); al cerrar un bloque se puede seguir en una sesión nueva con
  `/clear` + `/sdd-siguiente` (pase en `.claude/tareas/siguiente.md`).
- La ronda 1 del clarify la hace el agente en la conversación. El revisor `sdd-reviewer` es
  opcional: solo si el usuario lo pide.
- Nada se implementa si no está en la spec aprobada. Un requisito nuevo o cambiado pasa primero
  por `/sdd-change` (la rúbrica descuenta −10 por requisito fuera de la spec).

## Reglas

- **No modifiques código que no leíste.**
- **Si algo es ambiguo y cambia lo que vas a hacer, preguntá**, con la opción recomendada
  primero. Si tiene una respuesta razonable por defecto, elegila y avisá.
- **Verificá de verdad**: corré los gates, la app o la base. Si no pudiste verificar algo, decilo.
- **Nada de cambios fuera de lo pedido.** Si ves otro problema, anotalo y avisá.
- **Nunca**: borrar o comentar un test para que la suite pase; marcar una tarea `[x]` con un gate
  en rojo; usar `any` o `@ts-ignore`; tocar `docs/constitution.md` sin acuerdo explícito;
  commitear `.env` u otros secretos; agregar una dependencia que el plan aprobado no incluya.

## Archivo de tarea (para retomar en otra sesión)

El estado va en `.claude/tareas/trabajo-final.md`: decisiones, progreso, commits y **qué sigue**.
Actualizalo al cerrar cada paso. Es local (no se commitea): lo duradero va a `MEMORY.md`.

## MEMORY.md (lo que el proyecto aprendió)

`Programacion-Final/api/MEMORY.md`. Al cerrar cada fase y cada tarea agregá una entrada corta:
fecha, `001-Tn`, qué se hizo, **decisiones con su porqué**, trampas y los números de los gates.
La consigna exige que declare **el uso de IA** (qué se usó y para qué): mantené esa sección al día.

## Correcciones y hallazgos

- Si una suposición del plan o de la spec resulta falsa, corregí el documento con una nota
  **"Corrección en Tn: …"** (qué se creía, qué se comprobó). No se borra nada en silencio.
- Si la validación encuentra algo que no cumple la spec, **no lo arregles por tu cuenta**:
  proponé una tarea nueva (`Tn+1`) con su test en rojo y esperá la aprobación.

## Commits, ramas y push

**Commits automáticos por fase: ACTIVADOS** (autorizado por el usuario el 11/12/2026). Dentro
del flujo SDD podés commitear sin pedir permiso cada vez, en estos momentos:

- `000: configuración del flujo SDD (Final)` — al aprobar este archivo.
- `001: spec aprobada y clarify` — tras la ronda 2 aprobada.
- `001: plan y tareas aprobados` — tras aprobar `tasks.md`.
- `001-Tn: <descripción>` — al cerrar cada tarea con los gates en verde, `[x]` y `MEMORY.md`.
- `001: validate — VEREDICTO: …` — al cerrar la validación.

Cómo:
- Siempre `git -C "C:\Users\user\OneDrive\Documentos\2026\REPOSITORIOS\Alexis-Napoli-Programacion" …`
  con la ruta literal: `C:\Users\user` es OTRO repo git.
- Mensaje en un archivo del scratchpad y `git commit -F <archivo>` (acentos y comillas).
- Agregá solo los archivos de la tarea (`git add <rutas>`), nunca `git add -A` a ciegas.
- Nunca `.env` ni nada de `.claude/`.
- **Commits normales, sin marcas de agua**: nada de `Co-Authored-By`, "Generated with Claude
  Code" ni ninguna otra atribución, ni en commits ni en PRs (lo pidió el usuario; pisa la regla de
  los TPs en `.claude/CLAUDE.md`). El uso de IA se declara en `MEMORY.md`.

**Push: NO está autorizado de forma permanente.** Pedí OK cada vez (o una autorización explícita
para una rama y un período, que se anota en el archivo de tarea).

**Rama**: `final-gimnasio`, que entra a `main` por pull request. `main` está protegida por el
ruleset `main protegida` (creado el 13/12: PR obligatorio, sin bypass, checks requeridos `gates` y
`final-gates`); el PR lo mergea el usuario. Después del merge, verificá la corrida de CI en
`main`.

## Proyecto

**API Gimnasio** — Trabajo Final individual de Programación (NestJS). Dominio fijo en
`Programacion-Final/DOMINIO.md`. **Cierre: lunes 14/12/2026, 13:00, sin prórroga.** Entrega en
Classroom: link del repo + hash corto del último commit + una línea con el dominio.

- **Stack** (obligatorio por la consigna): NestJS 12 + TypeScript estricto + pnpm 12 + TypeORM +
  PostgreSQL + class-validator/class-transformer + JWT + bcrypt + Swagger + Vitest + supertest +
  GitHub Actions. Configuración de base copiada de `nestjs-tp/` (ESM, oxlint, vitest).
- **Dónde vive**: `Programacion-Final/api/`. Arquitectura de la consigna (README §4):
  `controller` (solo HTTP) → `service` (reglas) → `repository` (datos), DTOs de entrada y salida.
- **Base local**: PostgreSQL 18.4, servicio de Windows `postgresql-x64-18` (arranque automático,
  puerto 5432). La contraseña la escribe el usuario en `Programacion-Final/api/.env`: **no se lee
  ni se adivina**.

## Comandos y gates

Todo desde `Programacion-Final/api/`. Los 4 primeros son **eliminatorios** (consigna §6):

| Gate | Comando |
|---|---|
| Lint | `pnpm lint` |
| Build | `pnpm build` |
| Tests unitarios | `pnpm test` |
| Tests e2e | `pnpm test:e2e` (necesita PostgreSQL) |

- CI: `.github/workflows/ci.yml` (en la raíz) tiene el job `gates` de `nestjs-tp/` y el job
  `final-gates` del Final (`working-directory: Programacion-Final/api`, servicio `postgres:18`).
  Los dos son checks requeridos de `main` (ruleset `main protegida`).
- Correr un solo archivo e2e: `pnpm exec vitest run --config ./vitest.config.e2e.ts test/<archivo>`
  (`pnpm test:e2e -- <archivo>` corre toda la suite).

## Trampas conocidas

- **El repo está en OneDrive**: `pnpm install` puede fallar con `ERR_PNPM_LOCKFILE_WRITE_FILE`;
  reintentar suele alcanzar.
- **El sandbox de Bash no puede escribir en el repo**: para crear, copiar o mover archivos, usar
  PowerShell o las herramientas Write/Edit.
- **No usar Get-Content/Set-Content para modificar archivos** (rompe los acentos): usar Edit.
- **`better-sqlite3` tiene una sola conexión** (lección del TP-4): por eso el Final usa
  PostgreSQL, donde las transacciones concurrentes sí se aíslan.
