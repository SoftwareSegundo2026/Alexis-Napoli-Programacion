# Checklist de entrega

## Antes de cerrar

- [ ] El dominio implementado coincide con `DOMINIO.md`.
- [ ] El proyecto compila y arranca localmente.
- [ ] Las migraciones corren desde cero y el `seed` carga datos.
- [ ] `pnpm lint` pasa.
- [ ] `pnpm build` pasa.
- [ ] `pnpm test` pasa.
- [ ] `pnpm test:e2e` pasa.
- [ ] El workflow de CI está en verde en GitHub.
- [ ] `README.md` documenta DER, endpoints, variables y pasos para correr.
- [ ] `.env.example` existe y no tiene secretos reales.
- [ ] `specs/001-<dominio>/spec.md`, `plan.md`, `tasks.md` están completos.
- [ ] `MEMORY.md` está actualizado y declara el uso de IA.
- [ ] Hay un commit por tarea (no un solo commit gigante).
- [ ] La colección `.http` o Postman cubre los flujos principales.

## Comandos de verificación

```bash
pnpm install
pnpm lint
pnpm build
pnpm test
pnpm test:e2e
pnpm start:dev
```

## Qué pegar en Classroom

1. Link del repositorio: `https://github.com/SoftwareSegundo2026/<tu-repo>`
2. Hash del último commit: `git rev-parse --short HEAD`
3. Una línea con el dominio asignado.

## Recordatorio

**Cierre: lunes 14/12/2026, 13:00 hs.** No se aceptan entregas posteriores.
