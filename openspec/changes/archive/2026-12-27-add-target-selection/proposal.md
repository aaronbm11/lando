# Proposal

## Why

El servicio arranca y falla de forma controlada, pero todavía no hace lo que pide la misión: decidir qué punto debe atacar el droide. Este cambio entrega esa decisión en `POST /radar` y deja en verde los 13 casos oficiales.

## What Changes

- `POST /radar`: recibe `protocols` y `scan`, y devuelve la coordenada del objetivo con el texto exacto `{"x":0,"y":40}`.
- Los seis protocolos del enunciado, aplicados por fases (filtro, preferencia, ordenación) y nunca en el orden del array.
- Dos filtros siempre activos: alcance máximo de 100 y puntos sin enemigos.
- Las parejas de protocolos incompatibles se rechazan como regla de negocio, en el dominio. Cada protocolo declara las suyas, salvo entre protocolos de ordenación: dos juntos se rechazan siempre por su fase. Añadir un protocolo no obliga a tocar `TargetSelector`.
- Errores nuevos: 400 `UNKNOWN_PROTOCOL` y 404 `NO_TARGET_AVAILABLE`. `VALIDATION_ERROR` pasa a cubrir también el contenido de la petición y un `Content-Type` que no sea JSON.
- El middleware central traduce los errores de dominio a HTTP.
- Regla de ESLint `@typescript-eslint/no-floating-promises`.
- `npm run test:acceptance` pasa a terminar bien.

### Decisiones tomadas al preparar esta propuesta

- **Decimales.** El cuadrado de la distancia se redondea a 6 decimales antes de compararlo, tanto en el límite como en los empates. Sin redondeo, (7.584, 99.712), que está exactamente a 100, se descartaría.
- **Varios fallos a la vez.** Se comprueba primero la forma de la petición, después los protocolos desconocidos y al final las parejas incompatibles. Todo ello antes de buscar objetivo.
- **Mensajes.** Indican el campo que falla y qué se esperaba, pero nunca repiten el valor recibido.
- **Texto vacío.** `""` y `[""]` en `protocols` son `VALIDATION_ERROR`, no `UNKNOWN_PROTOCOL`.
- **Un solo protocolo de ordenación.** Dos protocolos de ordenación distintos en la misma petición son incompatibles por su fase, aunque ninguno lo declare.

### Supuestos

- **SUPUESTO 1.** Los nombres de protocolo se comparan de forma exacta: `Avoid-Mech` es un protocolo desconocido.
- **SUPUESTO 2.** Si la petición tiene varios fallos de forma, el mensaje describe solo el primero.
- **SUPUESTO 3.** Una cantidad mayor que 9007199254740991 se rechaza con `VALIDATION_ERROR`, porque a partir de ahí JavaScript no representa los enteros con exactitud.
- **SUPUESTO 4.** El `Content-Type` se comprueba solo en `POST /radar`. Una ruta inexistente sigue respondiendo 404 sea cual sea su `Content-Type`.
- **SUPUESTO 5.** Una petición sin `Content-Type` se trata como un `Content-Type` incorrecto, y `application/json` admite parámetros como `charset=utf-8`.

### Fuera de alcance

- Auditoría, MongoDB y `originalRequest`: llegan en `add-audit-log`. Hasta entonces, los cálculos no quedan registrados.
- `GET /audit`, `GET /audit/:id` y `DELETE /audit/:id`.
- Scripts de auditoría y manual de `README.md`: `add-audit-scripts`.
- Protocolos que no estén en el enunciado y fases nuevas.
- Una regla de lint que vigile los imports entre capas.

## Capabilities

### New Capabilities

- `target-selection`: reglas que deciden qué punto de un escaneo debe atacarse según los protocolos pedidos.
- `radar-endpoint`: contrato HTTP de `POST /radar`, es decir, qué peticiones acepta, qué responde y con qué errores.

### Modified Capabilities

Ninguna. El formato y los códigos de `http-errors` no cambian; los errores nuevos de `POST /radar` se especifican en `radar-endpoint`.

## Impact

- **API:** primer endpoint del servicio, `POST /radar`.
- **Código nuevo:** `src/radar/` con sus tres capas, y `src/shared/domain/` con la clase base de los errores de dominio.
- **Código modificado:** el middleware de errores, `bootstrap.ts`, `eslint.config.mjs` y `tests/integration/domain-purity.test.ts`. Este último dejaría de funcionar con la regla nueva de ESLint (ver design.md).
- **`openspec/config.yaml`:** se añaden las cinco decisiones de arriba, para que los cambios siguientes las respeten.
- **Dependencias:** ninguna nueva. Zod ya está instalado.
