# Proposal

## Why

El repositorio solo tiene dependencias instaladas y casos oficiales: no hay código, ni compilación, ni forma de ejecutar tests. Los tres cambios siguientes necesitan una base común que arranque, falle siempre con el mismo formato e impida desde el primer día que el dominio dependa de librerías externas.

## What Changes

- TypeScript con `strict`, ESLint, Prettier y Jest configurados.
- Scripts de npm: `dev`, `build`, `start`, `lint`, `test`, `test:unit` y `test:acceptance`.
- `test:acceptance` lanza `tests/official/tests.sh` contra la API ya levantada en el puerto 8888. **Fallará hasta `add-target-selection`**, porque `POST /radar` todavía no existe.
- Regla de ESLint que impide importar `express`, `mongodb` o `zod` desde cualquier carpeta `domain`.
- `createApp`, `bootstrap` y `server`, que escucha en `PORT` (8888 por defecto).
- Middleware central de errores con el cuerpo `{"error":{"code","message"}}` para cuatro casos: ruta inexistente, JSON mal formado, cuerpo demasiado grande y error inesperado.
- `Dockerfile` y `compose.yaml` solo con la API.
- Campo `engines` en `package.json` con la versión de Node ya cerrada.

### Supuestos

- **SUPUESTO 1.** El JSON se interpreta antes de buscar la ruta. Un JSON mal formado enviado a una ruta inexistente responde 400, no 404.
- **SUPUESTO 2.** El límite de 100 kB equivale a 102.400 bytes: ese tamaño exacto se acepta y un byte más da 413.
- **SUPUESTO 3.** Una ruta conocida con un método no previsto responde 404 `ROUTE_NOT_FOUND`, porque el contrato no incluye 405.
- **SUPUESTO 4.** Un cuerpo ilegible por su charset o su `Content-Encoding` responde 400 `VALIDATION_ERROR`, porque el contrato no incluye 415.
- **SUPUESTO 5.** Si `PORT` no es un entero de 1 a 65535, o el puerto está ocupado, el proceso termina con error en lugar de usar otro puerto.
- **SUPUESTO 6.** Los errores inesperados se escriben en la salida de error del proceso, para poder diagnosticarlos sin exponerlos al cliente.

### Fuera de alcance

- Cualquier endpoint, incluidos `/radar`, `/audit` y uno de salud, que no figura en el contrato.
- Lógica, entidades o carpetas vacías de `radar` y `audit`.
- Traducción de errores de dominio y rechazo de un `Content-Type` que no sea JSON: llegan con el primer endpoint, en `add-target-selection`.
- MongoDB, `MONGODB_URI`, el volumen y el cierre en SIGTERM: `add-audit-log`.
- `.env.example`: se propone para `add-audit-log`, cuando existan las dos variables que debe documentar.
- Scripts de auditoría y manual de `README.md`: `add-audit-scripts`.
- Integración continua, hooks de git y cambios de dependencias.

## Capabilities

### New Capabilities

- `http-errors`: formato común y códigos de los errores HTTP que no dependen de ningún endpoint.
- `service-startup`: arranque del servicio, puerto de escucha y fallo explícito si no puede arrancar.

### Modified Capabilities

Ninguna.

## Impact

- **Código nuevo:** `src/` y `tests/`. `tests/official` no se modifica.
- **Configuración nueva:** TypeScript, ESLint, Prettier, Jest y Docker.
- **`package.json`:** scripts y `engines`. Las dependencias necesarias ya están instaladas.
- **API:** ningún endpoint. Toda petición bien formada responde 404 `ROUTE_NOT_FOUND`.
