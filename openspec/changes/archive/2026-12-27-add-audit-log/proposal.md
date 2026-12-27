# Proposal

## Why

`POST /radar` ya decide el objetivo, pero no deja rastro. El enunciado exige guardar cada petición y su resultado en una base de datos persistente, y poder listarlos, consultarlos y borrarlos por HTTP.

## What Changes

- Cada cálculo se guarda en MongoDB, con y sin objetivo, junto a la petición normalizada (`request`) y el JSON recibido (`originalRequest`). Las peticiones rechazadas con 400 no se guardan.
- Si el guardado falla, `POST /radar` responde 500 sin el objetivo. En los demás casos responde lo mismo que hoy, con el mismo texto exacto.
- `GET /audit`, `GET /audit/:id` y `DELETE /audit/:id`, con el error nuevo 404 `AUDIT_RECORD_NOT_FOUND`.
- **BREAKING**: el servicio necesita MongoDB para arrancar. Si no está disponible, termina con error.
- Variable `MONGODB_URI`, `.env.example` y cierre ordenado con SIGTERM.
- Docker Compose añade Mongo con volumen y healthcheck. La API espera a que Mongo esté listo.

### Decisiones tomadas al preparar esta propuesta

Las cuatro primeras son respuestas tuyas, la quinta es una corrección tuya y la última sale de una comprobación.

- **Test de arranque.** `server.test.ts` también usa `mongodb-memory-server`, porque prueba el proceso real y este ya no arranca sin Mongo. Los casos de uso y los endpoints siguen sin base de datos.
- **`originalRequest` como texto JSON.** Guardado como documento, una clave con `\u0000` o un JSON de unos 180 niveles en un campo desconocido haría fallar el guardado, y una petición válida respondería 500. La API lo devuelve siempre como JSON, no como texto.
- **Límite de 5 segundos** para conectar al arrancar y para cada operación.
- **`request` es lo que usa el cálculo**: `protocols` siempre lista, sin duplicados y en el orden recibido; `allies` siempre presente, con 0 si faltaba; sin campos desconocidos. El `protocols` de `GET /audit` es ese mismo.
- **Node 26 como mínimo.** En Node 24, `JSON.stringify` falla con un JSON de unos 5.000 niveles, que cabe en 100 kB, y una petición válida respondería 500. Ya está cambiado en `package.json`, `Dockerfile` y `openspec/config.yaml`.
- **Id mal codificado.** `GET /audit/%zz` daría hoy 500, porque Express falla al interpretar la dirección. Se responde 404, como cualquier otro id con formato inválido.

### Supuestos

- **SUPUESTO 1.** `limit` solo admite dígitos. Vacío, repetido, `5.0` o `+5` dan 400. Otros parámetros de la URL se ignoran.
- **SUPUESTO 2.** Si dos registros tienen la misma fecha, al milisegundo, se ordenan por `id` descendente. Así el listado es siempre el mismo.
- **SUPUESTO 3.** El id se acepta en mayúsculas o minúsculas.
- **SUPUESTO 4.** `npm run dev` y `npm start` leen `.env` si existe, con una opción de Node y sin dependencias nuevas. Las variables ya definidas en el entorno tienen prioridad.
- **SUPUESTO 5.** Compose publica Mongo solo en `127.0.0.1:27017`, para poder usar `npm run dev` con el valor por defecto de `MONGODB_URI`.
- **SUPUESTO 6.** Una `MONGODB_URI` vacía o mal formada impide arrancar. El mensaje nombra la variable y nunca muestra su valor, que puede contener una contraseña.
- **SUPUESTO 7.** Con SIGTERM se terminan las peticiones en curso, se cierra Mongo y el proceso sale con código 0.
- **SUPUESTO 8.** Un número que JSON no puede volver a escribir, como `1e400` en un campo desconocido, aparece como `null` en `originalRequest`.

### Fuera de alcance

- Scripts de auditoría y manual de `README.md`.
- Paginación, filtros, borrado masivo y caducidad de registros.
- Autenticación, tanto en la API como en Mongo.
- Reintentos o cola si falla el guardado.
- Endpoint de salud e índices de Mongo.

## Capabilities

### New Capabilities

- `audit-log`: qué cálculos se registran, con qué datos, y cómo se listan, consultan y borran por HTTP.

### Modified Capabilities

- `radar-endpoint`: el objetivo solo se entrega si el cálculo queda registrado.
- `service-startup`: el arranque depende de MongoDB, con su configuración, su cierre ordenado y Docker Compose.

## Impact

- **API:** tres endpoints nuevos. El contrato de `POST /radar` solo gana el 500 por fallo de guardado.
- **Código nuevo:** `src/audit/` con sus tres capas y la conexión a Mongo.
- **Código modificado:** `SelectTarget` pasa a ser asíncrono y recibe la petición original; también cambian `radar-router.ts`, `bootstrap.ts`, `server.ts`, `config.ts` y la tabla de errores del middleware.
- **Tests existentes que cambian:** `select-target.test.ts`, `radar.test.ts`, `config.test.ts`, `error-translation.test.ts` y `server.test.ts`.
- **Entorno:** Node 26 o superior, `compose.yaml`, `.env.example` y los scripts `dev` y `start`.
- **`openspec/config.yaml`:** se añaden las decisiones de arriba y se corrige la regla de tests con base de datos.
- **Dependencias:** ninguna nueva. `mongodb` y `mongodb-memory-server` ya están instalados.
