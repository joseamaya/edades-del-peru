# Campaña 2 — Chavín de Huántar: la piedra y el agua

- **Periodo**: Horizonte Temprano / Formativo (P1).
- **Ventana de juego**: c. 1200–400 a.C. Burger (2019) fecha por AMS Urabarriu 950–800, Chakinani 800–700 y
  Janabarriu 700–400 cal a.C., con el sitio abandonado hacia 400 a.C.; Rick et al. (2009) sitúan el inicio
  monumental antes de 1200 a.C. y el fin de la función ceremonial antes de 500–400 a.C. Discrepan sobre el
  inicio, no sobre el final. Las fechas absolutas de las fases intermedias son un marco aproximado.
- **Lugar**: **Chavín de Huántar**, en la confluencia del Wacheqsa (Huachecsa) con el Mosna, sobre la margen
  occidental del Mosna, Callejón de Conchucos (Áncash), 3180 msnm (otras fuentes: ~3150). Rick lee la
  confluencia como deliberada (_tinkuy_).
- **Bandos**: **Chavín** (jugador). No hay enemigo documentado: la referencia a **Paracas** es de
  coetaneidad, no de guerra.
- **Comandantes**: **no se conocen nombres**; Chavín fue una sociedad con especialistas religiosos y
  autoridades. No se inventan personajes ni cargos.
- **Contexto histórico**: Chavín de Huántar fue un centro ceremonial y de peregrinaje (oráculo) cuya
  influencia artística y religiosa se difundió por buena parte de los Andes centrales.
- **Objetivos históricos (adaptados al juego)**:
  1. Formar una comunidad y su economía (piedra, madera, alimentos, depósito).
  2. Construir el centro por etapas: Montículo Separado, Expansión, Consolidación, Blanco y Negro y
     Mantenimiento (modelo de Kembel, comprimido).
  3. Integrar galerías, plazas, plataformas y el sistema de drenaje del agua.
  4. Recibir peregrinos y desarrollar la vida ceremonial como consecuencia del crecimiento.
  5. Cerrar el ciclo con el declive documentado, sin guerra ni destrucción inventada.
- **Mapa**: `andes` con heightfield autorado (`scripts/build_chavin_heightmap.py`): el Wacheqsa corre de
  oeste a este al norte de la terraza y se une al Mosna, que baja de norte a sur junto al flanco este del
  templo; un vado cruza el Mosna al este de la terraza. La posición intermedia entre costa, sierra y selva
  (vía Mosna–Puchka–Marañón) explica la fauna tropical de su iconografía.
- **Desenlace documentado**: hacia 500–400 a.C. el centro dejó de funcionar como centro ceremonial; su
  influencia se fragmentó en tradiciones regionales que dan paso al Intermedio Temprano. No hay guerra
  documentada en ese final.
- **En el juego**: cuatro actos. El jugador empieza como **comunidad** en la margen occidental de la
  terraza, sin templo ni peregrinos, y construye el centro:
  1. **Acto I**: explora la terraza y la confluencia; levanta el Depósito; localiza la cantera local y la de
     piedra fina; reúne piedra, madera y alimentos; construye el primer montículo y su galería.
  2. **Acto II**: amplía las plataformas en U; abre la compuerta de drenaje (estación húmeda); despeja y
     ventila la galería; prepara chacras; consolida las terrazas.
  3. **Acto III**: acarrea piedra fina; investiga la cantería; construye la Plaza Circular y la Portada con
     la Plaza Mayor; recibe a los primeros visitantes (opcional); cierra y reabre la compuerta para el rito
     del agua; desciende a la Galería del Lanzón con un especialista; acoge la gran peregrinación.
  4. **Acto IV**: completa el Edificio A; toca los pututos; levanta las ramadas de intercambio e intercambia bienes en ellas;
     recorre las obras; realiza el mantenimiento; cierra con la última reunión y el declive documentado.

  La peregrinación y las ofrendas ya no abren la campaña: aparecen en las etapas avanzadas. Las cantidades
  de materiales, los turnos, los obreros y la división acto por acto son abstracciones del juego.

## Tabla de certeza

| Elemento                                                                                                                                 | Estado                                                                                      | En el juego                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Confluencia Wacheqsa–Mosna, terraza fluvial, Callejón de Conchucos, pendientes                                                           | Documentado (UNESCO 330; Contreras 2007)                                                    | Dos ríos, terraza y laderas sin andenes; transecto comprimido.                                                               |
| Centro monumental construido en muchas fases superpuestas                                                                                | Documentado                                                                                 | Progresión por fases y turnos de obra.                                                                                       |
| 15 fases / 5 etapas (Montículo Separado, Expansión, Consolidación, Blanco y Negro, Mantenimiento)                                        | Interpretación académica de Kembel (2001, 2008)                                             | Esqueleto de los cuatro actos, comprimido y etiquetado como modelo.                                                          |
| Plazas (Circular, Mayor, Menor) de la etapa Blanco y Negro                                                                               | Hipótesis discutida (Kembel; Burger y Watanabe defienden fechas distintas para la Circular) | Las plazas llegan en el Acto III; el Codex explica el debate.                                                                |
| Galerías, ductos, ventilación y drenajes                                                                                                 | Documentado; secuencia representativa                                                       | Galerías interiores, holds y Galería del Lanzón.                                                                             |
| Lanzón empotrado en su cámara cruciforme                                                                                                 | Documentado (Rick et al. 1998)                                                              | Reconstrucción propia; no es la malla escaneada de CyArk.                                                                    |
| Canales: drenaje pluvial                                                                                                                 | Documentado                                                                                 | Compuerta de drenaje y estación húmeda.                                                                                      |
| Canales: función ritual                                                                                                                  | Interpretación plausible (Bustamante, Crousillat y Rick 2021)                               | Secuencia de cierre y apertura para el rito del agua, sin ceremonia inventada.                                               |
| Canales: abastecimiento de agua                                                                                                          | Hipótesis                                                                                   | No se implementa como mecánica obligatoria.                                                                                  |
| Cauces del Mosna y Wacheqsa modificados                                                                                                  | Documentado / interpretado (Contreras 2007; Rick 2005)                                      | Paisaje y canal; la traza es representativa.                                                                                 |
| Materiales: cuarcita, arenisca, granito blanco, caliza negra                                                                             | Documentado; procedencia discutida                                                          | Cantera local y cantera fina lejana, marcadas como abstracción.                                                              |
| Canteras concretas                                                                                                                       | No cartografiadas                                                                           | Dos zonas abstractas; no se afirma que sean yacimientos reales.                                                              |
| Andenes del Formativo en Chavín                                                                                                          | No documentados                                                                             | No hay andenes: el edificio agrícola es la «Chacra», sin muros de contención, y el paisaje no pinta terrazas en las laderas. |
| Dieta basada en papa y quinua, con poco maíz                                                                                             | Documentado (isótopos; Burger y van der Merwe 1990)                                         | La chacra muestra papa, quinua y un surco de maíz; ni algodón ni acequia.                                                    |
| Bienes de larga distancia: Spondylus y Strombus, obsidiana de Quispisisa, cinabrio, cerámica de otras regiones (Galería de las Ofrendas) | Documentado (Lumbreras; Burger; Rick)                                                       | Ramadas de intercambio con esos bienes sobre mantas y cargas de caravana.                                                    |
| Peregrinación como vía de llegada de visitantes y bienes                                                                                 | Interpretación (Burger 1992)                                                                | Caravanas tardías y ofrenda opcional.                                                                                        |
| Mercado o feria                                                                                                                          | No atestiguados                                                                             | El edificio se llama «Ramadas de intercambio» y su forma es abstracción; no se usa «feria».                                  |
| Pututos de Strombus                                                                                                                      | Documentados como objetos; la acústica es interpretación                                    | Señal sonora sintetizada en el ritual, no una grabación.                                                                     |
| Especialistas rituales                                                                                                                   | Documentados como categoría; sin cargos nombrados                                           | Unidad `PRIEST` por refuerzo; sin altar ni cargo inventado.                                                                  |
| Declive                                                                                                                                  | Documentado; causas debatidas                                                               | Fase `decline`; la comunidad permanece, sin destrucción.                                                                     |
| Números, turnos, obreros, fases y cantidades                                                                                             | Abstracción de juego                                                                        | Se declaran en el diseño y en el Codex.                                                                                      |
| Ocupación doméstica en la periferia inmediata (Wacheqsa, La Banda): cuartos de piedra de campo sobre terrazas de nivelación              | Documentado (Mesía-Montenegro 2022; Sayre)                                                  | Vivienda, Depósito y Recinto comunal de pirca con techo de paja; planta y techo inferidos.                                   |
| Almacenes en Chavín                                                                                                                      | No documentados                                                                             | El Depósito es abstracción: cuarto de piedra con ramada, cántaros y una vara de secado.                                      |
| Cabezas clavas, hiladas alternas, bloques labrados y techos de losas                                                                     | Documentados solo en la arquitectura monumental                                             | No se ponen en viviendas, depósito ni recinto comunal.                                                                       |

## Arquitectura doméstica

Los edificios que levanta el jugador siguen la vivienda de la periferia, no el templo. La **Vivienda** es un cuarto de pirca sobre una terraza baja, con puerta de dintel de piedra, techo de paja a dos aguas, fogón y cántaro afuera. El **Recinto comunal** es un patio cercado de pirca con un cuarto largo al fondo, otro lateral, fogón común, batán y banco. Su uso comunal es una abstracción. El **Depósito** es un cuarto de pirca con una ramada delante. Los techos no se conservan y se infieren de la sierra; la pieza `house` del kit de escenario usa el mismo lenguaje.

## Fuentes

- UNESCO, _Chavín (Archaeological Site)_, n.º 330: <https://whc.unesco.org/en/list/330/>.
- Ministerio de Cultura, Plan de Manejo 2020 y ficha de Patrimonio Mundial: Chavín.
- Rick, J. W. et al. (1998). «La arquitectura del complejo ceremonial de Chavín de Huántar». _Boletín de Arqueología PUCP_.
- Rick, J. W. et al. (2009). «La cronología de Chavín de Huántar y sus implicancias para el Periodo Formativo». _Boletín de Arqueología PUCP_.
- Burger, R. L. (1992). _Chavín and the Origins of Andean Civilization_. Londres: Thames & Hudson (reed. en rústica, 1995).
- Burger, R. L. (2019). «Understanding the Socioeconomic Trajectory of Chavín de Huántar: A New Radiocarbon Sequence and Its Wider Implications». _Latin American Antiquity_ 30(2): 373–392. <https://doi.org/10.1017/laq.2019.17>.
- Kembel, S. R. (2001). _Architectural Sequence and Chronology at Chavín de Huántar, Perú_ (tesis doctoral, Stanford University).
- Kembel, S. R. (2008). «The Architecture at the Monumental Center of Chavín de Huántar: Sequence, Transformations, and Chronology». En _Chavín: Art, Architecture, and Culture_ (Monograph 61), Cotsen Institute of Archaeology, UCLA, pp. 35–84.
- Bustamante, J., Crousillat, E. y Rick, J. (2021). «Nuevos conceptos sobre la secuencia constructiva y usos de la red de canales de Chavín de Huántar». _Devenir_ 8(15): 75–94. <https://doi.org/10.21754/devenir.v8i15.874>.
- Contreras, D. (2007). _Sociopolitical and Geomorphological Dynamics at Chavín de Huántar, Peru_ (tesis doctoral, Stanford University).
- Stanford CCRMA, Chavín de Huántar Archaeological Acoustics Project (pututos): <https://ccrma.stanford.edu/groups/chavin/pututus.html>.
- Pulgar Vidal, J. (1987). _Geografía del Perú: las ocho regiones naturales_ (región Quechua).
- Wikipedia: [Cultura chavín](https://es.wikipedia.org/wiki/Cultura_chav%C3%ADn), [Horizonte Temprano](https://es.wikipedia.org/wiki/Horizonte_Temprano).
