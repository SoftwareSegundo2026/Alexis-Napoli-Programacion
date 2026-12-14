# Devolución — Trabajo Final de Programación (NestJS)

**Alumno:** Alexis Napoli  
**Dominio:** Gimnasio  
**Repositorio:** `SoftwareSegundo2026/Alexis-Napoli-Programacion`  
**Fecha:** 14/12/2026  
**Estado:** Aprobado

## Nota final

# 10,0 / 10

**Base:** 100/100 · **Bonus:** 0 · **Total:** 100/110

> Entrega en término (13/12 18:00). Sin descuentos. Trabajo de referencia, con el SDD más completo del curso.

## Desglose de la rúbrica

| Ítem | Puntaje | Observación |
|---|---:|---|
| 1. Spec, plan y tareas (15) | 15/15 | 11 HU, 59 RF en EARS, 53+ casos límite, decisiones, adaptaciones justificadas, `clarify.md`, `validate.md`, plan de 234 líneas y 11 tareas con “Hecho cuando”. |
| 2. Modelo, CRUD y arquitectura (25) | 25/25 | 7 entidades, N-N `Clase–Socio` mediante `Inscripcion`, migración con índices únicos parciales, seed, 7 repositories y DTOs. |
| 3. Auth, roles y seguridad (15) | 15/15 | Registro vinculado a socio, login, JWT, bcryptjs, roles `ADMIN`/`CLIENTE`, guards globales. |
| 4. Búsqueda, paginación y reglas (10) | 10/10 | Filtros combinados, orden, paginación con metadatos; cupo disponible, cuota al día y duplicados. |
| 5. Transaccionalidad (10) | 10/10 | Inscripción atómica con `FOR UPDATE`, cancelación y baja de socio; pruebas de concurrencia y mutación del lock. |
| 6. Tests y gates (15) | 15/15 | 271 unitarios y 259 e2e; `lint`, `build`, `test` y `test:e2e` en verde. |
| 7. CI (10) | 10/10 | Job final contra PostgreSQL 18 con los 4 gates; última corrida en verde. |
| Bonus Docker + CD + observabilidad (+10) | 0 | No implementado para el final. El workflow Docker del repo corresponde al TP anterior de `nestjs-tp` y no se computó. |

## Fortalezas

- Aplicación de SDD ejemplar: `constitution`, `clarify`, `validate`, EARS, tareas con “Hecho cuando” y un commit por tarea.
- Pruebas de concurrencia y atomicidad, incluida la verificación por mutación del lock.
- Spec muy completa, con decisiones y adaptaciones justificadas.
- Suite de tests muy amplia.

## Observaciones y oportunidades de mejora

- No hubo descuentos.
- Como oportunidad: incorporar el bonus de Docker/CD/observabilidad al proyecto final (hoy solo existe para el TP anterior).
- El repositorio quedó con la protección de `main` desactivada por una decisión de la cátedra para publicar la consigna; conviene restaurarla si se sigue usando.

## Aplicación de SDD

**Nivel: Completo.** Único alumno con el flujo completo del arnés: `docs/constitution.md`, `spec` en EARS, `clarify.md`, `plan`, `tasks` con “Hecho cuando”, `validate.md` con veredicto aprobado y commits `001-T1…T11` (1:1).

## Verificación

- Gates: `pnpm lint`, `pnpm build`, `pnpm test` (271), `pnpm test:e2e` (259): **OK**.
- CI: en verde.
- Entrega: en término (13/12 18:00).
