# Lando: módulo de selección de objetivos YVH

API HTTP que recibe un escaneo de puntos y unos protocolos, devuelve la coordenada que debe atacar el droide y guarda cada cálculo en MongoDB para auditarlo.

## Requisitos

- Docker con Docker Compose, `bash` y `curl`.
- `jq`, opcional: los scripts lo usan para indentar el JSON.
- Node.js 26 o superior, solo para arrancar en local, los tests y el lint.

## Arranque con Docker Compose

```bash
docker compose up --build --detach --wait
```

La API queda en `http://localhost:8888`. Para comprobarlo:

```bash
curl -X POST http://localhost:8888/radar \
  -H 'Content-Type: application/json' \
  -d '{"protocols":["avoid-mech"],"scan":[{"coordinates":{"x":0,"y":40},"enemies":{"type":"soldier","number":10}}]}'
```

```json
{"x":0,"y":40}
```

Para pararla:

```bash
docker compose down
```

Los registros se conservan en un volumen. `docker compose down --volumes` también los borra.

## Arranque en local

Usa el mismo puerto 8888: antes hay que parar la API de Docker Compose. Este ejemplo solo toma de Compose la base de datos.

```bash
docker compose up --detach --wait mongo
npm ci
npm run dev
```

Para ejecutar la versión compilada, `npm run build` y `npm start`.

| Variable | Por defecto |
| --- | --- |
| `PORT` | `8888` |
| `MONGODB_URI` | `mongodb://localhost:27017/yvh` |

Se pueden cambiar en el entorno o en un fichero `.env`, copiando `.env.example`. Si MongoDB no está disponible, el servicio termina con error.

## Pruebas

Casos oficiales, con la API levantada en el puerto 8888. Añaden 13 registros a la auditoría.

```bash
./tests/official/tests.sh
```

Tests y lint, después de `npm ci`. No necesitan la API ni Docker.

```bash
npm test
npm run test:unit
npm run lint
```

`npm test` descarga MongoDB la primera vez, para los dos ficheros que prueban la persistencia real. `npm run test:unit` no usa base de datos.

## Scripts de auditoría

| Script | Qué hace |
| --- | --- |
| `./scripts/audit-list.sh [limit]` | Lista los últimos cálculos: 50, o los que indique `limit` (de 1 a 100) |
| `./scripts/audit-get.sh <id>` | Muestra el detalle de un cálculo |
| `./scripts/audit-delete.sh <id>` | Borra un cálculo |

Los ejemplos parten de una auditoría con dos cálculos: los dos `POST /radar` de este manual, el del arranque y después el que no tiene objetivo. Los ids y las fechas son de una ejecución real; en la tuya serán otros.

```bash
./scripts/audit-list.sh 1
```

```json
[
  {
    "id": "51b8e063-18b3-4132-8899-afcd65486782",
    "protocols": [
      "closest-enemies"
    ],
    "result": null,
    "createdAt": "2026-12-27T13:39:23.950Z",
    "error": {
      "code": "NO_TARGET_AVAILABLE",
      "message": "No scanned point can be attacked"
    }
  }
]
```

```bash
./scripts/audit-get.sh 3f7962dd-5bf2-42d1-9b00-c36f9cc383dd
./scripts/audit-delete.sh 3f7962dd-5bf2-42d1-9b00-c36f9cc383dd
```

El primero muestra el JSON de `GET /audit/:id`, y el segundo:

```text
Deleted 3f7962dd-5bf2-42d1-9b00-c36f9cc383dd
```

- Llaman a `http://localhost:8888`. Para otra dirección: `API_URL=http://localhost:9999 ./scripts/audit-list.sh`.
- Los errores salen por stderr. Código de salida: 0 si va bien, 1 si la API responde un error o no responde, 2 si los argumentos son incorrectos.
- Si se pierde el permiso de ejecución: `bash scripts/audit-list.sh`.

## Endpoints

### `POST /radar`

- `protocols`: un protocolo o una lista. Disponibles: `closest-enemies`, `furthest-enemies`, `assist-allies`, `avoid-crossfire`, `prioritize-mech` y `avoid-mech`.
- `scan`: lista de puntos con `coordinates`, `enemies` (`type` es `soldier` o `mech`) y `allies`, opcional.

Responde 200 con el objetivo, como en el ejemplo del arranque. Si ningún punto puede atacarse, 404:

```bash
curl -X POST http://localhost:8888/radar \
  -H 'Content-Type: application/json' \
  -d '{"protocols":["closest-enemies"],"scan":[]}'
```

```json
{"error":{"code":"NO_TARGET_AVAILABLE","message":"No scanned point can be attacked"}}
```

### `GET /audit`

Del más reciente al más antiguo. `limit` va de 1 a 100 y vale 50 por defecto.

```bash
curl 'http://localhost:8888/audit?limit=2'
```

```json
[{"id":"51b8e063-18b3-4132-8899-afcd65486782","protocols":["closest-enemies"],"result":null,"createdAt":"2026-12-27T13:39:23.950Z","error":{"code":"NO_TARGET_AVAILABLE","message":"No scanned point can be attacked"}},{"id":"3f7962dd-5bf2-42d1-9b00-c36f9cc383dd","protocols":["avoid-mech"],"result":{"x":0,"y":40},"createdAt":"2026-12-27T13:39:23.861Z"}]
```

### `GET /audit/:id`

`request` es la petición normalizada que usó el cálculo, y `originalRequest`, el JSON recibido.

```bash
curl http://localhost:8888/audit/51b8e063-18b3-4132-8899-afcd65486782
```

```json
{"id":"51b8e063-18b3-4132-8899-afcd65486782","request":{"protocols":["closest-enemies"],"scan":[]},"originalRequest":{"protocols":["closest-enemies"],"scan":[]},"result":null,"createdAt":"2026-12-27T13:39:23.950Z","error":{"code":"NO_TARGET_AVAILABLE","message":"No scanned point can be attacked"}}
```

### `DELETE /audit/:id`

Responde 204 sin cuerpo.

```bash
curl -X DELETE http://localhost:8888/audit/51b8e063-18b3-4132-8899-afcd65486782
```

### Errores

Todos tienen el cuerpo `{"error":{"code","message"}}`.

| Estado | `code` | Cuándo |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Petición mal formada, protocolos incompatibles, `limit` inválido o `Content-Type` incorrecto |
| 400 | `UNKNOWN_PROTOCOL` | Algún protocolo no existe |
| 404 | `NO_TARGET_AVAILABLE` | Ningún punto puede atacarse |
| 404 | `AUDIT_RECORD_NOT_FOUND` | El registro no existe o el id no es un UUID |
| 404 | `ROUTE_NOT_FOUND` | La ruta no existe |
| 413 | `PAYLOAD_TOO_LARGE` | El cuerpo supera los 100 kB |
| 500 | `INTERNAL_ERROR` | Fallo inesperado, también si no se puede guardar el cálculo |

## Arquitectura

DDD y hexagonal, con dos módulos: `src/radar` decide el objetivo y `src/audit` guarda y consulta los cálculos. Cada uno tiene tres capas, y las dependencias apuntan siempre hacia dentro:

- `domain`: reglas y puertos en TypeScript puro.
- `application`: un caso de uso por acción.
- `infrastructure`: Express, Zod y MongoDB.

`src/bootstrap.ts` une las piezas y `src/server.ts` conecta a MongoDB y escucha.

Cada protocolo es una estrategia que declara su fase. Se aplican siempre en este orden, sin importar el de la petición:

1. **Filtro**: descarta puntos (`avoid-mech`, `avoid-crossfire`, y siempre los que están a más de 100 m o no tienen enemigos).
2. **Preferencia**: se queda con los que cumplen, si hay alguno (`prioritize-mech` y después `assist-allies`).
3. **Ordenación**: por distancia (`closest-enemies`, `furthest-enemies`).

### Añadir un protocolo

1. Crear su clase, por ejemplo `src/radar/domain/protocols/avoid-soldiers.ts`:

   ```ts
   import type { ScanPoint } from '../scan-point';
   import type { FilterProtocol } from '../targeting-protocol';

   export class AvoidSoldiers implements FilterProtocol {
     readonly name = 'avoid-soldiers';
     readonly phase = 'filter';
     readonly incompatibleWith = ['avoid-mech'];

     accepts(point: ScanPoint): boolean {
       return point.enemies.type !== 'soldier';
     }
   }
   ```

2. Importarla en `src/radar/domain/protocols/index.ts` y añadir `new AvoidSoldiers()` a `TARGETING_PROTOCOLS`.

No hay que tocar el selector, la validación ni los endpoints.

## Decisiones principales

- La distancia se mide desde (0,0). Un punto a 100 m exactos es válido.
- En un empate de distancia gana el punto con más enemigos y, si persiste, el primero del escaneo.
- Sin protocolo de ordenación gana el primer punto válido del escaneo.
- Los protocolos incompatibles se rechazan con 400 en lugar de elegir uno en silencio.
- Se auditan los cálculos con y sin objetivo, pero no las peticiones rechazadas con 400.
- Si el cálculo no se puede guardar, la API responde 500 y no entrega el objetivo.
- Se usa el driver nativo de MongoDB, sin Mongoose, para mantener el dominio separado de la persistencia.

El resto de decisiones, sus motivos y el uso de IA están en la [bitácora](docs/BITACORA.md).
