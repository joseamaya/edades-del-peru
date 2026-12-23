# Batallas de época: auditoría, tácticas y plan

El jugador ve batallas con pocos soldados y sin forma: las oleadas llegan como un goteo. Este documento
mide cuántos hombres combaten en cada misión y qué limita ese número, resume las tácticas documentadas de
cada periodo con sus fuentes y propone un plan por entregas. La primera entrega ya está hecha: las oleadas
con formación y táctica, aplicadas a Yahuar Pampa.

## 1. Auditoría (diciembre de 2026, antes de la primera entrega)

Recuento estático de `src/campaign/defs/missions/*.ts`: soldados, sin obreros, exploradores ni caravanas.
«Inicio» son las unidades con las que empieza el jugador. «Refuerzos» son los efectos `wave` y `reinforce`
del jugador. «Oleadas enemigas» son los efectos `wave` y `reinforce` del bando 1: cuántos hay, cuántos
hombres suman y cuántos trae el mayor. «Tráiler» es la batalla escenificada en
`scripts/trailer_campaign_capture.mjs` (jugador / enemigo).

| Misión | Inicio | Refuerzos | Oleadas enemigas (n · total · mayor) | IA enemiga | Tráiler |
| --- | ---: | ---: | --- | --- | --- |
| m1_caral | 0 | 0 | — | apagada | multitud, sin batalla |
| m2_chavin | 0 | 0 | — | apagada | multitud, sin batalla |
| m3_moche_recuay | 10 | 0 | 5 · 30 · 9 (2 repetibles) | normal, sin economía | 22 / 22 |
| m4_wari | 0 | 0 | — | apagada | multitud, sin batalla |
| m_tambotoco | 9 | 0 | 1 · 5 · 5 (más su ejército de IA) | normal, con economía | 18 / 18 |
| **m5_yahuar_pampa (antes)** | 9 | 9 | 4 · 29 · 9 | difícil, guion | 28 / 26 |
| **m5_yahuar_pampa (después)** | 21 | 18 | 4 · 66 · 20 | difícil, guion | 28 / 26 |
| m6_chimu_inca | 8 | 6 | 3 · 19 · 9 | difícil, guion | 22 / 22 |
| m6b_guerra_civil | 19 | 0 | 3 · 24 · 10 | normal, ataca | 26 / 26 |
| m_lima | 17 | 5 | 3 · 13 · 6 (1 repetible) | normal, con economía | 18 / 20 |
| m_cusco_1536 | 23 | 0 | 4 · 15 · 5 | normal, guion | 22 / 16 |
| m_vilcabamba | 18 | 0 | 5 · 22 · 7 | difícil, guion | 18 / 15 |
| m7_tupac_amaru | 17 | 8 | 5 · 24 · 7 | apagada | 23 / 21 |
| m_junta_cusco | 25 | 0 | 2 · 18 · 12 | normal, guion | 24 / 20 |
| m_lima_1821 | 23 | 0 | 1 · 11 · 11 | normal, guion | 23 / 19 |
| m8_independencia | 6 | 14 | 3 · 17 · 6 | normal, guion | 16 / 16 |
| m_real_felipe | 22 | 0 | 1 · 8 · 8 (repetible) | normal, guion | 19 / 16 |
| m_tarapaca | 16 | 10 | 3 · 23 · 10 | normal, guion | 20 / 22 |
| m9_guerra_pacifico (Arica) | 11 | 6 | 3 · 16 · 6 | normal, guion | 20 / 22 |
| m_miraflores | 16 | 0 | 3 · 19 · 8 | normal, guion | 21 / 24 |
| m_brena | 19 | 4 | 3 · 26 · 10 | normal, guion | 20 / 21 |

Lectura: el mayor choque autoral de casi todas las misiones es de 5 a 12 enemigos contra 10 a 25
defensores. Con una segunda oleada encima, el pico ronda los 30 a 40 hombres. Los tráileres escenifican
más (unos 40 a 54) que lo que el jugador ve en la partida.

### Qué limita el número

- **Datos.** El tamaño de cada oleada está escrito a mano en la misión. Ningún sistema lo escala.
- **Población.** `populationCap` es 100 por partida (`src/core/Config.ts`), más casas y bonos
  (`PopulationSystem.ts`). Solo limita lo que entrena el jugador: `spawnScriptedUnit` no consulta el tope.
- **Forma.** `Mission.applyEffect` soltaba cada hombre en un punto al azar dentro de `radius` y le daba su
  propio `attack_move`. Sin paso común, la columna se estiraba y llegaba como un goteo. Las formaciones
  (`box`, `line`, `dispersed`) solo existían para las órdenes del jugador (`InputController.issueMoveFormation`).
- **Coste de dibujo.** Cada soldado es un rig con piel propio (`UnitView`, `acquireRig`), sin instancing.
  El LOD de `rigLod.ts` reduce los triángulos al 30 % a más de 40 m, pero no las llamadas. Medido con
  `bench_scene --gpu --attribute` en Yahuar Pampa: **unas 5 llamadas y unos 2,9 mil triángulos por
  soldado**, sombra incluida (`late`: 50 rigs, 273 + 50 llamadas). Doblar la tropa visible dobla esas
  llamadas. Es el techo real para batallas grandes.
- **Presupuestos.** `scripts/bench_scene.mjs` fija topes por misión en la vista de apertura y en la vista
  final (`late`). La meta de art-direction §7 (600 mil triángulos, 200 llamadas) ya se supera en casi todas
  las misiones de batalla. Hasta ahora ninguna fila medía el pico de una batalla.

## 2. Tácticas de cada periodo, con fuentes

### Guerra andina prehispánica e inca

- **Orden de combate.** Los honderos abren la batalla desde lejos. Después avanzan los de lanza y, al
  choque, los de porra estrellada (*champi*), macana y hacha. Las boleadoras (*ayllu*) traban piernas y,
  más tarde, caballos. Las huestes forman por pueblos, cada una bajo su propio señor; no hay filas de
  ejercicio. Fuentes: Cobo, *Historia del Nuevo Mundo* (1653), lib. XIV, armas y modo de pelear;
  Guaman Poma, *Nueva corónica y buen gobierno* (1615), dibujos de capitanes; D'Altroy, *The Incas*
  (2002), capítulo militar.
- **Maniobra.** Envolver por los flancos, fingir retiradas y emboscar en quebradas. La reserva entra
  cuando el enemigo ya está empeñado. Fuente: D'Altroy (2002); Hemming, *The Conquest of the Incas* (1970),
  para su uso contra los españoles.
- **Pucará y galgas.** Fuertes en cumbres con murallas concéntricas, parapetos y montones de piedras de
  honda. Desde las alturas se dejan caer galgas. Fuentes: Arkush, *Hillforts of the Ancient Andes* (2011);
  Arkush y Stanish, «Interpreting Conflict in the Ancient Andes», *Current Anthropology* 46(1), 2005.
- **Yahuar Pampa (c. 1438).** Los chancas atacan el Cusco «por cuatro partes». Gente que miraba desde los
  cerros baja en ayuda, y la tradición la convierte en los *pururaucas*. Después viene la batalla de
  Ichupampa. Fuentes: Sarmiento de Gamboa, *Historia de los Incas* (1572), caps. XXVI–XXVIII; Cieza de León,
  *El señorío de los Incas*, cap. XLV; Garcilaso, *Comentarios reales* (1609), lib. V.

### El cerco del Cusco (1536) y la resistencia inca frente a la caballería

- Los incas llenan la ciudad de gente y prenden los techos con piedras de honda candentes. Cavan hoyos y
  anegan los campos para frenar a los caballos. Usan boleadoras contra las patas y pelean desde terrazas y
  pendientes, donde el caballo no carga. Sacsayhuamán se toma al asalto (allí muere Juan Pizarro).
- En Ollantaytambo (1537), Manco Inca inunda el llano y defiende las terrazas con honderos y flecheros
  antis, y Hernando Pizarro se retira.
- Fuentes: Titu Cusi Yupanqui, *Instrucción* (1570); Pedro Pizarro, *Relación* (1571); *Relación del sitio
  del Cusco* (anónima, 1539); Hemming (1970), caps. 9–11.

### La conquista española

- La caballería decide en campo abierto: carga con lanza y espada, y persigue. Los infantes de espada y
  rodela (rodeleros) sostienen la línea. Arcabuces y ballestas son pocos y lentos, más útiles para el
  efecto que para la matanza. Sobre todo pesan los grandes contingentes de aliados indígenas (cañaris,
  chachapoyas, huancas). En las cuestas el caballo es vulnerable (Vilcaconga, 1533).
- Fuentes: Hemming (1970); Restall, *Seven Myths of the Spanish Conquest* (2003); Pedro Pizarro (1571).

### Siglo XVIII: la rebelión de Túpac Amaru (1780–1781)

- El ejército rebelde reúne decenas de miles de hombres con hondas, lanzas, rejones y porras, pocas
  armas de fuego y algunos cañones. Ocupa las alturas y combate con galgas y hondas (Sangarará, 1780).
  Las columnas realistas son pocas tropas regladas con fuego de fusil y artillería ligera, más grandes
  contingentes de indios leales (los de Pumacahua en la defensa del Cusco, enero de 1781).
- Fuentes: Walker, *The Tupac Amaru Rebellion* (2014); O'Phelan Godoy, *Un siglo de rebeliones
  anticoloniales* (1988).

### La Independencia (1820–1824)

- La infantería de línea combate en dos o tres filas con fuego por descargas. Ataca en columna y lleva
  tiradores (cazadores) delante. Contra la caballería forma el cuadro. La caballería carga con lanza y
  sable.
- **Junín (6 de agosto de 1824).** Es un choque solo de caballería, a lanza y sable y sin un disparo.
  Los Húsares del Perú cargan por el flanco y la retaguardia realista, y por eso pasan a llamarse Húsares
  de Junín.
- **Ayacucho (9 de diciembre de 1824).** El ejército realista baja del Condorcunca en columnas. La
  división de Córdova lo ataca antes de que se despliegue, y la caballería de Miller remata.
- Fuentes: *Memoirs of General Miller* (1828); *Colección Documental de la Independencia del Perú*
  (1971–); Thibaud, *Repúblicas en armas* (2003).

### Guerra del Pacífico (1879–1884)

- **Orden disperso.** Compañías en guerrilla avanzan por saltos y aprovechan el terreno. Las armas son de
  retrocarga: Comblain II y Gras del lado chileno; Peabody-Martini, Remington y Castañón del peruano.
  Chile tiene artillería Krupp.
- **Tarapacá (27 de noviembre de 1879).** Las divisiones chilenas bajan a la quebrada y el ejército
  peruano (con Cáceres) las rechaza.
- **Arica (7 de junio de 1880).** Asalto chileno al alba sobre los fuertes y el Morro, que tienen minas.
  El Morro cae en menos de una hora.
- **San Juan y Chorrillos (13 de enero de 1881) y Miraflores (15 de enero de 1881).** La línea peruana es
  una cadena de reductos de tierra, defendida en Miraflores por los batallones de la Reserva. Chile ataca
  de frente y por los flancos con fuerzas mayores.
- Fuentes: Sater, *Andean Tragedy* (2007); Farcau, *The Ten Cents War* (2000); Bulnes, *Guerra del
  Pacífico* (1911–1919); Paz Soldán, *Narración histórica* (1884); Basadre, *Historia de la República*.

### Escala

Las crónicas hablan de ejércitos de miles o decenas de miles. El juego no puede mostrar esa cifra, y cada
figura representa a muchos hombres. Lo que sí puede ser fiel es la **forma** de la batalla: quién abre el
fuego, quién carga, cómo se defiende una obra y qué proporción guardan los bandos.

## 3. Qué expresa hoy el juego

| Recurso táctico | Antes | Con la primera entrega |
| --- | --- | --- |
| Formaciones enemigas | ninguna (dispersión al azar) | `host`, `line`, `column`, `open` en oleadas autorales |
| Formaciones del jugador | `box`, `line`, `dispersed` al mover | sin cambio |
| Marcha como un cuerpo | no | sí, al paso del más lento |
| Fuego a distancia antes del choque | casual | `barrage`: honderos delante y masa en espera |
| Descarga sincronizada | no | no (siguiente entrega) |
| Flanqueo, retaguardia, carga | no hay orientación ni bono de carga | sin cambio |
| Altura | ±25 % de daño (`elevationDamageMultiplier`) | sin cambio |
| Posturas | `agresivo`, `defensivo`, `pasivo` | sin cambio |
| Obras y galgas | fortalezas, fases de obra, efecto `strike` | sin cambio |
| Moral y desbandada | solo la retirada de la IA con poca vida | sin cambio |

## 4. Plan por entregas, de más a menos impacto por coste

1. **Oleadas con formación y táctica, más grandes, en Yahuar Pampa.** Hecha en esta entrega; el detalle
   está en la sección 5.
2. **Llevar las formaciones al resto de misiones (solo datos, coste bajo).** `host` para Moche, Chimú,
   la Guerra Civil, Cusco 1536, Vilcabamba y Túpac Amaru. `line` y `column` para la Junta del Cusco,
   Lima 1821, Junín y Ayacucho, y el Real Felipe. `open` para Tarapacá, Arica, Miraflores y la Breña.
   Cada misión, con oleadas de dos a tres veces su tamaño y una fila `battle` en el bench.
   Hecha en la segunda entrega; el detalle y lo que se quedó fuera están en la sección 6.
3. **Más tácticas en `BattleGroups` (coste medio).**
   - `volley`: la línea se detiene a distancia de tiro y dispara por filas sincronizadas.
   - `charge`: la caballería acelera y hace daño de impacto en el primer contacto (Junín, los dragones
     realistas).
   - `flank`: un ala de la oleada da un rodeo amplio.
   - `hold_works`: defender un reducto o un pucará en postura defensiva, con fuego desde la obra.
   Hecha en la tercera entrega; el detalle está en la sección 7.
4. **Reglas de combate (coste medio-alto, exige balance).** Bono por flanco o retaguardia según la
   orientación, bono de carga y moral de grupo: un grupo que pierde la mitad de sus hombres se desbanda.
   Hecha en la cuarta entrega; el detalle está en la sección 8.
5. **Formaciones del jugador por periodo (coste medio).** Plantillas de época en el ciclo de formación y
   una orden de descarga.
   Hecha en la quinta entrega; el detalle está en la sección 9.
6. **Multitudes más baratas (coste alto).** Es lo que permitiría pasar de unos 80 a 200–300 figuras en
   pantalla.
   - Sin sombra para los rigs lejanos: una llamada menos por soldado, barato.
   - Soldados lejanos instanciados con animación horneada en textura.
   - Figurantes no simulados detrás de la línea, que sugieran el resto de la hueste.
   Hecha en la sexta entrega, salvo la animación horneada; el detalle está en la sección 10.

## 5. Primera entrega: oleadas con formación en Yahuar Pampa

- `src/campaign/waveFormation.ts` genera las plantillas de época:
  - `host`: pantalla de honderos holgada delante y masa detrás, con un desorden leve;
  - `line`: dos filas;
  - `column`: cuatro hileras;
  - `open`: una fila a dos intervalos y medio.
- `src/campaign/BattleGroups.ts` juega la táctica `barrage` en tres fases:
  1. La hueste marcha formada hasta su línea de alto, a `standoff` metros del objetivo.
  2. Los honderos avanzan y tiran mientras la masa espera `seconds`. El contacto adelanta la carga.
  3. La masa carga y el grupo queda en manos de la IA.

  El estado se guarda en la partida (`MissionSave.battleGroups`).
- Yahuar Pampa pasa a estas fuerzas:

  | Fuerza | Antes | Ahora |
  | --- | ---: | ---: |
  | Columna de Carmenca | 6 | 18 (6 honderos) |
  | Columna del oeste | 7 | 14 |
  | Columna del sur | 9 | 17 |
  | Guarnición de Ichupampa | 7 | 11, formada dentro del pucará |
  | Reserva de la ciudad en Ichupampa | - | 8, formada |
  | Defensores del Cusco | 9 | 21 |
  | Aliados que bajan de los cerros | 9 | 18, formados |

  Las columnas atacan accesos distintos (Carmenca, el pucará del oeste y el del sur) con tácticas
  distintas, y el asalto al campamento recibe la reserva de la ciudad: el bot de la prueba E2E lo juega
  con órdenes reales.

- Acto IV: como los asaltos más grandes pueden matar a los vecinos que cargaron la piedra, la obra de la
  casa del Sol trae cuadrillas de la mit'a (6 obreros). Pasan años entre el Acto III y el IV, y la obra es
  del Estado.
- `bench_scene --stage=battle` mide el pico del Acto II con las oleadas reales, disparadas con
  `Mission.runTrigger`: 77 rigs en pantalla, 669.714 triángulos y 549 llamadas (`--gpu`). Se fija el
  tope `m5_yahuar_pampa_battle` (720 mil / 600).
- Apertura y vista final, medidas otra vez con `--gpu`:

  | Vista | Antes | Ahora | Tope nuevo |
  | --- | --- | --- | --- |
  | Apertura | 580.295 / 367 | 626.183 / 453 | 660 mil / 495 |
  | Final | 511.759 / 434 | 553.005 / 516 | 580 mil / 550 |

  Las llamadas suben unas 5 por soldado añadido. Los topes se vuelven a fijar con este motivo escrito en
  el bench.
- `scripts/capture_period_battle.mjs` fotografía el Acto II en tres momentos: la marcha, la descarga y el
  choque. Con `--legacy` hace la misma toma con las oleadas antiguas.

## 6. Segunda entrega: las formaciones en el resto de la campaña

Solo datos de misión, más dos líneas en `Mission.ts`. Las oleadas ya usan `formation` y, donde
corresponde, `tactic: barrage`, y la mayoría duplica su tamaño.

- **Qué orden lleva cada misión**, según las fuentes de la sección 2:

  | Misiones | Enemigo | Jugador |
  | --- | --- | --- |
  | Moche, Chimú, Guerra Civil | `host` (Chimú y Guerra Civil con descarga) | `host` |
  | Lima (1535) | `host`, con descarga: la hueste de Quizo Yupanqui | `column` |
  | Cusco 1536 | `column`: la columna española a caballo | `host` |
  | Túpac Amaru | `line`: los realistas | `host` |
  | Junta del Cusco, Lima 1821, Junín y Ayacucho, Real Felipe | `line` | `line` |
  | Tarapacá, Arica, Miraflores, la Breña | `open` | `open` |

- **Tamaño.** Se duplican las unidades de combate del inicio del jugador y de las oleadas y refuerzos. No
  se tocan obreros, exploradores, caravanas, artillería, morteros, unidades con nombre (`tag`) ni las
  oleadas que se repiten.
- **`Mission.ts`.**
  - Una fuerza con orden de mantener posición (`objective: 'position'`) forma sus filas sobre esa
    posición, en lugar de quedarse donde apareció.
  - Una formación sin marcha (aparece sobre su objetivo, o no lo tiene) mira hacia la base del otro bando.
  - El paso común de la marcha ignora la artillería, que sigue a su propio paso. Antes los cañones frenaban
    a toda la columna.
  - El `standoff` de la descarga nunca supera la mitad de la marcha. Así, una oleada que aparece cerca no
    se planta detrás de su punto de partida.
- **Tres excepciones**, para que la prueba E2E de cada misión siga ganándose con el bot de guion:
  - **Moche.** El jugador se duplica, pero las huestes enemigas conservan su tamaño y no hacen la pausa de
    descarga. Con la pausa, la hueste se queda plantada en la plaza de las huacas y el portador de la
    plata no llega al intercambio. Los mochicas no tenían un cuerpo de honderos comparable al inca, así
    que es defendible.
  - **Vilcabamba.** Las columnas españolas conservan su tamaño y marchan sin formación: una columna formada
    del doble alcanza a Curi Paucar donde espera, y la misión se pierde. Hay base histórica: en 1572 la
    expedición de Martín Hurtado de Arbieto avanzó en fila por senderos de selva, y la caballería sirvió
    de poco.
  - **Tambotoco.** Queda como en main: su economía de maíz no aguanta el doble de bocas.
- **Recuento nuevo.** Mismas columnas que la tabla de la sección 1; la última dice qué orden lleva cada
  misión:

  | Misión | Inicio | Refuerzos | Oleadas enemigas (n · total · mayor) | Orden |
  | --- | ---: | ---: | --- | --- |
  | m1_caral | 0 | 0 | 0 · 0 · 0 | — |
  | m2_chavin | 0 | 0 | 0 · 0 · 0 | — |
  | m3_moche_recuay | 20 | 0 | 5 · 30 · 9 | host |
  | m4_wari | 0 | 0 | 0 · 0 · 0 | — |
  | m_tambotoco | 9 | 0 | 1 · 5 · 5 | — |
  | m5_yahuar_pampa | 21 | 18 | 4 · 66 · 20 | host, host+barrage |
  | m6_chimu_inca | 15 | 12 | 3 · 38 · 18 | host, host+barrage |
  | m6b_guerra_civil | 37 | 0 | 3 · 48 · 20 | host, host+barrage |
  | m_lima | 31 | 8 | 3 · 22 · 12 | host+barrage, host |
  | m_cusco_1536 | 45 | 0 | 4 · 30 · 10 | column |
  | m_vilcabamba | 35 | 0 | 5 · 22 · 7 | — |
  | m7_tupac_amaru | 33 | 16 | 5 · 48 · 14 | line |
  | m_junta_cusco | 47 | 0 | 2 · 36 · 24 | line |
  | m_lima_1821 | 44 | 0 | 1 · 22 · 22 | line |
  | m8_independencia | 11 | 26 | 3 · 34 · 12 | line |
  | m_real_felipe | 40 | 0 | 1 · 8 · 8 | line |
  | m_tarapaca | 31 | 18 | 3 · 45 · 19 | open |
  | m9_guerra_pacifico | 21 | 12 | 3 · 32 · 12 | open |
  | m_miraflores | 31 | 0 | 3 · 38 · 16 | open |
  | m_brena | 36 | 8 | 3 · 52 · 20 | open |

  El mayor choque pasa de 5–12 enemigos contra 10–25 defensores a 10–24 contra 20–47. Con dos oleadas
  encima, el bench ve de 55 a 85 figuras en pantalla.
- **Bench.** Cada misión tiene ya una etapa `battle` (`BATTLE_STAGES`) y su tope `<misión>_battle`, que
  forma parte de `bench:check`. Donde el inicio duplicado supera los topes de apertura o vista final, se
  vuelven a fijar con la medida escrita en el bench. Las llamadas suben unas 5 por soldado.
- **Pendiente, fuera de esta entrega.** Los topes de vegetación (`kit`) de Moche (final), Chimú (final),
  Arica (apertura) y Miraflores (apertura) ya fallan en main tras #759 y #760, con o sin estas tropas. No
  se tocan aquí.

## 7. Tercera entrega: las tácticas de cada periodo

Las oleadas formadas ya no solo marchan en orden: cada una juega la táctica de su época al llegar.
`BattleGroups` las lleva por fases (marcha, fuego o descarga, carga y choque) y las entrega a la IA cuando
la carga ha llegado. El estado se guarda en la partida, con el ala y los jinetes de cada grupo.

- **Las tácticas.** La descarga de hondas (`barrage`) es la de la primera entrega. Las nuevas:

  | Táctica | Qué hace | Por qué |
  | --- | --- | --- |
  | `volley` | La línea se detiene a 14 m del objetivo, a distancia de tiro. Cada hombre queda en su puesto en postura defensiva: dispara a lo que entra en su alcance y no persigue. La fila de atrás empieza medio ciclo de recarga detrás de la de delante, así que las filas tiran por turnos. A los 15 s, o con el enemigo a 5 m, carga a la bayoneta. | Fuego por descargas de la infantería de línea (1780–1881), sección 2. |
  | `flank` | Un 35 % de la oleada, primero los jinetes y luego la derecha de la línea, da un rodeo hasta 26 m al costado del objetivo, mientras el frente se detiene y lo fija con fuego. Cuando el ala está en su sitio, o a los 25 s, carga toda la oleada; el ala entra por el costado. | Chile ataca de frente y por los flancos (Miraflores, Arica); los Húsares cargan por el flanco en Junín. |
  | `charge` | El escuadrón va al trote (60 % de su velocidad) hasta su línea de partida, a 35 m, y desde ahí galopa. Su primer golpe pesa más: la regla general de la carga (sección 8), que reemplazó al golpe de choque de esta entrega. | La carga de caballería con lanza y sable: Junín, la caballería española de 1536. |
  | `hold_works` | Una guarnición toma sus puestos sobre la posición en postura defensiva y no la abandona para perseguir. No hace falta un grupo: la postura y su ancla se guardan con cada unidad. | Defender un reducto, una fortaleza o una iglesia. |

  En esta entrega los jinetes de cualquier oleada daban además un golpe de choque al primer contacto; la
  cuarta lo reemplazó por la regla general de la carga (sección 8).
- **La línea.** En `line`, los tiradores toman el centro de la línea en las dos filas, alternando delante y
  detrás, y las bayonetas llenan las alas. Antes la línea ponía a los hombres por tipo y todos los fusiles
  acababan en la fila de atrás, sin fuego por filas posible.
- **Qué juega cada misión:**

  | Táctica | Oleadas |
  | --- | --- |
  | `hold_works` | La guarnición del centro chanca (Yahuar Pampa), la guardia de Chan Chan y la fortaleza de Paramonga (Chimú), la guardia del cuartel de Huáscar (Guerra Civil), Sangarará (los realistas en la iglesia) y la guarnición chilena de Concepción (la Breña). |
  | `volley` | Los realistas de Túpac Amaru (tanteo, cerco y Acto IV), Umachiri, la plaza de Lima 1821, las salidas del Real Felipe, Tarapacá (apertura y alturas), Arica (Acto II y la segunda columna del Acto III), el primer asalto a los reductos de Miraflores y la columna chilena que evacúa el valle del Mantaro. |
  | `flank` | El contraataque de 1536 en el Cusco, Tarapacá (el pueblo), la primera columna del Acto III de Arica, el segundo asalto a los reductos de Miraflores y las columnas chilenas que avanzan por los pasos de la Breña. |
  | `charge` | Los jinetes de 1536, la caballería chilena de Miraflores y la carga realista de Junín. |

- **Fuera de esta entrega.** El jugador sigue sin tácticas propias (paso 5 del plan), y las reglas de
  combate (bono por flanco, moral) son el paso 4. El golpe de choque era la única regla de daño nueva, y
  solo lo daban los jinetes de una oleada formada; la cuarta entrega lo generalizó (sección 8).

## 8. Cuarta entrega: reglas de combate

Tres reglas que valen para todo combate, no solo para las oleadas formadas. Son las que hacen que la
formación y la táctica importen: una línea flanqueada sufre, una carga pesa y una columna diezmada se
retira.

- **Flanco y retaguardia** (`flankMultiplier` en `src/game/combat.ts`). El daño depende del lado por donde
  llega el golpe, según hacia dónde mira el objetivo:

  | Lado        | Ángulo con el frente | Cuerpo a cuerpo | Disparo |
  | ----------- | -------------------- | --------------: | ------: |
  | Frente      | hasta 60°            |            +0 % |    +0 % |
  | Flanco      | de 60° a 120°        |           +25 % | +12,5 % |
  | Retaguardia | más de 120°          |           +50 % |   +25 % |

  Un hombre solo para y se cubre de lo que tiene delante. El disparo lleva la mitad: un fuego de enfilada
  castiga a una línea, pero la bala no tiene que rodear un escudo. Para el disparo cuenta el lugar desde
  donde se tiró. La artillería y las torres no flanquean, porque un proyectil de cañón cae igual por
  cualquier lado. Una unidad que combate gira hacia su blanco, así que lo que le llega de otro lado
  (el ala del `flank`, un segundo enemigo) entra por el flanco.
  Un jefe con nombre (Pizarro, Cusi Yupanqui, Bolívar) no se flanquea: pelea dentro de su guardia, que se
  cierra a su alrededor. Sin esa excepción los héroes caían en melés de dos contra uno que antes resistían.

- **La carga** (`Unit.chargeRun`). Un jinete que galopa al menos 8 m a tres cuartos de su velocidad o más
  da su primer golpe con 1,5 veces su ataque. Si se frena por debajo de un tercio de su velocidad, la
  carga se pierde. Solo cuenta el primer golpe: después, el choque es una melé. La regla vale para toda
  la caballería, también la del jugador (los Húsares en Junín). Reemplaza el golpe de choque de la
  tercera entrega, que solo daban los jinetes de una oleada formada. El escuadrón con `charge` sigue
  yendo al trote hasta la línea de partida y galopa desde ahí, que es lo que carga el golpe.
- **La moral** (`BattleGroups.track`). Se sigue a cada oleada enemiga formada que marcha, desde que
  aparece hasta que muere o se desbanda:
  - Cuando ha perdido la mitad de sus hombres, se desbanda. Los supervivientes salen de su grupo
    táctico, dejan de pelear (la IA no los usa) y corren de vuelta a su punto de entrada.
  - A los 25 s sus oficiales los reagrupan en su punto de entrada, y desde ahí lo defienden en postura
    defensiva: no vuelven a la misma pelea. La primera versión los dejaba pelear sueltos donde estuvieran, y
    los supervivientes cazaban por el campo a los héroes que antes no corrían peligro (Pizarro en Lima,
    Cusi Yupanqui en Yahuar Pampa).
  - Una partida de menos de 4 hombres no se desbanda: es una patrulla, no un cuerpo con filas que perder.

  Las guarniciones de `hold_works` no se siguen: defienden su obra. El estado se guarda en la partida
  (`MissionSave.waveBodies`, y `chargeRun` y `routed` en cada unidad).

- **Lo que no cubre.** La moral solo afecta al enemigo: desbandar las tropas del jugador le quitaría el
  control de su ejército. Eso se decidirá con las tácticas del jugador (paso 5).

## 9. Quinta entrega: las formaciones y el fuego por filas del jugador

Hasta aquí solo el enemigo peleaba a la manera de su época. Esta entrega le da al jugador las mismas
plantillas y el mismo fuego por filas, para que él también saque partido del flanco y de la carga.

- **Plantillas de época** (`src/game/periodFormations.ts`). El botón **Formación** (tecla Y) recorre la
  caja, las órdenes de época del bando, la línea y la dispersa. Las plantillas son las de las oleadas
  (`waveFormation.ts`):

  | Bando | Órdenes de época | Misiones |
  | --- | --- | --- |
  | Andinos (Caral a Túpac Amaru) | `host`: honderos delante, masa detrás | Moche, Yahuar Pampa, Chimú, la Guerra Civil, Cusco 1536, Vilcabamba, Túpac Amaru |
  | Hueste indiana | `column`: columna cerrada de cuatro hileras | Lima 1536 |
  | Patriotas (y realistas) | `firing_line`: dos filas, fusiles al centro; `column` | La Junta del Cusco, Lima 1821, Junín, el Real Felipe |
  | República (y Chile) | `open`: una fila a dos intervalos y medio; `firing_line` | Tarapacá, Arica, Miraflores, la Breña |

  Un bando andino que en una escaramuza llega a la República también puede formar en línea.
  Los jinetes no entran en la plantilla de la infantería: forman en las alas, alternando derecha e
  izquierda, en dos filas. Un cuerpo solo de jinetes forma un escuadrón de dos filas. El frente se planta
  en el punto del clic, mirando en la dirección de la marcha.
- **Fuego por filas** (`src/game/volley.ts`, comando `volley`). Aparece cuando la selección tiene
  tiradores (hondas, arcabuces, fusiles):
  - Los hombres se plantan donde están, en postura defensiva: disparan a lo que entra en su alcance y
    no persiguen.
  - Giran hacia el enemigo más cercano.
  - La mitad de atrás de los tiradores empieza media recarga detrás de la de delante, así que las filas
    tiran por turnos y el fuego no se corta, como en la táctica `volley` del enemigo.
  - Dura hasta la siguiente orden. Es un comando de jugador como los demás, así que se graba en la
    repetición.
  - Va al final de la fila de órdenes, para que las anteriores conserven su tecla.
- **Lo que no cubre.** La moral sigue siendo solo del enemigo. Desbandar las tropas del jugador le
  quitaría el control de su ejército; queda para cuando haya una orden de reagrupar.

## 10. Sexta entrega: multitudes más baratas

Dos cambios. El primero ahorra llamadas de dibujo sin que se note nada. El segundo suma hombres a la
vista sin sumar soldados a la simulación.

- **Los ojos de los rigs lejanos no se dibujan** (`FAR_HIDDEN` en `src/rendering/rigLod.ts`). Con el
  zoom por defecto, todo soldado está más allá de los 40 m del LOD lejano. A esa distancia, los ojos son
  menos de un píxel, pero cada rig pagaba una llamada por ellos. Ya se ocultaban las cejas; ahora también
  `Eyes_*`. Al acercarse, vuelven.
- **Las sombras de los rigs se quedan.** El plan proponía quitárselas a los lejanos, pero con el zoom por
  defecto todos son lejanos: la batalla entera perdería sus sombras largas y solo quedaría la mancha de
  contacto (`BlobShadowPool`). Se nota, así que no se aplicó.
- **Figurantes detrás de cada oleada formada** (`src/rendering/WaveExtras.ts`). Cada oleada enemiga que
  se sigue por su moral (sección 8) lleva detrás un bloque de figurantes, que no se simulan:
  - Hay 1,5 figurantes por cada hombre con que salió la oleada, y 60 como máximo. Su número baja en
    proporción a las bajas.
  - Forman en filas a 1,6 m, tras el último hombre de la oleada y tan anchos como su frente. Las posiciones
    usan cuantiles, para que un jinete adelantado no estire el bloque. Se saltan el suelo que no se puede pisar. Cada uno
    guarda su sitio de un fotograma a otro.
  - Siguen el ancla y el rumbo de la oleada con suavidad y se balancean al marchar.
  - Cuando la oleada se desbanda o muere, se desvanecen en una fracción de segundo. También se esconden
    mientras ninguno de sus hombres es visible bajo la niebla de guerra.
  - La figura se funde una vez por oleada a partir de un hombre del tipo más común: el rig en su postura
    actual, coloreado por sus materiales y el tono medio de sus texturas, simplificado a 400 triángulos.
  - Cada oleada cuesta un `InstancedMesh`: una llamada de dibujo y una de sombra, haya los figurantes que
    haya.
  - Son solo imagen: no se guardan en la partida, no combaten ni bloquean, y no existen en las partidas sin
    pantalla.
  - Una misión los apaga con `waveExtras: false`. Moche lo hace: sus partidas son de una docena de hombres
    vistos de cerca, y los figurantes parecían enemigos a los que no se podía atacar.

### Números

Bench de batalla (`scripts/bench_scene.mjs --stage=battle --gpu --attribute`), antes y después, en
llamadas de dibujo de la escena:

| Misión             | Antes | Después | Figurantes |
| ------------------ | ----: | ------: | ---------: |
| m_lima_1821        |   689 |     616 |         33 |
| m_junta_cusco      |   539 |     461 |         36 |
| m_miraflores       |   632 |     566 |         45 |
| m_brena            |   594 |     524 |         30 |
| m9_guerra_pacifico |   505 |     452 |         29 |
| m_tarapaca         |   287 |     234 |         24 |
| m7_tupac_amaru     |   424 |     366 |         27 |
| m_lima             |   466 |     430 |         18 |
| m3_moche_recuay    |   327 |     329 |          4 |
| m6_chimu_inca      |   441 |     443 |         27 |

En las misiones de la Independencia y la República se ahorran de 50 a 80 llamadas. En las prehispánicas
no hay ahorro, porque esos rigs no dibujan ojos aparte. Ahí los figurantes cuestan sus 2 a 4 llamadas.
Cada figurante suma unos 800 triángulos entre la pasada principal y la de sombra. Con figuras de 400
triángulos, todas las misiones caben en su presupuesto: m5_yahuar_pampa queda en 710 586 de 720 000 y
m8_independencia en 599 902 de 605 000. m_vilcabamba no tiene figurantes, porque sus oleadas no son
cuerpos formados.

### Lo que queda

- **Fundir el arma en la malla consolidada del rig**: una llamada menos por soldado. Se dejó por riesgo,
  porque el arma cuelga del hueso de la mano y cambia con la unidad.
- **Soldados lejanos instanciados con animación horneada en textura (VAT)**: es lo que llevaría la
  escena a 200–300 hombres simulados. Es el paso caro.
- **Figurantes para el ejército del jugador**: hechos en la séptima entrega (sección 11).

## 11. Séptima entrega: figurantes del jugador

Los figurantes de la sección 10 solo marchaban detrás de las oleadas enemigas, así que el ejército del
jugador se veía corto frente al realista. En Junín o Ayacucho, los patriotas formaban columnas tan
densas como las de sus enemigos. Ahora los dos lados llevan figurantes.

- **Cuerpo formado** (`src/game/playerBodies.ts`). Lo forman los soldados que el jugador mueve en una
  orden de época (hueste, línea de fuego, columna u orden abierto), con al menos 4 hombres. Los obreros
  no forman filas. Cada cuerpo lleva detrás sus figurantes, con la misma regla que una oleada: 1,5 por
  hombre y 60 como máximo.
- **Cuándo se deshace:**
  - Las bajas reducen los figurantes en proporción.
  - Un hombre que recibe otra orden (mover en caja, en línea o disperso, atacar, detener) sale del cuerpo.
    Cuenta como ido, no como caído: el cuerpo queda entero con los que siguen.
  - El fuego por filas no deshace el cuerpo, porque es la orden de una línea formada.
  - Un cuerpo que se queda con menos de 4 hombres, o sin ninguno vivo, se disuelve, y sus figurantes se
    desvanecen.
  - Volver a formar a parte de los hombres en otra orden de época los saca de su cuerpo y forma uno nuevo.
- **El jugador no se desbanda.** La moral sigue siendo solo del enemigo (sección 8), así que los
  figurantes del jugador solo caen con las bajas o con las órdenes.
- **Solo imagen.** Como los del enemigo: los cuerpos no se guardan en la partida ni en la repetición.
  Una partida cargada empieza sin cuerpos hasta que el jugador vuelva a formar a sus hombres.
- **Coste.** Igual que una oleada: una llamada de dibujo y una de sombra por cuerpo, y unos 800 triángulos
  por figurante. El bench de batalla no cambia, porque no da órdenes al jugador.
