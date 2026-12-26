# Bitácora de asistencia IA — Módulo de selección de objetivos YVH

## 1. Herramientas y método

- **Claude Code**: asistente de IA para analizar, proponer e implementar.
- **OpenSpec 2.2.0**: especificaciones previas al código, con un cambio por capacidad.

Ciclo previsto para cada cambio: propuesta de la IA → revisión mía contra el enunciado → correcciones → implementación por tareas con tests → revisión del código → archivo.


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

<!--
### Fase N — <título>
- **Prompt**: (literal)
- **Propuesta de la IA**:
- **Problema detectado**:
- **Corrección**:
- **Por qué**:
-->

## 4. Hallazgos y decisiones del ingeniero

Estos puntos salen del análisis previo y quedan fijados como directrices en `openspec/config.yaml`.

### Hallazgos

- **El orden de los protocolos importa.** El enunciado permite combinarlos, pero no dice en qué orden se aplican. Con `["prioritize-mech", "avoid-crossfire"]`, un único mech con aliados y un soldado sin ellos, aplicarlos en el orden del array deja al droide sin objetivo. Por eso cada protocolo declara una fase: filtro, preferencia u ordenación. Un modelo de referencia pasa los 13 casos oficiales con los dos órdenes, así que `tests.sh` no detecta este error y hace falta un test propio.
- **`assist-allies` y `prioritize-mech` son preferencias, no filtros.** Priorizar implica que, si ningún punto cumple, se ataca otro válido.
- **La respuesta se compara como texto exacto.** `tests.sh` usa `==`, así que un espacio, un campo extra o un envoltorio rompen la prueba.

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


## 6. Registro completo de prompts

Las sesiones de desarrollo se exportarán completas a `docs/prompts/`, con los prompts literales, y se enlazarán aquí al cerrar cada una.

En los prompts citados se omiten las instrucciones sobre la propia bitácora; el texto completo está en las sesiones exportadas.

- [Sesión 01 — entrevista](prompts/01-entrevista.md)
- [Sesión 02 — setup-project](prompts/02-setup-project.md)
