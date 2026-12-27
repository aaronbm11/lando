# Tasks

Cada tarea termina con sus tests, `npm run test:unit` y `npm run lint` en verde.

## 1. Dominio y casos de uso de audit

- [x] 1.1 Crear `AuditId`, `AuditRecord`, `AuditRecordNotFoundError` y el puerto `AuditRepository`. Verificar: tests unitarios de `AuditId` (UUID generado válido y distinto cada vez, mayúsculas pasadas a minúsculas, y `abc`, `123` y texto vacío rechazados sin repetir el valor) y de `AuditRecord.create` con y sin objetivo.
- [x] 1.2 Crear `InMemoryAuditRepository`. Verificar: tests unitarios de guardar, buscar, borrar dos veces, orden por fecha con los tres registros de la spec, desempate por id y límite.
- [x] 1.3 Crear `ListAuditRecords`, `GetAuditRecord` y `DeleteAuditRecord`. Verificar: tests unitarios con `InMemoryAuditRepository`, incluidos id inexistente, id con formato inválido y borrar dos veces.

## 2. Guardado desde SelectTarget

- [x] 2.1 Hacer `SelectTarget` asíncrono, con `originalRequest` y `AuditRepository`, y adaptar el controller, `bootstrap(repository)`, `select-target.test.ts` y `radar.test.ts`. Hasta la tarea 4.2, `server.ts` usa `InMemoryAuditRepository`. Verificar: tests unitarios de cálculo con y sin objetivo, `request` normalizada, protocolos duplicados, protocolo desconocido e incompatibles sin registro, y fallo al guardar con y sin objetivo; los 13 casos oficiales siguen en verde.
- [x] 2.2 Probar el efecto en `POST /radar`. Verificar: tests con Supertest de los escenarios nuevos de `radar-endpoint`: 500 con y sin objetivo, 400 con la auditoría caída, y texto exacto `{"x":0,"y":40}` sin el id en las cabeceras.

## 3. Endpoints de auditoría

- [x] 3.1 Crear `GET /audit`, con el esquema de `limit` y su respuesta, y conectarlo en `bootstrap.ts`. Verificar: tests con Supertest e `InMemoryAuditRepository` de los escenarios de "Registro de cada cálculo", "Peticiones rechazadas sin registro", "Listado de registros" y "Límite del listado".
- [x] 3.2 Crear `GET /audit/:id` y añadir `AUDIT_RECORD_NOT_FOUND` al middleware. Verificar: tests de los escenarios de "Petición normalizada", "Petición original", "Detalle de un registro", "Fecha del registro" y "Registro inexistente" en GET, incluido `/audit/%zz`, y un caso nuevo en `error-translation.test.ts`.
- [x] 3.3 Crear `DELETE /audit/:id`. Verificar: tests de los escenarios de "Borrado de un registro", "Registro inexistente" en DELETE y "Fallo del almacenamiento al consultar" en los tres endpoints.

## 4. MongoDB

- [x] 4.1 Crear `withTimeout`, el mapper `audit-document.ts` y `MongoAuditRepository`. Verificar: tests unitarios de `withTimeout` y del mapper; y en `tests/integration/mongo-audit-repository.test.ts`, con `mongodb-memory-server`, guardar y leer con y sin objetivo, orden, desempate, `limit`, borrar dos veces, `originalRequest` con `$gt`, `a.b`, `c\u0000d`, 200 niveles y 16.000 niveles, y la base congelada, que falla entre 5 y 6 segundos.
- [x] 4.2 Añadir `MONGODB_URI` a `config.ts`, crear `connect.ts` y conectar en `server.ts` antes de escuchar. Verificar: tests unitarios de la configuración; y en `server.test.ts`, con `mongodb-memory-server`, los escenarios de puerto configurado, puerto ocupado, dirección inválida, base de datos no disponible y registros tras reiniciar el servicio.
- [x] 4.3 Cerrar con SIGTERM. Verificar: tests en `server.test.ts` de los dos escenarios de "Cierre ordenado".

## 5. Entorno

- [x] 5.1 Crear `.env.example` y añadir `--env-file-if-exists=.env` a `dev` y `start`. Verificar: con un `.env` temporal que define `PORT=9999`, los dos scripts escuchan en 9999; sin él, en 8888. El `.env` temporal se borra y no aparece en `git status`.
- [x] 5.2 Añadir Mongo a `compose.yaml` con volumen, healthcheck y `service_healthy`. Verificar: ejecutar los dos escenarios de "Arranque con Docker Compose" y enseñar la salida real. Antes de borrar un volumen del proyecto que ya exista, preguntar.

## 6. Decisiones y comprobación final

- [x] 6.1 Actualizar `openspec/config.yaml`: `originalRequest` guardado como texto JSON, límite de 5 segundos, forma de `request` y la regla de tests, que pasa a admitir `mongodb-memory-server` en `MongoAuditRepository` y en el arranque del proceso. Verificar: `git diff openspec/config.yaml` muestra solo esas líneas y `openspec validate add-audit-log --strict` pasa.
- [x] 6.2 Ejecutar `npm run lint`, `npm test` y `npm run build`, y enseñar la salida real. Verificar: los tres terminan con código 0, `npm run test:unit` no arranca ningún `mongod` y cada escenario de las specs tiene un test o, en los de Compose y aceptación, un comando ejecutado.
- [x] 6.3 Con la API y Mongo levantados con Docker Compose, ejecutar `npm run test:acceptance` y enseñar la salida real. Verificar: 13 casos en `OK`, código de salida 0 y 13 registros nuevos en `GET /audit`. `git status` no muestra cambios en `tests/official`.
