# audit-scripts Specification

## Purpose

Permite listar, consultar y borrar los registros de auditoría desde la terminal, sin escribir peticiones HTTP a mano, y detectar los fallos por el código de salida.

## Requirements

### Requirement: Listado desde la terminal
`scripts/audit-list.sh [limit]` SHALL escribir en stdout la respuesta de `GET /audit` y salir con código 0. Si se indica `limit`, SHALL enviarlo a la API; si no, se aplica el valor por defecto de la API.

#### Scenario: Sin limit
- **GIVEN** 51 registros
- **WHEN** se ejecuta `scripts/audit-list.sh`
- **THEN** stdout contiene un array JSON con los 50 más recientes, del más reciente al más antiguo
- **AND** stderr está vacío y el código de salida es 0

#### Scenario: Con limit
- **GIVEN** 51 registros
- **WHEN** se ejecuta `scripts/audit-list.sh 2`
- **THEN** stdout contiene un array JSON con los 2 más recientes y el código de salida es 0

#### Scenario: Sin registros
- **GIVEN** una auditoría vacía
- **WHEN** se ejecuta `scripts/audit-list.sh`
- **THEN** stdout es `[]` y el código de salida es 0

### Requirement: Limit inválido
Si la API rechaza el `limit`, `audit-list.sh` SHALL mostrar su error y salir con código 1. El valor MUST NOT alterar el resto de la petición.

#### Scenario: Valores inválidos
- **WHEN** se ejecuta `scripts/audit-list.sh` con `0`, `101`, `abc`, `""` o `"5&limit=6"`
- **THEN** stderr contiene el JSON de la API con `error.code` igual a `VALIDATION_ERROR`
- **AND** stdout está vacío y el código de salida es 1

#### Scenario: El valor no añade parámetros
- **GIVEN** 2 registros
- **WHEN** se ejecuta `scripts/audit-list.sh "1&otro=x"`
- **THEN** stderr contiene `VALIDATION_ERROR` y el código de salida es 1

### Requirement: Detalle desde la terminal
`scripts/audit-get.sh <id>` SHALL escribir en stdout la respuesta de `GET /audit/:id` y salir con código 0.

#### Scenario: Registro con objetivo
- **GIVEN** un registro con id `11111111-1111-4111-8111-111111111111` y objetivo (0,40)
- **WHEN** se ejecuta `scripts/audit-get.sh 11111111-1111-4111-8111-111111111111`
- **THEN** stdout contiene el mismo JSON que `GET /audit/11111111-1111-4111-8111-111111111111`, con `result` igual a `{"x":0,"y":40}`
- **AND** stderr está vacío y el código de salida es 0

#### Scenario: Registro sin objetivo
- **GIVEN** un registro sin objetivo con id `22222222-2222-4222-8222-222222222222`
- **WHEN** se ejecuta `scripts/audit-get.sh 22222222-2222-4222-8222-222222222222`
- **THEN** stdout contiene `result` igual a `null` y `error.code` igual a `NO_TARGET_AVAILABLE`
- **AND** el código de salida es 0, porque la consulta ha funcionado

### Requirement: Borrado desde la terminal
`scripts/audit-delete.sh <id>` SHALL borrar el registro, escribir `Deleted <id>` en stdout y salir con código 0. MUST NOT afectar a los demás registros.

#### Scenario: Borrado
- **GIVEN** dos registros con ids `11111111-1111-4111-8111-111111111111` y `22222222-2222-4222-8222-222222222222`
- **WHEN** se ejecuta `scripts/audit-delete.sh 11111111-1111-4111-8111-111111111111`
- **THEN** stdout es `Deleted 11111111-1111-4111-8111-111111111111`, stderr está vacío y el código de salida es 0
- **AND** `GET /audit` devuelve solo el registro `22222222-2222-4222-8222-222222222222`

#### Scenario: Borrar dos veces
- **GIVEN** un registro con id `11111111-1111-4111-8111-111111111111`
- **WHEN** se ejecuta dos veces `scripts/audit-delete.sh 11111111-1111-4111-8111-111111111111`
- **THEN** la primera sale con código 0 y la segunda con código 1 y `AUDIT_RECORD_NOT_FOUND` en stderr

### Requirement: Registro inexistente desde la terminal
Si no hay ningún registro con el id indicado, o el id no es un UUID, `audit-get.sh` y `audit-delete.sh` SHALL mostrar en stderr el error `AUDIT_RECORD_NOT_FOUND` de la API, dejar stdout vacío y salir con código 1.

#### Scenario: Id válido que no existe
- **WHEN** se ejecutan `scripts/audit-get.sh` y `scripts/audit-delete.sh` con `33333333-3333-4333-8333-333333333333`, sin ningún registro con ese id
- **THEN** en los dos casos stderr contiene el JSON de la API con `error.code` igual a `AUDIT_RECORD_NOT_FOUND`
- **AND** stdout está vacío y el código de salida es 1

#### Scenario: Id con formato inválido
- **GIVEN** un registro con id `11111111-1111-4111-8111-111111111111`
- **WHEN** se ejecutan los dos scripts con `abc`, `%zz`, `?limit=1`, `../audit` y `11111111-1111-4111-8111-111111111111?x`
- **THEN** en todos los casos stderr contiene `AUDIT_RECORD_NOT_FOUND`, stdout está vacío y el código de salida es 1
- **AND** el registro sigue existiendo

### Requirement: Argumentos incorrectos
Si falta el id, está vacío o sobran argumentos, el script SHALL escribir su forma de uso en stderr y salir con código 2. MUST NOT llamar a la API.

#### Scenario: Falta el id
- **WHEN** se ejecutan `scripts/audit-get.sh` y `scripts/audit-delete.sh` sin argumentos o con `""`
- **THEN** stderr es `Usage: audit-get.sh <id>` o `Usage: audit-delete.sh <id>`, según el script
- **AND** stdout está vacío, el código de salida es 2 y la API no recibe ninguna petición

#### Scenario: Sobran argumentos
- **WHEN** se ejecutan `scripts/audit-list.sh 1 2`, `scripts/audit-get.sh a b` y `scripts/audit-delete.sh a b`
- **THEN** stderr contiene `Usage:`, el código de salida es 2 y la API no recibe ninguna petición

### Requirement: API no disponible
Si la API no responde en 10 segundos o no se puede conectar con ella, los scripts SHALL escribir en stderr un mensaje con la dirección usada, dejar stdout vacío y salir con código 1.

#### Scenario: API parada
- **GIVEN** un puerto en el que no escucha nadie, por ejemplo `API_URL=http://127.0.0.1:1`
- **WHEN** se ejecutan `scripts/audit-list.sh`, y `scripts/audit-get.sh` y `scripts/audit-delete.sh` con `11111111-1111-4111-8111-111111111111`
- **THEN** en los tres casos stderr contiene `Could not get a response from the API at http://127.0.0.1:1`
- **AND** stdout está vacío y el código de salida es 1

#### Scenario: API que no contesta
- **GIVEN** un servidor que acepta la conexión y nunca responde
- **WHEN** se ejecuta `scripts/audit-list.sh`
- **THEN** termina pasados 10 segundos, con un margen de 2, con el mismo mensaje y código de salida 1

### Requirement: Dirección de la API
Los scripts SHALL llamar a la dirección de la variable de entorno `API_URL`, con o sin barra final, o a `http://localhost:8888` si no está definida.

#### Scenario: Dirección configurada
- **GIVEN** la API en un puerto libre, por ejemplo 9999, con un registro
- **WHEN** se ejecuta `scripts/audit-list.sh` con `API_URL` igual a `http://localhost:9999` y a `http://localhost:9999/`
- **THEN** en los dos casos stdout contiene ese registro y el código de salida es 0

#### Scenario: Dirección por defecto
- **WHEN** se ejecuta `scripts/audit-list.sh` sin `API_URL`
- **THEN** la petición se envía a `http://localhost:8888/audit`

### Requirement: Formato de la salida
Los scripts SHALL mostrar el JSON de la API indentado si `jq` está instalado, y en una línea, tal como lo envía la API, si no lo está. El contenido y el código de salida MUST ser los mismos en los dos casos.

#### Scenario: Con jq
- **GIVEN** `jq` instalado y un registro con objetivo (0,40)
- **WHEN** se ejecuta `scripts/audit-get.sh` con su id
- **THEN** stdout ocupa varias líneas e incluye la línea `  "result": {`

#### Scenario: Sin jq
- **GIVEN** un `PATH` sin `jq` y un registro con objetivo (0,40)
- **WHEN** se ejecuta `scripts/audit-get.sh` con su id
- **THEN** stdout es una sola línea, igual al texto de la respuesta de `GET /audit/:id`
- **AND** stderr está vacío y el código de salida es 0

#### Scenario: Error con y sin jq
- **WHEN** se ejecuta `scripts/audit-get.sh abc` con `jq` y sin `jq`
- **THEN** en los dos casos stderr contiene un JSON igual a `{"error":{"code":"AUDIT_RECORD_NOT_FOUND","message":"Audit record not found"}}` y el código de salida es 1
- **AND** ocupa varias líneas con `jq` y una sola sin `jq`
