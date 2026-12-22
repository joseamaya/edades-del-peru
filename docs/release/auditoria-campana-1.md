# Auditoría de la primera campaña: historia, realismo y ritmo

**Estado:** propuesta, pendiente de aprobación · **Fecha:** 2026-12-21 · **Base:** `main` en `5d3dec5f` ·
**Alcance:** `m1_caral`, `m2_chavin`, `m3_moche_recuay`, `m4_wari`.

Las campañas salen primero, y tienen que ser realistas, históricamente correctas y divertidas. La última
auditoría completa del relato ([`0.2.0-narrative-audit.md`](./0.2.0-narrative-audit.md)) es del 2026-11-20,
anterior a la reconstrucción en cuatro actos (PR #745 a #868), así que el texto que el jugador lee hoy no estaba
auditado en conjunto. Este documento **recomienda** correcciones; no aplica ninguna. Cada hallazgo se corrige solo
cuando se aprueba.

## Método

- **Historia y realismo.** Se revisó, misión por misión, todo lo que el jugador lee o ve: intro, briefing,
  títulos de acto y objetivo, cartas, diálogos, epílogo, fichas de patrimonio, tecnologías y nombres de
  unidades y edificios. La referencia fueron las fichas de `docs/historia/campanas/`, `docs/historia/fuentes.md`
  y, cuando la ficha no alcanzaba, fuentes externas que se citan. Los hallazgos ya corregidos en la auditoría
  0.2.0 y en el PR #851 no se repiten. Los hallazgos de mayor peso se comprobaron contra el código y la ficha.
- **Ritmo.** Las partidas automáticas de la campaña (`tests/e2e/campaign-playtest.spec.ts`), que juegan con
  órdenes normales, registraron cuándo se activa y se cumple cada objetivo, cuántas órdenes da el bot por
  minuto y cuántas unidades hay en el mapa. El bot es más rápido que una persona: sus tiempos son un mínimo.
- **Diversión.** Solo una persona puede juzgarla. La sección final propone qué mirar al jugar cada misión.

**Severidad:** **P0**, falso o inventado presentado como hecho, o rompe la verosimilitud; **P1**, impreciso,
anacrónico o con una certeza indebida que un conocedor notaría; **P2**, matiz, redacción o realismo menor.

No hay ningún P0. Ninguna misión inventa gobernantes, batallas ni tecnologías, y los textos ya marcan con
cautela la mayoría de los puntos debatidos. Los problemas son de tres tipos: certezas que la propia ficha del
proyecto no respalda, términos que traen un mundo moderno («plata» como dinero, «metalurgia» en un taller de
alfareros) y detalles de lugar o de fecha.

## Resumen

| Misión | P1  | P2  | Lo más importante                                                                                    |
| ------ | --- | --- | ---------------------------------------------------------------------------------------------------- |
| Caral  | 6   | 10  | La Huaca de los Ídolos ya tiene «abuelos» en c. 3000 a.C.; Áspero se construye solo con caña         |
| Chavín | 4   | 6   | «Etapa final Blanco y Negro», cuando la final es Mantenimiento; «Plata» como recurso en el Formativo |
| Moche  | 3   | 9   | «La mayor estructura de adobe de las Américas»; «Metalurgia de la Plata» en el taller de cerámica    |
| Wari   | 4   | 9   | El juego afirma un almacenamiento estatal que la ficha da por no documentado                         |

**Un problema común a tres misiones:** el recurso `silver` se muestra como «Plata» y la Caravana «genera plata
según la distancia de la ruta» (`src/model/defs/units.ts:156`). En Chavín, Moche y Wari eso sugiere moneda. Moche
ya rebautiza `stone` como «Arcilla»; la misma vía (`resourceNames`) sirve para llamar a `silver` «Bienes de
prestigio» o «Bienes exóticos», y la caravana necesita una descripción por misión (hoy `MissionDef` no tiene
`unitDescriptions`).

## Caral (`m1_caral`)

| #   | Sev | Dónde                     | Problema                                                                                                                                                                                                   | Corrección propuesta                                                                                                                                                                                                    |
| --- | --- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | P1  | `m1_caral.ts:787`         | «Nuestros abuelos levantaron la Huaca de los Ídolos por fases» en un acto fechado c. 3000 a.C. (`:190`). Feldman sitúa el montículo c. 2750–2400 a.C.: en 3000 a.C. la huaca no tiene generaciones detrás. | «La Huaca de los Ídolos crece por fases: antes de cada nueva plataforma se entierran ofrendas de arcilla bajo el piso.» O quitar la fecha exacta del kicker del Acto I.                                                 |
| C2  | P1  | `m1_caral.ts:468`, `:479` | La huaca de Áspero se amplía solo con caña. Sus edificios públicos eran de piedra canteada de andesita y guijarros de playa (ficha, Arquitectura y trazado).                                               | Añadir piedra al acopio (guijarros de la playa), o al menos nombrarla en el título.                                                                                                                                     |
| C3  | P1  | `m1_caral.ts:828`         | «Lurihuasi reúne los excedentes del valle» como hecho; la Zona Arqueológica Caral dice «es probable».                                                                                                      | «…Lurihuasi habría reunido los excedentes del valle.» (La ubicación «al pie de los cerros del norte» es la del mapa y está declarada como abstracción en la ficha; en la realidad está en una quebrada al sur del río.) |
| C4  | P1  | `heritage.ts:127`         | «Vivía del mar (70 % de anchoveta)»: el 70 % es la proporción de anchoveta entre los restos marinos, no el peso del mar en la dieta.                                                                       | «Comía pescado del litoral (la anchoveta es el 70 % de los restos marinos)…»                                                                                                                                            |
| C5  | P1  | `m1_caral.ts:1023`        | «Caral es el centro de una red…»: es la lectura de Shady; Haas y Creamer ven a Caral como uno de muchos centros. La ficha lo lista como debate.                                                            | «Caral participa de una red de intercambio que une la costa, la sierra y la selva.»                                                                                                                                     |
| C6  | P1  | `units.ts:128`            | El Sacerdote es «una categoría documentada»; la ficha lo da como interpretación de Shady.                                                                                                                  | «…Es una figura propuesta por la arqueología (Shady)…»                                                                                                                                                                  |
| C7  | P2  | `m1_caral.ts:919`         | «Ritos que dirigen las autoridades religiosas» como hecho.                                                                                                                                                 | «…según Shady, los dirigían autoridades religiosas.»                                                                                                                                                                    |
| C8  | P2  | `m1_caral.ts:978`         | Maqueta de «las otras cinco pirámides de Caral Alto»: la maqueta conocida es la de El Molino (2017).                                                                                                       | «…como en El Molino, modelan en arcilla los edificios antes de levantarlos.»                                                                                                                                            |
| C9  | P2  | `m1_caral.ts:978`         | «Viviendas en la periferia, sobre los campos» se lee como casas encima de los cultivos.                                                                                                                    | «…al borde de la terraza que mira al valle.»                                                                                                                                                                            |
| C10 | P2  | `m1_caral.ts:1060`        | La ruta por la playa hacia Vichama es suposición del juego (ficha); la ruta documentada va por las lomas.                                                                                                  | «…parte de la gente se dirige al sur, hacia Vichama…»                                                                                                                                                                   |
| C11 | P2  | `m1_caral.ts:1053`        | Sellado «bajo piedra y arena, como un último acto de cuidado»: el motivo no se conoce y la arena llegó con las dunas.                                                                                      | «La pirámide queda sellada bajo capas de piedra.»                                                                                                                                                                       |
| C12 | P2  | `m1_caral.ts:1010`        | Comerciantes «de la selva» en persona: lo documentado son sus bienes.                                                                                                                                      | «…comerciantes y peregrinos del área norcentral, con productos de la sierra, la selva y la costa.»                                                                                                                      |
| C13 | P2  | `m1_caral.ts:556`         | «Reúne piedra, madera y comida»: en Caral la «madera» es caña y fibra.                                                                                                                                     | «Reúne piedra, caña y fibra, y comida…»                                                                                                                                                                                 |
| C14 | P2  | `m1_caral.ts:903`         | Canteras «al este de Caral Alto» como hecho; la ficha lo da como abstracción.                                                                                                                              | «La piedra sale de los cerros que rodean la ciudad.»                                                                                                                                                                    |
| C15 | P2  | `m1_caral.ts:201`         | «El río corre entre sauces y huarangos»: el Supe corre pocos meses al año, y los huarangos estaban en las terrazas.                                                                                        | «…sauces y cañaverales junto al río, que corre pocos meses al año, y huarangos en las terrazas.»                                                                                                                        |
| C16 | P2  | `m1_caral.ts:172`         | La victoria dice que la comunidad entera parte a la costa; el epílogo sí menciona Peñico.                                                                                                                  | «…y buena parte parte hacia la costa.»                                                                                                                                                                                  |

Comprobado correcto, entre otros: shicras y su fecha c. 2600 a.C.; redes de algodón y flotadores de mate en
Áspero; figurillas bajo un piso de la Huaca de los Ídolos; ferias temporales sin mercado permanente; Spondylus,
plumas y oca como bienes de intercambio; ni guerra, ni metal, ni cerámica, ni animales de carga; crisis c. 1800
a.C. y continuidad en Vichama y Peñico; el quipu presentado como «posible».

## Chavín (`m2_chavin`)

| #   | Sev | Dónde                                       | Problema                                                                                                                                                                                      | Corrección propuesta                                                                                                                     |
| --- | --- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | P1  | `m2_chavin.ts:745`                          | «Las plazas… se construyeron en la etapa final Blanco y Negro». Kembel pone una quinta etapa después, y el propio juego la usa como Acto IV («Mantenimiento», `:585`, `:961`). Se contradice. | «…en la cuarta etapa, Blanco y Negro…»                                                                                                   |
| H2  | P1  | `heritage.ts:251`                           | «Los peregrinos entregan aquí alimentos» en el Edificio B, como hecho: es la mecánica del juego; la peregrinación es interpretación (Burger 1992).                                            | «Se interpreta que los visitantes llegaban como peregrinos y aportaban bienes y trabajo; en el juego, las entregas son una abstracción.» |
| H3  | P1  | `m2_chavin.ts:557`, `:860`, `:924`          | El HUD muestra «Plata» como recurso en el Formativo (la misión no define `resourceNames`). Los diálogos aclaran que no es plata literal, pero el jugador ve moneda.                           | `resourceNames: { silver: 'Bienes exóticos' }` (ver el problema común).                                                                  |
| H4  | P1  | `units.ts:156`                              | La Caravana «transporta bienes entre mercados» y «genera plata», mientras la misión dice que no hay mercado ni feria atestiguados (`:922`).                                                   | Descripción propia por misión: «Caravana de llamas con bienes de larga distancia (conchas, obsidiana, cerámica).»                        |
| H5  | P2  | `m2_chavin.ts:108`, `:745`                  | La procedencia lejana del granito y la caliza es discutida (ficha).                                                                                                                           | «…procedían, probablemente, de fuentes más alejadas…»                                                                                    |
| H6  | P2  | `m2_chavin.ts:585`, `:961`                  | «Mantenimiento» diluye la etapa de Kembel («Support Construction»: muros de apoyo).                                                                                                           | «La última etapa añade muros de apoyo que refuerzan lo construido.»                                                                      |
| H7  | P2  | `m2_chavin.ts:465`                          | «Cierra la compuerta para el rito del agua» presenta el rito como documentado; el diálogo (`:769`) sí lo matiza.                                                                              | «…la compuerta: el posible uso ritual del agua».                                                                                         |
| H8  | P2  | `m2_chavin.ts:509`                          | «Completa el Edificio A» después de levantar su Portada, que se añadió a un edificio ya existente.                                                                                            | «Acto IV · Amplía las terrazas del Edificio A».                                                                                          |
| H9  | P2  | `m2_chavin.ts:250`, `wildlife.ts:59`, `:70` | Vicuñas de caza y alpacas a 3150 m, en el fondo del valle; el registro de fauna de Chavín muestra ciervos y, tarde, llamas (Miller y Burger 1995).                                            | Venado de caza; llama sí, vicuña y alpaca escasas o nulas.                                                                               |
| H10 | P2  | `m2_chavin.ts:922`                          | «Obsidiana de la sierra sur»: Quispisisa está en la sierra centro-sur.                                                                                                                        | «…de Quispisisa, en la sierra centro-sur.»                                                                                               |

Comprobado correcto: la confluencia del Wacheqsa y el Mosna a 3180 m; la cronología debatida (Rick, Burger,
fin c. 500–400 a.C.); las 15 fases en 5 etapas; el Lanzón empotrado en su cámara; los pututos de Strombus; la
ausencia de mercado, guerra y destrucción final.

## Moche (`m3_moche_recuay`)

| #   | Sev | Dónde                                            | Problema                                                                                                                                                                                 | Corrección propuesta                                                                                               |
| --- | --- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| M1  | P1  | `educational.ts:124`                             | «La Huaca del Sol es la mayor estructura de adobe de las Américas»: la Gran Pirámide de Cholula también es de adobe y es mucho mayor.                                                    | «…levantada con unos 140 millones de adobes, es una de las mayores estructuras de adobe de América…»               |
| M2  | P1  | `m3_moche_recuay.ts:922`, `:944`; `units.ts:156` | «El valor del excedente queda en plata» y la caravana que «genera plata»: moneda, cuando el diseño dice lo contrario (`:337`).                                                           | «La hornada queda guardada como cerámica…»; descripción propia de la caravana (ver el problema común).             |
| M3  | P1  | `techs.ts:202`; `m3_moche_recuay.ts:344`, `:363` | «Metalurgia de la Plata, +10 % de blindaje a todas las unidades» se investiga en el SMELTER, que en esta misión se llama «Taller de cerámica».                                           | Quitar `silver_metallurgy` de `allowedTechs` en esta misión (ya está `moche_metallurgy` en el Taller metalúrgico). |
| M4  | P2  | `m3_moche_recuay.ts:204`, `:1057`, `:1101`       | El contacto con Recuay ocurrió en Santa y Nepeña; la ficha dice que el texto declara la compresión del mapa, pero ni el `history` ni la intro lo hacen. «Madera» de la sierra es dudosa. | Declarar la compresión en `:1101`; «metal, lana de camélido y otros bienes de altura».                             |
| M5  | P2  | `m3_moche_recuay.ts:1057`, `:980`                | Frase rota («…fueron y volvieron otros bienes») que además contradice la mecánica (la caravana lleva víveres).                                                                           | «La cerámica, el textil y la pieza de metal salieron hacia la sierra; a cambio volvieron metal y lana.»            |
| M6  | P2  | `m3_moche_recuay.ts:453`, `:849`                 | «Hornada» de adobes: implica horno, y el adobe es crudo.                                                                                                                                 | «Tanda».                                                                                                           |
| M7  | P2  | `m3_moche_recuay.ts:825`                         | «Adobes de barro y paja»: la paja no está documentada en las fuentes revisadas (dudoso).                                                                                                 | «Adobes de barro moldeados y secados al sol.»                                                                      |
| M8  | P2  | `m3_moche_recuay.ts:871`, `:631`, `:984`         | El Templo Viejo se clausura hacia el 600 d.C., y luego el Acto IV «renueva los frisos de la Huaca de la Luna» sin decir cuál.                                                            | «…el Templo Viejo se clausura…»; «Renueva los frisos del Templo Nuevo».                                            |
| M9  | P2  | `m3_moche_recuay.ts:126`                         | «Intermedio Temprano · c. 100–800 d.C.»: el Moche tardío cae en el Horizonte Medio (`periodizacion.md`).                                                                                 | «Moche · c. 100–800 d.C.»                                                                                          |
| M10 | P2  | `m3_moche_recuay.ts:1063`, `:131`                | El epílogo da el clima como causa del fin y habla de un solo «poder moche», que ya estaba dividido entre norte y sur.                                                                    | «…el centro de las Huacas de Moche pierde su poder y se abandona; las causas se debaten.»                          |
| M11 | P2  | `units.ts:1444`, `:392`                          | Guerrero con icono de hacha (su arma es la porra); Hondero con icono de arco y «boleadora», sin evidencia moche.                                                                         | Iconos de porra y de honda; «Tirador con honda».                                                                   |
| M12 | P2  | `heritage.ts:296`                                | «de los Huacas de Moche».                                                                                                                                                                | «de las Huacas de Moche».                                                                                          |

Comprobado correcto: Sol y Luna en la margen sur del Moche, con la Luna al pie del Cerro Blanco; el núcleo urbano
con talleres y chicha; el Templo Nuevo después del episodio de c. 600 d.C.; las marcas de los adobes como
hipótesis; el abandono c. 800–850; Moche norte y sur como entidades distintas; Recuay contemporáneo; ningún
gobernante con nombre.

## Wari (`m4_wari`)

| #   | Sev | Dónde                                                     | Problema                                                                                                                                                                                    | Corrección propuesta                                                                                                                                                                  |
| --- | --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | P1  | `m4_wari.ts:70`, `:84`, `:166`, `:851`; `heritage.ts:392` | El texto afirma un estado que «se sostiene con lo que almacena» y galerías de «almacenamiento». La ficha dice «Almacenamiento estatal a gran escala: no documentado» (Anders 1991; McEwan). | «…andenes, caminos y talleres»; «…culto, administración y vida de élite»; «La red se sostiene con lo que produce y hace circular»; el depósito del juego, declarado como abstracción. |
| W2  | P1  | `m4_wari.ts:938`                                          | La sequía del Quelccaya (562–594 d.C.) aparece en el Acto III, con la red ya madura: sugiere que ocurrió entonces.                                                                          | «…el hielo del Quelccaya registra una hacia 562–594 d.C., justo antes del auge wari; su relación con la expansión es una hipótesis.»                                                  |
| W3  | P1  | `m4_wari.ts:693`, `:1003`                                 | «Intercambia bienes con el sector tiahuanaco»: la convivencia es documentada, pero los estudios la describen como distante y con poco o ningún intercambio.                                 | «Establece contacto con el sector tiahuanaco»; «…convivieron a la vista una de otra, con poco intercambio documentado y sin guerra conocida.»                                         |
| W4  | P1  | `m4_wari.ts:293`–`301`; `heritage.ts:460`                 | El sector tiahuanaco de Cerro Baúl se dibuja con arquitectura megalítica de altiplano. Las colonias de Moquegua eran aldeas agrícolas (Omo, Chen Chen).                                     | Casas y terrazas sencillas, o declarar el modelo como abstracción.                                                                                                                    |
| W5  | P2  | `m4_wari.ts:71`; `heritage.ts:450`                        | «Unos 500 km» a Cerro Baúl: son unos 570 km en línea recta.                                                                                                                                 | «Unos 550–600 km».                                                                                                                                                                    |
| W6  | P2  | `m4_wari.ts:978`                                          | «Cerro Baúl mira al altiplano»: domina el valle alto de Moquegua.                                                                                                                           | «Cerro Baúl domina el valle alto de Moquegua.»                                                                                                                                        |
| W7  | P2  | `m4_wari.ts:406`, `:766`                                  | Las urnas de Conchopata eran ceremoniales y se rompían en ofrendas; la tecnología las trata como despensa.                                                                                  | «Los alfares de Conchopata hacían desde urnas ceremoniales hasta tinajas de uso diario…»                                                                                              |
| W8  | P2  | `m4_wari.ts:360`                                          | «Talleres estatales» en Conchopata: se interpretan como talleres domésticos de élite.                                                                                                       | «Talleres de alfareros».                                                                                                                                                              |
| W9  | P2  | `civs.ts:155`, `:161`                                     | «Imperio Wari» y «Primer estado expansivo»: el carácter imperial está en debate (la auditoría 0.2.0 ya lo corrigió en la misión).                                                           | «Wari»; «Estado expansivo temprano».                                                                                                                                                  |
| W10 | P2  | `m4_wari.ts:70`, `:1041`                                  | «Comparte el culto» y «compiten por influencia»: lo documentado es la iconografía compartida.                                                                                               | «Tiahuanaco comparte con Wari la imagen del dios de los báculos…»                                                                                                                     |
| W11 | P2  | `m4_wari.ts:176`; `wildlife.ts:72`                        | Vicuñas a 2700 m y camélidos domésticos como fauna silvestre; sin venado.                                                                                                                   | Región de valle andino, o vicuñas solo en la puna; añadir venado.                                                                                                                     |
| W12 | P2  | `m4_wari.ts:1025`                                         | Falta lo más llamativo y mejor documentado de Cerro Baúl: la cervecería de chicha de molle y el abandono ritual con quema c. 1000 d.C.                                                      | Añadirlo al cierre del Acto IV.                                                                                                                                                       |
| W13 | P2  | `educational.ts:157`                                      | Caminos «reutilizados después por los incas» sin matiz; la misión sí lo matiza (Schreiber 1992).                                                                                            | «…que, según algunos autores, los incas reutilizaron después.»                                                                                                                        |

Comprobado correcto: Conchopata a unos 10 km de la capital, con alfares y un recinto en D; Moraduchayuq y su
templo desmontado; Cheqo Wasi; Cerro Baúl como la única frontera Wari–Tiwanaku bien documentada, sin guerra; ningún
gobernante con nombre; declive c. 1000–1100; quipus wari; la caravana de camélidos.

## Ritmo

Partidas automáticas de `main` en `5d3dec5f` (`CI=1`), una por misión. El bot juega con órdenes normales y sin
trampas de objetivo, pero no pierde tiempo leyendo, explorando ni dudando: una persona tarda más. Los tiempos
son de juego simulado.

| Misión | Duración del bot                              | Tramo más largo sin avance                                                                                            | Otras esperas                                                                           |
| ------ | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Caral  | 31,5 min (meta del diseño: 30–40)             | Acto III: 9 min juntando el acopio (de 8,7 a 17,7 min)                                                                | —                                                                                       |
| Chavín | 50,8 min                                      | Acto III: 7 min entre los visitantes y la Portada, y 5 min seguidos sin una sola orden antes del Acto IV (min. 35–39) | Cantería (investigación) 7 min; chacras del Acto II 5,5 min; ramadas del Acto IV 10 min |
| Moche  | 57,7 min → 41,9 tras el rediseño (2026-12-22) | Acto I: 17,6 min para guardar 800 de comida, meta ya retirada                                                         | Talleres y viviendas del Acto III, 7 min en total                                       |
| Wari   | 25,7 min                                      | Acto III: los quipus, 12 min                                                                                          | Depósitos provinciales, 5 y 7 min                                                       |

**Lo que dicen los números:**

- **Moche y Chavín son mucho más largas que el modelo.** Caral, la misión modelo, dura 31,5 min con el bot;
  Chavín y Moche duran 51 y 58. Si una persona tarda entre 1,5 y 2 veces lo que el bot, Moche puede pasar de
  la hora y media. Wari, en cambio, es la más corta (26 min).
- **Las esperas largas son de acopio, no de decisiones.** Los tramos más largos son objetivos de juntar
  recursos con los obreros ya asignados: el jugador mira la barra subir. El Acto I de Moche es el caso más
  claro: 17,6 de sus 19,5 minutos son esperar comida.
- **No todo es la misión.** La espera de la Plaza de intercambio de Moche (19 min) es en parte del bot, que la
  construye tarde; por eso no aparece en la tabla.

**Propuestas a decidir después de jugar** (no son hallazgos históricos, y cambiar el ritmo cambia el balance):

1. Moche, Acto I: bajar `a1_comida` de 800 o contar la comida de los campos ya sembrados. El acto enseña
   regadío y campos; 17 minutos de espera diluyen esa lección.
2. Chavín: acortar los tramos sin objetivos entre actos III y IV, o darles algo que hacer (el recorrido opcional
   del centro, una visita).
3. Las tres misiones largas: revisar las cantidades de los acopios contra lo que produce la cuadrilla en ese
   momento, para que ningún acopio pase de unos 5 minutos sin una decisión de por medio.

## Diversión: qué mirar al jugar

Esto solo se puede juzgar jugando. La hoja de prueba completa se genera con
`yarn qa:checklist --mission=<id>` (`docs/design/human-playtest.md`). Lo específico de esta campaña:

| Misión | Qué mirar                                                                                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Caral  | El Acto III: ¿los 9 minutos de acopio se sienten como construir una ciudad o como esperar? ¿Se entiende por qué no hay guerra y aun así hay tensión (el agua, la sequía, la partida)?            |
| Chavín | ¿Las galerías, el agua y los pututos se sienten como el misterio del templo, o como una lista de obras? Los dos tramos sin objetivos de los actos III y IV.                                      |
| Moche  | El Acto I entero (la espera de comida). ¿La economía de talleres e intercambio del Acto III y IV se entiende sin leer todo? ¿Se nota la diferencia entre Moche y Recuay?                         |
| Wari   | Si 26 minutos alcanzan para sentir que se construye una red de estado. ¿El Acto III (caravanas y quipus) es divertido de mantener o es microgestión? ¿El final en Cerro Baúl cierra la historia? |

## Próximos pasos

1. Aprobar, corregir o descartar los hallazgos de este documento.
2. Aplicar lo aprobado en un PR, con un commit por misión.
3. Pasar a la segunda campaña.
