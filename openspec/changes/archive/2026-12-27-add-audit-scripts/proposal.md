# Proposal

## Why

El enunciado pide scripts para listar los últimos cálculos, ver el detalle de uno y borrarlo, y un pequeño manual de ejecución. La API ya lo permite por HTTP, pero no hay scripts y `README.md` solo tiene una línea.

## What Changes

- `scripts/audit-list.sh [limit]`, `scripts/audit-get.sh <id>` y `scripts/audit-delete.sh <id>`, en Bash y con `curl`, contra `API_URL` (`http://localhost:8888` por defecto). Con `jq`, el JSON sale indentado; sin él, tal como lo envía la API.
- `README.md` pasa a ser el manual de ejecución y sustituye al actual. Contenido:
  - requisitos, arranque con Docker Compose y alternativa en local;
  - `tests.sh`, `npm test` y lint;
  - los tres scripts, con ejemplos;
  - endpoints, con ejemplos de petición y respuesta, y códigos de error;
  - arquitectura, cómo añadir un protocolo y decisiones principales;
  - enlace a `docs/BITACORA.md`.
- `openspec/config.yaml` recoge las decisiones nuevas sobre los scripts y sus tests.

### Decisiones tomadas al preparar esta propuesta

Son respuestas tuyas:

- **El `limit` lo valida la API.** El script lo envía y muestra su 400. La regla de 1 a 100 queda en un solo sitio.
- **Los errores de la API salen por stderr como JSON**, con stdout vacío.
- **Códigos de salida:** 0 si va bien, 1 si la API responde un error o no responde, y 2 si los argumentos son incorrectos.
- **`audit-delete.sh` confirma** con `Deleted <id>`.

### Supuestos

- **SUPUESTO 1.** Un id vacío (`""`) cuenta como id ausente: código 2. Un argumento de más también da código 2. En ninguno de los dos casos se llama a la API.
- **SUPUESTO 2.** Un `limit` vacío (`audit-list.sh ""`) sí se envía, y la API responde 400. No equivale a no indicarlo.
- **SUPUESTO 3.** Los scripts esperan como máximo 10 segundos. La API ya limita a 5 cada operación con Mongo.
- **SUPUESTO 4.** `API_URL` admite una barra final.
- **SUPUESTO 5.** Los mensajes propios de los scripts están en inglés, como los de la API. El README está en español.
- **SUPUESTO 6.** Si la máquina no tiene `jq`, los tests de la salida indentada se marcan como omitidos y no fallan, porque `jq` es opcional. `bash` y `curl` sí son obligatorios.

### Fuera de alcance

- Cambios en `src`, en los endpoints o en su contrato.
- Un script para `POST /radar`, borrado masivo, filtros, opciones como `--help` y salida en tabla.
- Scripts para Windows sin Bash.
- Generar OpenAPI, una colección de Postman o integración continua.
- Dependencias nuevas, tampoco `shellcheck`.

## Capabilities

### New Capabilities

- `audit-scripts`: consulta y borrado de los registros de auditoría desde la terminal, con su salida, sus errores y sus códigos de salida.

### Modified Capabilities

Ninguna. El README no define comportamiento del sistema, así que no tiene spec: sus criterios de aceptación están en `tasks.md`.

## Impact

- **Ficheros nuevos:** los tres scripts, `scripts/audit-common.sh` con lo que comparten, y `tests/integration/audit-scripts.test.ts`.
- **Ficheros modificados:** `README.md` y `openspec/config.yaml`.
- **Tests:** `npm test` pasa a necesitar `bash` y `curl`. `npm run test:unit` no cambia.
- **Dependencias de npm:** ninguna nueva.
