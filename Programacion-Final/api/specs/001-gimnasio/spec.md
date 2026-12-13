# Spec 001 — API del Gimnasio

Estado: **aprobada** (11/12/2026, Alexis Napoli; correcciones del clarify aprobadas el 11/12/2026) · Se apoya en: consigna `Programacion-Final/README.md` y `DOMINIO.md`

## Contexto y objetivo

El gimnasio necesita una API para administrar socios, planes, cuotas, instructores y clases, y
sobre todo para **inscribir socios a clases** sin errores: hoy nada impide anotar a alguien que
no pagó, pasarse del cupo de una clase o anotar dos veces a la misma persona. La inscripción es
una operación de "todo o nada": si cualquier verificación falla, no queda nada a medias (ni
inscripción creada ni cupo descontado).

Los planes se pagan por día, por semana o por mes (el plan de más duración sale más barato por
día). Cada cuota cubre un período que empieza en su fecha de inicio y dura lo que dura su plan.
Para inscribirse, el socio tiene que tener una cuota **paga** que cubra el día de hoy.

## Usuarios

| Rol | Qué hace |
|---|---|
| `ADMIN` (personal del gimnasio) | Da de alta y edita socios, planes, instructores y clases; crea cuotas y registra pagos; inscribe socios y cancela inscripciones; consulta todo. |
| `CLIENTE` (socio con usuario) | Se registra con el email con el que el gimnasio lo dio de alta; consulta planes, instructores y clases, y **sus propias** inscripciones. |
| Visitante (sin sesión) | Solo puede registrarse e iniciar sesión. |

## Historias de usuario

- **HU-1.** Como socio, quiero registrarme con mi email del gimnasio e iniciar sesión, para
  consultar mis inscripciones. *Aceptación:* el registro con un email de socio devuelve mi
  usuario sin contraseña y el login devuelve un token (RF-1 a RF-6).
- **HU-2.** Como ADMIN, quiero que cada operación verifique quién la pide, para que un cliente no
  pueda modificar datos. *Aceptación:* sin token → 401, con rol insuficiente → 403 (RF-7 a RF-9).
- **HU-3.** Como ADMIN, quiero buscar socios por nombre o email, filtrar por estado, ordenar y
  paginar, para encontrar a alguien rápido entre muchos. *Aceptación:* la respuesta trae los datos
  de la página y `total`, `page`, `limit` (RF-10 a RF-13).
- **HU-4.** Como ADMIN, quiero dar de alta, editar y dar de baja socios, conservando su historial,
  para mantener el padrón al día. *Aceptación:* alta 201, edición 200, baja 204 y el socio dado
  de baja deja de existir para la API (RF-14 a RF-18).
- **HU-5.** Como ADMIN, quiero administrar planes e instructores, para ofrecer los abonos y las
  clases del gimnasio. *Aceptación:* CRUD completo con 409 ante duplicados o datos en uso
  (RF-19 a RF-24).
- **HU-6.** Como ADMIN o CLIENTE, quiero ver las clases con su cupo disponible, para saber dónde
  queda lugar. *Aceptación:* cada clase informa `cupoDisponible` = cupo − inscripciones activas
  (RF-25 a RF-30).
- **HU-7.** Como ADMIN, quiero crear las cuotas de los socios y registrar sus pagos, para saber
  quién está al día. *Aceptación:* la cuota nace pendiente con el monto del plan y el pago la deja
  paga (RF-31 a RF-36).
- **HU-8.** Como ADMIN, quiero inscribir un socio a una clase solo si está activo, al día, hay
  cupo y no estaba ya inscripto, para no tener sobrecupo ni deudores en clase. *Aceptación:* 201
  si todo se cumple; si no, el código del caso y ningún cambio en los datos (RF-37 a RF-44).
- **HU-9.** Como ADMIN, quiero cancelar inscripciones, para liberar el lugar. *Aceptación:* la
  inscripción queda cancelada y el cupo vuelve a estar disponible (RF-45 a RF-47).
- **HU-10.** Como ADMIN o CLIENTE, quiero listar inscripciones filtrando por clase y socio, para
  ver quién va a cada clase (ADMIN) o a qué clases voy yo (CLIENTE) (RF-48 a RF-50).
- **HU-11.** Como docente o desarrollador, quiero cargar datos de ejemplo reproducibles y ver la
  documentación de la API, para probarla sin preparar nada a mano (RF-51 a RF-53).

## Requisitos funcionales (en EARS)

Todas las rutas empiezan con `/api`. Los errores responden con un cuerpo JSON que incluye
`statusCode` y `message` (texto en español que explica el motivo).

**Registro e inicio de sesión**

- **RF-1:** CUANDO se envía `POST /api/auth/register` con `email` y `password` (mínimo 8
  caracteres) y el email pertenece a un socio existente que todavía no tiene usuario, EL SISTEMA
  crea un usuario con rol `CLIENTE` vinculado a ese socio y responde `201` con `id`, `email`,
  `rol` y `socioId`.
- **RF-2:** SI el email del registro no pertenece a ningún socio existente, ENTONCES EL SISTEMA
  responde `404`.
- **RF-3:** SI el socio de ese email ya tiene un usuario, ENTONCES EL SISTEMA responde `409`.
- **RF-4:** CUANDO se envía `POST /api/auth/login` con email y contraseña correctos, EL SISTEMA
  responde `200` con un token de acceso (`accessToken`). El email con el que inicia sesión un
  `CLIENTE` es siempre el email **actual** de su socio: si el `ADMIN` lo cambia (RF-16), el login
  pasa a usar el nuevo y el viejo responde `401`.
- **RF-5:** SI el email no existe o la contraseña es incorrecta, ENTONCES EL SISTEMA responde
  `401` con el mismo mensaje en ambos casos (no revela cuál de los dos falló).
- **RF-6:** EL SISTEMA DEBE guardar las contraseñas hasheadas y NUNCA incluir la contraseña ni su
  hash en ninguna respuesta.

**Autorización**

- **RF-7:** SI una ruta protegida se pide sin token, con un token inválido o vencido, ENTONCES EL
  SISTEMA responde `401`.
- **RF-8:** SI un usuario `CLIENTE` pide una operación reservada a `ADMIN` (toda escritura, y
  toda consulta de socios y de cuotas: listados y por id), ENTONCES EL SISTEMA responde `403`.
  EL SISTEMA DEBE verificar la sesión (`401`) y el rol (`403`) **antes** de validar los datos del
  pedido (`400`): un `CLIENTE` que manda un cuerpo inválido a una ruta de `ADMIN` recibe `403`.
- **RF-9:** EL SISTEMA DEBE permitir a cualquier usuario autenticado (`ADMIN` o `CLIENTE`) consultar
  planes, instructores y clases.

**Socios: listado, búsqueda y paginación**

- **RF-10:** CUANDO se pide `GET /api/socios`, EL SISTEMA responde `200` con
  `{ data, total, page, limit }`, donde `data` son los socios de la página pedida y `total` la
  cantidad de socios que cumplen los filtros (sin contar la paginación).
- **RF-11:** CUANDO se envía `buscar`, EL SISTEMA devuelve solo los socios cuyo nombre o email
  contienen ese texto, sin distinguir mayúsculas de minúsculas; CUANDO se envía `estado`
  (`ACTIVO`, `MOROSO`, `SUSPENDIDO`), solo los de ese estado. Los filtros se combinan entre sí.
- **RF-12:** CUANDO se envía `ordenarPor` (`nombre`, `email` o `id`) y `orden` (`asc` o `desc`),
  EL SISTEMA ordena el resultado así; si no se envían, ordena por `id` ascendente.
- **RF-13:** EL SISTEMA DEBE usar `page = 1` y `limit = 10` cuando no se envían; SI `page` o `limit`
  no son enteros ≥ 1, o `limit` supera 100, o `estado`/`ordenarPor`/`orden` tienen un valor no
  permitido, ENTONCES EL SISTEMA responde `400`. Una página posterior a la última responde `200`
  con `data` vacío y el `total` real.

**Socios: alta, consulta, edición y baja**

- **RF-14:** CUANDO se envía `POST /api/socios` con `nombre` y `email` válidos (y opcionalmente
  `estado`), EL SISTEMA crea el socio (estado `ACTIVO` si no se indica) y responde `201` con el
  socio creado.
- **RF-15:** CUANDO se pide `GET /api/socios/:id` de un socio existente, EL SISTEMA responde `200`
  con el socio.
- **RF-16:** CUANDO se envía `PUT /api/socios/:id` con `nombre`, `email` y `estado` válidos, EL
  SISTEMA reemplaza esos datos y responde `200` con el socio actualizado.
- **RF-17:** SI el email de un alta o edición ya pertenece a otro socio (incluso a uno dado de
  baja), ENTONCES EL SISTEMA responde `409`.
- **RF-18:** CUANDO se pide `DELETE /api/socios/:id`, EL SISTEMA da de baja al socio, cancela sus
  inscripciones activas (liberando esos cupos) en una sola operación atómica y responde `204`. A
  partir de ahí, el socio no aparece en los listados y toda operación sobre él (consultar, editar,
  dar de baja, inscribirlo, crearle cuotas, pagar una cuota suya, registrarse con su email)
  responde `404`. Sus cuotas e inscripciones anteriores se conservan y el `ADMIN` las sigue viendo
  al filtrar por su `socioId` (RF-59). Su usuario `CLIENTE`, si tenía, queda inhabilitado (RF-58).

**Planes e instructores**

- **RF-19:** CUANDO se pide `GET /api/planes` o `GET /api/planes/:id`, EL SISTEMA responde `200`
  con los planes (`id`, `nombre`, `precioMensual`, `duracionDias`) o el plan pedido.
- **RF-20:** CUANDO se envía `POST /api/planes` o `PUT /api/planes/:id` con `nombre`,
  `precioMensual` (número > 0, el precio del plan por toda su duración) y `duracionDias` (entero
  ≥ 1), EL SISTEMA responde `201` / `200` con el plan.
- **RF-21:** SI el nombre del plan ya existe en otro plan, ENTONCES EL SISTEMA responde `409`.
- **RF-22:** CUANDO se pide `DELETE /api/planes/:id` de un plan sin cuotas, EL SISTEMA lo borra y
  responde `204`; SI el plan tiene cuotas, ENTONCES EL SISTEMA responde `409` y no lo borra.
- **RF-23:** CUANDO se pide `GET /api/instructores` o `GET /api/instructores/:id`, y CUANDO se
  envía `POST` (`201`) o `PUT` (`200`) con `nombre` y `especialidad`, EL SISTEMA responde con el
  instructor.
- **RF-24:** CUANDO se pide `DELETE /api/instructores/:id` de un instructor sin clases, EL SISTEMA
  lo borra y responde `204`; SI tiene clases, ENTONCES EL SISTEMA responde `409` y no lo borra.

**Clases y cupo disponible**

- **RF-25:** CUANDO se pide `GET /api/clases`, EL SISTEMA responde `200` con `{ data, total, page,
  limit }` (mismas reglas de paginación que RF-13), y cada clase incluye `cupo`, `inscriptos`
  (inscripciones `ACTIVA`) y `cupoDisponible` = `cupo − inscriptos`, ordenadas por `id`.
- **RF-26:** CUANDO se envían `diaSemana`, `instructorId` o `conCupo=true`, EL SISTEMA devuelve
  solo las clases de ese día, de ese instructor o con `cupoDisponible > 0`, combinando los filtros.
  Sin `conCupo`, el listado incluye también las clases llenas (ver "Adaptaciones", A1).
- **RF-27:** CUANDO se pide `GET /api/clases/:id`, EL SISTEMA responde `200` con la clase y su
  cupo disponible.
- **RF-28:** CUANDO se envía `POST /api/clases` con `nombre`, `instructorId` existente,
  `diaSemana` (`LUNES` … `DOMINGO`), `hora` (`HH:MM`, 00:00–23:59) y `cupo` (entero ≥ 1), EL
  SISTEMA crea la clase y responde `201`; SI el instructor no existe, ENTONCES responde `404`.
- **RF-29:** CUANDO se envía `PUT /api/clases/:id` con los mismos datos, EL SISTEMA responde `200`;
  SI el nuevo `cupo` es menor que las inscripciones activas de la clase, ENTONCES EL SISTEMA
  responde `409` y no la modifica.
- **RF-30:** CUANDO se pide `DELETE /api/clases/:id` de una clase sin ninguna inscripción, EL
  SISTEMA la borra y responde `204`; SI tiene inscripciones (activas **o canceladas**), ENTONCES EL
  SISTEMA responde `409` y no la borra, para conservar el historial.

**Cuotas y pagos**

- **RF-31:** CUANDO se envía `POST /api/cuotas` con `socioId`, `planId` y `periodo` (fecha
  `AAAA-MM-DD` en que empieza a cubrir), EL SISTEMA crea la cuota en estado `PENDIENTE`, con
  `monto` igual al `precioMensual` del plan, y responde `201` con la cuota y su fecha de fin de
  cobertura (`periodo + duracionDias − 1`). La cobertura incluye **los dos extremos** (un plan
  Diario cubre solo el día `periodo`). El `monto` y la fecha de fin quedan **fijos** al crear la
  cuota: editar el plan después no cambia las cuotas existentes.
- **RF-32:** SI el socio o el plan no existen, ENTONCES EL SISTEMA responde `404`; SI el período
  de la nueva cuota se superpone con el de otra cuota del mismo socio, ENTONCES responde `409`.
  Se pueden crear cuotas a socios `MOROSO` o `SUSPENDIDO` (así regularizan su situación). SI
  `periodo` no es una fecha real en formato `AAAA-MM-DD` (por ejemplo `2026-02-30` o `11/12/2026`)
  o empieza más de 365 días después de hoy, ENTONCES EL SISTEMA responde `400`.
- **RF-33:** CUANDO se pide `GET /api/cuotas`, EL SISTEMA responde `200` paginado (RF-13) y filtra
  por `socioId` y `estado` si se envían.
- **RF-34:** MIENTRAS una cuota `PENDIENTE` tenga su período ya terminado (fecha de fin anterior a
  hoy), EL SISTEMA DEBE informarla con estado `VENCIDA`.
- **RF-35:** CUANDO se envía `POST /api/cuotas/:id/pago` de una cuota `PENDIENTE` o `VENCIDA`, EL
  SISTEMA la marca `PAGA` con `fechaPago` = momento del pago y responde `200` con la cuota.
- **RF-36:** SI la cuota ya está `PAGA`, ENTONCES EL SISTEMA responde `409` y no cambia la fecha
  de pago.

**Inscripción (operación transaccional)**

- **RF-37:** CUANDO se envía `POST /api/inscripciones` con `claseId` y `socioId` y se cumplen
  todas las condiciones de RF-38 a RF-42, EL SISTEMA crea la inscripción en estado `ACTIVA` con
  `fecha` = momento de la inscripción, descuenta un lugar del cupo disponible de la clase y
  responde `201` con la inscripción.
- **RF-38:** SI el socio o la clase no existen, ENTONCES EL SISTEMA responde `404`.
- **RF-39:** SI el socio no está `ACTIVO` (`MOROSO` o `SUSPENDIDO`), ENTONCES EL SISTEMA responde
  `403` con el mensaje `El socio no está activo`.
- **RF-40 (regla 1):** SI el socio no tiene ninguna cuota `PAGA` cuyo período cubra el día de hoy
  (`periodo ≤ hoy ≤ fin`, extremos incluidos), ENTONCES EL SISTEMA responde `403` con el mensaje
  `El socio no tiene una cuota paga que cubra la fecha de hoy` (cuota impaga, vencida o
  inexistente).
- **RF-41 (regla 3):** SI el socio ya tiene una inscripción `ACTIVA` en esa clase, ENTONCES EL
  SISTEMA responde `409`.
- **RF-42 (regla 2):** SI la clase no tiene cupo disponible, ENTONCES EL SISTEMA responde `409`.
- **RF-43:** SI fallan varias condiciones a la vez, EL SISTEMA DEBE responder la primera en este
  orden: sin sesión (`401`) → rol no `ADMIN` (`403`) → datos inválidos (`400`) → socio inexistente
  (`404`) → clase inexistente (`404`) → socio no activo (`403`, RF-39) → cuota (`403`, RF-40) →
  duplicada (`409`) → sin cupo (`409`).
- **RF-44:** SI la inscripción falla por cualquier motivo (incluido un error inesperado a mitad de
  la operación), ENTONCES EL SISTEMA no deja ninguna inscripción creada ni cambia el cupo
  disponible de la clase.

**Cancelación**

- **RF-45:** CUANDO se pide `DELETE /api/inscripciones/:id` de una inscripción `ACTIVA`, EL
  SISTEMA la marca `CANCELADA`, libera su lugar (el cupo disponible sube en 1) y responde `200`
  con la inscripción cancelada.
- **RF-46:** SI la inscripción ya está `CANCELADA`, ENTONCES EL SISTEMA responde `409` y no cambia
  el cupo.
- **RF-47:** CUANDO un socio cuya inscripción a una clase fue cancelada se vuelve a inscribir a esa
  clase, EL SISTEMA lo permite (con las mismas condiciones de RF-37 a RF-43).

**Listado de inscripciones**

- **RF-48:** CUANDO un `ADMIN` pide `GET /api/inscripciones`, EL SISTEMA responde `200` paginado
  (RF-13) y filtra por `claseId`, `socioId` y `estado` si se envían, combinados.
- **RF-49:** CUANDO un `CLIENTE` pide `GET /api/inscripciones`, EL SISTEMA devuelve solo las
  inscripciones de su propio socio (con los mismos filtros de clase y estado).
- **RF-50:** SI un `CLIENTE` envía un `socioId` distinto del suyo, ENTONCES EL SISTEMA responde
  `403`.

**Datos de ejemplo y documentación**

- **RF-51:** CUANDO se ejecuta la carga de datos de ejemplo, EL SISTEMA deja la base con: 3 planes
  (Diario 1 día, Semanal 7 días, Mensual 30 días), 2 instructores, 3 clases con cupos distintos,
  4 socios (2 `ACTIVO` con una cuota `PAGA` que cubre la fecha de la carga, 1 `MOROSO` con una
  cuota `VENCIDA` y 1 `SUSPENDIDO`), cuotas pagas y pendientes, un usuario `ADMIN` y un usuario
  `CLIENTE` vinculado a uno de los socios al día. La carga **borra todos los datos previos** y
  recarga desde cero, con los ids empezando en 1 (se avisa en el README: es para desarrollo y
  pruebas). Ejecutarla dos veces el mismo día deja el mismo contenido: mismas cantidades, ids,
  nombres, estados y fechas (las fechas de las cuotas se calculan a partir del día de la carga).
- **RF-52:** CUANDO se pide `GET /api/docs`, EL SISTEMA muestra la documentación interactiva de
  todas las rutas de esta spec, con sus cuerpos, respuestas y la forma de enviar el token. Las
  rutas publicadas en la documentación coinciden exactamente con la tabla "Rutas" de esta spec
  (ni una más, ni una menos).
- **RF-53:** SI en cualquier ruta con `:id` el id no es un entero positivo, ENTONCES EL SISTEMA
  responde `400`; SI no existe, responde `404`. SI un cuerpo trae campos que la ruta no acepta o
  datos inválidos, ENTONCES EL SISTEMA responde `400` indicando el campo.

**Agregados en el clarify (ronda 1)**

- **RF-54:** CUANDO un `ADMIN` pide `GET /api/cuotas/:id`, EL SISTEMA responde `200` con la cuota
  (con su estado según RF-34 y su fecha de fin) o `404` si no existe.
- **RF-55:** CUANDO se pide `GET /api/inscripciones/:id`, EL SISTEMA responde `200` con la
  inscripción si quien la pide es `ADMIN` o el `CLIENTE` dueño; SI es de otro socio, ENTONCES
  responde `403`; SI no existe, `404`.
- **RF-56:** EL SISTEMA DEBE validar los campos así (cualquier incumplimiento → `400` que nombra el
  campo): `nombre` y `especialidad`, de 1 a 100 caracteres y no solo espacios; `email`, formato
  válido y hasta 254 caracteres; `password`, de 8 a 72 caracteres; `precioMensual`, mayor que 0,
  hasta 1.000.000 y con 2 decimales como máximo; `duracionDias`, entero de 1 a 365; `cupo`, entero
  de 1 a 500; los ids de un cuerpo (`socioId`, `planId`, `claseId`, `instructorId`), enteros ≥ 1.
- **RF-57:** EL SISTEMA DEBE guardar los emails en minúsculas y compararlos sin distinguir
  mayúsculas: `Ana@Gym.com` y `ana@gym.com` son el mismo email para la unicidad (RF-17), el
  registro (RF-1) y el login (RF-4).
- **RF-58:** MIENTRAS el socio de un usuario `CLIENTE` esté dado de baja, EL SISTEMA responde
  `401` a su login (con el mismo mensaje de RF-5) y a cualquier pedido hecho con un token que ya
  tenía.
- **RF-59:** EN los filtros de los listados (`estado`, `diaSemana`, `instructorId`, `socioId`,
  `claseId`, `conCupo`), SI un valor no es válido (`diaSemana=FERIADO`, `instructorId=abc`,
  `estado=PAGADA`), ENTONCES EL SISTEMA responde `400`; un filtro sin resultados, o con un id que no
  existe o que es de un socio dado de baja, responde `200` con lo que corresponda (`data: []` y
  `total: 0` si no hay nada), nunca `404`. Excepción: para un `CLIENTE`, un `socioId` distinto del
  suyo responde `403` aunque no exista (RF-50 manda).

## Rutas

Lista completa de rutas de esta spec (RF-52 la compara con la documentación publicada).

| Método | Ruta | Rol | RF |
|---|---|---|---|
| `POST` | `/api/auth/register` | público | RF-1 a RF-3 |
| `POST` | `/api/auth/login` | público | RF-4, RF-5 |
| `GET` | `/api/socios` | ADMIN | RF-10 a RF-13 |
| `GET` | `/api/socios/:id` | ADMIN | RF-15 |
| `POST` | `/api/socios` | ADMIN | RF-14 |
| `PUT` | `/api/socios/:id` | ADMIN | RF-16, RF-17 |
| `DELETE` | `/api/socios/:id` | ADMIN | RF-18 |
| `GET` | `/api/planes` | autenticado | RF-19 |
| `GET` | `/api/planes/:id` | autenticado | RF-19 |
| `POST` | `/api/planes` | ADMIN | RF-20, RF-21 |
| `PUT` | `/api/planes/:id` | ADMIN | RF-20, RF-21 |
| `DELETE` | `/api/planes/:id` | ADMIN | RF-22 |
| `GET` | `/api/instructores` | autenticado | RF-23 |
| `GET` | `/api/instructores/:id` | autenticado | RF-23 |
| `POST` | `/api/instructores` | ADMIN | RF-23 |
| `PUT` | `/api/instructores/:id` | ADMIN | RF-23 |
| `DELETE` | `/api/instructores/:id` | ADMIN | RF-24 |
| `GET` | `/api/clases` | autenticado | RF-25, RF-26 |
| `GET` | `/api/clases/:id` | autenticado | RF-27 |
| `POST` | `/api/clases` | ADMIN | RF-28 |
| `PUT` | `/api/clases/:id` | ADMIN | RF-29 |
| `DELETE` | `/api/clases/:id` | ADMIN | RF-30 |
| `GET` | `/api/cuotas` | ADMIN | RF-33 |
| `GET` | `/api/cuotas/:id` | ADMIN | RF-54 |
| `POST` | `/api/cuotas` | ADMIN | RF-31, RF-32 |
| `POST` | `/api/cuotas/:id/pago` | ADMIN | RF-35, RF-36 |
| `GET` | `/api/inscripciones` | ADMIN / CLIENTE (las suyas) | RF-48 a RF-50 |
| `GET` | `/api/inscripciones/:id` | ADMIN / CLIENTE (la suya) | RF-55 |
| `POST` | `/api/inscripciones` | ADMIN | RF-37 a RF-44 |
| `DELETE` | `/api/inscripciones/:id` | ADMIN | RF-45 a RF-47 |
| `GET` | `/api/docs` | público | RF-52 |

## Requisitos no funcionales

- **RNF-1 (atomicidad):** la inscripción (RF-37 a RF-44), la cancelación (RF-45) y la baja de
  socio (RF-18) se ejecutan como una única operación atómica: ante cualquier falla no queda ningún
  cambio parcial en la base. *Cómo se verifica:* un test contra la base real provoca a propósito
  una falla después de crear la inscripción y antes de terminar la operación, y comprueba que no
  quedó la inscripción y que el cupo disponible no cambió.
- **RNF-2 (concurrencia):** con pedidos simultáneos, EL SISTEMA DEBE cumplir:
  - 10 inscripciones de 10 socios distintos (todos habilitados) a una clase con cupo 3 → exactamente
    3 `201`, 7 `409` y la clase con `cupoDisponible = 0`;
  - 5 inscripciones del mismo socio a la misma clase → exactamente 1 `201`;
  - 5 cancelaciones de la misma inscripción → exactamente 1 `200`, 4 `409`, y el cupo disponible sube
    en 1 (no en 5);
  - una baja de socio y una inscripción del mismo socio a la vez → al terminar las dos, el socio no
    tiene ninguna inscripción `ACTIVA`;
  - una edición que baja el cupo de una clase y varias inscripciones a esa clase a la vez → nunca
    quedan más inscripciones `ACTIVA` que el `cupo` final;
  - 2 registros con el email del mismo socio → exactamente 1 `201` y 1 `409`.
- **RNF-3 (seguridad):** secretos (clave del token, datos de la base) solo por variables de
  entorno; el repositorio tiene `.env.example` sin valores reales. El token vence a los 60 minutos
  por defecto (configurable).
- **RNF-4 (código):** TypeScript estricto, sin `any` ni `@ts-ignore` (constitución, principio 4).
- **RNF-5 (calidad):** cada RF tiene al menos un test e2e, y la lógica de cada regla de negocio y
  de la inscripción tiene tests unitarios. Los 4 gates (`lint`, `build`, `test`, `test:e2e`) en
  verde localmente y en CI.
  > **Precisión tras la validación (13/12/2026, aprobada por Alexis Napoli):** cada RF tiene al
  > menos **un test unitario y uno e2e** que lo nombran, como pide la rúbrica (ítem 6: "≥ 1
  > unitario y ≥ 1 e2e por RF"). Se cubre con T11.
- **RNF-6 (CI):** cada push y cada PR hacia `main` corre los 4 gates contra una base PostgreSQL;
  si alguno falla, el PR no se puede mergear. *Cómo se verifica:* una corrida en verde del PR real
  y un PR de prueba con un test en rojo que queda bloqueado (como en el TP-6). La regla de la rama
  `main` la configura el usuario en GitHub; la evidencia (link a las corridas y a la regla) va en el
  validate.
- **RNF-7 (base reproducible):** la estructura de la base se crea con migraciones desde una base
  vacía, sin sincronización automática.
- **RNF-8 (fecha de referencia):** "hoy" (RF-32, RF-34, RF-40, RF-51) sale de un único reloj del
  sistema, en la zona horaria de Argentina (UTC−3), que los tests pueden fijar en una fecha y hora
  concretas. Así un test da el mismo resultado el día y a la hora que se corra.

## Casos límite

| # | Situación | Esperado |
|---|---|---|
| 1 | Inscribir en una clase sin cupo disponible | `409`, sin inscripción nueva, cupo igual |
| 2 | Inscribir un socio sin cuota que cubra hoy (pendiente, vencida o sin cuotas) | `403` |
| 3 | Inscribir un socio con cuota paga cuyo período ya terminó | `403` |
| 4 | Inscribir un socio con cuota paga cuyo período empieza mañana | `403` |
| 5 | Inscribir un socio `MOROSO` o `SUSPENDIDO` (aunque tenga cuota paga) | `403` |
| 6 | Inscripción duplicada (ya `ACTIVA` en esa clase) | `409` |
| 7 | Reinscribir tras cancelar | `201` (RF-47) |
| 8 | Cancelar una inscripción ya cancelada | `409`, cupo igual |
| 9 | Clase o socio inexistente (o socio dado de baja) al inscribir | `404` |
| 10 | `id` no numérico, `0` o negativo en cualquier ruta (`/api/socios/abc`) | `400` |
| 11 | Falla inesperada después de validar y antes de terminar la inscripción | sin inscripción nueva, cupo igual (RF-44) |
| 12 | Último lugar pedido por varios a la vez | exactamente uno `201`, el resto `409` (RNF-2) |
| 13 | Mismo socio, misma clase, pedidos simultáneos | exactamente uno `201` (RNF-2) |
| 14 | `limit=0`, `limit=101`, `page=-1`, `page=abc` | `400` |
| 15 | Página más allá de la última | `200`, `data: []`, `total` real |
| 16 | `buscar` sin coincidencias | `200`, `data: []`, `total: 0` |
| 17 | Alta o edición de socio con email ya usado (incluso por un socio dado de baja) | `409` |
| 18 | Dar de baja un socio ya dado de baja | `404` |
| 19 | Registro con email que no es de un socio / de un socio dado de baja | `404` |
| 20 | Registro de un socio que ya tiene usuario | `409` |
| 21 | Login con contraseña incorrecta / email inexistente | `401`, mismo mensaje |
| 22 | Sin token / token vencido / token alterado | `401` |
| 23 | `CLIENTE` intenta escribir (crear socio, inscribir, pagar…) | `403` |
| 24 | `CLIENTE` lista inscripciones de otro socio (`socioId` ajeno) | `403` |
| 25 | Pagar una cuota ya paga | `409` |
| 26 | Crear una cuota que se superpone con otra del mismo socio | `409` |
| 27 | Bajar el cupo de una clase por debajo de sus inscriptos activos | `409` |
| 28 | Borrar un plan con cuotas / un instructor con clases / una clase con inscripciones (activas o canceladas) | `409` |
| 29 | Cuerpo con un campo extra no permitido o con tipos inválidos | `400` |
| 30 | Baja de un socio con inscripciones activas | `204`, inscripciones `CANCELADA`, cupos liberados |
| 31 | Cuota Diaria con `periodo` = hoy, paga | inscripción `201` (extremos incluidos, RF-40) |
| 32 | El `ADMIN` cambia el email de un socio con usuario | login con el email nuevo `200`; con el viejo `401` (RF-4) |
| 33 | Se edita el precio o la duración de un plan con cuotas | las cuotas existentes conservan su monto y fecha de fin (RF-31) |
| 34 | `nombre` vacío o de 101 caracteres, `email` inválido, `password` de 7 o 73 caracteres, `precioMensual` 0 o con 3 decimales, `cupo` 501, `duracionDias` 0 | `400` que nombra el campo (RF-56) |
| 35 | Login o pedido con token de un `CLIENTE` cuyo socio fue dado de baja | `401` (RF-58) |
| 36 | 5 cancelaciones simultáneas de la misma inscripción | 1 `200`, 4 `409`, cupo +1 (RNF-2) |
| 37 | Baja de socio simultánea a una inscripción suya | sin inscripciones `ACTIVA` del socio (RNF-2) |
| 38 | Bajar el cupo mientras llegan inscripciones | nunca más inscriptos activos que cupo (RNF-2) |
| 39 | Cuota con `periodo` `2026-02-30`, `11/12/2026` o a más de 365 días | `400` (RF-32) |
| 40 | Cuota para socio `SUSPENDIDO` / pagar cuota de un socio dado de baja | `201` / `404` (RF-32, RF-18) |
| 41 | Alta de socio `ANA@gym.com` existiendo `ana@gym.com`; login con mayúsculas | `409`; login `200` (RF-57) |
| 42 | 2 registros simultáneos con el email del mismo socio | 1 `201`, 1 `409` (RNF-2) |
| 43 | Correr la carga de datos dos veces el mismo día | mismo contenido e ids (RF-51) |
| 44 | Filtro inválido: `diaSemana=FERIADO`, `instructorId=abc`, `estado=PAGADA`, `conCupo=quizas` | `400` (RF-59) |
| 45 | Filtro por un `socioId` inexistente o por uno sin coincidencias | `200`, `data: []`, `total: 0` (RF-59) |
| 46 | `CLIENTE` pide una inscripción ajena por id / `ADMIN` pide una cuota inexistente | `403` / `404` (RF-55, RF-54) |
| 47 | `CLIENTE` manda un cuerpo inválido a `POST /api/socios` | `403`, no `400` (RF-8) |
| 48 | Socio `MOROSO` sin cuota paga intenta inscribirse | `403` con el mensaje de RF-39, no el de RF-40 (RF-43) |
| 49 | Las rutas de la documentación contra la tabla "Rutas" | coinciden exactamente (RF-52) |
| 50 | `GET /api/socios?ordenarPor=nombre&orden=desc` / sin parámetros de orden | de la Z a la A / por `id` ascendente (RF-12) |
| 51 | Clase con `cupo` 5, 2 inscripciones `ACTIVA` y 1 `CANCELADA` | `inscriptos: 2`, `cupoDisponible: 3` (RF-25) |
| 52 | `CLIENTE` filtra inscripciones por un `socioId` que no existe | `403`, no `200` vacío (RF-50 sobre RF-59) |

## Fuera de alcance

- Que el `CLIENTE` se inscriba, cancele o pague por su cuenta (toda escritura es del `ADMIN`,
  DOMINIO §8).
- Pagos reales (medios de pago, comprobantes, montos parciales): el pago solo registra la fecha.
- Cambio automático del estado del socio (por ejemplo, pasar a `MOROSO` al vencer una cuota, o a
  `ACTIVO` al pagar): el estado lo cambia el `ADMIN` editando el socio.
- Alta de usuarios `ADMIN` por la API (el `ADMIN` viene de los datos de ejemplo), recuperación de
  contraseña, refresh tokens y cierre de sesión.
- Fechas concretas de cada clase (la clase es semanal: día y hora); horarios superpuestos entre
  clases o instructores.
- Bonus de la consigna (contenedores, despliegue continuo, `/health`, logs estructurados): si hay
  tiempo, entra con un cambio de spec (`/sdd-change`) aparte.

## Criterios de finalización

- Cada RF y cada caso límite con test automatizado (unitario o e2e, según RNF-5).
- Los 4 gates en verde localmente y en la CI del PR.
- `README.md` del proyecto con diagrama entidad-relación, endpoints, variables de entorno y pasos
  para correr; `.env.example`; colección `.http` con los flujos principales.
- `MEMORY.md` actualizado, con la declaración del uso de IA.
- Un commit por tarea; PR hacia `main` con la CI en verde.

## Decisiones de la entrevista (11/12/2026)

1. **Usuario ↔ Socio:** el `CLIENTE` se registra con el email de un socio ya dado de alta por el
   `ADMIN`; si no existe → `404`, si ya tiene usuario → `409` (RF-1 a RF-3).
2. **Cuota impaga al inscribir:** `403 Forbidden`, así el `409` queda solo para cupo y duplicado
   (RF-40).
3. **Período:** los planes son diario, semanal o mensual (`duracionDias` 1, 7, 30). Cada cuota
   cubre desde su `periodo` (fecha de inicio) durante `duracionDias` días; para inscribirse hace
   falta una cuota `PAGA` que cubra hoy. No puede haber dos cuotas del mismo socio superpuestas
   (RF-31, RF-32, RF-40).
4. **Nombre del precio:** se mantiene `precioMensual` como dice el DOMINIO; significa "precio del
   plan por toda su duración" (RF-20).
5. **Baja de socio:** lógica; conserva el historial y cancela sus inscripciones activas (RF-18).
6. **Cuotas nuevas:** las crea y lista el `ADMIN` (`POST`/`GET /api/cuotas`), con el monto tomado
   del plan (RF-31, RF-33).

**Por defecto (avisado al presentar la spec):**

- Socio `MOROSO` o `SUSPENDIDO` al inscribirse → `403`, igual que la cuota (RF-39).
- Planes, instructores y clases los puede consultar cualquier usuario autenticado; socios y
  cuotas, solo el `ADMIN` (RF-8, RF-9).
- Una cuota `PENDIENTE` con el período terminado se informa como `VENCIDA`, y una cuota `VENCIDA`
  se puede pagar (deuda atrasada) (RF-34, RF-35).
- Cancelar responde `200` con la inscripción cancelada (para ver el estado nuevo); la baja de
  socio y los borrados responden `204`.
- El email de un socio es único para siempre, aunque el socio esté dado de baja (RF-17).
- Paginación: `page = 1`, `limit = 10` por defecto, `limit` máximo 100.
- "Hoy" es la fecha del servidor en la zona horaria de Argentina (UTC−3).

## Adaptaciones de la consigna

- **"Listado de clases con cupo disponible" (DOMINIO §6):** se interpreta como "cada clase informa
  su cupo disponible" (DOMINIO §8 pide documentar ese cálculo), no como "solo las clases con
  lugar": el `ADMIN` necesita ver también las llenas. Para ver solo las que tienen lugar está
  `conCupo=true` (RF-25, RF-26).
- **"Descontar el cupo" (DOMINIO §3, paso 5):** el `cupo` de la clase es el máximo y no cambia; lo
  que baja al inscribir es el `cupoDisponible` = `cupo − inscripciones ACTIVA` (DOMINIO §8).
- **`precioMensual`:** se mantiene el nombre del DOMINIO aunque haya planes diarios y semanales;
  significa "precio del plan por toda su duración" (decisión 4).
- **Rutas agregadas a las mínimas** (DOMINIO §6): auth, consulta por id, CRUD de planes,
  instructores y clases, y alta/listado de cuotas, porque la consigna pide CRUD de las entidades
  principales (README §3.2) y la entrevista decidió que el `ADMIN` crea las cuotas (decisión 6).

## Dudas abiertas

- Ninguna.

## Correcciones aprobadas tras clarify ronda 1 (11/12/2026)

A1 (RF-26, Adaptaciones), A2 (RF-8, RF-39, RF-40, RF-43, casos 47–48), A3 (RF-31, RF-40, caso 31),
A4 (RF-4, caso 32), K1 (RF-8, RF-54, RF-55, caso 46), K2 (RF-31, caso 33), K3 (RF-30, caso 28),
C1 (RF-56, caso 34), C2 (RF-18, RF-58, caso 35), C3 (RNF-2, casos 36–37), C4 (RNF-2, caso 38),
C5 (RF-32, casos 39–40), C6 (RF-18, RF-59, caso 40), C7 (RF-57, caso 41), C8 (RNF-2, caso 42),
T1 (RNF-8), T2 (RF-51, caso 43), T3 (RNF-1), T4 (RNF-6), T5 (RF-52, tabla "Rutas", caso 49),
R1 (RF-59, casos 44–45). Todas aprobadas por el usuario tal cual se propusieron.
