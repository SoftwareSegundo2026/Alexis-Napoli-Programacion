# Constitución — Trabajo Final (API Gimnasio)

Principios innegociables del proyecto. **Toda spec, plan y tarea debe cumplirlos.**
Se basan en la consigna (`../README.md`, `../DOMINIO.md`, `../RUBRICA.md`) y en la constitución
de los TPs de la materia.

1. **La spec manda.** Nada se implementa si no está en la spec aprobada
   (`specs/001-gimnasio/spec.md`). Un requisito nuevo o cambiado pasa primero por la spec
   (`/sdd-change`) y después por el código.

2. **Los tests son la puerta.** Ninguna tarea se da por hecha con un gate en rojo. Prohibido
   borrar, comentar o saltear un test para que la suite pase. Los tests se escriben primero y se
   los ve fallar por el motivo correcto.

3. **Arquitectura por capas.** El `controller` solo traduce HTTP; la lógica de negocio vive en el
   `service`; el acceso a datos, en el `repository`. Nunca SQL ni reglas de negocio en el
   controller. Toda entrada y salida pasa por DTOs.

4. **TypeScript estricto.** Sin `any`, sin `@ts-ignore`, sin casts forzados para "que compile".
   Si el tipo no cierra, se corrige el modelo. Toda excepción necesaria se justifica por escrito
   en el código y en `MEMORY.md`.

5. **La seguridad no se negocia.** Secretos solo en `.env` (nunca en el repo; existe
   `.env.example` sin secretos reales); las contraseñas se guardan hasheadas y jamás viajan en una
   respuesta; todo endpoint de escritura exige rol `ADMIN`.

6. **El dominio es el de `DOMINIO.md`.** Las entidades, campos, estados y rutas se llaman como
   allí (en español). El resto de los identificadores del código, en inglés. Documentación,
   comentarios y mensajes al usuario, en español.

7. **La consigna del profesor no se toca.** Los archivos de `Programacion-Final/` fuera de `api/`
   no se modifican ni se borran.

---

## Gates de verificación

Se corren dentro de `Programacion-Final/api/`. Son eliminatorios (consigna §6).

| Gate | Comando | Cuándo |
|---|---|---|
| Lint | `pnpm lint` | Cada tarea |
| Build | `pnpm build` | Cada tarea |
| Unit | `pnpm test` | Cada tarea (tests primero) |
| e2e | `pnpm test:e2e` | Cada tarea que toque un endpoint, y al cerrar |

Los e2e usan una base PostgreSQL real (local: servicio de Windows; CI: servicio del workflow).

## Commits

Un commit por tarea (`001-Tn: …`), más `001: spec aprobada y clarify`, `001: plan y tareas
aprobados` y `001: validate — VEREDICTO: …`. Nunca se commitea `.env`.
