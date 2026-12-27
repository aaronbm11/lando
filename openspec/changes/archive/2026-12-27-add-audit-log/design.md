# Design

## Context

`SelectTarget` es síncrono y no guarda nada. `server.ts` escucha sin depender de otros servicios, y `compose.yaml` solo tiene la API. El middleware traduce los errores de dominio con una tabla `code` → estado.

Lo marcado como *comprobado* se probó fuera del repositorio con el driver instalado (`mongodb` 8.0.0) y un MongoDB 8 desechable. La parte de Docker Compose no se ha probado: la verifica la tarea 5.2.

## Goals / Non-Goals

**Goals:**
- Que ningún camino de `POST /radar` entregue un resultado sin haberlo guardado antes.
- Que `audit` no conozca `radar`, y que Mongo solo aparezca en infraestructura y en el arranque.

**Non-Goals:**
- Una regla de lint que vigile los imports entre módulos.
- Consultar `originalRequest` desde Mongo.

## Decisions

### Estructura

```
src/
  audit/
    domain/
      audit-id.ts  audit-record.ts  audit-repository.ts  errors.ts
    application/
      list-audit-records.ts  get-audit-record.ts  delete-audit-record.ts
    infrastructure/
      audit-router.ts                  los tres endpoints
      list-audit-query.ts              esquema Zod de limit
      audit-response.ts                AuditRecord -> JSON del listado y del detalle
      in-memory-audit-repository.ts
      mongo-audit-repository.ts
      audit-document.ts                AuditRecord <-> documento de Mongo
      with-timeout.ts                  límite de 5 s por operación
  shared/infrastructure/mongo/connect.ts   crea y conecta el MongoClient
```

`InMemoryAuditRepository` está en `src` porque lo pide el alcance, pero producción no lo usa.

### `AuditRecord` y `AuditId`

`AuditRecord` contiene `id`, `request`, `originalRequest`, `outcome` y `createdAt`.

- `outcome` es una unión: `{ result: { x, y } }` o `{ result: null, error: { code, message } }`. Un registro con objetivo y error a la vez no compila.
- `AuditRecord.create(...)` genera el id y la fecha. El constructor recibe todos los datos, y lo usan el mapper de Mongo y los tests que necesitan fechas concretas.
- Los tipos de `request` se declaran en `audit/domain` como datos simples. `originalRequest` es `unknown`.
- `AuditId.generate()` usa `crypto.randomUUID()`, global en Node, sin imports. `AuditId.parse(text)` pasa a minúsculas y lanza `AuditRecordNotFoundError` si no es un UUID.

Descartado:
- Reutilizar `ScanPoint` y `Coordinates` en `AuditRecord`: `audit` dependería de `radar`, y un cambio en `radar` alteraría registros antiguos.
- Un `InvalidAuditIdError` propio: el contrato lo trata igual que un id inexistente.
- Un puerto de reloj: solo serviría para los tests, que ya pueden usar el constructor.

### Puerto `AuditRepository`

| Operación | Devuelve |
| --- | --- |
| `save(record)` | nada |
| `findLatest(limit)` | registros, por `createdAt` e `id` descendentes |
| `findById(id)` | el registro o `undefined` |
| `delete(id)` | `true` si existía |

`GetAuditRecord` y `DeleteAuditRecord` convierten la ausencia en `AuditRecordNotFoundError`. Borrar usa el resultado de una sola operación. Descartado: consultar antes de borrar, porque dos borrados simultáneos responderían 204 los dos.

### Guardado en `SelectTarget`

`execute({ protocols, scan, originalRequest })` pasa a ser `async`:

1. Resuelve los protocolos. Si falla, el error sale sin auditar (400).
2. Selecciona el objetivo.
3. Con objetivo, guarda el registro y devuelve las coordenadas.
4. Con `NoTargetAvailableError`, guarda el registro con su `code` y su `message`, y vuelve a lanzar el error.

Si el guardado falla, sale ese error y el middleware responde 500 en los dos casos. Un error inesperado del selector no se audita: no es un resultado, es un fallo de programación.

`SelectTarget` construye `request` a partir de los `ScanPoint` y elimina los duplicados de `protocols`. El controller pasa `req.body` como `originalRequest`.

Descartado: guardar desde el controller, porque otro punto de entrada podría saltarse la auditoría; y un evento de dominio, ya descartado en `config.yaml`.

### Documento de Mongo

Colección `audit_records`:

| Campo | Tipo |
| --- | --- |
| `_id` | texto, el UUID |
| `createdAt` | `Date` |
| `request` | documento |
| `originalRequest` | texto JSON |
| `result` | documento o `null` |
| `error` | documento, solo sin objetivo |

*Comprobado:* como documento, el driver rechaza una clave con `\u0000` y el servidor rechaza más de 180 niveles de anidamiento. Como texto no hay ese límite, pero `JSON.stringify` depende de la versión de Node: en la 24.24 falla con 5.000 niveles (`Maximum call stack size exceeded`), y en la 26.15 reproduce sin error el JSON más anidado que cabe en 100 kB. Por eso se exige Node 26, también en la imagen de Docker. El mapper lo interpreta al leer, así que solo `audit-document.ts` conoce este formato.

Descartado: guardarlo de las dos formas, porque duplica datos y no evita el fallo; y mantener Node 24 con un límite de anidamiento, porque rechazaría peticiones hoy válidas.

### Límite de 5 segundos

*Comprobado*, con el servidor parado y con el proceso congelado:

| Opción | Servidor parado | Servidor congelado |
| --- | --- | --- |
| `serverSelectionTimeoutMS: 5000` | falla a los 5 s | no termina |
| `timeoutMS: 5000` | no termina en 14 s | no termina |
| `socketTimeoutMS: 5000` | falla a los 5 s, por la opción anterior | una operación falla a los 5 s; las demás siguen esperando |
| `Promise.race` con un temporizador | falla a los 5 s | falla a los 5 s |

El driver 8 marca `timeoutMS` como obsoleta y sin efecto. Se usan dos mecanismos:

- `serverSelectionTimeoutMS: 5000` en el cliente, que cubre el arranque.
- `withTimeout(promise, 5000)` alrededor de cada operación de `MongoAuditRepository`, que además limpia su temporizador.

Descartado: `AbortSignal`. Funciona, pero los tipos del driver no lo admiten en `insertOne` ni en `deleteOne`.

### Endpoints

- `limit` se valida con Zod en infraestructura: solo dígitos y de 1 a 100. El fallo es un `RequestValidationError`, con un mensaje sin el valor recibido.
- `audit-response.ts` construye cada respuesta campo a campo. Descartado: serializar el registro y quitar campos, porque un campo nuevo saldría sin querer.
- `AUDIT_RECORD_NOT_FOUND` se añade a la tabla del middleware con estado 404.
- *Comprobado:* con `/audit/%zz`, Express lanza un `URIError` antes de llegar al controller y la respuesta es 500. El router de auditoría captura solo ese error y lo convierte en `AuditRecordNotFoundError`. Descartado: tratarlo en el middleware central, que tendría que conocer las rutas de `audit`.

### Arranque y cierre

`server.ts` sigue este orden: leer la configuración, conectar a Mongo, `bootstrap(repository)`, escuchar y registrar SIGTERM. Un `PORT` inválido falla sin intentar conectar.

- `bootstrap` recibe el `AuditRepository` y devuelve la app. Los tests de endpoints llaman a `bootstrap(new InMemoryAuditRepository())`: usan el montaje real y `createApp`, sin base de datos.
- `config.ts` rechaza `MONGODB_URI` vacía. `connect.ts` traduce el error del driver por una dirección mal formada a un mensaje que nombra la variable, y el fallo de conexión a uno que nombra MongoDB. *Comprobado:* los mensajes del driver para direcciones mal formadas no incluyen la contraseña.
- Sin base de datos en la URI, el driver usa `test`. No se corrige: el valor por defecto y el de Compose incluyen `yvh`.
- Con SIGTERM, `server.close()` espera a las peticiones en curso y después se cierra el cliente. El proceso termina solo.

Descartado: `process.exit()` al recibir la señal, porque cortaría peticiones ya auditadas pero no respondidas; y conectar en segundo plano, porque la API aceptaría peticiones que no puede registrar.

### Variables de entorno

`.env.example` documenta `PORT` y `MONGODB_URI`. `dev` y `start` añaden `--env-file-if-exists=.env`. *Comprobado* con `tsx watch` y con `node`: carga el fichero, el entorno real tiene prioridad y no falla si no existe. La imagen de Docker llama a `node` directamente y no lo usa. Descartado: `dotenv`, porque Node ya lo resuelve.

### Docker Compose

- Servicio `mongo` con la imagen `mongo:8`, el volumen `mongo-data` en `/data/db` y el puerto `127.0.0.1:27017:27017`.
- `/data/configdb` se monta en memoria. No se usa, pero la imagen lo declara como volumen y cada `docker compose down` dejaría uno anónimo vacío.
- Healthcheck: `mongosh` ejecuta `ping` y falla si no responde `ok`.
- `api` usa `depends_on` con `condition: service_healthy` y `MONGODB_URI=mongodb://mongo:27017/yvh`.

Descartado: `depends_on` simple, que solo espera a que el contenedor arranque; y publicar el puerto en todas las interfaces, porque Mongo no tiene autenticación.

### Tests

| Qué | Dónde | Base de datos |
| --- | --- | --- |
| Dominio, casos de uso, mappers y `withTimeout` | `tests/unit` | no |
| Endpoints de radar y de auditoría | `tests/integration` | no, `InMemoryAuditRepository` |
| `MongoAuditRepository` | `tests/integration/mongo-audit-repository.test.ts` | `mongodb-memory-server` |
| Proceso real | `tests/integration/server.test.ts` | `mongodb-memory-server` |

- El fallo al guardar se prueba con un `AuditRepository` que rechaza. Es el puerto, no el objeto que se prueba.
- El orden, el desempate y el `limit` se prueban en los dos repositorios, porque un acierto en memoria no demuestra que la consulta de Mongo sea correcta.
- El contenido poco habitual de `originalRequest` se prueba en Mongo por el mismo motivo.
- La base congelada se simula parando el proceso de Mongo con SIGSTOP. Ese caso tarda 5 segundos.
- Los escenarios de "Arranque con Docker Compose" y la prueba de aceptación se verifican ejecutando los comandos, no con Jest.

## Risks / Trade-offs

- [Un guardado que supera los 5 s puede completarse después] → Quedaría un registro de un cálculo respondido con 500. Es el lado seguro: nunca se entrega un objetivo sin registrar.
- [Con Mongo congelado, cerrar el cliente no termina] → *Comprobado.* Docker fuerza el cierre a los 10 segundos.
- [El listado lee los registros completos, también `originalRequest`] → Con `limit=100` y peticiones de 100 kB son unos 10 MB en el peor caso. Se acepta por mantener un único `AuditRecord`.
- [Sin índice por fecha, el listado recorre la colección] → Es irrelevante con pocos registros. Añadirlo después no cambia el contrato.
- [El puerto 27017 puede estar ocupado en la máquina] → `docker compose up` falla con un mensaje claro. Hay que parar el otro Mongo.
- [`mongodb-memory-server` descarga MongoDB la primera vez] → Solo afecta a los dos ficheros que lo usan; `test:unit` no lo necesita.

## Migration Plan

No hay datos que migrar. Para volver atrás basta con desplegar la versión anterior, que ignora la base de datos.
