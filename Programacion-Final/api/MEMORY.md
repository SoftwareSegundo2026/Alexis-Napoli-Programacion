# MEMORY.md — lo que este proyecto aprendió

> Se actualiza **al cerrar cada fase y cada tarea** (lo exige el flujo SDD). Es el historial que
> lee una sesión nueva y el docente: qué se hizo, **qué se decidió y por qué**, y qué trampas no
> hay que repetir. Entradas cortas, en orden cronológico.

## Estado de las features

- 000 configuración: hecha.
- 001-gimnasio: **en curso** (spec y clarify aprobados; sigue el plan). Rama `final-gimnasio`.

## Uso de IA (declaración exigida por la consigna, README §9)

- **Herramienta:** Claude Code (asistente de IA de Anthropic), usado desde VS Code.
- **Para qué:** redactar los borradores de la spec, el clarify, el plan y las tareas a partir de
  la consigna y de mis respuestas en la entrevista; revisar la spec como QA; escribir el código y
  los tests de cada tarea; correr los gates y explicarme cada decisión.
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
