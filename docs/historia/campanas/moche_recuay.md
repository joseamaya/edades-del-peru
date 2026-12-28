# Campaña 3 — La Ciudad de las Huacas

- **Periodo**: Intermedio Temprano (P2).
- **Fecha**: c. 100–800 d.C., la duración de la tradición moche del sur, con el solapamiento de Recuay
  (c. 1–700 d.C.; Lau 2004) y la fragmentación del poder moche del sur hacia 800–850 d.C. (Chapdelaine 2011).
- **Lugar**: valle bajo de Moche, en La Libertad, en la margen sur del río Moche, al pie del Cerro Blanco.
  El contacto atestiguado con Recuay está en la **frontera sur moche**: valles medios de **Santa** y
  **Nepeña** (Pañamarca), a unos 250 km del núcleo recuay del **Callejón de Huaylas**. La sierra inmediata
  del valle de Moche es Huamachuco, no Recuay.
- **Compresión del mapa**: la misión representa el valle de Moche y, en su periferia, una **ruta de la
  sierra** con un campamento recuay. El texto lo dice (history, intro, ficha educativa) y el campamento se
  etiqueta «Ruta de la sierra (hacia Áncash)», al sureste. No se fusionan Chicama, Virú, Santa ni Nepeña
  en el mismo valle: las relaciones regionales se representan por rutas y escenarios periféricos.
- **Bandos**: **Moche** (jugador) y, sólo en la ruta de la sierra del acto IV, **Recuay**.
- **Comandantes**: **no se conocen nombres** de gobernantes moche ni recuay. No se inventan nombres: la
  narradora es una voz anónima de los valles moche y quienes hablan se llaman por su oficio (repartidor del
  agua, maestra de los adobes, sacerdotisa de la Luna, guía de caravanas). Son figuras del juego, no personas
  documentadas; hay entierros de sacerdotisas en San José de Moro, en el mundo moche
  del norte, pero no se afirma que ese cargo existiera en las Huacas de Moche.
- **Contexto histórico**: Moche y Recuay fueron coetáneos y mantuvieron interacciones con un **componente
  bélico** en la frontera sur (Proulx 1982; Wilson 1988; Lau 2004). El centro de las Huacas del Sol y de la
  Luna fue un foco político, ceremonial y productivo del valle, no sólo un santuario. Hoy se distinguen
  moches del norte y del sur, probablemente separados políticamente (Castillo y Donnan 1994).
- **Objetivos históricos (adaptados)**:
  1. Repartir el agua del río para sostener los campos.
  2. Producir adobes y levantar las huacas por etapas.
  3. Sostener una ciudad de talleres y conjuntos.
  4. Intercambiar bienes con la sierra y otros señoríos.
- **Mapa**: `costa` + estribaciones `andes`, heightfield autorado (`scripts/build_moche_heightmap.py`):
  el Pacífico al oeste, el río Moche bajando del noreste al suroeste por el norte de las huacas, con vados;
  un abanico irrigado con canales, campos y bancos de arcilla; la terraza plana de las Huacas; el Cerro
  Blanco detrás de la Huaca de la Luna; la quebrada seca y la ruta de la sierra al sureste. La misión corre
  en 320 m: el transecto de 256 m se estira ×1.25 y el sitio, el río y el canal se recomponen con él.
- **En el juego**: base en el suroeste del valle, sitio autorado de las Huacas del Sol y de la Luna y red de
  acequias operable con trazado desde la toma del río hasta los campos (canal principal y dos acequias
  secundarias con compuerta propia, que comparten un caudal finito). Cuatro actos:
  1. **El valle y el agua**: abrir la compuerta principal y decidir qué sector riega primero, la comunidad (dos
     obreros más) o los adoberos (arcilla ya extraída). El otro espera hasta el acto III.
  2. **Los constructores de adobe**: la ciudad despierta y sus familias piden agua y comida. Una partida recuay
     retiene una caravana en la ruta y una escolta sube a liberarla mientras los obreros acopian; caen las lluvias
     de El Niño y hay que cubrir los adobes y cerrar la compuerta a la vez, pero sin agua la ciudad pasa sed.
     Al escampar queda barro que se puede sembrar antes de que se seque, con manos que también espera la obra.
     Después, el cierre del Templo Viejo y el Templo Nuevo al este.
  3. **La ciudad de las huacas**: dieciséis familias que vivan bien, tres talleres que producen solos, una plaza de
     intercambio en cada extremo de la ruta y la Huaca del Sol. Las partidas asaltan el puesto hasta que el jugador
     compra el paso con vasijas y textiles o asalta su campamento en la quebrada. La arena avanza sobre las chacras
     del primer turno: se limpia, o se dejan y se siembra en la otra acequia.
  4. **La ruta de la sierra**: la batalla por el puesto y la renovación de los frisos con la comunidad en la plaza;
     después, la transformación ambiental y social.
  El combate se da **en la ruta y su quebrada**: ninguna partida recuay baja a las huacas.
- **Lo que añade el juego** (dicho en pantalla o aquí): una sola tormenta resume años de clima adverso; el
  turno de agua, sus recompensas y las pérdidas de la lluvia; el bienestar de la ciudad, sus cifras y la gente
  que llega o se va; la caravana retenida, el pacto con guerreros recuay, el campamento, los asaltos al puesto, la
  batalla y la tregua que cierra el combate; la compresión que acerca la frontera de Santa y Nepeña.
- **Secuencia de las huacas**: el Templo Viejo de la Luna está en uso al inicio; el relleno lo cubre y el
  Templo Nuevo se levanta **al este**, en la misma ladera del Cerro Blanco, tras el episodio climático de
  c. 600 d.C. (Uceda y Morales 2010). La Huaca del Sol tiene sus propios turnos de ampliación. Los adobes
  marcados se representan con las cuadrillas de la obra y la ficha del tendal: el juego exige un mínimo de
  obreros por turno, pero no simula la productividad de cada cuadrilla.
- **Materiales**: los adobes salen de bancos de arcilla y tierra del valle, no de canteras de piedra. La
  piedra no es el material principal de las huacas.
- **Desenlace**: el centro moche alcanza su apogeo; hacia 800–850 d.C. su poder se fragmenta por una
  combinación de clima, ambiente y tensiones internas, no por una conquista final.

## Certeza

| Afirmación | Certeza | Base |
| --- | --- | --- |
| Moche y Recuay fueron coetáneos y sostuvieron interacción de largo alcance | Documentado | Arqueología y piezas de filiación moche en la sierra |
| El componente bélico de esa interacción | Atestiguado en la frontera sur (Santa, Nepeña), no como una batalla única | Proulx 1982; Wilson 1988; Lau 2004 (_CAJ_) |
| Recuay atacando el valle de Moche | No atestiguado; compresión del mapa declarada | El juego acerca el frente sur al valle de las huacas |
| Canales y control del agua en los valles | Documentado (infraestructura); el trazado y el reparto son abstracción jugable | Arqueología moche; Billman |
| Huacas de adobe ampliadas por etapas | Documentado | Uceda y Morales 2010; Hastings y Moseley 1975 |
| Templo Nuevo al este del Viejo, tras un episodio tipo El Niño hacia 600 d.C. | Documentado | Uceda y Morales 2010; _Latin American Antiquity_ |
| El Niño destruyendo adobes y chacras durante la obra | Hipótesis plausible: el episodio está documentado; el daño concreto es del juego | Uceda y otros 2021; este dossier |
| Una sequía y grandes lluvias alternadas entre c. 560 y 600 d.C. en la costa norte | Documentado; su peso en los cambios moche se debate | Bawden; Uceda y otros 2021 |
| Escasez y descontento cuando los líderes no pudieron alimentar a su gente, entre sequías y crecidas (c. 560–600 d.C.) | Interpretación de Bawden, no un dato excavado | Bawden, curso en línea |
| Que el clima causara el abandono de la ciudad de las huacas | Rechazado por sus excavadores: tras el episodio de c. 600 d.C. se levantó el Templo Nuevo y creció la Huaca del Sol | Uceda y otros 2021 (resumen) |
| Los artesanos del núcleo urbano comían de lo que otros cultivaban | Inferido: allí faltan herramientas agrícolas | Chapdelaine, conocido por reseñas |
| Las casas que se vacían una a una por hambre o sed, los talleres que paran, la ciudad que se pierde y todos sus tiempos | Abstracción jugable; no hay una hambruna documentada en la ciudad | Este dossier |
| Dunas sobre campos de cultivo al sur del río y canales arrasados en el valle de Moche (c. 560–600 d.C.) | Documentado según Bawden | Bawden, curso en línea |
| Que la arena avance en dos minutos y medio sobre las chacras del primer turno, y elegir entre limpiarla o sembrar en la otra acequia | Abstracción jugable: no hay evidencia de esa faena ni de esa decisión | Este dossier |
| Cultivo con el agua de las crecidas de El Niño, unido a los canales, durante unos 2000 años | Documentado en la Pampa de Mocán (valle de Chicama), no en el valle de Moche; solo se consultó el resumen | Caramanica y otros 2020 |
| Sembrar el barro junto al canal, 300 de comida en un minuto; el juego no dice qué se siembra | Abstracción jugable; se avisa en la partida de que viene de otro valle | Este dossier |
| La casa sin techo, las familias que salen con bultos hacia el sur, las chacras amarillas y el alcance del agua y del barro | Imagen del juego para que el desastre se vea; no reproduce un hallazgo | Este dossier |
| Combate cuerpo a cuerpo y captura de vencidos en la iconografía moche | Documentado (imágenes) | Lau 2004 (_CAJ_); Bourget 2016 |
| Personas sacrificadas en la Huaca de la Luna, leídas como cautivos de guerra | Documentado el hallazgo; la lectura es de Bourget y otros autores | Bourget 2016 (Plaza 3A) |
| Que esos sacrificios respondieran a El Niño | Debatido; el juego no lo afirma ni los representa | Bourget 2016 y análisis posteriores de la estratigrafía de la plaza |
| Pacto, batalla y tregua entre moches y recuay en la ruta | Escena del juego | Este dossier |
| Los dos golpes de la batalla: una avanzada y, un minuto después, el grueso con los honderos | Inventado para el juego; no hay fuente de cómo se ordenaba una hueste recuay. El diálogo lo dice | Este dossier |
| Núcleo urbano con talleres | Documentado | Uceda y Morales 2010; Chapdelaine 2011 |
| Conjuntos de adobe con patios, banquetas, almacenes y talleres entre las huacas | Documentado; plantas del juego representativas | Uceda y Morales 2010; Chapdelaine 2011 |
| Nombres al señalar los conjuntos y talleres de la ciudad, y Pashash | Conjuntos, talleres y el centro recuay, documentados; su lugar en el mapa y las tres plantas son del juego | Uceda y Morales 2010; Chapdelaine 2011; este dossier |
| Tamaño del recinto, las viviendas, el depósito, los talleres, la Casa del guerrero y la plaza que levanta el jugador | Abstracción jugable: el recinto, a 1,5 veces su talla común, y los demás algo mayores, para que se lean desde la cámara; no reproduce medidas excavadas | Este dossier |
| Techos de caña y estera sobre vigas en la costa, no de paja de puna | Inferido (material costeño; los techos no se conservan) | Vivienda, Depósito, talleres y Plaza Mayor con techo de caña |
| Varias familias en un mismo conjunto de adobe del núcleo urbano, con talleres y cuartos de almacén | Documentado; no hay una cifra de familias por conjunto: una, dos y tres son números del juego | Chapdelaine 2011 («occupied by several families»); Van Gijseghem 2001 |
| Mejor construcción, hogares más grandes y ocupación más larga van juntos en las residencias | Documentado (análisis de materiales y superposición); que una casa «mejore» en segundos es del juego | Van Gijseghem 2001 |
| Pisos de ocupación superpuestos en el núcleo urbano: los cinco edificios de la Luna corresponden a los pisos 4 a 12, y en el Conjunto 27 un piso se cubrió con relleno y se puso otro encima | Documentado (la correspondencia, leída en el artículo; el detalle del Conjunto 27, solo por un resumen) | Uceda 2010 |
| Que los conjuntos mejor hechos se renovaran durante mucho tiempo y las casas sencillas se dejaran tras uno o dos pisos | Interpretación | Van Gijseghem 2001, citado por Swenson y Chiguala 2018 |
| Que una familia entierre su casa de quincha y levante encima el conjunto de adobe, en segundos y a la vista | Abstracción jugable; sin rito alguno | Este dossier |
| Calles, plazas pequeñas y canales de agua entre los conjuntos de la ciudad | Documentado; solo se conoce por quienes lo resumen | Chapdelaine, citado por Swenson y Chiguala 2018 |
| Vecinos que salen de sus casas por agua a la acequia o al taller, y sendas que se gastan a su paso | Abstracción jugable: quiénes iban, cuántos, por dónde y el cántaro liso en que cargan el agua son del juego. No van a las huacas ni hacen rito alguno | Este dossier |
| Cinco pasos de troncos y tierra apisonada sobre el canal y sus dos acequias | Invención del juego: no se ha encontrado fuente de pasos en estos canales; el lugar, el número y la forma son del juego | Este dossier |
| Frases que despiden los actos I, II y III, con su base | Canales del valle, templos rellenados con adobes y adobes marcados: documentados. El relleno con adobes solo se ha visto en un extracto del _Boletín de Arqueología PUCP_, no en el artículo. Que cada marca señale a un grupo es una lectura debatida; el recuento original no se ha consultado y el juego no da cifra. La redacción es del juego | Billman 1996; Uceda 2010; Uceda y otros, _Boletín de Arqueología PUCP_; Hastings y Moseley 1975 |
| Recorrido final por las casas, los talleres, la Luna y el Sol | Pisos superpuestos, moldes, martillos y cobre (Uceda 2010) y relleno de los templos: documentados. Que el relleno conservara los muros pintados es la explicación habitual. El desvío del río en época colonial para saquear el Sol, y la pérdida de unos dos tercios por saqueo y erosión, solo se han consultado en obras de divulgación. El recorrido es del juego | Uceda 2010; Wikipedia, _Huaca del Sol_ |
| Quiénes formaban esos grupos: linajes, gremios de artesanos o ambos | Debatido; el juego solo dice «familias» | Van Gijseghem 2001; Chapdelaine |
| Casas sencillas de caña embarrada (quincha) con piso de tierra | Documentado en Dos Cabezas (valle de Jequetepeque); en la ciudad de las huacas lo excavado es de adobe, y ponerlas allí es inferencia | Donnan, Dos Cabezas; Chapdelaine 2011 |
| Tierra apisonada ante las puertas, junto a la plaza y en los caminos | Inferencia: calles, callejones y plazas están documentados en el sector urbano, pero no se encontró una descripción de su superficie | Este dossier |
| Muros de adobe enlucidos y a menudo pintados de blanco en las casas más elaboradas | Documentado en Dos Cabezas; en la ciudad de las huacas, representativo | Donnan, Dos Cabezas |
| Porras de cerámica y remates escalonados sobre los techos | Documentado: vasijas arquitectónicas y cientos de porras excavadas, también en el sector urbano de la Huaca de la Luna; señalan edificios de élite o sagrados | Wiersema 2010 |
| Filas de guerreros con cautivos en los frisos de las plazas | Documentado en la Huaca de la Luna y Cao Viejo | Wiersema 2010; Uceda y Morales 2010 |
| Un cuartel moche (la Casa del guerrero) | No se conoce ninguno; el edificio y su uso son del juego, con piezas atestiguadas | Este dossier |
| Almacenes en cuartos de los conjuntos y, en el Moche tardío, en Pampa Grande | Documentado; forma del juego representativa | Shimada; el Depósito no copia el bloque de celdas chimú |
| Intercambio de élite (metal, cerámica, textiles) | Documentado | Piezas y redes de intercambio |
| El bienestar de la ciudad, la canasta de bienes, los turnos de obra y las cantidades | Abstracción jugable | Este dossier y `docs/design/moche-model-mission.md` |
| Nombres de gobernantes moche o recuay | No se conocen; no se inventan | Silencio de las fuentes |
| Los actos, las partidas recuay y la Plaza de intercambio | Abstracción jugable sobre el conflicto y la organización atestiguados | Este dossier y `docs/design/moche-model-mission.md` |

## Arquitectura doméstica

La **Vivienda** tiene tres niveles, una lectura jugable de esas diferencias. La primera es una casa de quincha de un cuarto con ramada. La más fina lleva los muros pintados de blanco, un cuarto elevado al fondo y un almacén techado con tinajas. Hay un fogón por familia, porque varios fogones en un conjunto son indicio de que vivía allí más de una (lectura de Van Gijseghem conocida por reseñas; el artículo completo no se ha consultado). La intermedia es un conjunto de adobe enlucido sobre cimiento de canto rodado: patio con banqueta, dos cuartos al fondo bajo techo de caña, tinajas y fogón. El **Depósito** tiene tres cuartos de almacén con umbral alto y tinajas en el patio. La **Plaza Mayor** es un recinto enlucido con zócalo rojo y una plataforma baja con rampa, frente pintado y pórtico de postes. Los **talleres textil, de cerámica y metalúrgico** son patios de muro bajo con ramada de caña: telar de cintura y algodón en uno, fogón de quema a cielo abierto y vasijas en otro, y hornillo con crisol, martillos y láminas trabajadas en el tercero. La **Casa del guerrero** es un conjunto con frente pintado de guerreros en marcha, patio con haces de armas (porra, escudo y túnica) y una sala abierta sobre plataforma baja, con techo a dos aguas coronado de porras de cerámica y remates escalonados. Ninguno es una huaca en miniatura.

## Fuentes

- Lau, G. F. (2004). «Object of Contention: An Examination of Recuay–Moche Combat Imagery». _Cambridge Archaeological Journal_ 14: 163–184. <https://ueaeprints.uea.ac.uk/id/eprint/9319/>.
- Lau, G. F. (2004). «The Recuay Culture of Peru's North-Central Highlands: A Reappraisal of Chronology and Its Implications». _Journal of Field Archaeology_ 29(1–2): 177–202.
- Proulx, D. A. (1982). «Territoriality in the Early Intermediate Period: The Case of Moche and Recuay». _Ñawpa Pacha_ 20: 83–96.
- Wilson, D. J. (1988). _Prehispanic Settlement Patterns in the Lower Santa Valley, Peru_. Washington: Smithsonian.
- Chapdelaine, C. (2011). «Recent Advances in Moche Archaeology». _Journal of Archaeological Research_ 19(2): 191–231.
- Castillo, L. J. y Donnan, C. B. (1994). «Los mochicas del norte y los mochicas del sur». En _Vicús_. Lima: BCP.
- Van Gijseghem, H. (2001). «Household and Family at Moche, Peru: An Analysis of Building and Residence Patterns in a Prehispanic Urban Center». _Latin American Antiquity_ 12(3): 257–273. Consultado el resumen.
- Donnan, C. B. (2007). _Moche Tombs at Dos Cabezas_. Los Ángeles: Cotsen Institute of Archaeology, UCLA. <https://escholarship.org/uc/item/7mm1c87g>.
- Wiersema, J. B. (2010). _The Architectural Vessels of the Moche of Peru (C.E. 200–850): Architecture for the Afterlife_. Tesis doctoral, University of Maryland. <https://drum.lib.umd.edu/bitstream/handle/1903/10412/Wiersema_umd_0117E_11257.pdf>.
- Uceda, S. y Morales, R. (eds.) (2010). _Moche: pasado y presente_. Trujillo: PHVM / UNT.
- Uceda, S. (2010). [Los contextos urbanos de producción artesanal en el complejo arqueológico de las huacas del Sol y de la Luna](https://journals.openedition.org/bifea/1930). _Bulletin de l'Institut français d'études andines_ 39(2): 243–297. Leídos los primeros 35 párrafos; el resto, por un resumen.
- Swenson, E. y Chiguala, J. (2018). [Relaciones entre espacio ritual y doméstico en sitios Moche del valle Jequetepeque](https://www.redalyc.org/journal/126/12658512008/). _BIFEA_ 47(2): 195–216. Resume los trabajos de Chapdelaine, Uceda y Van Gijseghem en las Huacas de Moche.
- Hastings, C. M. y Moseley, M. E. (1975). «The Adobes of Huaca del Sol and Huaca de la Luna». _American Antiquity_ 40(2): 196–203.
- Billman, B. R. (1996). _The Evolution of Prehistoric Political Organizations in the Moche Valley, Peru_. Tesis doctoral, UC Santa Barbara.
- Uceda, S., Gayoso, H., Castillo, F. y Rengifo, C. (2021). «Climate and Social Changes: Reviewing the Equation with Data from the Huacas de Moche Archaeological Complex, Peru». _Latin American Antiquity_ 32(4): 705–722. <https://doi.org/10.1017/laq.2021.35>.
- Bawden, G. [Late Moche Society: Disruption, Reconstitution, and End](https://www.unm.edu/~gbawden/324-MLateA/324-MLateA.htm). Universidad de Nuevo México.
- Caramanica, A. y otros (2020). [El Niño resilience farming on the north coast of Peru](https://doi.org/10.1073/pnas.2006519117). _PNAS_. Consultado solo el resumen.
- Bourget, S. (2016). _Sacrifice, Violence, and Ideology Among the Moche: The Rise of Social Complexity in Ancient Peru_. Austin: University of Texas Press.
- Wikipedia: [Cultura moche](https://es.wikipedia.org/wiki/Cultura_moche), [Huacas del Sol y de la Luna](https://es.wikipedia.org/wiki/Huacas_del_Sol_y_de_la_Luna), [Intermedio Temprano](https://es.wikipedia.org/wiki/Intermedio_Temprano).
