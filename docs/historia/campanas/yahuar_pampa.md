# Campaña 5 — Yahuar Pampa (Inca–Chanca, c. 1438)

- **Periodo**: Intermedio Tardío / inicio del Horizonte Tardío (P4–P5). El juego etiqueta la misión con el
  Horizonte Tardío, que en su calendario empieza en 1438 por convención (ver `periodizacion.md`).
- **Fecha**: **c. 1438**, cronología tradicional de Rowe (1945), calculada a partir de Cabello Valboa (1586).
  Es una fecha convencional, no documental: el radiocarbono sitúa el inicio de la expansión inca décadas antes,
  hacia c. 1400 (Ogburn 2012; Marsh et al. 2017), y Machu Picchu, atribuido a Pachacútec, ya estaba ocupado
  hacia c. 1420 (Burger et al. 2021).
- **Lugar**: el asalto al **Cusco**, con entrada por **Carmenca** (noroeste de la ciudad), y el campamento
  chanca de **Ichupampa**, unas cinco leguas al **oeste** del Cusco (Sarmiento, cap. XXVI). Los chancas
  venían de **Andahuaylas** (oeste-noroeste) por **Vilcaconga** (Cieza, _Señorío_, cap. XLV).
- **Bandos**: **Chanca** (Asto Huaraca y Tomay Huaraca) vs **Cusco incaico** (Cusi Yupanqui).
- **Comandantes**:
  - Bando chanca: los sinchis **Asto Huaraca** y **Tomay Huaraca**, con la imagen de **Uscovilca**, su
    fundador mítico (Sarmiento, caps. XXVI–XXVIII; Cieza, _Señorío_, caps. XLIV–XLV: «Hastu Huaraca»;
    Betanzos da como caudillo a Uscovilca).
  - Bando cusqueño: **Cusi Yupanqui**, luego **Pachacútec**. Con él se quedaron unos pocos orejones, entre ellos
    Vicaquirao y Apu Mayta (Sarmiento, cap. XXVI). **Chañan Curi Coca** defendió el barrio de Chocos-chacona
    (cap. XXVII).
- **Contexto histórico**: los chancas, reunidos en Andahuaylas, atacaron el Cusco. El inca **Viracocha** y
  el heredero **Inca Urco** huyeron a Chita y Caquia Xaquixahuana; **Cusi Yupanqui** organizó la defensa.
- **Dos batallas** (Sarmiento, caps. XXVII–XXVIII): el asalto al Cusco «por cuatro partes», rechazado, y una
  segunda batalla en **Ichupampa**, donde mueren Asto Huaraca y Tomay Huaraca.
- **Fuerzas (según crónicas)**: ~40 000 chancas; los cusqueños eran pocos. Sarmiento (cap. XXVII) cuenta que mucha
  gente miraba desde los cerros y bajó a ayudar cuando vio ceder a los chancas; de ahí la leyenda de los
  **pururaucas**. Cieza (cap. XLV) describe como defensa hoyos ocultos en los accesos, sin decir qué efecto tuvieron.
- **La imagen de Uscovilca**: en el asalto, Cusi Yupanqui cargó contra los hombres que la guardaban; los chancas
  cedieron, la abandonaron y huyeron hacia Ichupampa (Sarmiento, cap. XXVII).
- **Los despojos**: Cusi Yupanqui llevó los despojos a su padre para que los pisara. Tras el asalto, Viracocha
  quiso ceder ese honor a Urco; después de Ichupampa los pisó él mismo. A la vuelta, la gente de Urco peleó con
  la retaguardia: una riña, o una emboscada según otros. Cusi Yupanqui siguió hacia el Cusco (cap. XXVIII).
- **Desenlace documentado**: victoria cusqueña; los chancas se integran luego como aliados militares del
  Tahuantinsuyo. **Cusi Yupanqui** asume el poder como **Pachacútec** e inicia la expansión.
- **Otra versión (Garcilaso)**: en los _Comentarios reales_ el caudillo chanca es **Hancohuallu** (con Tumay
  Huaraca y Astu Huaraca), el vencedor es el **príncipe Viracocha**, hijo de Yahuar Huácac, y la batalla se
  libra en **Yahuarpampa** («campo de sangre»), junto a Sacsahuana (Battcock 2011). El juego sigue la versión
  de Betanzos, Sarmiento y Cieza, coherente con Cusi Yupanqui; de Garcilaso conserva solo el nombre de la
  misión. En Sarmiento, **Anco Ayllo** es un capitán chanca posterior, ya al servicio inca (cap. XXXVIII).
- **Mapa**: `andes`. El campo de juego se muestrea **espejado de este a oeste** (`chancaPoint`,
  `CHANCA_SITE_HEIGHTMAP` en `src/model/defs/chancaSite.ts`) sobre el piloto de 320 m (`YAHUAR_MAP_SIZE`): el
  Cusco queda al sureste y el campamento chanca al noroeste. Vilcabamba reutiliza el mismo campo sin espejar.
  El campamento de Ichupampa está a unas cinco leguas (~25 km) del Cusco en la geografía real; el mapa lo
  comprime a unos 130 m para que la batalla quepa, y la interfaz lo dice. No es una distancia histórica.
- **El Cusco de 1438**: ya era la capital de los incas, no un caserío. Era un pueblo de **kanchas**
  (recintos cercados con varias casas alrededor de un patio) en torno a la plaza (Huacaypata), con la
  Inticancha y las casas de los incas anteriores. La ciudad de piedra labrada vino después, con la
  reconstrucción de Pachacútec. Por eso el juego dibuja kanchas de pirca y barro con casas de techo de ichu
  (kit killke): nueve alrededor de la plaza, la Inticancha cercada con su Casa del Sol, la misma pieza que en Tambotoco (forma supuesta), y qollqas en la ladera.
- **La plaza**: la Huacaypata era el espacio abierto del pueblo, de reunión y de rito; las chacras quedaban
  fuera, en el fondo del valle y en los andenes. La gran plaza doble (Haukaypata y Kusipata, a ambos lados del
  Saphy) con su suelo de arena traída de la costa y su ushnu es obra de la reconstrucción de Pachacútec (Polo
  de Ondegardo; Betanzos), así que no se dibuja en 1438. En el juego la plaza queda despejada: sin parcelas ni
  enseres alrededor de la sede, y los cuatro pucarás en su borde, hacia los accesos del oeste. Los vecinos que
  van a la Inticancha son sacerdotes, un guerrero, un chasqui y una llama para la ofrenda, no obreros.
- **El relieve**: el Cusco está en una ladera. Sacsayhuamán se alza al norte, el barrio alto (Hanan Cusco)
  sube hacia él y Carmenca (hoy Santa Ana) es la loma del noroeste, poblada, por donde bajaron los chancas
  (Cieza cap. XLV). La Inticancha queda por debajo de la plaza. El juego conserva ese orden de alturas a una
  escala jugable, con andenes en las laderas y cada kancha sobre su plataforma.
- **La casa del Sol**: tras la victoria, Pachacútec reconstruye la vieja **Inticancha** como casa del Sol,
  la que los españoles llamarán Coricancha, y reordena el Cusco (Sarmiento, caps. XXX–XXXI). De ella quedan
  los muros incas bajo Santo Domingo, entre ellos el muro curvo.
- **El parlamento**: Cieza (cap. XLV) cuenta que Cusi Yupanqui pidió un acuerdo y se vio con Asto Huaraca, y que de
  las palabras se pasó a los golpes. Sarmiento no cuenta ningún parlamento.
- **La emboscada de Urco**: Betanzos (cap. IX) dice que, avisado, Cusi Yupanqui rodeó el monte con dos partes de su
  gente y entró con la tercera. En Sarmiento (cap. XXVIII) no hizo caso y siguió hacia el Cusco.
- **En el juego**: base fija en el Cusco; el campamento chanca, que el mapa acerca desde Ichupampa, y el
  camino a Andahuaylas al oeste. Cinco actos: I los que se quedaron preparan la defensa contra el tiempo y el
  jugador elige si parlamenta; II el asalto por cuatro partes; III la carga contra la imagen de Uscovilca y la
  persecución; IV la batalla campal de Ichupampa; V los despojos ante Viracocha, la gente de Urco (el jugador
  elige si sigue o rodea el monte) y la reconstrucción de la Inticancha, ya en paz con los chancas.
  Viracocha, Urco, Apu Mayta y Vicaquirao están en el mapa. La imagen llega en andas, con su guardia.
  El sitio cambia por fases: el pueblo killke con la vieja Inticancha, las pircas, el desmontaje y el acopio, los
  muros, los recintos y la casa del Sol terminada. La línea a distancia inca es de **honderos**
  (`INCA_SLINGER`); no se añaden arqueros ni una economía de mercado inca, y el arsenal se etiqueta «Casa de
  armas». La piedra de la obra se acopia en el depósito y se consume por fases, como en Caral.
- **Lo que el juego no muestra**: las cabezas en lanzas y los cuerpos expuestos de los vencidos, que las crónicas
  cuentan.

- **Bienes de prestigio** (abstracción de juego): nadie los extrae, así que el mapa no tiene minas. La reserva
  inicial viene con la campaña y levantar edificios no los gasta; los piden las mejoras.

## Certeza

| Afirmación                                                                           | Certeza                                                                                             | Base                                                 |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Los chancas atacaron el Cusco                                                        | Documentado por las crónicas                                                                        | Betanzos, Sarmiento, Cieza                           |
| Fecha c. 1438                                                                        | Cronología tradicional; el radiocarbono sugiere c. 1400                                             | Rowe 1945; Ogburn 2012; Marsh et al. 2017            |
| Jefes chancas Asto Huaraca y Tomay Huaraca, con la imagen de Uscovilca               | Documentado por las crónicas                                                                        | Sarmiento caps. XXVI–XXVIII; Cieza caps. XLIV–XLV    |
| Los chancas llegaron por el oeste (Ichupampa, Carmenca)                              | Documentado por las crónicas                                                                        | Sarmiento cap. XXVI; Cieza cap. XLV                  |
| Cusi Yupanqui organizó la defensa y venció                                           | Documentado por las crónicas                                                                        | Betanzos, Sarmiento                                  |
| Caudillo Hancohuallu y vencedor el príncipe Viracocha                                | Versión de Garcilaso, no seguida                                                                    | Battcock 2011                                        |
| Las cifras de ~40 000 chancas                                                        | Tradicional, no verificable                                                                         | Crónicas                                             |
| Los pururaucas (guerreros de piedra)                                                 | Leyenda/tradición, no hecho atestiguado                                                             | Relato cusqueño; Garcilaso la llama «fábula»         |
| Los chancas se integraron luego como aliados                                         | Documentado                                                                                         | Fuentes coloniales                                   |
| Cusi Yupanqui asume como Pachacútec e inicia la expansión                            | Documentado                                                                                         | Sarmiento cap. XXVII; tradición inca                 |
| Hoyos ocultos ante Carmenca                                                          | Documentado por Cieza, que no cuenta su efecto; el daño que hacen es del juego                      | Cieza cap. XLV                                       |
| Las pircas y la puerta de Carmenca                                                   | Abstracción: las levanta el jugador                                                                 | Este dossier                                         |
| El asalto «por cuatro partes»                                                        | Documentado; Sarmiento solo nombra Chocos-chacona, y el orden de llegada y los rumbos son del juego | Sarmiento cap. XXVII                                 |
| Chañan Curi Coca defiende Chocos-chacona                                             | Documentado por las crónicas; sus vecinos y armas, abstracción                                      | Sarmiento cap. XXVII                                 |
| La carga contra la imagen de Uscovilca y la ayuda que baja de los cerros             | Documentado por las crónicas; el lugar en el mapa, abstracción                                      | Sarmiento cap. XXVII                                 |
| Asto Huaraca y Tomay Huaraca mueren en Ichupampa, en batalla campal                  | Documentado por las crónicas; cada sinchi con su cuerpo aparte, abstracción                         | Sarmiento cap. XXVIII                                |
| Los despojos ante Viracocha y el choque con la gente de Urco                         | Documentado; riña o emboscada según la versión, y el lugar varía                                    | Sarmiento cap. XXVIII                                |
| La borla se le entrega ante la casa del Sol, tras la guerra                          | Simplificado: el juego reúne en un momento lo que las crónicas alargan                              | Sarmiento caps. XXIX–XXXI                            |
| El parlamento con Asto Huaraca                                                       | Documentado por Cieza, no por Sarmiento; que dé una noche más y acerque el campamento, del juego    | Cieza cap. XLV                                       |
| El campamento chanca, de tiendas y sin muros                                         | Tiendas documentadas por Cieza, en Carmenca; ponerlas en Ichupampa, del juego                       | Cieza cap. XLV; Sarmiento caps. XXVI–XXVIII          |
| La rampa de tierra con maderos en la obra de la Casa del Sol                         | Rampas de obra documentadas; el lugar, el tamaño y los maderos de esta, del juego                   | Cobo; chullpa inconclusa de Sillustani               |
| Tiendas de tela clara, la de los capitanes mayor                                     | Por comparación con las tiendas blancas de Atahualpa (1532); forma, número y orden, del juego       | Pizarro, «La trampa de Cajamarca»                    |
| Estacas de palma en las laderas                                                      | Documentadas por Cieza; su lugar al oeste y el daño, del juego                                      | Cieza cap. XLV                                       |
| La visión en Susurpuquio                                                             | Tradición; el lugar de la fuente y los 4 guerreros que se quedan, del juego                         | Sarmiento cap. XXVII                                 |
| Mensajeros a los pueblos vecinos                                                     | Documentado; que vengan más si Carmenca resiste, del juego                                          | Betanzos cap. VII                                    |
| Rodear el monte de la emboscada, o seguir de largo                                   | Dos versiones de las crónicas; ofrecerlas como elección, con su precio, del juego                   | Betanzos cap. IX; Sarmiento cap. XXVIII              |
| Apu Mayta y Vicaquirao rompen los lados de la guardia; Vicaquirao corta el refuerzo  | Abstracción, también que lleguen repuestos a la carga; las crónicas dicen que siguieron con él      | Sarmiento cap. XXVI                                  |
| Los sinchis escapan del Cusco antes que su guardia                                   | Abstracción: Sarmiento los nombra antes y los da por muertos en Ichupampa                           | Sarmiento caps. XXVII–XXVIII                         |
| La ropa por rango de los incas; el manto azul de la gente de Inca Urco               | Tipos documentados para fechas posteriores; tonos y manto azul, abstracción                         | `docs/historia/atuendos.md` §2ter                    |
| El aspecto de los personajes y de la imagen en andas; los diálogos                   | Abstracción                                                                                         | Este dossier                                         |
| Los plazos, el número de hombres y la fuerza de los personajes                       | Abstracción jugable                                                                                 | Este dossier                                         |
| Relieve: Sacsayhuamán al norte, Carmenca poblada al noroeste, la Inticancha más baja | Documentado (geografía del Cusco); alturas reducidas a escala de juego                              | Cieza cap. XLV; Bauer 2004                           |
| La plaza abierta, sin chacras; los pucarás en su borde                               | Plaza documentada; su forma en 1438 y los pucarás, abstracción                                      | Betanzos; Polo de Ondegardo; Bauer 2004              |
| El Cusco de antes de la guerra como pueblo de kanchas en torno a la plaza            | Documentado en líneas generales; trazado, número y tamaño de kanchas abstraídos                     | Sarmiento caps. XXX–XXXI; Betanzos; Bauer 2004       |
| Pachacútec reconstruye la Inticancha como casa del Sol                               | Documentado por las crónicas                                                                        | Sarmiento caps. XXX–XXXI                             |
| Planta de la casa del Sol (kancha con muro curvo y tres salas)                       | Inferida de los muros conservados; salas simplificadas                                              | Este dossier                                         |
| Ichupampa a unos 100 m del Cusco                                                     | Abstracción del mapa (son ~25 km)                                                                   | Este dossier                                         |
| Los cinco actos, las entregas, los turnos de obra y la persecución                   | Abstracción jugable                                                                                 | Este dossier y `docs/design/chanca-model-mission.md` |

## Fuentes

- Sarmiento de Gamboa, P. _Historia de los Incas_ (1572), caps. XXVI–XXXI, XXXVIII. Trad. Markham, 1907:
  https://www.gutenberg.org/ebooks/20218
- _La trampa de Cajamarca_ (el campamento de Atahualpa, «tiendas de tela blanca»), IFEA:
  https://books.openedition.org/ifea/935
- Cieza de León, P. _El señorío de los Incas_, caps. XLIV–XLV. Trad. Markham, 1883:
  https://www.gutenberg.org/ebooks/48785
- Betanzos, J. (1551). _Suma y narración de los incas_. Resumen en
  [Batalla de Yahuarpampa](https://es.wikipedia.org/wiki/Batalla_de_Yahuarpampa).
- Bauer, B. S. (2004). _Ancient Cuzco: Heartland of the Inca_. University of Texas Press (el Cusco del
  periodo killke bajo la ciudad inca).
- Battcock, C. (2011). «Garcilaso y Oliva: dos miradas, dos lecturas de la guerra entre incas y chancas».
  _Latinoamérica_ 52: 53–70. https://www.redalyc.org/pdf/640/64018487004.pdf
- Rowe, J. H. (1945). «Absolute Chronology in the Andean Area». _American Antiquity_ 10(3).
- Ogburn, D. (2012). «Reconceiving the Chronology of Inca Imperial Expansion». _Radiocarbon_ 54(2).
- Marsh, E. et al. (2017). «Dating the Expansion of the Inca Empire». _Radiocarbon_ 59(1).
- Burger, R. L. et al. (2021). «New AMS dates for Machu Picchu». _Antiquity_ 95(383).
- Wikipedia: [Cultura chanca](https://es.wikipedia.org/wiki/Cultura_chanca), [Pachacútec](https://es.wikipedia.org/wiki/Pachacutec).
- Pachacuti Yamqui Salcamaygua, J. de S. C. (1613).
