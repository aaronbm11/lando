# Tasks

Cada tarea termina con sus tests en verde. Desde la 1.2, también con `npm run lint` sin errores.

## 1. Herramientas

- [x] 1.1 Crear `tsconfig.json`, `tsconfig.build.json`, `src/config.ts` (lectura y validación de `PORT`) y la configuración de Jest, con los scripts `build`, `test` y `test:unit` y el campo `engines`. Verificar: `npm run test:unit` pasa con el puerto por defecto, uno válido y los cinco inválidos de la spec, y `npm run build` genera `dist/config.js`.
- [x] 1.2 Configurar ESLint y Prettier con `.prettierignore`, y el script `lint` (ESLint, Prettier y `tsc --noEmit`). Verificar: `npm run lint` pasa, falla al introducir a propósito un error de tipos temporal, y `git status` no muestra cambios en `docs`, `openspec` ni `tests/official`.
- [x] 1.3 Añadir la regla de pureza del dominio y su test de integración. Verificar: el test rechaza `express`, `mongodb`, `zod`, `zod/v4`, `import type`, `import()` y `import('mongodb').Db` en `src/radar/domain`, y acepta `zod` en `src/radar/infrastructure`.

## 2. App y errores

- [x] 2.1 Crear `createApp({ routers })` con el middleware de ruta inexistente y el formato común de error. Verificar: tests con Supertest de los requisitos "Formato común de error" y "Ruta inexistente".
- [x] 2.2 Añadir el parser JSON con límite de 100 kB y el middleware central de errores para los fallos del cuerpo. Verificar: tests de todos los escenarios de "Cuerpo ilegible" y "Cuerpo demasiado grande", incluidos 102.400 y 102.401 bytes.
- [x] 2.3 Añadir al middleware el error inesperado, con registro en la salida de error. Verificar: tests de los tres escenarios de "Error inesperado", con un router que falla pasado a `createApp`.

## 3. Arranque

- [x] 3.1 Crear `bootstrap.ts` y `server.ts`, con los scripts `dev` y `start`. Verificar: tests que lanzan el proceso con un puerto libre, con `PORT=abc` y con un puerto ocupado; y, a mano, que `npm run dev` y `npm run build && npm start` responden 404 `ROUTE_NOT_FOUND` a `curl localhost:8888/no-existe`.
- [x] 3.2 Añadir el script `test:acceptance`. Verificar: con la API levantada, ejecuta `tests.sh` y falla en el primer caso con `ROUTE_NOT_FOUND`, que es el resultado esperado en este cambio.

## 4. Docker

- [x] 4.1 Crear `Dockerfile` y `.dockerignore`. Verificar: `docker build` termina bien, el contenedor no se ejecuta como root y la imagen final no contiene `typescript` ni `jest`.
- [x] 4.2 Crear `compose.yaml` con el servicio `api`. Verificar: tras `docker compose up --build -d`, `curl localhost:8888/no-existe` devuelve 404 `ROUTE_NOT_FOUND`, y `docker compose down` termina sin agotar los 10 segundos de espera.

## 5. Comprobación final

- [x] 5.1 Desde una instalación limpia (`npm ci`), ejecutar `npm run lint`, `npm test` y `npm run build`, y enseñar la salida real. Verificar: los tres terminan con código 0 y cada escenario de las specs tiene al menos un test.
