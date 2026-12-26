# service-startup Specification

## Purpose

Define cómo arranca el servicio y en qué puerto escucha, y asegura que una configuración inválida se detecte al arrancar y no cuando el droide ya está en combate.

## Requirements

### Requirement: Puerto de escucha
El servicio SHALL escuchar peticiones HTTP en el puerto indicado por la variable de entorno `PORT`, o en el 8888 si la variable no está definida.

#### Scenario: Puerto por defecto
- **WHEN** se obtiene la configuración sin `PORT` definida
- **THEN** el puerto de escucha es 8888

#### Scenario: Puerto configurado
- **WHEN** se arranca el servicio con `PORT` igual a un puerto libre, por ejemplo 9999
- **THEN** responde a las peticiones HTTP en ese puerto

### Requirement: Puerto inválido
Si `PORT` está definida y no es un entero entre 1 y 65535, el servicio MUST terminar con un código de salida distinto de 0 y un mensaje que nombre `PORT`.

#### Scenario: Valores inválidos
- **WHEN** se obtiene la configuración con `PORT` igual a `abc`, `0`, `65536`, `80.5` o texto vacío
- **THEN** se rechaza con un mensaje que nombra `PORT`

#### Scenario: Arranque con un puerto inválido
- **WHEN** se arranca el servicio con `PORT=abc`
- **THEN** el proceso termina con un código distinto de 0
- **AND** su salida de error nombra `PORT`

### Requirement: Puerto ocupado
Si el puerto ya está en uso, el servicio MUST terminar con un código de salida distinto de 0 y MUST NOT anunciar que está escuchando.

#### Scenario: Otro proceso usa el puerto
- **GIVEN** un puerto ocupado por otro proceso
- **WHEN** se arranca el servicio con `PORT` igual a ese puerto
- **THEN** el proceso termina con un código distinto de 0
- **AND** su salida no anuncia que está escuchando
