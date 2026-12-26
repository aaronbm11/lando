# Design

## Context

No hay código previo. Las dependencias ya están instaladas (TypeScript 6, Express 5.3, ESLint 10, Jest 30 con ts-jest 29.4) y el paquete es `commonjs`. Antes de escribir este diseño se comprobó, en un prototipo desechable fuera del repositorio, que esas versiones funcionan juntas. Lo marcado como *comprobado* sale de ahí. Docker no se ha probado.

## Goals / Non-Goals

**Goals:**
- Que los cambios siguientes añadan rutas sin modificar `createApp`.
- Probar los errores contra la app real, sin crear endpoints de prueba en producción.

**Non-Goals:**
- Diseñar la traducción de errores de dominio. Se decidirá con el primer error real.

## Decisions

### Estructura

```
src/
  server.ts                       lee el entorno y escucha
  bootstrap.ts                    construye las dependencias y llama a createApp
  app.ts                          createApp(deps)
  config.ts                       lee y valida PORT
  shared/infrastructure/http/     middlewares de error y de ruta inexistente
tests/
  unit/                           sin I/O
  integration/                    HTTP, arranque del proceso y regla de lint
  official/                       no se toca
```

Las carpetas `radar` y `audit` nacen con su primer fichero real. Descartado: crearlas ya con `.gitkeep`, porque no aportan nada verificable.

### `createApp({ routers })`

`createApp` recibe una lista de routers de Express y los monta entre el parser JSON y el middleware de ruta inexistente. En este cambio, `bootstrap` pasa una lista vacía. Los tests pasan un router que falla y así prueban el 500 en la app real.

Descartado:
- `createApp()` sin parámetros: contradice `createApp(deps)` y obligaría a probar los errores en una app distinta de la real.
- Una ruta de prueba activada por variable de entorno: es un endpoint fuera del contrato.

### Orden de la app

`express.json({ limit: '100kb' })` → routers → ruta inexistente → middleware de errores. El límite se escribe aunque coincida con el valor por defecto de Express, porque forma parte del contrato.

Descartado: montar el parser en cada ruta. Evitaría el SUPUESTO 1, pero sin endpoints no se podría probar el JSON mal formado y cada ruta tendría que acordarse de añadirlo.

### Clasificación de errores

| Error recibido | Respuesta |
| --- | --- |
| Del parser, `type` igual a `entity.too.large` | 413 `PAYLOAD_TOO_LARGE` |
| Otro con `status` 4xx y `expose` a `true` | 400 `VALIDATION_ERROR` |
| Cualquier otro | 500 `INTERNAL_ERROR`, y se escribe con `console.error` |

*Comprobado:* el parser devuelve 400 para el JSON mal formado, 415 para charset y compresión no admitidos, y 400 sin `type` para un gzip corrupto. Por eso la segunda fila no mira solo `entity.parse.failed`. Los mensajes son propios y fijos, porque el del parser puede repetir parte de la entrada. Si la respuesta ya había empezado, el error se delega en Express.

Descartado: devolver el `status` original, porque expondría un 415 que el contrato no contempla.

### Arranque

*Comprobado:* en Express 5, `listen` entrega los fallos, como el puerto ocupado, al mismo callback que el éxito. El callback debe mirar su argumento de error antes de anunciar que escucha. `config.ts` valida `PORT` a mano; usar Zod para un solo entero no compensa.

### TypeScript y Jest

- `tsconfig.json` cubre `src` y `tests`; `tsconfig.build.json` compila solo `src` a `dist`.
- `module: nodenext` con `isolatedModules: true`, que ts-jest pide para ese modo.
- *Comprobado:* con `isolatedModules`, Jest **no detecta errores de tipos**. Por eso `lint` incluye `tsc --noEmit`.

Descartado: ejecutar los tests con tsx y `node:test`, porque Jest es una decisión cerrada.

### Scripts de npm

| Script | Hace |
| --- | --- |
| `dev` | `tsx watch src/server.ts` |
| `build` | `tsc -p tsconfig.build.json` |
| `start` | `node dist/server.js` |
| `lint` | ESLint, `prettier --check` y `tsc --noEmit` |
| `test` | todo Jest |
| `test:unit` | Jest, solo `tests/unit` |
| `test:acceptance` | `bash tests/official/tests.sh`, con la API ya levantada |

`test:acceptance` no arranca la API. Descartado: levantarla desde el script, porque ocultaría contra qué se está probando. Prettier ignora `openspec`, `docs`, `tests/official` y los Markdown, para no reformatear textos literales ni ficheros oficiales.

### Regla de pureza del dominio

Se aplica a `src/*/domain/**/*.ts` y cubre también subrutas como `zod/v4`. *Comprobado:* `no-restricted-imports` detecta `import`, `import type` y `export ... from`, pero no `import('zod')` ni el tipo `import('mongodb').Db`. Se completa con `no-restricted-syntax`; `require()` ya lo prohíbe typescript-eslint.

El test lanza ESLint como proceso con código por la entrada estándar y una ruta ficticia. Así usa la configuración real sin dejar ficheros incorrectos en `src`.

Descartado: `eslint-plugin-import` o `dependency-cruiser`, porque añaden una dependencia para algo que ESLint ya resuelve. La regla no comprueba los imports entre capas; ampliarla sería otro cambio.

### Docker

- Imagen `node:24-alpine` en dos etapas: una compila y la final lleva solo dependencias de producción y `dist`, con el usuario `node`. Node 24 cumple `^22.24.0 || >=24`. Descartado: una sola etapa, porque incluiría herramientas de desarrollo.
- La etapa de compilación usa `npm ci --ignore-scripts`: `mongodb-memory-server` tiene un `postinstall` pensado para descargar MongoDB, que no hace falta para compilar.
- `compose.yaml` tiene un único servicio, `api`, con `8888:8888` e `init: true`. Sin `init`, Node como proceso 1 ignora SIGTERM y `docker compose down` esperaría hasta forzar el cierre.
- Sin healthcheck, porque no hay endpoint de salud en el contrato.

## Risks / Trade-offs

- [`test:acceptance` falla al cerrar este cambio] → Es lo esperado. Debe pasar al terminar `add-target-selection`.
- [Un error ajeno al parser con `status` 4xx y `expose` saldría como 400] → Hoy solo los produce el parser. Se revisará al añadir los errores de dominio.
- [`@types/node` es de la versión 26 y se admite Node 22] → Podría compilar una API que no exista en Node 22. Este cambio solo usa APIs básicas.
- [Los tests de arranque lanzan procesos y usan puertos] → Piden un puerto libre al sistema y cierran el proceso al terminar.
