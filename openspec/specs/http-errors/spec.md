# http-errors Specification

## Purpose

Garantiza que la API responde a cualquier fallo con el mismo cuerpo JSON y un código estable, sin revelar detalles internos, para que los demás módulos del droide puedan interpretarlo.

## Requirements

### Requirement: Formato común de error
Toda respuesta de error SHALL ser JSON con el cuerpo `{"error":{"code","message"}}`, donde `code` y `message` son textos no vacíos y no hay ningún campo más.

#### Scenario: Cuerpo de un error
- **WHEN** se envía `GET /no-existe`
- **THEN** el `Content-Type` de la respuesta es `application/json`
- **AND** el cuerpo solo contiene `error`, y `error` solo contiene `code` y `message`

### Requirement: Ruta inexistente
El sistema SHALL responder 404 con el código `ROUTE_NOT_FOUND` cuando ninguna ruta atienda el método y la dirección recibidos.

#### Scenario: Dirección desconocida
- **WHEN** se envía `GET /no-existe`
- **THEN** la respuesta es 404 con `error.code` igual a `ROUTE_NOT_FOUND`

#### Scenario: Método no previsto en una ruta conocida
- **GIVEN** una ruta que solo atiende `GET /conocida`
- **WHEN** se envía `PUT /conocida`
- **THEN** la respuesta es 404 con `error.code` igual a `ROUTE_NOT_FOUND`

### Requirement: Cuerpo ilegible
El sistema SHALL responder 400 con el código `VALIDATION_ERROR` cuando no pueda interpretar como JSON un cuerpo declarado como `application/json`, exista o no la ruta. El mensaje MUST NOT incluir fragmentos del cuerpo recibido.

#### Scenario: JSON mal formado
- **WHEN** se envía `POST /radar` con `Content-Type: application/json` y el cuerpo `{"scan":`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

#### Scenario: JSON mal formado en una ruta inexistente
- **WHEN** se envía `POST /no-existe` con `Content-Type: application/json` y el cuerpo `{"scan":`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

#### Scenario: El mensaje no repite la entrada
- **WHEN** se envía `POST /radar` con `Content-Type: application/json` y el cuerpo `{"clave":secreto}`
- **THEN** la respuesta es 400 y `error.message` no contiene `secreto`

#### Scenario: Charset no admitido
- **WHEN** se envía `POST /radar` con `Content-Type: application/json; charset=latin1` y el cuerpo `{}`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

#### Scenario: Compresión no admitida
- **WHEN** se envía `POST /radar` con `Content-Type: application/json`, `Content-Encoding: foo` y el cuerpo `{}`
- **THEN** la respuesta es 400 con `error.code` igual a `VALIDATION_ERROR`

### Requirement: Cuerpo demasiado grande
El sistema SHALL responder 413 con el código `PAYLOAD_TOO_LARGE` cuando un cuerpo JSON supere los 100 kB (102.400 bytes).

#### Scenario: Un byte por encima del límite
- **WHEN** se envía `POST /radar` con un JSON válido de 102.401 bytes
- **THEN** la respuesta es 413 con `error.code` igual a `PAYLOAD_TOO_LARGE`

#### Scenario: Tamaño justo en el límite
- **WHEN** se envía `POST /no-existe` con un JSON válido de 102.400 bytes
- **THEN** el cuerpo se acepta y la respuesta es 404 con `error.code` igual a `ROUTE_NOT_FOUND`

### Requirement: Error inesperado
El sistema SHALL responder 500 con el código `INTERNAL_ERROR` y un mensaje genérico ante cualquier fallo no previsto. La respuesta MUST NOT incluir el mensaje original ni el stack trace, y el error original SHALL quedar escrito en la salida de error del proceso.

#### Scenario: Fallo síncrono
- **GIVEN** una ruta que lanza un error con el mensaje `clave interna 1234`
- **WHEN** se envía una petición a esa ruta
- **THEN** la respuesta es 500 con `error.code` igual a `INTERNAL_ERROR`
- **AND** el cuerpo no contiene `clave interna 1234` ni un stack trace

#### Scenario: Fallo asíncrono
- **GIVEN** una ruta cuya promesa se rechaza con el mensaje `clave interna 1234`
- **WHEN** se envía una petición a esa ruta
- **THEN** la respuesta es 500 con `error.code` igual a `INTERNAL_ERROR`

#### Scenario: El error queda registrado
- **GIVEN** una ruta que lanza un error con el mensaje `clave interna 1234`
- **WHEN** se envía una petición a esa ruta
- **THEN** la salida de error del proceso contiene `clave interna 1234`
