# Tasks

Las tareas de los bloques 1 y 2 terminan con sus tests, `npm run test:unit` y `npm run lint` en verde.

## 1. Listado y base común

- [x] 1.1 Crear `scripts/audit-common.sh` y `scripts/audit-list.sh`, ejecutable, y `tests/integration/audit-scripts.test.ts` con el servidor en un puerto libre y el `PATH` temporal. Verificar: tests de los escenarios de "Listado desde la terminal", "Limit inválido" y "Dirección de la API", y de `audit-list.sh 1 2`, contra la app real con `InMemoryAuditRepository`.
- [x] 1.2 Probar los fallos de conexión con `audit-list.sh`. Verificar: tests de API parada y de servidor que no contesta, que termina entre 10 y 12 segundos.

## 2. Detalle y borrado

- [x] 2.1 Crear `scripts/audit-get.sh`, ejecutable. Verificar: tests de los escenarios de "Detalle desde la terminal" y "Formato de la salida", y de su parte en "Registro inexistente desde la terminal", "Argumentos incorrectos" y "API no disponible".
- [x] 2.2 Crear `scripts/audit-delete.sh`, ejecutable. Verificar: tests de los escenarios de "Borrado desde la terminal", y de su parte en "Registro inexistente desde la terminal", "Argumentos incorrectos" y "API no disponible". Con `<uuid>?x` el registro sigue existiendo.
- [x] 2.3 Añadir a `openspec/config.yaml` las decisiones nuevas: `limit` validado por la API, errores en JSON por stderr, códigos de salida 0, 1 y 2, `Deleted <id>`, espera de 10 segundos y la regla de tests de los scripts. Verificar: `git diff openspec/config.yaml` muestra solo esas líneas y `openspec validate add-audit-scripts --strict` pasa.

## 3. Manual de ejecución

Antes de borrar un volumen de Docker que ya exista, o de parar un proceso que ocupe el puerto 8888 o el 27017, preguntar.

- [x] 3.1 Escribir en `README.md` los requisitos, el arranque con Docker Compose y en local, y las pruebas. Verificar: ejecutar cada comando tal como está escrito, en su orden, y enseñar la salida real; `tests.sh` termina con 13 casos en `OK`.
- [x] 3.2 Añadir los tres scripts y los endpoints, con ejemplos de petición y respuesta, y la tabla de códigos de error. Verificar: con la API de Docker Compose, ejecutar cada ejemplo y copiar su salida real; provocar cada código de error de la tabla, y el 500 parando el Mongo de Compose, que después se vuelve a levantar.
- [x] 3.3 Añadir la arquitectura, cómo añadir un protocolo, las decisiones principales y el enlace a `docs/BITACORA.md`. Verificar: aplicar el ejemplo `avoid-soldiers` en una copia temporal fuera del repositorio, con `npm run lint` en verde y una petición a `POST /radar` que lo use; cada fichero enlazado o citado existe, y cada decisión coincide con `openspec/config.yaml`.

## 4. Comprobación final

- [x] 4.1 Ejecutar `npm run lint`, `npm test` y `npm run build`, y enseñar la salida real. Verificar: los tres terminan con código 0, sin tests omitidos y con al menos un test por cada escenario de la spec.
- [x] 4.2 Seguir el README de principio a fin en una copia limpia del proyecto, sin `node_modules` ni `dist`, y enseñar la salida real. Verificar: ningún paso necesita algo que el README no diga, y `git status` solo muestra los ficheros de este cambio, sin cambios en `src` ni en `tests/official`.
