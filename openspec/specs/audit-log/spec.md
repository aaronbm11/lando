# audit-log Specification

## Purpose

Deja constancia de cada cálculo de objetivo, con lo que se pidió y lo que se respondió, y permite listar, consultar y borrar esos registros por HTTP para auditar al droide.

## Requirements

### Requirement: Registro de cada cálculo
El sistema SHALL guardar un registro por cada cálculo de `POST /radar`, tenga o no objetivo, con un `id` UUID propio, la petición, el resultado y la fecha.

#### Scenario: Cálculo con objetivo
- **GIVEN** una auditoría vacía
- **WHEN** se envía a `POST /radar` `{"protocols":["avoid-mech"],"scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}`
- **THEN** `GET /audit` devuelve un único registro con `protocols` igual a `["avoid-mech"]` y `result` igual a `{"x":0,"y":40}`
- **AND** el registro no tiene el campo `error`

#### Scenario: Cálculo sin objetivo
- **GIVEN** una auditoría vacía
- **WHEN** se envía a `POST /radar` `{"protocols":["closest-enemies"],"scan":[]}`
- **THEN** la respuesta es 404 con `error.code` igual a `NO_TARGET_AVAILABLE`
- **AND** `GET /audit` devuelve un único registro con `protocols` igual a `["closest-enemies"]`, `result` igual a `null` y `error` igual al `error` de esa respuesta

#### Scenario: Dos peticiones iguales
- **GIVEN** una auditoría vacía
- **WHEN** se envía dos veces la misma petición válida
- **THEN** `GET /audit` devuelve dos registros con `id` distinto

### Requirement: Peticiones rechazadas sin registro
El sistema MUST NOT guardar un registro de las peticiones que `POST /radar` rechaza con 400.

#### Scenario: Los tres motivos de rechazo
- **GIVEN** una auditoría vacía
- **WHEN** se envían a `POST /radar` una petición sin `scan`, otra con `protocols` igual a `["foo"]` y otra con `protocols` igual a `["avoid-mech","prioritize-mech"]`
- **THEN** las tres respuestas son 400
- **AND** `GET /audit` devuelve `[]`

### Requirement: Petición normalizada
El campo `request` SHALL contener los datos usados en el cálculo: `protocols` como lista sin duplicados y en el orden recibido, y cada punto de `scan` con `coordinates`, `enemies` y `allies`, que vale 0 si no se envió. MUST NOT contener campos desconocidos.

#### Scenario: Texto en lugar de lista y aliados ausentes
- **WHEN** se audita `{"protocols":"closest-enemies","scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}`
- **THEN** `request` es `{"protocols":["closest-enemies"],"scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10},"allies":0}]}`

#### Scenario: Protocolos duplicados
- **WHEN** se audita una petición con `protocols` igual a `["closest-enemies","avoid-mech","closest-enemies"]`
- **THEN** `request.protocols` y el `protocols` de `GET /audit` son `["closest-enemies","avoid-mech"]`

### Requirement: Petición original
El campo `originalRequest` SHALL contener el JSON recibido, ya interpretado y sin normalizar, incluidos los campos desconocidos.

#### Scenario: protocols como texto
- **WHEN** se audita una petición con `protocols` igual a `"closest-enemies"`
- **THEN** `originalRequest.protocols` es el texto `"closest-enemies"` y `request.protocols` es `["closest-enemies"]`

#### Scenario: Campos desconocidos
- **WHEN** se audita `{"mission":"Kessel","protocols":["avoid-mech"],"scan":[{"sector":7,"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}`
- **THEN** `originalRequest` es igual al JSON enviado, con `mission` y `sector`, y sin `allies`
- **AND** `request` no contiene `mission` ni `sector`

#### Scenario: Contenido poco habitual en un campo desconocido
- **WHEN** se envía una petición válida con un campo desconocido igual a `{"$gt":1,"a.b":2,"c\u0000d":3}`, otra con un campo desconocido de 200 objetos anidados y otra con uno de 16.000
- **THEN** las tres respuestas son 200
- **AND** el `originalRequest` de cada registro es igual al JSON enviado

### Requirement: Listado de registros
`GET /audit` SHALL responder 200 con una lista JSON, sin envoltorio, del más reciente al más antiguo. Cada elemento SHALL contener solo `id`, `protocols`, `result` y `createdAt`, más `error` si no hubo objetivo.

#### Scenario: Sin registros
- **GIVEN** una auditoría vacía
- **WHEN** se envía `GET /audit`
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `[]`

#### Scenario: Orden por fecha
- **GIVEN** tres registros guardados en este orden, con fechas `2026-01-02T10:00:00.000Z`, `2026-01-03T10:00:00.000Z` y `2026-01-01T10:00:00.000Z`
- **WHEN** se envía `GET /audit`
- **THEN** los `createdAt` son, en este orden, `2026-01-03T10:00:00.000Z`, `2026-01-02T10:00:00.000Z` y `2026-01-01T10:00:00.000Z`

#### Scenario: Misma fecha
- **GIVEN** dos registros con fecha `2026-01-01T10:00:00.000Z` e ids `11111111-1111-4111-8111-111111111111` y `22222222-2222-4222-8222-222222222222`
- **WHEN** se envía `GET /audit`
- **THEN** aparece primero el id `22222222-2222-4222-8222-222222222222`

#### Scenario: Campos de cada elemento
- **GIVEN** un registro con objetivo y otro sin objetivo
- **WHEN** se envía `GET /audit`
- **THEN** el primero solo tiene `id`, `protocols`, `result` y `createdAt`, y el segundo tiene además `error`, con solo `code` y `message`

### Requirement: Límite del listado
`GET /audit` SHALL devolver como máximo `limit` registros, un entero de 1 a 100 que vale 50 si no se envía. Cualquier otro valor SHALL responder 400 con el código `VALIDATION_ERROR` y un mensaje que nombre `limit` sin repetir el valor.

#### Scenario: Por defecto
- **GIVEN** 101 registros
- **WHEN** se envía `GET /audit`
- **THEN** la respuesta contiene los 50 más recientes

#### Scenario: En los extremos
- **GIVEN** 101 registros
- **WHEN** se envían `GET /audit?limit=1` y `GET /audit?limit=100`
- **THEN** las respuestas contienen el registro más reciente y los 100 más recientes

#### Scenario: Más que los registros existentes
- **GIVEN** 2 registros
- **WHEN** se envía `GET /audit?limit=100`
- **THEN** la respuesta es 200 con los 2 registros

#### Scenario: Valores inválidos
- **WHEN** se envía `GET /audit` con `limit=0`, `limit=101`, `limit=-1`, `limit=1.5`, `limit=5.0`, `limit=abc`, `limit=` o `limit=5&limit=6`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en todos los casos
- **AND** `error.message` contiene `limit`, y con `limit=abc` no contiene `abc`

### Requirement: Detalle de un registro
`GET /audit/:id` SHALL responder 200 con `id`, `request`, `originalRequest`, `result` y `createdAt`, más `error` si no hubo objetivo. MUST NOT incluir ningún otro campo, tampoco `_id`.

#### Scenario: Registro con objetivo
- **GIVEN** el registro del ejemplo del enunciado, con objetivo (0,40)
- **WHEN** se envía `GET /audit/:id` con su `id`
- **THEN** la respuesta es 200, `result` es `{"x":0,"y":40}` y los campos son exactamente `id`, `request`, `originalRequest`, `result` y `createdAt`

#### Scenario: Registro sin objetivo
- **GIVEN** el registro de `{"protocols":["closest-enemies"],"scan":[]}`
- **WHEN** se envía `GET /audit/:id` con su `id`
- **THEN** la respuesta es 200, `result` es `null`, `error.code` es `NO_TARGET_AVAILABLE` y `error.message` no está vacío

#### Scenario: Id en mayúsculas
- **GIVEN** un registro con id `a1111111-1111-4111-8111-111111111111`
- **WHEN** se envía `GET /audit/A1111111-1111-4111-8111-111111111111`
- **THEN** la respuesta es 200 con `id` igual a `a1111111-1111-4111-8111-111111111111`

### Requirement: Fecha del registro
`createdAt` SHALL ser el momento del cálculo en ISO 8601 UTC con milisegundos, con el mismo valor en el listado y en el detalle.

#### Scenario: Formato
- **GIVEN** un registro con fecha `2026-01-02T10:00:00.000Z`
- **WHEN** se consultan `GET /audit` y `GET /audit/:id`
- **THEN** `createdAt` es el texto `2026-01-02T10:00:00.000Z` en los dos casos

### Requirement: Borrado de un registro
`DELETE /audit/:id` SHALL borrar el registro y responder 204 sin cuerpo. MUST NOT afectar a los demás registros.

#### Scenario: Borrado
- **GIVEN** dos registros
- **WHEN** se envía `DELETE /audit/:id` con el `id` del primero
- **THEN** la respuesta es 204 con el cuerpo vacío
- **AND** `GET /audit/:id` de ese `id` responde 404 y `GET /audit` devuelve solo el segundo

#### Scenario: Borrar dos veces
- **GIVEN** un registro
- **WHEN** se envía dos veces `DELETE /audit/:id` con su `id`
- **THEN** la primera respuesta es 204 y la segunda es 404 con `error.code` igual a `AUDIT_RECORD_NOT_FOUND`

### Requirement: Registro inexistente
`GET /audit/:id` y `DELETE /audit/:id` SHALL responder 404 con el código `AUDIT_RECORD_NOT_FOUND` si no hay ningún registro con ese id o si el id no es un UUID. El mensaje MUST NOT repetir el id recibido.

#### Scenario: Id válido que no existe
- **WHEN** se envían `GET` y `DELETE` a `/audit/33333333-3333-4333-8333-333333333333`, sin ningún registro con ese id
- **THEN** las dos respuestas son 404 con `error.code` igual a `AUDIT_RECORD_NOT_FOUND`

#### Scenario: Id con formato inválido
- **WHEN** se envían `GET` y `DELETE` a `/audit/abc`, `/audit/123` y `/audit/%zz`
- **THEN** todas las respuestas son 404 con `error.code` igual a `AUDIT_RECORD_NOT_FOUND`
- **AND** con `abc`, `error.message` no contiene `abc`

### Requirement: Fallo del almacenamiento al consultar
Si el almacenamiento falla, `GET /audit`, `GET /audit/:id` y `DELETE /audit/:id` SHALL responder 500 con el código `INTERNAL_ERROR`.

#### Scenario: Los tres endpoints
- **GIVEN** un almacenamiento que falla en todas las operaciones con el mensaje `clave interna 1234`
- **WHEN** se envían `GET /audit`, y `GET` y `DELETE` a `/audit/33333333-3333-4333-8333-333333333333`
- **THEN** las tres respuestas son 500 con `error.code` igual a `INTERNAL_ERROR` y sin `clave interna 1234` en el cuerpo

### Requirement: Espera máxima del almacenamiento
Cada operación sobre el almacenamiento SHALL fallar si no termina en 5 segundos, tanto si la base de datos está parada como si acepta conexiones pero no responde.

#### Scenario: Base de datos congelada
- **GIVEN** una base de datos conectada que deja de responder
- **WHEN** se intenta guardar un registro
- **THEN** la operación falla pasados 5 segundos, con un margen de 1 segundo

### Requirement: Registros persistentes
Los registros SHALL conservarse al reiniciar el servicio.

#### Scenario: Reinicio del servicio
- **GIVEN** un registro guardado
- **WHEN** el servicio termina y vuelve a arrancar con la misma `MONGODB_URI`
- **THEN** `GET /audit` devuelve ese registro con el mismo `id`
