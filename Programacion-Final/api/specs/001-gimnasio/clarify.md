# Clarify 001 — Informe QA de la spec (rol revisor)

> Solo detecciones, sin soluciones. Revisión contra `spec.md` (aprobada el 11/12/2026),
> `docs/constitution.md` y la consigna del docente (`Programacion-Final/README.md`, `DOMINIO.md`,
> `RUBRICA.md`, `ENTREGA.md`). No hay specs anteriores ni código previo.

## Ronda 1 — 11/12/2026

### 0. Consigna → spec

| Exigencia de la consigna | ¿Está en la spec? |
|---|---|
| 4+ entidades, 1-N y N-N (DOMINIO §1–2) | RF-1, RF-14 a RF-37 (Socio, Plan, Cuota, Instructor, Clase, Inscripcion + usuario) |
| Migraciones y seed reproducible (README §3.1) | RNF-7, RF-51 (ver T2) |
| CRUD con DTOs y códigos 200/201/204/400/401/403/404/409 | RF-14 a RF-36, RF-53 |
| Registro, login, JWT, hash, 2 roles, guards | RF-1 a RF-9, RNF-3 |
| Búsqueda + filtros + paginación con `total/page/limit` | RF-10 a RF-13, RF-25, RF-26, RF-33, RF-48 |
| Ordenamiento (RUBRICA ítem 4) | RF-12 (solo socios) |
| Operación transaccional, 5 pasos (DOMINIO §3) | RF-37 a RF-44, RNF-1 |
| Cancelar inscripción libera cupo | RF-45, RF-46 |
| Reglas 1, 2 y 3 (DOMINIO §4) | RF-40, RF-42, RF-41 |
| Casos límite obligatorios (DOMINIO §5) | casos 1, 2, 6, 8, 9, 10 |
| 10 endpoints mínimos (DOMINIO §6) | RF-10, RF-14, RF-16, RF-18, RF-25, RF-28, RF-35, RF-37, RF-45, RF-48 |
| Seed mínimo (DOMINIO §7) | RF-51 |
| Escrituras solo ADMIN; CLIENTE ve sus inscripciones (DOMINIO §8) | RF-8, RF-49, RF-50 |
| Documentar cupo disponible = cupo − inscriptos activos (DOMINIO §8) | RF-25 (ver A1) |
| Concurrencia (RUBRICA ítem 5) | RNF-2, casos 12 y 13 (ver C3, C4) |
| Sin datos sensibles en respuestas, `.env` fuera del repo | RF-6, RNF-3 |
| Swagger, README, `.env.example`, colección `.http` | RF-52, criterios de finalización |
| CI con los 4 gates que bloquea el merge | RNF-6 (ver T4) |
| ≥ 1 unit y ≥ 1 e2e por RF, mínimo 6 | RNF-5 |
| `spec/plan/tasks` + `MEMORY.md` con uso de IA | criterios de finalización |

### 1. Ambigüedades

- **A1.** DOMINIO §6 describe `GET /api/clases` como "listado de clases **con cupo disponible**".
  Se puede leer como "cada clase muestra su cupo disponible" (lo que hace RF-25) o como "solo
  las clases que todavía tienen lugar". La spec elige la primera y agrega `conCupo=true`, pero no
  deja escrito por qué ni cuál es el comportamiento por defecto.
- **A2.** RF-43 fija el orden `400 → 404 → 403 → 409`, pero no dice dónde quedan el `401` y el
  `403` por rol (RF-7, RF-8). Un `CLIENTE` que manda un cuerpo inválido a `POST /api/inscripciones`,
  ¿recibe `400` o `403`? En RF-43 hay además dos `403` con motivos distintos que solo se
  distinguen por el mensaje, y el mensaje no está definido.
- **A3.** La cobertura de una cuota va de `periodo` a `periodo + duracionDias − 1` (RF-31), pero
  RF-40 ("cubra el día de hoy") y RF-34 ("fecha de fin anterior a hoy") no dicen explícitamente
  que los dos extremos están incluidos. Para un plan Diario (inicio = fin) esto decide si sirve o
  no.
- **A4.** El usuario `CLIENTE` se vincula al socio por email (RF-1). Si después el `ADMIN` cambia
  el email del socio (RF-16), no se dice con qué email inicia sesión ese usuario ni si el email del
  usuario cambia.

### 2. Contradicciones

- **K1.** RF-8 restringe al `ADMIN` "los **listados** de socios y cuotas", pero `GET
  /api/socios/:id` (RF-15) no es un listado, y la spec no dice quién puede consultarlo. Tampoco
  existen `GET /api/cuotas/:id` ni `GET /api/inscripciones/:id`, aunque pagar y cancelar se hacen
  por id y el `ADMIN` necesita ver el estado de una cuota o inscripción puntual.
- **K2.** La cobertura de una cuota se calcula con el `duracionDias` del plan (RF-31), y el plan se
  puede editar (RF-20). Si un plan cambia de 7 a 30 días, las cuotas ya creadas cambiarían su
  cobertura retroactivamente: un socio que no estaba al día pasaría a estarlo, y aparecerían
  superposiciones (RF-32) que al crearse no existían. Con el `monto` pasa lo mismo si no queda
  copiado en la cuota (RF-31 dice "igual al precio", pero no aclara si después sigue al plan).
- **K3.** RF-18 conserva el historial de inscripciones de un socio dado de baja, pero RF-30 permite
  **borrar** una clase que solo tiene inscripciones `CANCELADA`, y con eso se perdería (o quedaría
  colgado) ese mismo historial.

### 3. Casos límite no cubiertos

- **C1.** No hay reglas de validación para los campos de texto y números: `nombre` vacío o de
  2000 caracteres, `email` con formato inválido, `especialidad` vacía, `password` muy larga,
  `precioMensual` con más de 2 decimales o enorme, `cupo` enorme.
- **C2.** No se dice qué pasa con el usuario `CLIENTE` de un socio dado de baja: si puede iniciar
  sesión, si su token vigente sigue funcionando y qué devuelve `GET /api/inscripciones`.
- **C3.** Concurrencia fuera de la inscripción: dos cancelaciones simultáneas de la misma
  inscripción (¿las dos `200`? ¿el cupo sube 2?), y una baja de socio simultánea a una inscripción
  del mismo socio.
- **C4.** `PUT /api/clases/:id` que baja el cupo (RF-29) en el mismo momento en que se inscribe a
  alguien: los dos chequeos pueden pasar por separado y terminar con más inscriptos que cupo.
- **C5.** Alta de cuota (RF-31): no se dice si se puede crear para un socio `MOROSO` o
  `SUSPENDIDO`, qué pasa con una fecha inexistente (`2026-02-30`) o con otro formato, ni si se
  admiten períodos pasados o muy lejanos.
- **C6.** RF-18 lista lo que responde `404` para un socio dado de baja, pero no incluye pagar una
  cuota suya (RF-35) ni filtrar cuotas o inscripciones por su `socioId` (RF-33, RF-48).
- **C7.** Mayúsculas en el email: `Ana@Gym.com` y `ana@gym.com`, ¿son el mismo socio para la
  unicidad (RF-17), el registro (RF-1) y el login (RF-4)?
- **C8.** Dos registros simultáneos con el email del mismo socio: RF-3 cubre el segundo pedido
  cuando el primero ya terminó, pero no cuando llegan a la vez.

### 4. Reglas no comprobables

- **T1.** RF-34, RF-40 y RF-51 dependen de "hoy". Sin una forma de fijar la fecha de referencia en
  los tests, un test que pasa hoy puede fallar mañana (o a las 21:00, por el cambio de día en
  UTC).
- **T2.** RF-51 pide que correr el seed dos veces deje "exactamente el mismo contenido", pero las
  cuotas dependen de la fecha de la carga y los ids pueden cambiar. Tampoco se dice qué pasa con
  los datos que ya había en la base (¿se borran?), algo importante si se corre por error.
- **T3.** RF-44 exige que un "error inesperado a mitad de la operación" no deje cambios, pero ese
  error no se puede provocar desde afuera con un pedido HTTP: falta decir cómo se verifica.
- **T4.** RNF-6 ("si falla, el PR no se puede mergear") depende de una regla de la rama `main` que
  se configura a mano en GitHub: un test del proyecto no lo puede comprobar.
- **T5.** RF-52 ("documentación de todas las rutas de esta spec") no tiene un criterio
  comprobable: no dice cómo se verifica que no falte ninguna ruta.

### 5. RF sin criterio de aceptación

- **R1.** Los filtros de RF-26 (clases), RF-33 (cuotas) y RF-48 (inscripciones) no tienen casos
  límite: valor inválido (`diaSemana=FERIADO`, `instructorId=abc`, `estado=PAGADA`), filtro sin
  resultados, o un id de filtro que no existe (¿`200` vacío o `404`?).

**VEREDICTO: CAMBIOS NECESARIOS** (A1, A2, A3, A4, K1, K2, K3, C1, C2, C3, C4, C5, C6, C7, C8, T1,
T2, T3, T4, T5, R1)

<!-- Resoluciones propuestas en el chat y aprobadas tal cual por el usuario el 11/12/2026. -->

## Ronda 2 — 11/12/2026

Revisión de la spec corregida (resoluciones aprobadas por el usuario).

| Detección | Dónde quedó resuelta | Estado |
|---|---|---|
| A1 | RF-26, sección "Adaptaciones" | Resuelta |
| A2 | RF-8 (sesión y rol antes que datos), RF-39 y RF-40 (mensajes fijos), RF-43, casos 47–48 | Resuelta |
| A3 | RF-31, RF-40 (extremos incluidos), caso 31 | Resuelta |
| A4 | RF-4 (login con el email actual del socio), caso 32 | Resuelta |
| K1 | RF-8, RF-54 (`GET /cuotas/:id`), RF-55 (`GET /inscripciones/:id`), caso 46 | Resuelta |
| K2 | RF-31 (monto y fin fijos al crear), caso 33 | Resuelta |
| K3 | RF-30 (cualquier inscripción → 409), caso 28 | Resuelta |
| C1 | RF-56 (reglas de cada campo), caso 34 | Resuelta |
| C2 | RF-18, RF-58, caso 35 | Resuelta |
| C3 | RNF-2, casos 36–37 | Resuelta |
| C4 | RNF-2, caso 38 | Resuelta |
| C5 | RF-32, casos 39–40 | Resuelta |
| C6 | RF-18, RF-59, caso 40 | Resuelta |
| C7 | RF-57, caso 41 | Resuelta |
| C8 | RNF-2, caso 42 | Resuelta |
| T1 | RNF-8 (reloj único que los tests fijan) | Resuelta |
| T2 | RF-51 (borra y recarga, ids desde 1), caso 43 | Resuelta |
| T3 | RNF-1 (falla provocada en un test contra la base real) | Resuelta |
| T4 | RNF-6 (corrida verde + PR de prueba en rojo; regla de `main` del usuario) | Resuelta |
| T5 | RF-52, tabla "Rutas", caso 49 | Resuelta |
| R1 | RF-59, casos 44–45 | Resuelta |

Verificaciones de la ronda 2:

- **Una contradicción nueva, corregida:** RF-59 (filtro por un id inexistente → `200` vacío) chocaba
  con RF-50 (`CLIENTE` con un `socioId` ajeno → `403`). Se agregó a RF-59 que para un `CLIENTE` manda
  RF-50, con el **caso 52**.
- **Cada RF tiene caso o método de verificación.** Se recorrieron por script las 59 RF contra el
  texto: no hay referencias a RF inexistentes, y las que no se nombran por número (RF-2, 11, 41,
  46, 49) están en los rangos de sus historias y en los casos 19, 16, 6, 8 y 24. Dos RF sin caso
  propio recibieron uno: **RF-12** (ordenamiento, que pide la rúbrica) → **caso 50**, y **RF-25**
  (cálculo del cupo disponible, que pide DOMINIO §8) → **caso 51**. Además, RNF-5 exige un e2e por RF.
- **Consigna:** todas las exigencias de la tabla de la ronda 1 siguen cubiertas. La tabla "Rutas"
  incluye los 10 endpoints mínimos de DOMINIO §6.
- **Números contados con un comando:** 59 RF, 8 RNF, 52 casos límite, 31 rutas.
- **Sin dudas abiertas.**

**VEREDICTO: APROBADA**
