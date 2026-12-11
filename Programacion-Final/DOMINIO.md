# Dominio asignado: Gimnasio

**Alumno:** Alexis Napoli
**Repositorio:** `SoftwareSegundo2026/Alexis-Napoli-Programacion`

---

## 1. Entidades

| Entidad | Campos principales |
|---|---|
| `Socio` | id, nombre, email, estado (`ACTIVO`, `MOROSO`, `SUSPENDIDO`) |
| `Plan` | id, nombre, precioMensual, duracionDias |
| `Cuota` | id, socioId, planId, periodo, monto, fechaPago, estado (`PENDIENTE`, `PAGA`, `VENCIDA`) |
| `Instructor` | id, nombre, especialidad |
| `Clase` | id, nombre, instructorId, diaSemana, hora, cupo |
| `Inscripcion` | id, claseId, socioId, fecha, estado (`ACTIVA`, `CANCELADA`) |

## 2. Relaciones

- **1-N:** `Plan` → `Cuota`.
- **1-N:** `Instructor` → `Clase`.
- **1-N:** `Clase` → `Inscripcion`.
- **N-N:** `Clase` ↔ `Socio` (a través de `Inscripcion`).

## 3. Operación transaccional

**Inscribir un socio a una clase** en una sola transacción:

1. Verificar que el socio exista y esté `ACTIVO`.
2. Verificar que tenga la cuota del período `PAGA`.
3. Verificar que la clase tenga cupo disponible.
4. Verificar que no esté ya inscripto.
5. Crear la inscripción y descontar el cupo.

Si algo falla, no se crea la inscripción ni se descuenta cupo.

**Cancelar inscripción:** marca `CANCELADA` y libera el cupo.

## 4. Reglas de negocio

1. No se inscribe un socio con cuota impaga.
2. No se supera el cupo máximo de la clase.
3. No se permite la inscripción duplicada a la misma clase.

## 5. Casos límite obligatorios

| Caso | Respuesta esperada |
|---|---|
| Clase sin cupo | `409 Conflict` |
| Socio con cuota vencida o impaga | `403 Forbidden` o `409` (documentar) |
| Inscripción duplicada | `409 Conflict` |
| Cancelar una inscripción ya cancelada | `409 Conflict` |
| Clase o socio inexistente | `404 Not Found` |
| `id` no numérico | `400 Bad Request` |

## 6. Endpoints mínimos

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/socios?buscar=&page=&limit=` | Listado con búsqueda y paginación |
| `POST` | `/api/socios` | Alta de socio |
| `PUT` | `/api/socios/:id` | Edición |
| `DELETE` | `/api/socios/:id` | Baja |
| `GET` | `/api/clases?page=&limit=` | Listado de clases con cupo disponible |
| `POST` | `/api/clases` | Alta de clase |
| `POST` | `/api/cuotas/:id/pago` | Registrar pago de cuota |
| `POST` | `/api/inscripciones` | Inscribir socio (transaccional) |
| `DELETE` | `/api/inscripciones/:id` | Cancelar inscripción |
| `GET` | `/api/inscripciones?claseId=&socioId=` | Listado de inscripciones |

## 7. Seed mínimo

- 3 planes.
- 2 instructores.
- 3 clases con cupos distintos.
- 4 socios: 2 al día, 1 moroso y 1 suspendido.
- Cuotas pagas y pendientes.

## 8. Notas

- Los endpoints de escritura requieren JWT con rol `ADMIN`.
- El socio `CLIENTE` puede consultar sus propias inscripciones.
- Documentar el cálculo de cupo disponible (cupo − inscriptos activos).
