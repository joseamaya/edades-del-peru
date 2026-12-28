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
  1. **Acto I**: levanta el Depósito junto a la cantera local; reúne piedra, madera y alimentos; sube a la terraza y
     construye el primer montículo y su galería.
  2. **Acto II**: prepara chacras; aloja junto al Wacheqsa a las familias que se mudan al centro; amplía las
     plataformas en U; abre la compuerta de drenaje (estación húmeda); despeja y ventila la galería; consolida
     las terrazas.
  3. **Acto III**: levanta la alfarería y el corral de llamas; acarrea piedra fina; investiga la cantería;
     construye la Plaza Circular y la Portada con la Plaza Mayor; da de comer al primer grupo de visitantes;
     cierra y reabre la compuerta para el rito del agua; desciende a la Galería del Lanzón con un especialista;
     sostiene la gran peregrinación.
  4. **Acto IV**: completa el Edificio A; toca los pututos; levanta las ramadas de intercambio; recibe más
     visitantes; ofrenda adornos de hueso y concha; realiza el mantenimiento; cierra con la última reunión y el
     declive documentado.

  La peregrinación y las ofrendas ya no abren la campaña: aparecen en las etapas avanzadas. Las cantidades
  de materiales, los turnos, los obreros y la división acto por acto son abstracciones del juego.

## Tabla de certeza

| Elemento | Estado | En el juego |
| --- | --- | --- |
| Confluencia Wacheqsa–Mosna, terraza fluvial, Callejón de Conchucos, pendientes | Documentado (UNESCO 330; Contreras 2007) | Dos ríos, terraza y laderas sin andenes; transecto comprimido. |
| Centro monumental construido en muchas fases superpuestas | Documentado | Progresión por fases y turnos de obra. |
| 15 fases / 5 etapas (Montículo Separado, Expansión, Consolidación, Blanco y Negro, Mantenimiento) | Interpretación académica de Kembel (2001, 2008) | Esqueleto de los cuatro actos, comprimido y etiquetado como modelo. |
| Plazas (Circular, Mayor, Menor) de la etapa Blanco y Negro | Hipótesis discutida (Kembel; Burger y Watanabe defienden fechas distintas para la Circular) | Las plazas llegan en el Acto III; el Codex explica el debate. |
| Galerías, ductos, ventilación y drenajes | Documentado; secuencia representativa | Galerías interiores, holds y Galería del Lanzón. |
| Lanzón empotrado en su cámara cruciforme | Documentado (Rick et al. 1998) | Reconstrucción propia; no es la malla escaneada de CyArk. |
| Canales: drenaje pluvial | Documentado | Compuerta de drenaje y estación húmeda. |
| Canales: función ritual | Interpretación plausible (Bustamante, Crousillat y Rick 2021) | Secuencia de cierre y apertura para el rito del agua, sin ceremonia inventada. |
| Canales: abastecimiento de agua | Hipótesis | No se implementa: las viviendas toman el agua de los ríos y el canal solo drena. |
| Cauces del Mosna y Wacheqsa modificados | Documentado / interpretado (Contreras 2007; Rick 2005) | Paisaje y canal; la traza es representativa. |
| Materiales: cuarcita, arenisca, granito blanco, caliza negra | Documentado; procedencia discutida | Cantera local y cantera fina lejana, marcadas como abstracción. |
| Muros de sillares labrados en hiladas anchas y finas | Documentado (revestimiento de piedra labrada; hiladas alternas) | Templos con sillares; la piedra de campo queda para las casas. El tamaño de cada bloque es del juego. |
| Suelo de la Plaza Circular de losas amarillas de diatomita, con una línea central de bloques de caliza negra de este a oeste | Documentado, consultado en síntesis (Wikipedia, «Chavín de Huántar») | Losas amarillas y línea negra. El dibujo de las losas es del juego. |
| Portada de las Falcónidas: mitad sur blanca y mitad norte negra, también en la escalera | Citado en divulgación (cshistorica.wordpress.com) y coherente con un relato de visita (H. Jasper: blanca a la izquierda, negra a la derecha); falta confirmarlo en una publicación arqueológica | Así se dibuja. Antes el juego la tenía invertida. |
| Enlosado de la Plaza Mayor y de las terrazas de los templos | No encontrado | Losas grises claras: inferencia. |
| Enlucido o pintura en el exterior de los templos | Solo en divulgación; los murales hallados en 2019 están en galerías interiores (_El Comercio_, 18 de agosto de 2019) | No se pintan los muros exteriores. |
| Canteras concretas | No cartografiadas | Dos zonas abstractas; no se afirma que sean yacimientos reales. |
| Andenes del Formativo en Chavín | No documentados | No hay andenes: el edificio agrícola es la «Chacra», sin muros de contención, y el paisaje no pinta terrazas en las laderas. |
| Dieta basada en papa y quinua, con poco maíz | Documentado (isótopos; Burger y van der Merwe 1990) | La chacra muestra papa, quinua y un surco de maíz; ni algodón ni acequia. |
| Bienes de larga distancia: Spondylus y Strombus, obsidiana de Quispisisa, cinabrio, cerámica de otras regiones (Galería de las Ofrendas) | Documentado (Lumbreras; Burger; Rick) | Ramadas de intercambio con esos bienes sobre mantas y cargas de caravana. |
| Peregrinación como vía de llegada de visitantes y bienes | Interpretación (Burger 1992, 2019) | Grupos de visitantes que hay que recibir. Su número, su frecuencia (el siguiente llega antes si el anterior comió bien), la «fama» y lo que dejan son del juego. |
| Mercado o feria | No atestiguados | El edificio se llama «Ramadas de intercambio» y su forma es abstracción; no se usa «feria». |
| Pututos de Strombus | Documentados como objetos; la acústica es interpretación | Señal sonora sintetizada en el ritual, no una grabación. |
| Especialistas rituales | Documentados como categoría; sin cargos nombrados | Unidad `PRIEST` que se forma en el Recinto comunal al terminar la Portada; sin altar ni cargo inventado. El lugar de formación, el coste y el tiempo son del juego. |
| Muros del lado oeste de los edificios A, B y C dañados, parchados y apuntalados hacia 500 a.C. | Documentado (Kembel; Rick) | Fachada oeste que pierde piedras, puntales y muros de apoyo del Acto IV. |
| Que la causa fuera un gran sismo | Interpretación de los excavadores (Kembel y Rick 2004; Rick et al.) | El sismo del Acto IV. Hubo otros sismos y flujos en 776–986 d.C.; el deslizamiento del Wacheqsa es anterior al centro (Contreras y Keefer 2009) y el aluvión de 1945 es moderno: ninguno se usa. |
| Réplica, galería y drenaje obstruidos, visitantes que se marchan, elección entre fachada y galería, tiempos y materiales | Inventado para el juego | Crisis del Acto IV; el diálogo lo dice. |
| Frases que despiden cada acto | Etapas (modelo de Kembel), canales de drenaje (Bustamante, Crousillat y Rick 2021) y basural del Wacheqsa (Mesía Montenegro 2023); la redacción es del juego | Una línea con su base al cerrar los actos I, II y III. |
| Recorrido final de la cámara por las casas, el taller, la Plaza Circular y el templo | Barrio superpuesto, taller de La Banda, veinte caracolas halladas en 2001 y pulidas por el uso (Stanford CCRMA) y Lanzón en su galería: documentados. Que los pututos sonaran en la plaza es interpretación; el recorrido y su redacción son del juego | Antes del epílogo; se puede saltar. |
| Declive | Documentado; causas debatidas | Fase `decline`; la comunidad permanece. No se afirma que el sismo causara el abandono. |
| Números, turnos, obreros, fases y cantidades | Abstracción de juego | Se declaran en el diseño y en el Codex. |
| Que la comunidad conozca desde el inicio sus casas, la orilla del Wacheqsa, la cantera local y la terraza | Abstracción de juego | Terreno visible al empezar (`start.explored`). |
| Ocupación doméstica en la periferia inmediata (Wacheqsa, La Banda): cuartos de piedra de campo sobre terrazas de nivelación | Documentado (Mesía-Montenegro 2022; Sayre) | Vivienda, Depósito y Recinto comunal de pirca con techo de paja; planta y techo inferidos. |
| Nombres al señalar las construcciones del lugar («Casa del valle», «Casa de La Banda», patio de labrado y ramada de los canteros) | Casas inspiradas en la periferia documentada; su lugar, el patio y las ramadas son abstracción de juego | Texto que aparece junto al cursor. |
| Gente del campo que se muda alrededor del centro para proveerlo a él y a sus visitantes | Interpretación (Burger 2019) | La ciudad viva: las familias llegan desde el Acto II. |
| Población: hasta 2000–3000 personas hacia 700–400 a.C. | Estimación (Burger 2019) | Unas pocas familias las representan. |
| Vivienda del sector Wacheqsa: primero, casas de barro y cañas; encima de ese barrio, cuartos con dos o tres hileras de piedra, muros todavía de barro y callejones entre ellos | Documentado (Mesía Montenegro 2023, pp. 59-60, 72 y 77) | Primer y segundo nivel de vivienda. Que una casa «mejore» es una regla del juego. |
| Cimientos de piedra en las primeras casas del Wacheqsa | No hallados; el autor los supone por las casas actuales del pueblo (2023, pp. 72-73) | El texto no los menciona; el modelo los infiere. |
| Que en los cuartos de piedra vivieran artesanos | Probable para el autor (Mesía Montenegro 2023, p. 77) | No se afirma. |
| Cuartos nuevos encima del barrio más antiguo; cuartos y callejones limpiados, rellenados con piedras y cubiertos por una plataforma | Documentado en el Wacheqsa (Mesía Montenegro 2023, pp. 60 y 77) | Al mejorar, la casa se entierra y la nueva sube encima. |
| Que la rehaga la misma familia, en segundos y con dos personas a la vista; que el cuarto de piedra pase a conjunto con patio en su sitio | Inventado para el juego: los patios se excavaron en La Banda, ocupada pocos años (Rosenfeld 2023, p. 93) | La obra que se ve al mejorar cada casa, sin ningún rito. |
| Vecinos que salen de sus casas por agua al río o al taller, y sendas que se gastan a su paso | Documentados las viviendas, los callejones y el taller junto a un patio; de dónde traían el agua, quiénes iban, cuántos y el mate en que la cargan son del juego | Figuras de ambiente, sin rito alguno. |
| Cuartos alrededor de un patio de piedra en La Banda | Documentado (Rosenfeld 2023) | Tercer nivel, «Conjunto con patio», con tres familias (cifra del juego). |
| Basural con restos de comidas suprafamiliares: más de la mitad de la vajilla son cuencos | Documentado (Mesía Montenegro 2023); que fueran banquetes es la lectura de su autor | Banquete para cada grupo: comida, cuencos y llamas. |
| Paso de la caza del venado a la cría de llamas | Documentado (Miller y Burger 1995; Burger 2019) | Caza al inicio y corral después. No se ha excavado un corral. |
| Alfarería: quién hacía los cuencos y dónde | No se sabe con seguridad | Patio de alfareros, abstracción del juego. |
| Taller de hueso junto a un patio con fogón en La Banda: 152 huesos trabajados en distintas etapas | Documentado (Rosenfeld 2023); su destino al templo es interpretación | Taller de hueso y concha y ofrenda del Acto IV. |
| Cuentas y piezas de Spondylus sin acabar | Documentado (Burger 2019) | El taller gasta los bienes que dejan los visitantes. |
| Almacenes en Chavín | No documentados | El Depósito es abstracción: cuarto de piedra con ramada, cántaros y una vara de secado. |
| Tamaño del recinto comunal, las viviendas y los talleres | No se encontraron medidas publicadas | Abstracción de juego: el recinto, a 1,5 veces su talla común, y las casas y talleres algo mayores, para que se lean desde la cámara. |
| Tierra apisonada ante las puertas, junto a las plazas y en los caminos | No se encontró una descripción publicada de los suelos al aire libre | Inferencia: es lo que deja el paso de la gente. Las plazas conservan su piso. |
| Cabezas clavas, hiladas alternas, bloques labrados y techos de losas | Documentados solo en la arquitectura monumental | No se ponen en viviendas, depósito ni recinto comunal. |

## Arquitectura doméstica

Los edificios que levanta el jugador siguen la vivienda de la periferia, no el templo. La **Vivienda** es un cuarto de pirca sobre una terraza baja, con puerta de dintel de piedra, techo de paja a dos aguas, fogón y cántaro afuera. El **Recinto comunal** es un patio cercado de pirca con un cuarto largo al fondo, otro lateral, fogón común, batán y banco. Su uso comunal es una abstracción. El **Depósito** es un cuarto de pirca con una ramada delante. Los techos no se conservan y se infieren de la sierra; la pieza `house` del kit de escenario usa el mismo lenguaje.

## Fuentes

- UNESCO, _Chavín (Archaeological Site)_, n.º 330: <https://whc.unesco.org/en/list/330/>.
- Ministerio de Cultura, Plan de Manejo 2020 y ficha de Patrimonio Mundial: Chavín.
- Rick, J. W. et al. (1998). «La arquitectura del complejo ceremonial de Chavín de Huántar». _Boletín de Arqueología PUCP_.
- Rick, J. W. et al. (2009). «La cronología de Chavín de Huántar y sus implicancias para el Periodo Formativo». _Boletín de Arqueología PUCP_.
- Burger, R. L. (1992). _Chavín and the Origins of Andean Civilization_. Londres: Thames & Hudson (reed. en rústica, 1995).
- Burger, R. L. (2019). «Understanding the Socioeconomic Trajectory of Chavín de Huántar: A New Radiocarbon Sequence and Its Wider Implications». _Latin American Antiquity_ 30(2): 373–392. <https://doi.org/10.1017/laq.2019.17>.
- Mesía Montenegro, C. (2023). «To Convince, Indoctrinate, and Rule: Religion and the Exercise of Power in Chavín de Huántar over an Intermediate Area in the Middle and Late Andean Formative». _Senri Ethnological Studies_ 112: 55–88. <https://doi.org/10.15021/00010045>.
- Rosenfeld, S. A. (2023). «Bone Craft Production at Chavín de Huántar, Peru». _Senri Ethnological Studies_ 112: 89–106. <https://doi.org/10.15021/00010046>.
- Miller, G. R. y Burger, R. L. (1995). «Our Father the Cayman, Our Dinner the Llama: Animal Utilization at Chavín de Huántar, Peru». _American Antiquity_ 60(3): 421–458.
- Kembel, S. R. (2001). _Architectural Sequence and Chronology at Chavín de Huántar, Perú_ (tesis doctoral, Stanford University).
- Kembel, S. R. y Rick, J. W. (2004). «Building Authority at Chavín de Huántar: Models of Social Organization and Development in the Initial Period and Early Horizon». En _Andean Archaeology_, Blackwell. Consultado por resúmenes y extractos.
- Contreras, D. A. y Keefer, D. K. (2009). «Implications of the fluvial history of the Wacheqsa River for hydrologic engineering and water use at Chavín de Huántar, Peru». _Geoarchaeology_ 24. Consultado por el resumen.
- Kembel, S. R. (2008). «The Architecture at the Monumental Center of Chavín de Huántar: Sequence, Transformations, and Chronology». En _Chavín: Art, Architecture, and Culture_ (Monograph 61), Cotsen Institute of Archaeology, UCLA, pp. 35–84.
- Bustamante, J., Crousillat, E. y Rick, J. (2021). «Nuevos conceptos sobre la secuencia constructiva y usos de la red de canales de Chavín de Huántar». _Devenir_ 8(15): 75–94. <https://doi.org/10.21754/devenir.v8i15.874>.
- Contreras, D. (2007). _Sociopolitical and Geomorphological Dynamics at Chavín de Huántar, Peru_ (tesis doctoral, Stanford University).
- Stanford CCRMA, Chavín de Huántar Archaeological Acoustics Project (pututos): <https://ccrma.stanford.edu/groups/chavin/pututus.html>.
- Pulgar Vidal, J. (1987). _Geografía del Perú: las ocho regiones naturales_ (región Quechua).
- Wikipedia: [Cultura chavín](https://es.wikipedia.org/wiki/Cultura_chav%C3%ADn), [Horizonte Temprano](https://es.wikipedia.org/wiki/Horizonte_Temprano).
