# Spec Delta

## ADDED Requirements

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
