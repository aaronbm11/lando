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
- **GIVEN** una base de datos disponible en `MONGODB_URI`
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
- **GIVEN** un puerto ocupado por otro proceso y una base de datos disponible en `MONGODB_URI`
- **WHEN** se arranca el servicio con `PORT` igual a ese puerto
- **THEN** el proceso termina con un código distinto de 0
- **AND** su salida no anuncia que está escuchando

### Requirement: Dirección de la base de datos
El servicio SHALL conectarse a la base de datos indicada por la variable de entorno `MONGODB_URI`, o a `mongodb://localhost:27017/yvh` si no está definida.

#### Scenario: Valor por defecto
- **WHEN** se obtiene la configuración sin `MONGODB_URI` definida
- **THEN** la dirección es `mongodb://localhost:27017/yvh`

#### Scenario: Valor configurado
- **WHEN** se obtiene la configuración con `MONGODB_URI` igual a `mongodb://mongo:27017/yvh`
- **THEN** la dirección es `mongodb://mongo:27017/yvh`

### Requirement: Dirección inválida
Si `MONGODB_URI` está definida pero vacía o mal formada, el servicio MUST terminar con un código de salida distinto de 0 y un mensaje que nombre `MONGODB_URI` sin mostrar su valor.

#### Scenario: Valores inválidos
- **WHEN** se arranca el servicio con `MONGODB_URI` igual a un texto vacío o a `http://user:secreto@host`
- **THEN** el proceso termina con un código distinto de 0
- **AND** su salida de error nombra `MONGODB_URI` y no contiene `secreto`

### Requirement: Base de datos no disponible al arrancar
Si no puede conectarse a la base de datos en 5 segundos, el servicio MUST terminar con un código de salida distinto de 0, sin llegar a escuchar y sin mostrar las credenciales de `MONGODB_URI`.

#### Scenario: Nadie escucha en la dirección
- **WHEN** se arranca el servicio con `MONGODB_URI` igual a `mongodb://user:secreto@127.0.0.1:1/yvh`
- **THEN** el proceso termina con un código distinto de 0
- **AND** su salida de error nombra MongoDB y no contiene `secreto`
- **AND** su salida no anuncia que está escuchando

### Requirement: Cierre ordenado
Al recibir SIGTERM, el servicio SHALL dejar de aceptar conexiones, terminar las peticiones en curso, cerrar la conexión con la base de datos y salir con código 0.

#### Scenario: Sin peticiones en curso
- **GIVEN** el servicio escuchando
- **WHEN** recibe SIGTERM
- **THEN** el proceso termina con código 0

#### Scenario: Petición en curso
- **GIVEN** el servicio escuchando y una petición a `POST /radar` con el ejemplo del enunciado enviada a medias
- **WHEN** recibe SIGTERM y después llega el resto de la petición
- **THEN** la respuesta es 200 con el texto exacto `{"x":0,"y":40}`
- **AND** el proceso termina con código 0

### Requirement: Arranque con Docker Compose
`docker compose up` SHALL levantar la API y la base de datos, y la API MUST NOT arrancar hasta que la base de datos acepte operaciones. Los registros SHALL conservarse en un volumen al recrear los contenedores.

#### Scenario: Primer arranque
- **GIVEN** ningún contenedor ni volumen del proyecto
- **WHEN** se ejecuta `docker compose up --build --detach --wait`
- **THEN** el comando sale con código 0, la base de datos está `healthy` y `GET http://localhost:8888/audit` responde 200 con `[]`

#### Scenario: Los registros sobreviven a los contenedores
- **GIVEN** un registro creado con `POST /radar`
- **WHEN** se ejecutan `docker compose down` y `docker compose up --detach --wait`
- **THEN** `GET http://localhost:8888/audit` devuelve ese registro
