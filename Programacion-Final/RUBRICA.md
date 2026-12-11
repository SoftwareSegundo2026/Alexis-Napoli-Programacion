# Rúbrica — Trabajo Final (NestJS)

**Total: 100 puntos** + hasta **10 de bonus**. Se evalúan los artefactos en disco y los gates ejecutados.

| # | Ítem | Peso | Qué se verifica |
|---|---|---:|---|
| 1 | **Spec, plan y tareas** | 15 | HU completas, requisitos comprobables, casos límite, mapeo RF ↔ tareas, "Hecho cuando:" verificable |
| 2 | **Modelo, CRUD y arquitectura** | 25 | 4+ entidades, 1-N y N-N, migraciones, seed, DTOs, capas controller→service→repository, TS estricto |
| 3 | **Auth, roles y seguridad** | 15 | Registro/login, JWT, hash, guards, 2 roles, sin datos sensibles en respuestas, `.env` fuera del repo |
| 4 | **Búsqueda, paginación y reglas** | 10 | Filtros combinados, metadatos, ordenamiento, 2 reglas de negocio testeadas |
| 5 | **Transaccionalidad** | 10 | Operación atómica, rollback ante fallo, casos de concurrencia del dominio |
| 6 | **Tests y gates** | 15 | ≥ 1 unitario y ≥ 1 e2e por RF, mínimo 6 tests, `lint/build/test/test:e2e` en verde |
| 7 | **CI** | 10 | Workflow que corre los 4 gates en push/PR y bloquea el merge si falla |
| **Bonus** | **Docker + CD + observabilidad** | **+10** | Imagen multi-stage, compose con DB, `/health`, logs estructurados, deploy o pipeline de CD |

## Gates (condición necesaria, no puntaje)

```bash
pnpm lint
pnpm build
pnpm test
pnpm test:e2e
```

Ninguna entrega se corrige si alguno falla.

## Penalizaciones

| Situación | Penalización |
|---|---|
| Test borrado o comentado para que pase | −15 y se anula el ítem 6 |
| `.env` o secretos commiteados | Ítem 6 = 0 |
| `any` / `@ts-ignore` sin justificación | −3 por ocurrencia |
| Fase SDD salteada | −10 por fase |
| Código fuera de la spec sin justificar | −10 por requisito |
| `MEMORY.md` sin actualizar | −5 |

## Defensa oral (condicional)

No otorga puntos. Se convoca solo si la entrega no cumple los estándares, los artefactos no coinciden con el código o hay indicios de copia/IA no comprendida. Puede reducir hasta el 50% del ítem correspondiente o anular la entrega.
