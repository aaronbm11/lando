# Design

## Context

`createApp({ routers })` ya monta el parser JSON, los routers, la ruta inexistente y el middleware de errores, y `bootstrap` pasa una lista vacía de routers. El middleware solo distingue los errores del parser del resto, que acaban en 500. No existe código de `radar`.

Lo marcado como *comprobado* se probó con un modelo desechable fuera del repositorio. Ese modelo aplica las reglas de `specs/target-selection`, da el resultado esperado en sus escenarios y pasa los 13 casos oficiales.

## Goals / Non-Goals

**Goals:**
- Añadir un protocolo consiste en crear su clase y registrarla. `TargetSelector`, el esquema Zod, el controller y el middleware no cambian.
- Que `add-audit-log` pueda guardar el error de un cálculo con su `code` y su `message` sin traducirlo.

**Non-Goals:**
- Facilitar fases nuevas. Una cuarta fase sí obligaría a cambiar `TargetSelector`.
- Preparar puertos o parámetros para la auditoría.

## Decisions

### Estructura

```
src/
  shared/
    domain/domain-error.ts                 clase base, con code
    infrastructure/http/
      error-handler.ts                     se amplía
      request-validation-error.ts          petición con forma incorrecta
  radar/
    domain/
      coordinates.ts  enemies.ts  scan-point.ts
      targeting-protocol.ts                tipos de protocolo y sus fases
      protocols/                           seis clases y la lista registrada
      protocol-registry.ts                 nombres -> protocolos compatibles
      always-active-filters.ts             alcance máximo y sin enemigos
      target-selector.ts
      errors.ts
    application/select-target.ts
    infrastructure/
      radar-request.ts                     esquema Zod y paso a objetos de dominio
      radar-router.ts                      controller de POST /radar
```

`shared` no es un módulo de negocio, así que usarlo desde `radar/domain` no rompe la regla del único cruce entre módulos. La regla de pureza ya cubre `src/shared/domain`.

### Protocolos como estrategias

Todos los protocolos declaran `name`, `phase` e `incompatibleWith` (lista de nombres). Según la fase, cada uno aporta una sola operación:

| Fase | Operación | Protocolos |
| --- | --- | --- |
| `filter` | `accepts(point)` | `avoid-mech`, `avoid-crossfire` |
| `preference` | `prefers(point)` | `prioritize-mech`, `assist-allies` |
| `ordering` | `compare(a, b)` | `closest-enemies`, `furthest-enemies` |

`TargetingProtocol` es la unión de los tres tipos, discriminada por `phase`.

Descartado: una única operación `apply(points)` para todos. Cada preferencia tendría que repetir la regla "si nadie cumple, no se descarta nada", y cada ordenación, la del empate.

### `ProtocolRegistry`: nombres, duplicados e incompatibilidades

Se construye con la lista de protocolos disponibles. `resolve(names)` hace, en este orden:

1. Lanza `UnknownProtocolError` si algún nombre no está registrado.
2. Elimina los duplicados.
3. Lanza `IncompatibleProtocolsError`, con los nombres de los dos protocolos, si hay dos de la fase `ordering` o si alguno declara incompatible a otro de los pedidos.
4. Devuelve los protocolos **en el orden de registro**, no en el de la petición.

- La pareja se detecta aunque solo la declare uno de los dos. Así, un protocolo nuevo puede ser incompatible con uno existente sin modificar la clase antigua. En `avoid-mech` con `prioritize-mech` y `avoid-crossfire` con `assist-allies` la declara solo uno, para no mantener el dato por duplicado.
- Dos protocolos de ordenación se rechazan por su fase, sin que ninguno lo declare. `TargetSelector` solo aplica uno, así que un protocolo nuevo que olvidara declararse incompatible haría que el otro se ignorara en silencio. Por eso `closest-enemies` y `furthest-enemies` no declaran nada: la regla de fase ya cubre la pareja.
- El orden de registro decide la precedencia entre preferencias: `prioritize-mech` se registra antes que `assist-allies`, con un comentario que lo explique.
- Los nombres se buscan en un `Map`, para que `constructor` no coincida con una propiedad heredada.

Descartado:
- Comprobar las parejas en Zod: es una regla de negocio y el dominio quedaría desprotegido ante otro punto de entrada.
- Que cada protocolo de ordenación declare incompatibles a los demás: basta un olvido para que falle, y cada protocolo nuevo tendría que conocerlos todos.
- Una tabla central de parejas: sería otro fichero que tocar con cada protocolo.
- Una prioridad numérica por protocolo: obliga a coordinar números entre clases para resolver un único caso.
- Un `enum` de nombres en Zod: duplicaría la lista y daría `VALIDATION_ERROR` en vez de `UNKNOWN_PROTOCOL`.

### `TargetSelector`

Recibe los protocolos ya resueltos y los puntos, y:

1. Aplica los filtros siempre activos y los pedidos.
2. Aplica cada preferencia; si ningún punto la cumple, conserva los que había.
3. Si hay protocolo de ordenación (el registro garantiza que hay uno como máximo), ordena por su `compare` y, en caso de empate, por más enemigos. La ordenación de JavaScript es estable, así que un empate total conserva el orden de entrada.
4. Devuelve el primer punto o lanza `NoTargetAvailableError`.

Los filtros siempre activos no son protocolos: no tienen nombre y no se pueden pedir. Descartado: registrarlos como protocolos ocultos, porque un cliente podría pedirlos por su nombre.

### Distancia y decimales

`Coordinates` calcula el cuadrado de la distancia y lo redondea a 6 decimales. El límite y los empates usan ese mismo valor.

*Comprobado:* sin redondeo, (7.584, 99.712) da 10000.000000000002 y se descartaría. Además, entre los puntos con un decimal dentro del alcance se rompen más de la mitad de los empates reales; con el redondeo, ninguno.

Descartado: `Math.hypot`, porque sigue rompiendo empates, y una tolerancia al comparar, porque "casi igual" no es transitivo y puede dar una ordenación incoherente.

### Validación en dos niveles

- **Zod** valida la forma: tipos, rangos y listas. Convierte `protocols` de texto a lista y no conoce los nombres de los protocolos.
- **Los value objects** protegen sus invariantes: coordenadas finitas, cantidades enteras no negativas. Si alguno falla, lanza un `RangeError` normal, que acaba en 500. Con la petición ya validada, ese fallo solo puede ser un error de programación.

Descartado: confiar solo en Zod, porque el dominio aceptaría datos imposibles desde los tests u otra entrada, y traducir esos `RangeError` a 400, porque ocultaría un desajuste entre el esquema y el dominio.

### Traducción de errores

`DomainError` (en `shared/domain`) tiene `code` y `message`, y no sabe nada de HTTP. El middleware añade dos casos a los que ya trata:

| Error | Respuesta |
| --- | --- |
| `RequestValidationError` | 400 `VALIDATION_ERROR` |
| `DomainError` | su `code` y su `message`, con el estado de una tabla `code` → estado |

La tabla contiene `VALIDATION_ERROR` 400 (parejas incompatibles), `UNKNOWN_PROTOCOL` 400 y `NO_TARGET_AVAILABLE` 404. Un `code` que no esté en la tabla se trata como error inesperado: 500 y registro en la salida de error.

`radar-request.ts` convierte el primer fallo de Zod en un `RequestValidationError` con el campo y el motivo, por ejemplo `scan.1.enemies.type: ...`. *Comprobado:* los mensajes de Zod usados aquí nombran el tipo recibido o las opciones válidas, pero no el texto recibido.

Descartado:
- Importar los errores de `radar` en el middleware: `shared` dependería de un módulo.
- Poner el estado HTTP en el error de dominio: el dominio conocería HTTP.
- Tratar `ZodError` en el middleware: un fallo de Zod ajeno a la petición saldría como 400.

### `Content-Type`

*Comprobado:* con otro `Content-Type`, `express.json()` no falla; deja el cuerpo sin interpretar. Por eso el controller lo comprueba antes de validar y lanza `RequestValidationError` con un mensaje propio.

Descartado: un middleware global, porque cambiaría la respuesta de las rutas inexistentes y afectaría a los `GET` y `DELETE` futuros.

### `SelectTarget` síncrono

`execute({ protocols, scan })` resuelve los protocolos, llama al selector y devuelve las coordenadas. Es síncrono porque no hay entrada ni salida; será `async` en `add-audit-log`, cuando guarde el cálculo.

El controller extrae las coordenadas con `const { x, y } = ...` y responde con `res.json({ x, y })`. Esto fija el orden de los campos y, además, hace que olvidar el futuro `await` sea un error de compilación.

Descartado: hacerlo `async` ya, porque no habría nada que esperar.

### `no-floating-promises` y el test de pureza

La regla necesita información de tipos, así que se activa con `projectService` solo para los ficheros `.ts`.

*Comprobado:*
- El código actual cumple la regla.
- Rompe 7 de los 8 casos de `domain-purity.test.ts`: ESLint recibe el código por la entrada estándar con el nombre de un fichero que no existe, y con `projectService` eso es un error de análisis. El octavo pasa, pero sin comprobar nada.
- Funciona si el nombre corresponde a un fichero real, aunque el contenido sea otro.

El test pasará a usar los nombres de `src/radar/domain/coordinates.ts` y `src/radar/infrastructure/radar-request.ts`, y fallará si ESLint informa de un error de análisis. No se modifica ningún fichero de `src` al ejecutarlo. Por eso la regla se añade cuando esos ficheros ya existen. Un solo proceso de ESLint analiza todos los casos: con uno por caso, la carga de tipos se repetía y el fichero tardaba unos 15 segundos.

Descartado: `allowDefaultProject` con los nombres ficticios, porque metería en la configuración real rutas que solo sirven a un test.

### Tests

- **Unitarios:** value objects, cada protocolo, registro, selector y caso de uso, sin dobles, porque no hay dependencias externas. Los 13 casos se leen de `test_cases.txt` y se prueban contra `SelectTarget`. Un test comprueba que se leen 13, para que un fallo de lectura no pase como éxito.
- **Extensibilidad:** un test registra un protocolo ficticio con una incompatibilidad y lo usa con el `TargetSelector` real. Otro registra uno de ordenación que no declara ninguna y comprueba que se rechaza junto a `closest-enemies`.
- **Endpoint:** Supertest sobre `createApp` con el router real de radar, sin dobles, comparando `response.text`. Para la petición sin `Content-Type` se envía un `Buffer`, porque con un texto Supertest añade uno por su cuenta (*comprobado*).

## Risks / Trade-offs

- [`no-floating-promises` no detecta todos los `await` olvidados: `res.json(promesa)` no da error] → *Comprobado.* Lo cubren la extracción de `{ x, y }`, que no compila sobre una promesa, y los tests que comparan el texto de la respuesta.
- [El redondeo iguala distancias cuyo cuadrado difiere en menos de una millonésima] → Un punto a 100.000000001 cuenta como válido. Es irrelevante a esta escala.
- [La precedencia entre preferencias depende del orden de una lista] → Lo explica un comentario y lo comprueba un test con los dos órdenes de la petición.
- [El lint con tipos es más lento] → Se limita a los ficheros `.ts`.
- [Hasta `add-audit-log`, los cálculos se entregan sin registrar] → Es una decisión cerrada en `config.yaml`; se resuelve en el cambio siguiente.
