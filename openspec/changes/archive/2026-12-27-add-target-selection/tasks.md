# Tasks

Cada tarea termina con sus tests, `npm run test:unit` y `npm run lint` en verde.

## 1. Dominio: datos y protocolos

- [x] 1.1 Crear `Coordinates` (con el cuadrado de la distancia redondeado a 6 decimales), `Enemies` y `ScanPoint` (`allies` 0 por defecto). Verificar: tests unitarios de los invariantes, de (60,80), (-60,-80) y (7.584,99.712), que dan exactamente 10000, y de (0.1,0.7) y (0.5,0.5), que dan el mismo valor.
- [x] 1.2 Crear los tipos de `TargetingProtocol` y las seis clases, con su fase y sus incompatibilidades (`closest-enemies` y `furthest-enemies` no declaran ninguna). Verificar: un test unitario por protocolo que compruebe su fase y su operación.
- [x] 1.3 Crear `DomainError`, `UnknownProtocolError`, `IncompatibleProtocolsError` y `ProtocolRegistry`, con la lista de los seis protocolos. El registro rechaza las incompatibilidades declaradas y dos protocolos de ordenación juntos, por su fase. Verificar: tests de nombre desconocido (también `constructor` y `Avoid-Mech`), duplicados, las tres parejas en los dos órdenes, una pareja junto a otro protocolo, un protocolo de ordenación ficticio sin incompatibilidades declaradas junto a `closest-enemies` en los dos órdenes, precedencia del desconocido sobre la pareja y mensajes sin el nombre recibido.

## 2. Dominio: selección

- [x] 2.1 Crear los dos filtros siempre activos, `NoTargetAvailableError` y `TargetSelector` con filtros y preferencias. Verificar: tests de todos los escenarios de "Puntos sin enemigos", "Protocolos de filtro", "Protocolos de preferencia", "Precedencia entre preferencias" y "Sin protocolo de ordenación", y el de filtro y preferencia en los dos órdenes.
- [x] 2.2 Añadir a `TargetSelector` la ordenación y los empates. Verificar: tests de todos los escenarios de "Alcance máximo", "Protocolos de ordenación" y "Empate de distancia", y el de preferencia y ordenación en los dos órdenes.
- [x] 2.3 Comprobar la extensibilidad. Verificar: un test registra un protocolo ficticio, incompatible con uno existente, y comprueba que se aplica y que la pareja se rechaza en los dos órdenes, sin modificar `TargetSelector` ni las clases existentes.

## 3. Caso de uso

- [x] 3.1 Crear `SelectTarget`. Verificar: tests unitarios del objetivo, de la falta de objetivo y de una pareja incompatible con el escaneo vacío; y los 13 casos leídos de `tests/official/test_cases.txt`, con una comprobación de que son 13.

## 4. HTTP

- [x] 4.1 Ampliar el middleware central con `RequestValidationError` y `DomainError`. Verificar: tests con un router que lanza cada error; dan 400, 400 y 404 con su `code`, y un `DomainError` con un `code` sin estado asignado da 500 `INTERNAL_ERROR` y queda en la salida de error. Los tests actuales de `http-errors` siguen en verde.
- [x] 4.2 Crear `radar-request.ts`: esquema Zod, conversión a objetos de dominio y mensaje con el primer fallo. Verificar: tests de los valores inválidos de "Formato de protocols", "Formato de scan" y "Formato de cada punto", del texto convertido en lista y de "Mensajes de validación".
- [x] 4.3 Crear `radar-router.ts` con la comprobación del `Content-Type`, y conectarlo en `bootstrap.ts`. Verificar: tests con Supertest sobre `createApp` de todos los escenarios de `radar-endpoint`, salvo la prueba de aceptación, comparando `response.text` en las respuestas 200.

## 5. Lint

- [x] 5.1 Activar `@typescript-eslint/no-floating-promises` con `projectService` para los ficheros `.ts`, y adaptar `domain-purity.test.ts` para que use nombres de ficheros reales y falle ante un error de análisis. Verificar: `npm run lint` pasa, los 8 casos de pureza siguen en verde y un test nuevo comprueba que una promesa sin `await` se rechaza.

## 6. Decisiones y comprobación final

- [x] 6.1 Añadir a `openspec/config.yaml` las cinco decisiones de la propuesta: redondeo a 6 decimales, precedencia entre errores, mensajes sin el valor recibido, texto vacío como `VALIDATION_ERROR` y rechazo de dos protocolos de ordenación juntos por su fase. Verificar: `git diff openspec/config.yaml` muestra solo esas líneas y `openspec validate add-target-selection --strict` pasa.
- [x] 6.2 Ejecutar `npm run lint`, `npm test` y `npm run build`, y enseñar la salida real. Verificar: los tres terminan con código 0 y cada escenario de las specs tiene al menos un test.
- [x] 6.3 Con la API compilada y levantada en el 8888, ejecutar `npm run test:acceptance` y enseñar la salida real. Verificar: 13 casos en `OK` y código de salida 0. `git status` no muestra cambios en `tests/official`.
