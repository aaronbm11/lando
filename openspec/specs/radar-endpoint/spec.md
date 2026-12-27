# radar-endpoint Specification

## Purpose

Define el contrato HTTP de `POST /radar`: qué peticiones del módulo de visión se aceptan, cómo se devuelve el objetivo y qué error recibe cada petición rechazada.

## Requirements

### Requirement: Respuesta con el objetivo
`POST /radar` SHALL responder 200 con `Content-Type` `application/json` y un cuerpo formado solo por las coordenadas del objetivo, con `x` antes que `y`, sin espacios ni campos adicionales.

#### Scenario: Ejemplo del enunciado como texto exacto
- **WHEN** se envía `{"protocols":["avoid-mech"],"scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}`
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":40}`

#### Scenario: El orden de los campos recibidos no influye
- **WHEN** se envía `{"protocols":["avoid-mech"],"scan":[{"enemies":{"number":10,"type":"soldier"},"coordinates":{"y":35,"x":5}}]}`
- **THEN** el texto del cuerpo es exactamente `{"x":5,"y":35}`

#### Scenario: Coordenadas negativas y decimales
- **WHEN** se envía `protocols` igual a `["avoid-mech"]` y un `scan` con 10 soldados en (-12.5,30)
- **THEN** el texto del cuerpo es exactamente `{"x":-12.5,"y":30}`

#### Scenario: Los campos desconocidos se ignoran
- **WHEN** se envía el ejemplo del enunciado con `"extra":1` en la raíz, en el punto, en `coordinates` y en `enemies`
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":40}`

### Requirement: Casos oficiales
`POST /radar` SHALL devolver el texto esperado en los 13 casos de `tests/official/test_cases.txt`.

#### Scenario: Prueba de aceptación
- **GIVEN** el servicio escuchando en el puerto 8888
- **WHEN** se ejecuta `npm run test:acceptance`
- **THEN** los 13 casos terminan en `OK` y el comando sale con código 0

### Requirement: Sin objetivo posible
`POST /radar` SHALL responder 404 con el código `NO_TARGET_AVAILABLE` cuando la petición sea válida pero ningún punto pueda atacarse.

#### Scenario: Escaneo vacío
- **WHEN** se envía `{"protocols":["closest-enemies"],"scan":[]}`
- **THEN** la respuesta es 404 con `error.code` igual a `NO_TARGET_AVAILABLE`

#### Scenario: Todos los puntos descartados
- **WHEN** se envía `protocols` igual a `["avoid-mech"]` y un `scan` con 1 mech en (0,10) y 10 soldados en (0,101)
- **THEN** la respuesta es 404 con `error.code` igual a `NO_TARGET_AVAILABLE`

### Requirement: Formato de protocols
`protocols` SHALL ser un texto o una lista, con al menos un protocolo y sin textos vacíos. Los duplicados se ignoran. Cualquier otro valor SHALL responder 400 con el código `VALIDATION_ERROR`.

#### Scenario: Un texto en lugar de una lista
- **WHEN** se envía `protocols` igual a `"closest-enemies"` y un `scan` con 10 soldados en (0,40) y 10 soldados en (0,20)
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":20}`

#### Scenario: Protocolo duplicado
- **WHEN** se envía `protocols` igual a `["closest-enemies","closest-enemies"]` y un `scan` con 10 soldados en (0,40) y 10 soldados en (0,20)
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":20}`

#### Scenario: Valores inválidos
- **WHEN** se envía una petición con un `scan` válido y sin `protocols`, o con `protocols` igual a `[]`, `""`, `[""]`, `null`, `5`, `{}` o `["avoid-mech",5]`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en todos los casos

### Requirement: Protocolo desconocido
`POST /radar` SHALL responder 400 con el código `UNKNOWN_PROTOCOL` si algún nombre de `protocols` no coincide exactamente con uno de los seis protocolos disponibles.

#### Scenario: Nombres desconocidos
- **WHEN** se envía un `scan` válido con `protocols` igual a `["foo"]`, `"foo"`, `["closest-enemies","foo"]`, `["Avoid-Mech"]` o `["constructor"]`
- **THEN** la respuesta es 400 con `error.code` igual a `UNKNOWN_PROTOCOL` en todos los casos

### Requirement: Rechazo de protocolos incompatibles
`POST /radar` SHALL responder 400 con el código `VALIDATION_ERROR` si `protocols` contiene una pareja incompatible, y el mensaje SHALL nombrar los dos protocolos.

#### Scenario: Las tres parejas
- **WHEN** se envía un `scan` válido con `protocols` igual a `["closest-enemies","furthest-enemies"]`, `["avoid-mech","prioritize-mech"]` o `["avoid-crossfire","assist-allies"]`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`
- **AND** `error.message` contiene los nombres de los dos protocolos enviados

### Requirement: Formato de scan
`scan` SHALL ser una lista, que puede estar vacía. Si falta o no es una lista, `POST /radar` SHALL responder 400 con el código `VALIDATION_ERROR`.

#### Scenario: Ausente o de otro tipo
- **WHEN** se envía `protocols` igual a `["closest-enemies"]` sin `scan`, o con `scan` igual a `null`, `{}` o `"scan"`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en todos los casos

### Requirement: Formato de cada punto
Cada punto SHALL tener `coordinates` con `x` e `y` numéricos finitos, `enemies` con `type` igual a `soldier` o `mech` y `number` entero mayor o igual que 0, y `allies` opcional con el mismo rango que `number`. Un solo punto inválido SHALL rechazar toda la petición con 400 `VALIDATION_ERROR`.

#### Scenario: Coordenadas inválidas
- **WHEN** se envía un punto sin `coordinates`, sin `y`, o con `x` igual a `"0"`, `null` o `1e400`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en todos los casos

#### Scenario: Enemigos inválidos
- **WHEN** se envía un punto sin `enemies`, con `type` igual a `tank`, o con `number` igual a `-1`, `1.5`, `"10"`, `null` o `9007199254740992`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en todos los casos

#### Scenario: Aliados inválidos
- **WHEN** se envía un punto con `allies` igual a `null`, `-1`, `1.5` o `"3"`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en todos los casos

#### Scenario: Aliados ausentes o a cero
- **WHEN** se envía `protocols` igual a `["avoid-crossfire"]` y un único punto con 10 soldados en (0,40), sin `allies` o con `allies` igual a `0`
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":40}` en los dos casos

#### Scenario: Un punto inválido entre puntos válidos
- **WHEN** se envía `protocols` igual a `["closest-enemies"]` y un `scan` con 10 soldados en (0,40) y un segundo punto con `enemies.number` igual a `-1`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

### Requirement: Precedencia entre errores
Si una petición tiene varios fallos, `POST /radar` SHALL responder con el primero en este orden: forma de la petición, protocolo desconocido, protocolos incompatibles y falta de objetivo.

#### Scenario: Punto inválido y protocolo desconocido
- **WHEN** se envía `protocols` igual a `["foo"]` y un punto con `enemies.number` igual a `-1`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

#### Scenario: Protocolo desconocido y pareja incompatible
- **WHEN** se envía `protocols` igual a `["closest-enemies","furthest-enemies","foo"]` y un `scan` válido
- **THEN** la respuesta es 400 con `error.code` igual a `UNKNOWN_PROTOCOL`

#### Scenario: Pareja incompatible y escaneo vacío
- **WHEN** se envía `{"protocols":["avoid-mech","prioritize-mech"],"scan":[]}`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

### Requirement: Mensajes de validación
El mensaje de un error 400 causado por un campo SHALL nombrar ese campo, con su posición si está dentro de una lista, y MUST NOT repetir el valor recibido, aunque puede indicar su tipo.

#### Scenario: Campo dentro de un punto
- **WHEN** se envía un `scan` cuyo segundo punto tiene `enemies.type` igual a `intruso`
- **THEN** `error.message` contiene `scan.1.enemies.type` y no contiene `intruso`

#### Scenario: Protocolo desconocido
- **WHEN** se envía `protocols` igual a `["intruso"]` y un `scan` válido
- **THEN** `error.message` contiene `protocols` y los seis nombres disponibles, y no contiene `intruso`

### Requirement: Content-Type obligatorio
`POST /radar` SHALL responder 400 con el código `VALIDATION_ERROR` si el `Content-Type` falta o no es `application/json`, aunque el cuerpo sea un JSON válido.

#### Scenario: Content-Type incorrecto o ausente
- **WHEN** se envía el ejemplo del enunciado con `Content-Type` igual a `text/plain` o `application/x-www-form-urlencoded`, o sin `Content-Type`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`
- **AND** `error.message` contiene `Content-Type`

#### Scenario: JSON con charset
- **WHEN** se envía el ejemplo del enunciado con `Content-Type` igual a `application/json; charset=utf-8`
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":40}`

### Requirement: Cuerpo obligatorio
`POST /radar` SHALL responder 400 con el código `VALIDATION_ERROR` si el cuerpo está vacío o no es un objeto JSON.

#### Scenario: Cuerpo vacío o de otro tipo
- **WHEN** se envía `Content-Type: application/json` con el cuerpo vacío o con el cuerpo `[]`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR` en los dos casos

### Requirement: Entrega condicionada al registro
Si el cálculo no puede guardarse en la auditoría, `POST /radar` SHALL responder 500 con el código `INTERNAL_ERROR`. La respuesta MUST NOT incluir el objetivo ni indicar si lo había.

#### Scenario: Fallo al guardar un cálculo con objetivo
- **GIVEN** una auditoría que falla al guardar
- **WHEN** se envía el ejemplo del enunciado, cuyo objetivo es (0,40)
- **THEN** la respuesta es 500 y el cuerpo es `{"error":{"code":"INTERNAL_ERROR","message":"Internal server error"}}`

#### Scenario: Fallo al guardar un cálculo sin objetivo
- **GIVEN** una auditoría que falla al guardar
- **WHEN** se envía `{"protocols":["closest-enemies"],"scan":[]}`
- **THEN** la respuesta es 500, no 404, y el cuerpo es `{"error":{"code":"INTERNAL_ERROR","message":"Internal server error"}}`

#### Scenario: Petición inválida con la auditoría caída
- **GIVEN** una auditoría que falla al guardar
- **WHEN** se envía `{"protocols":["foo"],"scan":[]}`
- **THEN** la respuesta es 400 con `error.code` igual a `UNKNOWN_PROTOCOL`

### Requirement: Respuesta sin datos de auditoría
Guardar el cálculo MUST NOT cambiar la respuesta de `POST /radar`, que no incluye el id del registro ni en el cuerpo ni en las cabeceras.

#### Scenario: Mismo texto exacto
- **WHEN** se envía el ejemplo del enunciado y el cálculo queda registrado
- **THEN** la respuesta es 200 y el texto del cuerpo es exactamente `{"x":0,"y":40}`
- **AND** ninguna cabecera contiene el `id` del registro
