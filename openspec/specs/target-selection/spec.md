# target-selection Specification

## Purpose

Decide qué punto de un escaneo debe atacar el droide según los protocolos pedidos, de forma determinista y sin que influya el orden en que se piden.

## Requirements

### Requirement: Alcance máximo
El sistema MUST NOT elegir un punto cuya distancia euclídea al origen (0,0) supere 100. Una distancia de exactamente 100 es válida. El cuadrado de la distancia SHALL redondearse a 6 decimales antes de compararlo.

#### Scenario: Distancia exacta de 100
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (60,80)
- **THEN** el objetivo es (60,80)

#### Scenario: Justo por encima de 100
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (60,80.01)
- **THEN** no hay objetivo

#### Scenario: Distancia exacta con coordenadas negativas
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (-60,-80)
- **THEN** el objetivo es (-60,-80)

#### Scenario: Justo por encima con coordenadas negativas
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (-100.01,0)
- **THEN** no hay objetivo

#### Scenario: Distancia exacta con decimales
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (7.584,99.712)
- **THEN** el objetivo es (7.584,99.712)

#### Scenario: El más lejano dentro del alcance
- **WHEN** se aplica `furthest-enemies` a un escaneo con 10 soldados en (0,101), 10 soldados en (0,90) y 10 soldados en (0,20)
- **THEN** el objetivo es (0,90)

### Requirement: Puntos sin enemigos
El sistema MUST NOT elegir un punto con 0 enemigos, sean cuales sean los protocolos.

#### Scenario: El más cercano no tiene enemigos
- **WHEN** se aplica `closest-enemies` a un escaneo con 0 soldados en (0,10) y 5 soldados en (0,40)
- **THEN** el objetivo es (0,40)

#### Scenario: Un mech con cantidad 0 no cuenta como mech
- **WHEN** se aplica `prioritize-mech` a un escaneo con 0 mechs en (0,10) y 5 soldados en (0,40)
- **THEN** el objetivo es (0,40)

#### Scenario: Ningún punto tiene enemigos
- **WHEN** se aplica `closest-enemies` a un escaneo con 0 soldados en (0,10) y 0 mechs en (0,40)
- **THEN** no hay objetivo

### Requirement: Protocolos de filtro
Con `avoid-mech`, el sistema MUST NOT elegir un punto con enemigos de tipo `mech`. Con `avoid-crossfire`, MUST NOT elegir un punto con algún aliado.

#### Scenario: avoid-mech
- **WHEN** se aplica `avoid-mech` a un escaneo con 1 mech en (0,10) y 10 soldados en (0,40)
- **THEN** el objetivo es (0,40)

#### Scenario: avoid-mech cuando solo hay mechs
- **WHEN** se aplica `avoid-mech` a un escaneo con 1 mech en (0,10)
- **THEN** no hay objetivo

#### Scenario: avoid-crossfire
- **WHEN** se aplica `avoid-crossfire` a un escaneo con 10 soldados y 3 aliados en (5,35), y 20 soldados sin aliados en (35,5)
- **THEN** el objetivo es (35,5)

#### Scenario: avoid-crossfire cuando todos los puntos tienen aliados
- **WHEN** se aplica `avoid-crossfire` a un escaneo con 10 soldados y 1 aliado en (5,35)
- **THEN** no hay objetivo

### Requirement: Protocolos de preferencia
Con `prioritize-mech`, el sistema SHALL elegir entre los puntos con `mech`, y con `assist-allies`, entre los que tienen algún aliado. Si ningún punto cumple una preferencia, esa preferencia MUST NOT descartar ninguno.

#### Scenario: prioritize-mech
- **WHEN** se aplica `prioritize-mech` a un escaneo con 10 soldados en (0,40) y 1 mech en (0,80)
- **THEN** el objetivo es (0,80)

#### Scenario: prioritize-mech sin ningún mech
- **WHEN** se aplica `prioritize-mech` a un escaneo con 10 soldados en (0,40) y 5 soldados en (0,20)
- **THEN** el objetivo es (0,40)

#### Scenario: assist-allies
- **WHEN** se aplica `assist-allies` a un escaneo con 20 soldados sin aliados en (35,5), y 10 soldados y 3 aliados en (5,35)
- **THEN** el objetivo es (5,35)

#### Scenario: assist-allies sin ningún aliado
- **WHEN** se aplica `assist-allies` a un escaneo con 10 soldados en (0,40) y 5 soldados en (0,20), ambos sin aliados
- **THEN** el objetivo es (0,40)

#### Scenario: El único mech está fuera de alcance
- **WHEN** se aplica `prioritize-mech` a un escaneo con 1 mech en (0,150) y 10 soldados en (0,40)
- **THEN** el objetivo es (0,40)

### Requirement: Precedencia entre preferencias
Si se piden `prioritize-mech` y `assist-allies`, el sistema SHALL aplicar primero `prioritize-mech`, y `assist-allies` solo entre los puntos que queden.

#### Scenario: Hay un mech con aliados
- **WHEN** se aplican `["assist-allies","prioritize-mech"]` y `["prioritize-mech","assist-allies"]` a un escaneo con 10 soldados y 3 aliados en (0,10), 1 mech sin aliados en (0,20), y 1 mech y 2 aliados en (0,30)
- **THEN** el objetivo es (0,30) en los dos casos

#### Scenario: Ningún mech tiene aliados
- **WHEN** se aplican `["assist-allies","prioritize-mech"]` y `["prioritize-mech","assist-allies"]` a un escaneo con 10 soldados y 3 aliados en (0,10), y 1 mech sin aliados en (0,20)
- **THEN** el objetivo es (0,20) en los dos casos

### Requirement: Protocolos de ordenación
Con `closest-enemies`, el sistema SHALL elegir el punto más cercano al origen, y con `furthest-enemies`, el más lejano, entre los que queden tras los filtros y las preferencias.

#### Scenario: closest-enemies
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (5,35) y 20 soldados en (10,30)
- **THEN** el objetivo es (10,30)

#### Scenario: furthest-enemies
- **WHEN** se aplica `furthest-enemies` a un escaneo con 20 soldados en (10,30) y 10 soldados en (5,35)
- **THEN** el objetivo es (5,35)

#### Scenario: closest-enemies con coordenadas negativas
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (-50,-50) y 10 soldados en (0,20)
- **THEN** el objetivo es (0,20)

### Requirement: Aplicación por fases
El sistema SHALL aplicar los protocolos por fases, primero filtros, después preferencias y al final ordenación. El orden en que se piden MUST NOT cambiar el objetivo.

#### Scenario: Filtro y preferencia en los dos órdenes
- **WHEN** se aplican `["prioritize-mech","avoid-crossfire"]` y `["avoid-crossfire","prioritize-mech"]` a un escaneo con 1 mech y 5 aliados en (0,10), y 10 soldados sin aliados en (0,40)
- **THEN** el objetivo es (0,40) en los dos casos

#### Scenario: Preferencia y ordenación en los dos órdenes
- **WHEN** se aplican `["closest-enemies","assist-allies"]` y `["assist-allies","closest-enemies"]` a un escaneo con 10 soldados sin aliados en (0,10), 10 soldados y 2 aliados en (0,60), y 10 soldados y 4 aliados en (0,30)
- **THEN** el objetivo es (0,30) en los dos casos

### Requirement: Empate de distancia
Si varios puntos empatan a distancia con un protocolo de ordenación, el sistema SHALL elegir el que tenga más enemigos y, si el empate persiste, el que aparezca antes en el escaneo.

#### Scenario: Gana quien tiene más enemigos
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (30,40) y 20 soldados en (0,50)
- **THEN** el objetivo es (0,50)

#### Scenario: Gana quien tiene más enemigos también con furthest-enemies
- **WHEN** se aplica `furthest-enemies` a un escaneo con 10 soldados en (30,40), 20 soldados en (0,50) y 90 soldados en (0,10)
- **THEN** el objetivo es (0,50)

#### Scenario: Persiste el empate
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (30,40) y 10 soldados en (0,50)
- **THEN** el objetivo es (30,40)

#### Scenario: Empate con decimales
- **WHEN** se aplica `closest-enemies` a un escaneo con 10 soldados en (0.1,0.7) y 20 soldados en (0.5,0.5)
- **THEN** el objetivo es (0.5,0.5)

### Requirement: Sin protocolo de ordenación
Si no se pide ningún protocolo de ordenación, el sistema SHALL elegir el primer punto del escaneo que quede tras los filtros y las preferencias, sin tener en cuenta su distancia ni su número de enemigos.

#### Scenario: Primer punto válido
- **WHEN** se aplica `avoid-mech` a un escaneo con 1 mech en (0,5), 5 soldados en (0,50) y 50 soldados en (0,10)
- **THEN** el objetivo es (0,50)

### Requirement: Protocolos incompatibles
El sistema SHALL rechazar el cálculo, sin elegir objetivo, si se piden juntos `closest-enemies` y `furthest-enemies`, `avoid-mech` y `prioritize-mech`, o `avoid-crossfire` y `assist-allies`, en cualquier orden.

#### Scenario: Las tres parejas en los dos órdenes
- **WHEN** se pide cada una de las tres parejas, en los dos órdenes, para un escaneo con 10 soldados en (0,40)
- **THEN** las seis combinaciones se rechazan por incompatibles

#### Scenario: Pareja incompatible junto a otro protocolo
- **WHEN** se piden `["avoid-mech","closest-enemies","prioritize-mech"]` para un escaneo con 10 soldados en (0,40)
- **THEN** el cálculo se rechaza por la incompatibilidad entre `avoid-mech` y `prioritize-mech`

### Requirement: Un solo protocolo de ordenación
El sistema SHALL rechazar por incompatibles dos o más protocolos de ordenación distintos en la misma petición, en cualquier orden y aunque ninguno declare la incompatibilidad.

#### Scenario: Protocolo de ordenación nuevo sin incompatibilidades declaradas
- **GIVEN** un protocolo de ordenación adicional, `most-enemies`, que no declara ninguna incompatibilidad
- **WHEN** se piden `["closest-enemies","most-enemies"]` y `["most-enemies","closest-enemies"]` para un escaneo con 10 soldados en (0,40)
- **THEN** los dos cálculos se rechazan por la incompatibilidad entre `closest-enemies` y `most-enemies`

#### Scenario: El mismo protocolo de ordenación repetido
- **WHEN** se piden `["closest-enemies","closest-enemies"]` para un escaneo con 10 soldados en (0,40)
- **THEN** el objetivo es (0,40)
