# Bitácora de asistencia IA — Módulo de selección de objetivos YVH

## Resumen: cuándo corregí a la IA

- **Protocolos incompatibles** (fase 2): proponía rechazar una sola pareja. Rechazo las tres: si se asume que no ocurrirá, es mejor que falle si ocurre.
- **Petición auditada** (fase 2): proponía guardar solo la normalizada. Guardo también la original, para conservar lo que se recibió.
- **Tests con base de datos** (fase 5): saqué Mongo de los tests de endpoints, porque comprueban el contrato HTTP y no la persistencia.
- **Dos protocolos de ordenación** (fase 7): solo se rechazaban si alguno lo declaraba. Ahora se rechazan por su fase, también los futuros.
- **Versión de Node** (fase 11): Docker usaba Node 24 y la máquina, Node 26. En la 24, una petición válida podía acabar en 500.
- **Ritmo de trabajo** (fases 9 y 12): unifiqué las ejecuciones de ESLint, que hacían lentos los tests, y paré a la IA cuando encadenó tres bloques sin esperar mi revisión.

## 1. Herramientas y método

- **Claude Code**: asistente de IA para analizar, proponer e implementar.
- **OpenSpec 2.2.0**: especificaciones previas al código, con un cambio por capacidad.

Ciclo seguido en cada cambio: propuesta de la IA → revisión mía contra el enunciado → correcciones → implementación por tareas con tests → revisión del código → archivo.


## 2. Directrices entregadas

El contexto de `openspec/config.yaml` y `CLAUDE.md` se redactó con ayuda de IA en una sesión previa, a partir de mi guía de análisis. Revisé el texto y decidí los cuatro puntos que quedaban abiertos: `protocols` como string o lista, puntos con 0 enemigos, fallo al guardar la auditoría e id con formato inválido.

## 3. Fases de recalibración

### Fase 1 — Preparación del contexto

Antes de pedir ninguna propuesta ni código, he rellenado los tres ficheros que sirven de punto de partida a la IA:

- `docs/enunciado/enunciado.md`: el enunciado de la prueba, como fuente de requisitos. No se sube al repositorio.
- `openspec/config.yaml`: stack, arquitectura, decisiones de negocio, contrato HTTP, tests y restricciones.
- `CLAUDE.md`: forma de trabajo con la IA y normas de esta bitácora.

El origen de los dos últimos se explica en la sección 2.

### Fase 2 — Exploración de huecos del enunciado

Prompt inicial (literal):

```text
/openspec-explore Vamos a desarrollar una prueba técnica de backend. Antes de responder, lee:
- docs/enunciado/enunciado.md: fuente de requisitos.
- openspec/config.yaml: stack, arquitectura, contrato HTTP y decisiones cerradas.
- tests/official/: casos oficiales que deben pasar con tests.sh.

Trabajaremos en cuatro cambios de OpenSpec, en este orden: setup-project, add-target-selection, add-audit-log y add-audit-scripts.

En esta sesión no escribas código ni crees artefactos. Quiero que:
1. Compares los tres documentos y busques contradicciones, huecos y casos límite sin decidir.
2. Me preguntes por ellos de uno en uno, con tu recomendación y el motivo.
3. No vuelvas a preguntar lo que ya está cerrado. Si crees que una decisión cerrada contradice el enunciado, avísame.
4. No des nada por supuesto: si algo no está escrito, pregunta.

Cuando no queden preguntas útiles, resume las decisiones nuevas para que yo las revise antes de añadirlas a config.yaml.
```

Preguntas de la IA y mis respuestas (literales):

| Pregunta | Mi respuesta |
| --- | --- |
| ¿`prioritize-mech` o `assist-allies` primero? | "1. Priorizamos la búsqueda de mech por encima de la de aliados" |
| ¿Qué hacer con los protocolos incompatibles? | "2. No, vamos a registrar estos 3 casos como error de validación, si se asume que no ocurrirá es mejor que falle si ocurre" |
| ¿`POST /radar` sin auditoría en el cambio 2? | "Sí, entrega el radar sin auditoría y añádela después" |
| ¿`scan` vacío es válido? | "Sí, scan vacío es válido, con 404 y auditado" |
| ¿Qué valores se aceptan en cada punto? | "Acepto la tabla" |
| ¿Forma de los errores y códigos nuevos? | "Sí, acepto el cuerpo y los dos códigos nuevos" |
| ¿Auditar la petición normalizada o la original? | "Quiero guardar los dos, tanto la petición formalizada como la original" |
| ¿Nombres de los dos campos? | "Sí, request para la normalizada y originalRequest para la original" |
| ¿Forma de `GET /audit` y rango de `limit`? | "Sí, acepto los resúmenes y el limit de 1 a 100" |
| ¿Cómo se levanta el proyecto? | "Sí, Compose para Mongo y la API" |
| ¿Formato de los scripts y del manual? | "Sí, los tres scripts en Bash y el manual en README.md" |
| ¿`protocols` ausente, vacío o con duplicados? | "Si falta o está vacío, 400; los duplicados se ignoran" |

Correcciones a la propuesta de la IA:

- **Protocolos incompatibles.** La IA proponía rechazar solo `closest-enemies` con `furthest-enemies` y dejar que las fases resolvieran las otras dos parejas. Decidí rechazar las tres: si se asume que no ocurrirá, es mejor que falle si ocurre.
- **Petición auditada.** La IA proponía guardar solo la petición normalizada. Decidí guardar también la original.

### Fase 3 — Propuesta de setup-project

Prompt (literal):

```text
/openspec-propose setup-project: esqueleto ejecutable del proyecto, sin lógica de radar ni de auditoría.

Incluye:
- TypeScript strict, ESLint, Prettier y los scripts de npm (dev, build, start, lint, test, test:unit, test:acceptance).
- Una regla de ESLint que impida importar express, mongodb o zod desde domain.
- createApp, bootstrap y server escuchando en PORT.
- Middleware central de errores con el formato de config.yaml: ruta inexistente, JSON mal formado, cuerpo demasiado grande y error inesperado.
- Dockerfile y Docker Compose solo con la API. Mongo llega en add-audit-log.

No añadas endpoints que no estén en config.yaml. No implementes nada: solo la propuesta, para que yo la revise.
```

Pregunta de la IA y mi respuesta (opción elegida, literal):

| Pregunta | Mi respuesta |
| --- | --- |
| ¿Qué debe ejecutar `npm run test:acceptance`? | "tests.sh oficial (Recommended)" |

La alternativa era ejecutar los tests HTTP con Jest y Supertest. Con la opción elegida, `test:acceptance` fallará hasta `add-target-selection`, porque `POST /radar` todavía no existe.

Revisión de la propuesta (literal):

```text
Doy los supuestos por válidos y también la propuesta entera
```

Resultado: propuesta aprobada sin correcciones. Supuestos aceptados:

1. Un JSON mal formado enviado a una ruta inexistente da 400, no 404.
2. 100 kB son 102.400 bytes; ese tamaño exacto se acepta.
3. Un método no previsto en una ruta conocida da 404 `ROUTE_NOT_FOUND`.
4. Un charset o una compresión no admitidos dan 400 `VALIDATION_ERROR`.
5. Si `PORT` no es válido o está ocupado, el proceso termina con error.
6. Los errores inesperados se escriben en la salida de error del proceso.

### Fase 4 — Implementación de setup-project

Prompt (literal):

```text
/openspec-apply-change setup-project

Implementa los bloques en orden y para al terminar cada uno (1, 2, 3, 4 y 5). En cada parada enséñame la salida real de los tests y del lint, y los ficheros creados, y espera mi visto bueno antes de seguir.
No añadas nada que no esté en la propuesta. Si algo del diseño no funciona, párate y explícamelo antes de cambiarlo.
No hagas commit.
```

Tras cada bloque, la IA paraba y yo revisaba el código que había generado, junto con la salida de los tests y del lint, antes de dar el visto bueno al siguiente. Durante esa revisión cambié la decisión sobre los tests de endpoints (fase 5).

### Fase 5 — Recalibración: tests de endpoints sin base de datos

Prompt (literal):

```text
Cambio una decisión sobre los tests: los tests de casos de uso y de endpoints no deben acceder a ninguna base de datos. Quiero aislarlos con test doubles.

En la sección "Tests" de openspec/config.yaml, sustituye la línea de "Endpoints y MongoAuditRepository" por estas dos reglas:
- Endpoints: Supertest sobre la app real de createApp, con InMemoryAuditRepository. No acceden a ninguna base de datos.
- MongoAuditRepository: único test con base de datos, contra mongodb-memory-server, separado del resto.

Motivo: un test de endpoint comprueba el contrato HTTP, no la persistencia. Sin base de datos es más rápido y no falla por causas ajenas a lo que prueba. El repositorio de Mongo sí necesita un Mongo temporal, porque un doble no detectaría errores en el mapeo, el orden o el limit.

El SUT siempre es el real: los dobles solo sustituyen a sus dependencias.

Cambia solo esa parte de config.yaml. No toques código ni el cambio setup-project, y no hagas commit. Si ves alguna contradicción con el resto del fichero, avísame antes de editar.
```

- **Decisión anterior**: los tests de endpoints y los de `MongoAuditRepository` usaban `mongodb-memory-server`.
- **Problema detectado**: un test de endpoint comprueba el contrato HTTP, no la persistencia. Con base de datos es más lento y puede fallar por causas ajenas a lo que prueba.
- **Corrección**: los endpoints se prueban sobre la app real con `InMemoryAuditRepository`. Solo el test de `MongoAuditRepository` usa base de datos, separado del resto.
- **Por qué se mantiene ese test con Mongo**: un doble no detectaría errores en el mapeo, el orden o el `limit`.

### Fase 6 — Propuesta de add-target-selection

Prompt (literal):

```text
/openspec-propose add-target-selection: selección de objetivos y POST /radar, sin auditoría.

Lee antes docs/enunciado/enunciado.md, openspec/config.yaml, las specs existentes y el código de src.

Incluye:
- Dominio de radar en TypeScript puro: value objects, los seis protocolos como estrategias con su fase, los dos filtros siempre activos y TargetSelector.
- Caso de uso SelectTarget, esquema Zod y controller de POST /radar.
- Traducción de los errores de dominio a HTTP en el middleware central que ya existe.
- La regla @typescript-eslint/no-floating-promises en ESLint, para detectar un await olvidado.

Decisión mía: la incompatibilidad entre protocolos es una regla de negocio, así que se comprueba en domain y no en el esquema Zod. Añadir un protocolo nuevo, con sus incompatibilidades, no debe obligar a modificar TargetSelector.

La spec debe tener escenarios con valores concretos al menos para:
- Cada protocolo por separado y el orden por fases: mech con aliados y soldado sin ellos, con prioritize-mech y avoid-crossfire en los dos órdenes del array.
- Una preferencia que ningún punto cumple, y prioritize-mech junto a assist-allies.
- Distancia exacta de 100 y justo por encima, también con coordenadas negativas y decimales.
- Empate de distancia: gana quien tiene más enemigos y, si persiste, el orden de entrada.
- Puntos con 0 enemigos, y petición sin protocolo de ordenación.
- protocols como string, vacío, duplicado, desconocido y las tres parejas incompatibles.
- scan vacío, ausente y con un punto inválido.
- Content-Type que no es JSON.
- Respuesta comparada como texto exacto.

Tests:
- Dominio con tests unitarios, incluidos los 13 casos oficiales leídos de tests/official/test_cases.txt.
- Endpoint con Supertest sobre la app real de createApp.
- Al terminar, npm run test:acceptance debe pasar los 13 casos.

Fuera de alcance: auditoría, MongoDB y originalRequest, que llegan en add-audit-log.

Si algo no está decidido, pregúntame antes de escribir la propuesta. No implementes nada: solo la propuesta, para que yo la revise.
```

Preguntas de la IA y mis respuestas (opción elegida, literal):

| Pregunta | Mi respuesta |
| --- | --- |
| ¿Cómo se resuelve la coma flotante en las distancias? | "Redondear a 6 decimales (Recommended)" |
| Si hay varios fallos a la vez, ¿qué código 400 se devuelve? | "Forma, desconocido, pareja (Recommended)" |
| ¿Qué detalle lleva `error.message` en los errores 400? | "Campo, sin valor recibido (Recommended)" |
| ¿Qué código recibe un texto vacío como protocolo? | "VALIDATION_ERROR (Recommended)" |

Resultado: propuesta aprobada con la recalibración de la fase 7. Supuestos aceptados:

1. Los nombres de protocolo se comparan de forma exacta: `Avoid-Mech` es desconocido.
2. Si hay varios fallos de forma, el mensaje describe solo el primero.
3. Una cantidad mayor que 9007199254740991 da 400 `VALIDATION_ERROR`.
4. El `Content-Type` se comprueba solo en `POST /radar`.
5. Sin `Content-Type` se considera incorrecto; `application/json` admite parámetros como `charset=utf-8`.

### Fase 7 — Recalibración: un solo protocolo de ordenación

Prompt (literal):

```text
El registro debe rechazar dos protocolos de ordenación juntos por su fase, aunque ninguno declare la incompatibilidad. Actualiza specs, design y tasks.
```

- **Propuesta de la IA**: el registro solo rechazaba las parejas declaradas por alguno de los dos protocolos.
- **Problema detectado**: si un protocolo de ordenación nuevo no declaraba la incompatibilidad, se aceptaría junto a otro y el selector ignoraría uno de los dos en silencio.
- **Corrección**: el registro rechaza dos protocolos de ordenación juntos por su fase. Las otras dos parejas se siguen declarando en los protocolos.
- **Por qué**: la regla se cumple también con protocolos futuros, sin depender de que alguien recuerde declararla.

### Fase 8 — Implementación de add-target-selection

Prompt (literal):

```text
/openspec-apply-change add-target-selection

Implementa los bloques en orden y para al terminar cada uno. En cada parada enséñame la salida real de los tests y del lint, y los ficheros creados, y espera mi visto bueno.
No añadas nada que no esté en la propuesta. Si algo del diseño no funciona, párate y explícamelo antes de cambiarlo.
No hagas commit.
```

También aquí revisaba el código generado tras cada bloque antes de dar paso al siguiente. En la parada del bloque 5 decidí unificar las ejecuciones de ESLint (fase 9).

### Fase 9 — Recalibración: una sola ejecución de ESLint en los tests

Prompt (literal):

```text
Ejecuta ESLint solo una vez para todos los casos y sigue con el 6
```

- **Propuesta de la IA**: el test de las reglas de lint arrancaba un proceso de ESLint por cada caso.
- **Problema detectado**: con `no-floating-promises`, cada proceso carga los tipos. Los tests de integración pasaron de unos 4 a unos 16 segundos.
- **Corrección**: un único proceso analiza los 10 casos y cada test consulta su resultado. Los tests de integración tardan unos 3 segundos.
- **Error de la IA al corregirlo**: guardaba los resultados solo por código, y dos muestras iguales en capas distintas se pisaban. Lo detectó el propio test; ahora se guardan por fichero y código.

### Fase 10 — Propuesta de add-audit-log

Prompt (literal):

```text
/openspec-propose add-audit-log: persistencia en MongoDB de cada cálculo y endpoints de auditoría.

Lee antes docs/enunciado/enunciado.md, openspec/config.yaml, las specs existentes y el código de src.

Incluye:
- Módulo audit con domain, application e infrastructure: AuditRecord, AuditId, el puerto AuditRepository, InMemoryAuditRepository y MongoAuditRepository con el driver nativo.
- Guardado desde SelectTarget de los cálculos con y sin objetivo, con request y originalRequest.
- GET /audit, GET /audit/:id y DELETE /audit/:id.
- Conexión a Mongo, MONGODB_URI, .env.example, cierre en SIGTERM y salida con error si Mongo no está disponible al arrancar.
- Mongo en Docker Compose con volumen y healthcheck. La API debe esperar a que Mongo esté listo, no solo arrancado.

La spec debe tener escenarios con valores concretos al menos para:
- Cálculo con objetivo y sin objetivo auditados; peticiones con 400 que no se auditan.
- Fallo al guardar: 500, sin devolver el objetivo, también cuando no hay objetivo.
- originalRequest con protocols como string y con campos desconocidos.
- Listado vacío, orden por fecha, y limit por defecto, en los extremos e inválido.
- Id inexistente y con formato inválido, en GET y DELETE; borrar dos veces.
- POST /radar sigue respondiendo el mismo texto exacto.

Tests, según la sección "Tests" de config.yaml:
- Casos de uso y endpoints con InMemoryAuditRepository, sin base de datos.
- Solo MongoAuditRepository usa mongodb-memory-server, en un fichero separado.
- npm run test:unit no debe necesitar Mongo.
- Al terminar, npm run test:acceptance debe pasar los 13 casos contra la API con Mongo.

Fuera de alcance: scripts de auditoría y README.

Si algo no está decidido, pregúntame antes de escribir la propuesta. No implementes nada: solo la propuesta, para que yo la revise.
```

Preguntas de la IA y mis respuestas (opción elegida, literal):

| Pregunta | Mi respuesta |
| --- | --- |
| El test de arranque necesita Mongo, pero la regla solo lo permite en `MongoAuditRepository`. ¿Cómo se resuelve? | "Excepción para el arranque (Recommended)" |
| ¿Cómo se guarda `originalRequest` en Mongo? | "Como texto JSON (Recommended)" |
| ¿Qué límite de espera se pone a Mongo? | "5 segundos (Recommended)" |
| ¿Qué forma exacta tiene `request`? | "Lo que usa el cálculo (Recommended)" |

Resultado: propuesta aprobada con la recalibración de la fase 11. Supuestos aceptados:

1. `limit` solo admite dígitos; los demás parámetros de la URL se ignoran.
2. Con la misma fecha, los registros se ordenan por `id` descendente.
3. El id se acepta en mayúsculas o minúsculas.
4. `npm run dev` y `npm start` leen `.env` si existe; el entorno tiene prioridad.
5. Compose publica Mongo solo en `127.0.0.1:27017`.
6. Una `MONGODB_URI` vacía o mal formada impide arrancar, sin mostrar su valor.
7. Con SIGTERM se terminan las peticiones en curso, se cierra Mongo y se sale con código 0.
8. Un número que JSON no puede volver a escribir, como `1e400` en un campo desconocido, se guarda como `null`.

### Fase 11 — Recalibración: Node 26 como mínimo

Prompt (literal):

```text
Sí, añade la tabla a la bitácora. Pero me he dado cuenta de un fallo, en docker tenemos node 24 y en la maquina 26, cambia el package.json para exigir node 26. Porque node 24 lanza error si el json es muy largo y justo choca con la decisión. Añade esto también como recalibración
```

- **Propuesta de la IA**: guardar `originalRequest` como texto JSON, dando por comprobado que admite cualquier JSON de hasta 100 kB. Solo lo había probado con el Node 26 de la máquina.
- **Problema detectado**: la imagen de Docker usaba Node 24. Ahí `JSON.stringify` falla con un JSON de unos 5.000 niveles de anidamiento, así que una petición válida respondería 500.
- **Corrección**: se exige Node 26 en `package.json`, `Dockerfile` y `openspec/config.yaml`. La spec añade un caso con 16.000 niveles.
- **Por qué**: la máquina y Docker deben comportarse igual, y ninguna petición válida debe fallar al guardarse.

### Fase 12 — Implementación de add-audit-log

Prompts (literales):

```text
/openspec-apply-change add-audit-log
```

```text
para aqui y enseñame lo que llevamos, avanzamos bloque a bloque
```

```text
visto bueno, añade la línea del volumen y empieza el bloque 6
```

La IA encadenó los tres primeros bloques sin parar. La interrumpí para revisar lo que llevaba y, desde ahí, revisé el código generado tras cada bloque antes de dar paso al siguiente.

### Fase 13 — Propuesta de add-audit-scripts

Prompt (literal):

```text
/openspec-propose add-audit-scripts: scripts de auditoría y manual de ejecución. Es el último cambio.

Lee antes docs/enunciado/enunciado.md, openspec/config.yaml, las specs existentes y el código de src.

Incluye:
- scripts/audit-list.sh [limit], scripts/audit-get.sh <id> y scripts/audit-delete.sh <id>, como define config.yaml.
- README.md como manual de ejecución, sustituyendo al actual.

El README debe ser corto y permitir evaluar la prueba sin conocer el proyecto:
- Requisitos y arranque con Docker Compose, y la alternativa en local.
- Cómo ejecutar tests.sh, npm test y el lint.
- Uso de los tres scripts con ejemplos.
- Endpoints, con ejemplos de petición y respuesta, y códigos de error.
- Arquitectura, cómo añadir un protocolo nuevo y las decisiones principales.
- Enlace a docs/BITACORA.md.

La spec debe tener escenarios con valores concretos para:
- Listar con y sin limit, ver el detalle y borrar.
- Falta el id, id inexistente, limit inválido y API parada.
- Salida con y sin jq.

Los tests de los scripts deben ejecutarlos de verdad contra la app real con InMemoryAuditRepository, sin base de datos.

Todos los comandos y ejemplos del README se tienen que haber ejecutado antes de darlos por buenos.

Si algo no está decidido, pregúntame antes de escribir la propuesta. No implementes nada: solo la propuesta, para que yo la revise.
```

Preguntas de la IA y mis respuestas (opción elegida, literal):

| Pregunta | Mi respuesta |
| --- | --- |
| ¿Quién valida el `limit` de `audit-list.sh`? | "La API (Recommended)" |
| ¿Qué muestran los scripts cuando la API responde con un error? | "JSON de la API en stderr (Recommended)" |
| ¿Qué códigos de salida usan los scripts? | "1 fallo, 2 mal uso (Recommended)" |
| ¿Qué muestra `audit-delete.sh` cuando borra bien? | "Mensaje de confirmación (Recommended)" |

Resultado: propuesta aprobada sin correcciones. Supuestos aceptados:

1. Un id vacío cuenta como ausente y un argumento de más es un mal uso: código 2, sin llamar a la API.
2. Un `limit` vacío sí se envía, y la API responde 400.
3. Los scripts esperan como máximo 10 segundos.
4. `API_URL` admite una barra final.
5. Los mensajes de los scripts están en inglés, como los de la API; el README, en español.
6. Sin `jq` en la máquina, los tests de la salida indentada se omiten en lugar de fallar.

### Fase 14 — Implementación de add-audit-scripts

Prompt (literal):

```text
/openspec-apply-change add-audit-scripts

Implementa los bloques en orden y para al terminar cada uno. En cada parada enséñame la salida real y los ficheros creados, y espera mi visto bueno.
En el bloque 3 no escribas en el README ningún comando o salida que no hayas ejecutado.
No añadas nada que no esté en la propuesta. Si algo del diseño no funciona, párate y explícamelo antes de cambiarlo.
No hagas commit.
```

Tras cada bloque revisaba el código generado, los scripts, sus tests y el README, antes de dar el visto bueno al siguiente.

## 4. Hallazgos y decisiones del ingeniero

Estos puntos salen del análisis previo y del desarrollo, y quedan fijados como directrices en `openspec/config.yaml`.

### Hallazgos míos

- **El orden de los protocolos importa.** El enunciado permite combinarlos, pero no dice en qué orden se aplican. Con `["prioritize-mech", "avoid-crossfire"]`, un único mech con aliados y un soldado sin ellos, aplicarlos en el orden del array deja al droide sin objetivo. Por eso cada protocolo declara una fase: filtro, preferencia u ordenación. Un modelo de referencia pasa los 13 casos oficiales con los dos órdenes, así que `tests.sh` no detecta este error y hace falta un test propio.
- **Dos protocolos de ordenación podían aceptarse juntos.** Si uno nuevo no declaraba la incompatibilidad, el selector ignoraría uno de los dos en silencio (fase 7).
- **Node 24 y Node 26 no se comportan igual.** Docker usaba la 24 y la máquina, la 26. En la 24, `JSON.stringify` falla con un JSON muy anidado y una petición válida respondería 500 (fase 11).

### Hallazgos propuestos por la IA y validados por mí

- **`assist-allies` y `prioritize-mech` son preferencias, no filtros.** Priorizar implica que, si ningún punto cumple, se ataca otro válido.
- **La respuesta se compara como texto exacto.** `tests.sh` usa `==`, así que un espacio, un campo extra o un envoltorio rompen la prueba.
- **Los decimales rompen el límite de 100 y los empates.** (7.584, 99.712) está exactamente a 100, pero en coma flotante el cuadrado de su distancia da 10000.000000000002 y se descartaría. Entre los puntos con un decimal dentro del alcance se rompe más de la mitad de los empates reales. Redondear el cuadrado a 6 decimales corrige los dos problemas; `tests.sh` no los detecta.
- **`no-floating-promises` dejaba sin efecto el test de pureza del dominio.** La regla necesita ficheros reales y el test usaba nombres ficticios. ESLint no podía analizarlos: 7 de los 8 casos fallaban y el octavo pasaba sin comprobar nada. Ahora usa nombres reales y falla si ESLint no puede analizar el código.

### Decisiones técnicas

| Decisión | Alternativa descartada | Motivo |
| --- | --- | --- |
| Driver nativo de MongoDB | Mongoose | Mantiene el dominio separado de la persistencia y no duplica la validación. A cambio, el mapper se escribe a mano |
| Inyección manual en `bootstrap.ts` | Contenedor (tsyringe, Inversify) | Con cuatro casos de uso, un fichero es más legible |
| `SelectTarget` guarda la auditoría directamente | Evento de dominio | Con un solo consumidor, un evento es sobreingeniería |
| Una estrategia por protocolo, con registro | Condicionales en el selector | Añadir un protocolo no obliga a tocar el selector |


## 5. Supuestos sobre el enunciado

| Hueco del enunciado | Decisión | Motivo |
| --- | --- | --- |
| Posición del droide | Origen (0,0) | Es coherente con los casos oficiales |
| Límite de 100 m | 100 exactos es válido | El texto solo excluye distancias superiores |
| Empate de distancia | Más enemigos primero; si persiste, orden de entrada | El mismo ataque neutraliza más objetivos. Es una regla añadida a propósito |
| Sin protocolo de ordenación | Primer punto válido de la entrada | Resultado determinista sin añadir reglas |
| `protocols` como string o lista | Se aceptan ambos | El enunciado dice "Protocolo o lista de protocolos" |
| Puntos con 0 enemigos | Entrada válida, pero nunca son objetivo | Se atacan puntos en los que haya enemigos |
| Sin objetivo posible | 404 `NO_TARGET_AVAILABLE` | La petición es válida, pero no existe el objetivo; por eso no se usa 422 |
| Protocolo desconocido | 400 `UNKNOWN_PROTOCOL` | Mejor un fallo explícito que ignorarlo en silencio |
| Auditar cálculos sin objetivo | Sí, con `result: null` y el error | En un sistema crítico también interesan los fallos |
| Auditar peticiones inválidas | No, se rechazan con 400 | No llegan a ser un cálculo |
| Fallo al guardar la auditoría | 500, sin devolver el objetivo | Ningún cálculo se entrega sin quedar registrado |
| Id de auditoría con formato inválido | 404 | Equivale a un registro inexistente |
| Orden y tamaño de `GET /audit` | Más reciente primero, 50 por defecto con `?limit=` | Es el uso habitual de una auditoría y evita respuestas enormes |
| `prioritize-mech` con `assist-allies` | Primero `prioritize-mech` | El enunciado dice "Debe atacarse un mech si se encuentra", más tajante que "Deberán priorizarse" |
| Protocolos incompatibles | 400 `VALIDATION_ERROR` en las tres parejas | Si se asume que no ocurrirá, es mejor que falle si ocurre |
| `protocols` ausente o vacío | 400 `VALIDATION_ERROR` | El enunciado solo marca `allies` como opcional |
| Protocolos duplicados | Se ignoran las repeticiones | Repetir un protocolo no cambia la orden |
| `scan` vacío | 404 `NO_TARGET_AVAILABLE`, auditado | No detectar nada es una situación normal, no una petición mal formada |
| Rango de los valores | Coordenadas finitas, también negativas o decimales; cantidades enteras >= 0 | Puede haber enemigos en cualquier dirección, pero no cantidades negativas ni fraccionarias |
| Campos desconocidos | Se ignoran | Un dato nuevo del módulo de visión no detiene al droide |
| Un punto inválido en el escaneo | Se rechaza toda la petición | Descartarlo podría ocultar un punto con aliados |
| Petición auditada | Se guardan la normalizada y la original | Una explica el cálculo y la otra conserva lo recibido |
| Forma de `GET /audit` | Array de resúmenes, `limit` de 1 a 100 | El enunciado distingue entre listar y obtener el detalle |
| Errores fuera del contrato inicial | 413 `PAYLOAD_TOO_LARGE` y 404 `ROUTE_NOT_FOUND`, siempre en JSON | La API devuelve JSON también cuando falla |
| Decimales en las distancias | El cuadrado se redondea a 6 decimales | Sin redondeo, un punto exactamente a 100 puede descartarse y los empates se rompen |
| Varios fallos a la vez | Primero la forma, después protocolo desconocido, pareja incompatible y falta de objetivo | La respuesta es siempre la misma para la misma petición |
| Mensajes de error | Nombran el campo, sin repetir el valor recibido | Ayudan a corregir sin devolver datos de la entrada |
| Texto vacío en `protocols` | 400 `VALIDATION_ERROR` | Es una petición mal formada, no un protocolo desconocido |
| Dos ordenaciones distintas | 400 `VALIDATION_ERROR`, aunque no se declaren incompatibles | Solo una podría aplicarse y la otra se ignoraría en silencio |
| Formato de `originalRequest` en Mongo | Texto JSON, que la API devuelve como JSON | Mongo rechaza algunos JSON válidos y esas peticiones fallarían al guardarse |
| Versión de Node | 26 o superior | En Node 24, un JSON muy anidado no se puede volver a escribir y una petición válida daría 500 |


## 6. Registro completo de prompts

Las sesiones de desarrollo están exportadas completas en `docs/prompts/`, con los prompts literales.

En algunos prompts citados se omiten las instrucciones sobre la propia bitácora; el texto completo está en las sesiones exportadas.

- [Sesión 01 — entrevista](prompts/01-entrevista.md)
- [Sesión 02 — setup-project](prompts/02-setup-project.md)
- [Sesión 03 — add-target-selection](prompts/03-add-target-selection.md)
- [Sesión 04 — add-audit-log](prompts/04-add-audit-log.md)
- [Sesión 05 — add-audit-scripts](prompts/05-add-audit-scripts.md)

---

Mi misión como ingeniero de la Nueva República termina aquí; la del YVH acaba de empezar. Espero que este módulo ayude a inclinar la balanza hacia el lado luminoso, y que ningún aliado acabe nunca en su punto de mira. Que la Fuerza nos acompañe. Siempre.
