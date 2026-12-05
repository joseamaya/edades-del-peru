# Campaña 3 — La Frontera de los Valles

- **Periodo**: Intermedio Temprano (P2).
- **Fecha**: c. 300–650 d.C., el solapamiento entre los moche del sur (hasta c. 800–850 d.C.; Chapdelaine 2011)
  y Recuay (c. 1–700 d.C.; Lau 2004).
- **Lugar**: valle de Moche (Huacas del Sol y de la Luna, en la margen sur del río Moche, al pie del Cerro
  Blanco). El contacto atestiguado con Recuay está en la **frontera sur moche**: valles medios de **Santa** y
  **Nepeña** (Pañamarca), a unos 250 km del núcleo recuay del **Callejón de Huaylas**. La sierra inmediata
  del valle de Moche es Huamachuco, no Recuay.
- **Compresión del mapa**: la misión condensa ese frente lejano en el valle de las huacas. El texto lo dice
  (history, carta de la intro, ficha educativa) y el campamento recuay se etiqueta «Ruta de la sierra (hacia
  Áncash)», al sureste; las tres columnas entran desde el sureste y el este. Trasladar el frente a un mapa
  propio de Nepeña o Santa queda pendiente.
- **Bandos**: **Moche** (jugador) frente a **Recuay**.
- **Comandantes**: **no se conocen nombres** de gobernantes moche ni recuay. No se inventan personajes.
- **Contexto histórico**: Moche y Recuay fueron coetáneos y mantuvieron interacciones con un **componente
  bélico**: sitios defensivos en los valles medios de Santa y Nepeña, recintos en rutas costa–sierra con
  cerámica recuay de caolín en el bajo Santa (Proulx 1982; Wilson 1988) y una escena moche de combate contra
  guerreros con atributos recuay (Lau 2004, _CAJ_). Hoy se distinguen moches del norte (Lambayeque,
  Jequetepeque) y del sur (Chicama–Moche hasta Nepeña), probablemente separados políticamente.
- **Objetivos históricos (adaptados)**:
  1. Controlar los valles costeros y sus canales.
  2. Repeler incursiones desde la sierra (**Recuay**).
  3. Sostener el intercambio de élite (metal, cerámica).
- **Mapa**: `costa` + estribaciones `andes`, heightfield autorado (`scripts/build_moche_heightmap.py`): el
  río Moche baja del noreste, pasa al norte de las huacas y desemboca en el mar, con un vado; el Cerro
  Blanco se etiqueta detrás de la Huaca de la Luna. La agricultura es de campos irrigados (chacras), no de
  andenes. Vegetación de algarrobo y sauce de ribera.
- **En el juego**: base fija en los valles de Moche/Chicama, sitio autorado de las Huacas del Sol y de la Luna y canal operable. Tres actos: el valle y el agua, la frontera (sostener la plaza de las huacas 90 s frente a las oleadas recuay) y las ofrendas que sellan la alianza en la Huaca de la Luna, el templo principal (los talleres y viviendas estaban en el núcleo urbano entre las huacas). El sitio sigue una reconstrucción de la Huaca de la Luna, documentada como templos superpuestos que rellenaban y cubrían el anterior (Uceda y Morales 2010): el templo antiguo en uso; el tendal de adobes que el agua del canal hace posible (los adobes marcados están documentados, Hastings y Moseley 1975; el tendal es una abstracción); el relleno que cubre el templo antiguo cuando se sostiene la plaza; y el templo nuevo, con la fachada escalonada de frisos sobre la Plaza 1, al sellarse la alianza. Los frisos se pintan como registros de color, sin reproducir figuras; la Huaca del Sol, con su rampa al norte, y el núcleo urbano de conjuntos y talleres son plantas representativas. La ofrenda obligatoria es de 250 de plata; una ofrenda mayor de 400 es opcional y avanza en paralelo, con un cierre en la plaza que da tiempo a completarla. El epílogo retoma la fragmentación del poder moche del sur hacia 800–850 d.C. El roster es de guerreros y **honderos** (`MUSKETEER`); no se añaden arqueros, y el arsenal y el mercado se etiquetan «Taller de armas» y «Plaza de intercambio».
- **Desenlace**: los señores del valle de Moche consolidan su dominio sobre los valles del sur de la costa
  norte durante el Intermedio Temprano; su poder se fragmenta hacia 800–850 d.C.
- **Nota**: el conflicto con componente bélico está **atestiguado**, aunque no como una batalla única.

## Certeza

| Afirmación | Certeza | Base |
| --- | --- | --- |
| Moche y Recuay fueron coetáneos y sostuvieron interacción de largo alcance | Documentado | Arqueología y piezas de filiación moche en la sierra |
| El componente bélico de esa interacción | Atestiguado en la frontera sur (Santa, Nepeña), no como una batalla única | Proulx 1982; Wilson 1988; Lau 2004 (_CAJ_) |
| Recuay atacando el valle de Moche | No atestiguado; compresión del mapa declarada | El juego acerca el frente sur al valle de las huacas |
| Canales y control del agua en los valles | Documentado (infraestructura); la compuerta es abstracción jugable | Arqueología moche |
| Intercambio de élite (metal, cerámica) | Documentado | Piezas y redes de intercambio |
| Nombres de gobernantes moche o recuay | No se conocen; no se inventan | Silencio de las fuentes |
| Los actos, oleadas y la captura narrada | Abstracción jugable sobre el conflicto atestiguado | Este dossier y `docs/design/moche-model-mission.md` |

## Fuentes

- Lau, G. F. (2004). «Object of Contention: An Examination of Recuay–Moche Combat Imagery». _Cambridge Archaeological Journal_ 14(2): 163–184. <https://ueaeprints.uea.ac.uk/id/eprint/9319/>.
- Lau, G. F. (2004). «The Recuay Culture of Peru's North-Central Highlands: A Reappraisal of Chronology and Its Implications». _Journal of Field Archaeology_ 29(1–2): 177–202.
- Proulx, D. A. (1982). «Territoriality in the Early Intermediate Period: The Case of Moche and Recuay». _Ñawpa Pacha_ 20: 83–96.
- Wilson, D. J. (1988). _Prehispanic Settlement Patterns in the Lower Santa Valley, Peru_. Washington: Smithsonian.
- Chapdelaine, C. (2011). «Recent Advances in Moche Archaeology». _Journal of Archaeological Research_ 19(2): 191–231.
- Castillo, L. J. y Donnan, C. B. (1994). «Los mochicas del norte y los mochicas del sur». En _Vicús_. Lima: BCP.
- Uceda, S. y Morales, R. (eds.) (2010). _Moche: pasado y presente_. Trujillo: PHVM / UNT.
- Wikipedia: [Cultura moche](https://es.wikipedia.org/wiki/Cultura_moche), [Intermedio Temprano](https://es.wikipedia.org/wiki/Intermedio_Temprano).
