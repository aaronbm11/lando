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
