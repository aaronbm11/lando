# Design

## Context

Los endpoints de auditoría ya existen y no cambian. No hay carpeta `scripts/`, y los tests de endpoints usan Supertest, que no abre un puerto al que pueda llamar `curl`.

Lo marcado como *comprobado* se probó con un prototipo fuera del repositorio, contra la app real con `InMemoryAuditRepository`, con Bash 5.3, curl 8.18 y jq 1.8. Los comandos del README no se han ejecutado todavía: los verifica el bloque 3 de `tasks.md`.

## Goals / Non-Goals

**Goals:**
- Que los scripts no repitan reglas de la API: envían, muestran y traducen el resultado a un código de salida.
- Que cada ejemplo del README sea una salida real.

**Non-Goals:**
- Que los scripts funcionen con otra shell que no sea Bash.
- Comprobar el README de forma automática.

## Decisions

### Estructura

```
scripts/
  audit-common.sh    petición, salida, errores y forma de uso; no se ejecuta sola
  audit-list.sh      ejecutable
  audit-get.sh       ejecutable
  audit-delete.sh    ejecutable
tests/integration/audit-scripts.test.ts
```

Cada script comprueba el número de argumentos, hace la petición y escribe el resultado. Carga `audit-common.sh` por su propia ubicación, así que funciona desde cualquier carpeta.

Descartado: tres scripts independientes, porque repetirían la gestión de errores tres veces; y uno solo con subcomandos, porque `config.yaml` define tres.

### Petición y errores

- `curl --silent --show-error --max-time 10`, con `--write-out` para añadir el estado HTTP en una última línea. Una sola petición da cuerpo y estado.
- Un estado 2xx es un acierto. Con cualquier otro, el cuerpo sale por stderr y el código es 1.
- Si `curl` falla, su mensaje aparece antes que el del script y ayuda a distinguir una conexión rechazada de un tiempo agotado.

Descartado: `curl --fail`, porque oculta el cuerpo con el código de error de la API; y `--fail-with-body`, porque exige curl 7.76 y mezcla el cuerpo de error en stdout.

### Argumentos dentro de la URL

- `limit` se envía con `--get --data-urlencode`, así que `5&limit=6` llega como un único valor y la API lo rechaza.
- En el id, cada carácter que no sea letra, dígito o guion se sustituye por `_`. Un UUID no cambia, y cualquier otro texto sigue sin ser un UUID, así que la API responde su 404. *Comprobado* con `?limit=1`, `../audit`, `é[1]` y un UUID seguido de `?x`.

Sin esta sustitución, `audit-get.sh "?limit=1"` mostraría un listado y `audit-delete.sh "<uuid>?x"` borraría ese registro.

Descartado: codificar el id carácter a carácter, porque son más líneas para el mismo resultado; y validar el UUID en Bash, porque duplicaría la regla del dominio.

### Salida con y sin `jq`

El script intenta indentar con `jq` y, si falla, escribe el texto original. La misma línea cubre que `jq` no esté instalado y que la respuesta no sea JSON, por ejemplo si otro servicio ocupa el puerto. La salida no lleva colores, tampoco en una terminal.

Descartado: comprobar antes con `command -v jq`, porque no cubre el segundo caso.

### Tests

- El test abre la app real, `bootstrap(new InMemoryAuditRepository())`, en un puerto libre, y ejecuta cada script como un proceso con `API_URL` apuntando a ese puerto. Los registros se crean con los ayudantes de `tests/support/audit-records.ts`.
- Los procesos se lanzan con `spawn`, no con `spawnSync`: la API vive en el proceso del test, y bloquearlo impediría que respondiera.
- **Con y sin `jq`:** cada test usa un `PATH` con una carpeta temporal que solo enlaza los programas necesarios (`bash`, `curl`, `dirname` y, según el caso, `jq`). No depende de lo que tenga la máquina ni la modifica. *Comprobado.*
- **"La API no recibe ninguna petición":** se cuentan las peticiones que llegan al servidor del test.
- **API que no contesta:** un servidor TCP que acepta y calla. Ese test tarda 10 segundos.
- **Dirección por defecto:** se sustituye `curl` en el `PATH` temporal por un programa que escribe sus argumentos. Abrir el puerto 8888 en el test fallaría con la API levantada. Es un doble de una dependencia; el script sigue siendo el real.

Descartado: un `jq` falso para no omitir ningún test, porque no demostraría que la salida real es correcta.

### README

- Está en español y en este orden: arranque, pruebas, scripts, endpoints, arquitectura, protocolo nuevo, decisiones y bitácora. Quien evalúa ejecuta primero y lee después.
- **Arranque principal:** `docker compose up --build --detach --wait`. En local: Mongo de Compose, `npm ci` y `npm run dev`. Avisa de que las dos formas usan el puerto 8888 y de que `docker compose down --volumes` borra los registros.
- `tests.sh` se ejecuta desde `tests/official/`, sin modificarlo, con la API levantada. Avisa de que añade 13 registros a la auditoría.
- `npm test` descarga MongoDB la primera vez. `npm run test:unit` no lo necesita.
- **Protocolo nuevo:** el ejemplo es `avoid-soldiers`, el mismo de `extensibility.test.ts`: la clase y la línea de registro en `protocols/index.ts`.
- Las decisiones principales son una selección breve; el resto se consulta en la bitácora. Descartado: copiar sus tablas, porque el manual dejaría de ser corto y habría dos versiones.

## Risks / Trade-offs

- [Los ejemplos del README pueden quedar desactualizados] → Este es el último cambio previsto. Se ejecutan todos antes de darlo por bueno.
- [`jq` anterior a la 1.7 puede redondear enteros de más de 15 cifras] → Solo afecta a cómo se muestran. El dato guardado y la API no cambian.
- [`curl` obedece a `~/.curlrc` y a las variables de proxy] → Es lo habitual en la terminal del usuario y no se corrige.
- [Al descomprimir la entrega se puede perder el permiso de ejecución] → El README indica que también funcionan con `bash scripts/audit-list.sh`.
- [Los tests de `jq` se omiten si no está instalado] → La comprobación final exige una ejecución sin tests omitidos.
