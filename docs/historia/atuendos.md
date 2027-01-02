# Atuendos, armamento y tocados (spec para modelado)

Este documento reúne, con fuentes, la información de **vestimenta, armamento, protección y tocados**
necesaria para modelar las unidades del juego. Es la **spec operativa** que usa
`src/model/ProceduralModel.ts` (perfiles de atuendo) y `src/model/defs/units.ts` (qué modelo usa cada
era). Donde un dato no está atestiguado se indica **«no documentado»**; no se inventa.

> Regla (ver `AGENTS.md`): antes de tocar contenido histórico, consultar el dossier y **añadir la
> fuente**. Los dossieres por civilización son históricos/geográficos y en general **no describen
> atuendos**; por eso este documento consolida la evidencia.

---

## 1. General andino (todas las culturas prehispánicas)

> **Nota de representación (piel, pelo y rasgos).** Los dossieres y las fuentes citadas describen prendas,
> armas y tocados, pero **no documentan tonos de piel ni rasgos faciales**. El juego usa una paleta andina
> plausible y oscura (`HUMAN_SKIN` en `src/model/defs/people.ts`) y pelo oscuro para todos los humanoides; es una
> **representación**, no un retrato ni una reconstrucción. No debe leerse como una afirmación racial esencialista.
>
> **Género.** Los dossieres no documentan una división de género del trabajo ni una proporción histórica. El juego
> mezcla personajes femeninos y masculinos al 50% de forma determinista, solo como presentación: no cambia stats,
> movimiento, guardado ni simulación. El atuendo masculino general (túnica/uncu + taparrabos o wrap corto) y los
> conjuntos femeninos son abstracciones plausibles, no reconstrucciones.

- **Arma ofensiva principal: la porra/maza (macana/club)**, de mango de madera y cabeza de madera,
  piedra o metal, con formas de disco, estrella, roseta, cactus o cabeza zoomorfa. Fue el arma más
  usada en el Perú antiguo, en guerra y en ceremonias. — Museo Larco, _Club Heads_.
- **Hondas (huaraca)** y **porras** para los indios de la sierra; el **arco** era secundario en el
  Perú andino (escasez de maderas), usado sobre todo por **auxiliares de la selva** en el ejército
  inca; también **dardos con estólica (atlatl)**. — Métraux, _Weapons_ (Handbook of South American
  Indians, BAE Bull. 143), pp. 229–263.
- **Defensa mejor desarrollada que en otras zonas: cascos y armadura acolchada** (real protección
  contra hondas y dardos); **escudos (rodelas)** conocidos. — Métraux, _Weapons_.
- **Prendas base**: **uncu/túnica** masculina tejida en tapiz (algodón + fibra de camélido) con
  abertura central para la cabeza, **sin mangas**, **sobre un taparrabos**; telas finas (**cumbi**) reservadas a
  élites y rituales; patrones de **tocapu** (motivos geométricos) y **ajedrezado con canesú rojo en V**
  (asociado a jefes militares/mando). — LACMA, _The Andean Uncu_; Dumbarton Oaks, _All T'oqapu Tunic_;
  The Met, _Tunic (Inca)_; NGA _Gold and the Incas_; Museo de América, _Uncu inca_.
- **Tocado regio: llawt'u (llauto)**, banda/turbante de lana de vicuña con la franja frontal
  **maskapaycha**. — Wikipedia, _Llawt'u_ (fuente secundaria).
- **Orejeras/orejones**: discos de metal (oro) como insignia de estatus (Moche, Wari, Chimú, Recuay…).

## 2. Por civilización (marcas atestiguadas)

- **Caral-Supe**: algodón (redes, textil). Atuendo militar: **no documentado**.
- **Chavín**: iconografía felínica/antropomorfa. Atuendo: **no documentado**.
- **Paracas**: **textilería fina** y **arte plumario** (plumas). Prendas concretas: **no documentado**.
- **Cupisnique**: arquitectura de adobe y cerámica incisa (formativo de la costa norte). Atuendo: **no
  documentado**.
- **Moche**: guerreros con **cascos cónicos** de metal, **porra (club)** y **túnica con armadura de
  espalda (backflap) trapezoidal**, **orejeras** (orejones), **taparrabos**, **honda** y **estólica
  (atlatl)**; **escudo circular**. — Museo Larco, _Mochica Warrior Clothing_ y catálogo; The Met,
  _Ear flare frontal_ y _Profile Warrior Ornament_.
- **Nazca**: textilería; **cabezas trofeo** (práctica). Atuendo militar: **no documentado**.
- **Recuay**: sociedades guerreras; **orejeras de oro** (Pashash). Prendas: **no documentado**.
- **Wari**: escultura de **guerrero con orejeras y túnica de combate con "armadura" en pecho y
  espalda unida por hombros** (disco pectoral). — Museo Larco, catálogo ML301403.
- **Tiahuanaco**: uso del **arco** representado en textiles (según Métraux). Prendas: **no documentado**.
- **Chimú**: **orfebrería**; **orejeras y máscaras** de metal; **tumi**. Prendas: **no documentado**.
  La media luna de lámina dorada no se asigna como uniforme a todos los soldados: la evidencia reunida aquí
  no respalda esa generalización. Si se conserva en una futura representación de élite, debe citarse y
  etiquetarse según su grado de certeza; la diferenciación actual usa las orejeras y los motivos textiles.
- **Chincha**: comercio; **no documentado** atuendo.
- **Chanca**: mantas y camisetas de lana, y el pelo largo «entrançado menudamente» con cordones de lana que caen por
  debajo de la barba (Cieza, I, cap. XC, de Andahuaylas hacia 1548; Cobo, XII, 24, dice lo mismo de las cuerdas). La
  **pintura facial** venía de la ficha de la cultura, sin crónica localizada: en las misiones incas ya no se dibuja.
  Ver §2ter.
- **Collas/Lupaca**: señoríos aimaras del altiplano (ganadería, chullpas). Atuendo: **no documentado**.
- **Huanca**: nación del valle del Mantaro. Atuendo: **no documentado**.
- **Inca**: ejército con **chasquis**; **uncu** (ajedrezado + canesú rojo, tocapu) sobre taparrabos,
  tela cumbi; **llawt'u + maskapaycha** para el Sapa Inca; arco solo en auxiliares de selva. —
  LACMA/Dumbarton Oaks/Met/Museo de América; Métraux.

## 2bis. Las cuatro misiones preincas: ropa por rango

Caral, Chavín, Moche y Wari visten por rango en sus misiones (`src/model/defs/preincaDress.ts`, solo con
`atmosphere.naturalLight`); el resto de partidas conserva los trajes de `ANDEAN_SPECS`. La solidez de cada fuente
va entre paréntesis: _leída_, _en extracto_ (solo el resumen de un buscador) o _secundaria_.

| Cultura    | Lo que dicen las fuentes                                                                                                                                                                                                                                                                                             | Lo que se ve                                                                                                                                           | Inferencia o abstracción                                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Caral**  | Pareja de Miraya, dos figurinas de barro sin cocer: él con tocado, orejeras y collar; ella con dos collares (Zona Caral, Infobae; _leídas_). Entierro de Áspero con tocado de haces de hilos torcidos (El Peruano; _leída_) y «Dama de los Cuatro Tupus» con collares de concha y _Spondylus_ (El Comercio; _leída_) | Obreros en algodón de color natural; el sacerdote con tocado de fibra, orejeras y collar                                                               | Que esos adornos de autoridades los lleve el sacerdote, su manto rojo ocre y todos los tonos. La fecha de Miraya varía entre fuentes (3000–1800 o 1800–1500 a. C.) |
| **Chavín** | Los entierros llevan ropa de algodón (_secundaria_). En la cornisa del Edificio A una figura toca una trompeta de _Strombus_ y otra lleva orejeras, cinta y adorno frontal (Rick; _en extracto_)                                                                                                                     | Obreros en algodón sin teñir; el especialista ritual con tela pintada, cinta con adorno, orejeras y manto; un músico con caracola entre los visitantes | Toda la ropa común, los colores y la tela pintada del especialista                                                                                                 |
| **Moche**  | Mujeres con vestido largo y suelto, a veces con faja; los de la Señora de Cao son crema, marrón y anaranjado (Fernández López; _leída_). Hombres con taparrabo, túnica corta y la cabeza cubierta (Scher; _en extracto_). La ropa común no llevaba tinte (_secundaria_)                                              | Obreros en crema y marrón, hombres con paño de cabeza, mujeres con vestido y faja; el rojo queda para los guerreros                                    | Los tonos de los obreros, el rojo de los guerreros y el borde pintado del sacerdote (el de los vestidos de Cao es de una mujer de élite)                           |
| **Wari**   | Túnicas de tapiz para altos cargos (_secundaria_); gorro de cuatro puntas para hombres de alto rango (The Met; _en extracto_); guerreros con porra y escudo redondo en Conchopata (Knobloch; _leída en parte_)                                                                                                       | Obreros en lana sin teñir con una franja; el guardián con tapiz y, si es hombre, gorro de cuatro puntas                                                | La franja y toda la ropa común; que el guardián lleve el gorro, documentado para la élite en general                                                               |

No se representan, por falta de fuente: calzado, pintura facial, plumas en la ropa común ni los atributos de los
seres sobrenaturales de Chavín.

## 2ter. Las misiones incas: ropa por rango

Yahuar Pampa, La Guerra del Norte y La Guerra Civil visten a incas y chimúes por rango (`src/model/defs/incaDress.ts` y
`src/rendering/paintedCloth.ts`, solo con `atmosphere.naturalLight`), y a los chancas con la ropa de Andahuaylas. Los
aliados yungas y las demás partidas conservan sus trajes.

| Quién                 | Lo que dicen las fuentes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Lo que se ve                                                                                                                                                                                                                                                                                                                   | Inferencia o abstracción                                                                                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gente común inca**  | Camiseta (uncu) hasta la rodilla y manta cuadrada; tela basta para el común; llautu negro para los vasallos (Garcilaso I.22 y libro V; _leído_). Ropa diaria en pelo de llama de color natural (Museo Chileno de Arte Precolombino; _leído_). Mujeres con vestido largo, faja y manto, el pelo largo y suelto con una cinta como mucho (Garcilaso VIII; _leído_; Encyclopedia.com, _secundaria_)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Uncu de una pieza en lana parda, llautu negro; vestido, faja y manto                                                                                                                                                                                                                                                           | Qué tonos naturales se usan                                                                                                                                                                       |
| **Guerrero Inca**     | Un escuadrón ante la litera de Atahualpa con «librea de colores a manera de escaques»; cascos de madera hasta los ojos con mucho algodón (Xerez; _leído_). Casco de caña y fibra de camélido con dibujo escalonado marrón y crema y dos bandas laterales con flecos, Pachacámac, «Inka 1450–1550» (Ethnologisches Museum Berlin, V A 42023, <https://search.smb.museum/en/object/obj-38880>; _visto_). Morriones de caña muy tejida (Pedro Pizarro; _secundaria_). Soldado con casco de costillas, disco en la frente y plumas detrás (Guaman Poma, 1615, p. 153, <https://poma.kb.dk/permalink/2006/poma/153/en/text/>; _visto_). Ojotas: suela de cuero más corta que el pie y cordón trenzado de fibra de camélido (Brooklyn Museum, 47.16.3a-b, Inca, 1400–1532, 17,8 × 8,3 cm, <https://www.brooklynmuseum.org/objects/60141>; _visto_). Uncus de damero negro y blanco con pecho rojo (Museo Chileno; _leído_) | Damero con pechera roja y casco de caña y lana con su greca, bandas con flecos, disco y tres plumas                                                                                                                                                                                                                            | Que lo lleven todos: Xerez da el damero a un solo escuadrón y la pieza de Berlín es de la costa. Juntar en un casco la pieza y el dibujo. El rojo del borde y de una pluma, y el dorado del disco |
| **Honderos incas**    | Rodelas de tablillas angostas y jubones colchados de algodón (Xerez; _leído_)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Jubón colchado y rodela                                                                                                                                                                                                                                                                                                        | Las costuras y la falda del uncu                                                                                                                                                                  |
| **Chancas**           | «Andan vestidos con mantas y camisetas de lana»; «cabellos largos entrançados menudamente, puestos vnos cordones de lana que les viene a caer por debaxo de la barba» (Cieza, I, cap. XC, citado en <https://books.openedition.org/ifea/11639>; _leído_). «Liaban la cabeza con unas cuerdas de la lana» (Cobo, XII, 24, en la misma obra; _leído_)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Camiseta y manta de lana, cordones liados a la cabeza que cuelgan bajo la barba, trenzas finas                                                                                                                                                                                                                                 | Que la ropa vista hacia 1548 valga para la guerra, un siglo antes. Los tonos de la lana, el rojo y el ocre de los cordones y la ropa de las mujeres                                               |
| **Tropa de Huáscar**  | Nada distingue a los dos ejércitos                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Manto azul sobre la misma ropa; lo llevan también los de Inca Urco                                                                                                                                                                                                                                                             | El manto y su color                                                                                                                                                                               |
| **Nobles incas**      | Llautu de colores de cuatro o cinco vueltas; borla colorada de sien a sien, solo del Inca; borla pequeña amarilla y colorada en la sien derecha para los de sangre real; orejeras; cumbi fino (Garcilaso I.22–23, IV y V; _leído_). Huáscar: «manta de azul claro», camiseta azul arriba, «en medio tres tocapus», verde abajo y «quatro ataderos a los pies» (Guaman Poma, 1615, p. 116, <https://poma.kb.dk/permalink/2006/poma/116/es/text/>; _leído_)                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Uncu claro con banda de tocapus, llautu, orejeras y manto del color de cada personaje. Borla roja: Viracocha Inca y Huáscar. Borla menor: Cusi Yupanqui, Túpac Yupanqui, Inca Urco, Apu Mayta y Vicaquirao. Los generales de Atahualpa, sin borla. Huáscar viste lo que le da Guaman Poma, sin el casco, la porra ni el escudo | El dibujo de los tocapus, los colores de los mantos y a quién le toca la borla menor. De Huáscar: el rostro, el peinado, las sandalias y el rojo de los ataderos                                  |
| **Gente común chimú** | Algodón; los hombres con camiseta y paños en la cabeza, las mujeres con ropa larga y ancha «a manera de capuz» (Oviedo y Zárate, a través de Gayoso; _secundaria_). Camisa ancha y corta sobre taparrabo, y turbante (Museo Chileno; _leído_). Turbante conservado: tira de algodón de 4,57 m por 16,5 cm, con puntas tejidas en rombos y flecos rojos (Metropolitan Museum, 1979.206.596, s. XII–XV, <https://www.metmuseum.org/art/collection/search/312791>; _visto_)                                                                                                                                                                                                                                                                                                                                                                                                                                             | Camisa corta, taparrabo con paño delante y un paño atado a la cabeza; túnica larga y suelta                                                                                                                                                                                                                                    | Las crónicas son posteriores a la conquista inca. Los tonos. Que el paño se ate en la nuca                                                                                                        |
| **Guerreros chimúes** | Sin fuente para su ropa. Vaso de plata de un guerrero: tocado con media luna orlada de cuentas, orejeras, porra y escudo cuadrado pequeño (Metropolitan Museum, 1978.412.162, s. XIV–XV, <https://www.metmuseum.org/art/collection/search/310611>; _visto_). Hombre de pie en madera: tocado cónico de copa plana y orejeras redondas grandes (Metropolitan Museum, 312952, 1300–1470, <https://www.metmuseum.org/art/collection/search/312952>; _visto_). Cargador de litera en madera con gorro trapezoidal, Huaca Takaynamo, Chan Chan (<https://www.thehistoryblog.com/archives/64464>; _secundaria_)                                                                                                                                                                                                                                                                                                            | La ropa del común con una banda de color: azul la tropa; azul y roja, con orejeras, el Guerrero Chimú. Gorro alto de copa plana, también en los cargadores de litera; escudo cuadrado y, el Guerrero Chimú, la media luna en pie sobre la frente                                                                               | La banda y sus colores. Que la tropa lleve ese gorro, que sea de tela, y el dibujo y los colores de su tejido. El metal dorado de la media luna. Las cañas y el borde del escudo                  |
| **Minchancaman**      | Trajes ceremoniales con camisa, taparrabo y turbante a juego, rojo dominante, paños colgando por detrás y media luna de plumas (Museo Chileno; _leído_)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Ese conjunto, con su manto ocre                                                                                                                                                                                                                                                                                                | El traje conservado es de un dignatario sin nombre. El manto y las aves del dibujo                                                                                                                |

## 3. Colonial (Virreinato, 1532–1821)

- **Tropas españolas (s. XVIII, Borbones)**: uniformes **azul con divisa encarnada** (chupa y casaca),
  botón de plata; **dragones** (caballería) y **fusileros**; armamento de **fusil**, **arcabuz**,
  sable, lanza y pistolas. Milicias de **naturales (indios), pardos y morenos** con uniformes
  distintivos (blanco, etc.). — Sanz García, _Virreinato de Perú: organización militar y uniformidades
  específicas_ (INISEG); _Miniaturas Militares_ (A. Cànovas).
- **Soldado de cuera** (fronteras): **cuera** (abrigo de pieles sin mangas, hasta 7 capas) como
  protección anti-flecha; chaqueta azul, divisa roja, gorra; armado con **fusil corto, pistolas, arco
  y flechas, espada, lanza y escudo de piel**. — Wikipedia, _Soldado de cuera_ (fuente secundaria).

> **Siglo XVI (1532–1572).** El repositorio no documenta una uniformidad de regimiento para la
> conquista. La representación del soldado de este período usa **morrión, jubón/coleto, calzas, botas
> altas, espada y arcabuz de mecha**, en tonos de lana y cuero, con faja roja. Es una **reconstrucción
> plausible**, no un uniforme documentado. La casaca/chupa azul con divisa roja de la tabla siguiente
> corresponde al siglo XVIII (Borbones) y se reserva para los realistas tardíos (1780–1826).

## 4. República / Guerra del Pacífico (s. XIX)

- **Perú (1879)**: infantería con **guerrera/dormán azul** con vivos, botones con escudo peruano;
  armamento mixto: unos 2000 **Comblain II** belgas, unos 5000 **Chassepot** modificados (el
  «Castañón» o «El Peruano»), **Peabody(-Martini)** viejos en algunas unidades y **Remington**; **kepí**.
  Caballería con **carabina, lanza y sable**; artillería mixta: pocos **Krupp** junto a piezas **White**,
  **Grieve** y de bronce, y 4 ametralladoras **Gatling**. — _La Guerra del Pacífico 1879–1884_ (gdp1879),
  informe de uniformología (Patricio Greve); _Militaria_ — uniforme del Batallón «1.° de Ayacucho»;
  armamento: Sater, _Andean Tragedy_ (2007), cap. 2, y su blog «Peruvian military» (2009).
- **Perú, la línea (1879–81)**: **chaqueta y pantalón de algodón blanco**, según el teniente inglés Carey-Brenton
  (observador en la defensa de Lima, diciembre de 1880–enero de 1881) y el corresponsal chileno de _La Patria_, que
  la vio vestida en general de blanco. Las dos citas se conocen por recopilaciones de uniformes; **los originales no se
  han leído**. Hubo mezcla de ropas, y un foro discute si el Zepita fue a Tarapacá de azul o de blanco. Vivos
  **celestes** de infantería.
- **Perú, la Reserva de Lima (1880–81)**: decreto del **12 de julio de 1880** (_leído_ en transcripción, gdp1879). Tropa de
  infantería: **blusa de algodón azul oscuro** con cinturón de cuero, **pantalón gris azul**, gorra de la misma tela
  que la blusa con el **número en paño blanco**. No menciona vivos ni calzado de la tropa. La artillería de la
  Reserva iba de gris azulado entera; no sale en el juego.
- **Perú, Guarnición de Marina (1881)**: azul oscuro con vivos rojos. — _Revista de Marina_ n.º 3, 2020 (_leído_).
- **Perú, Ejército del Centro (1881–83)**: uniformes de **tocuyo** para uno de los primeros cuerpos y **cinta roja** en el
  sombrero como distintivo (grau.pe, _leído_). Del color del tocuyo hay dos versiones, **gris con vivos rojos** o
  **azul**, las dos en recopilaciones sin leer el original.
- **Chile (1878–79)**: de parada: **morrión bajo azul negro** y **levita azul negra** con vivos
  lacres, **pantalón garance**, **medias botas**; de diario: **kepí azul negro**; **fusil belga
  Comblain II (1873)** y **Gras**, **bayoneta sable**; artillería **Krupp**. — Decreto de uniforme chileno 1878 (gdp1879);
  _Uniformes de la Guerra del Pacífico II_.

### Los cuatro oficiales con modelo propio

Separa lo que dan las fuentes de lo que pone el juego. Los cuatro van con la cabeza descubierta para que se les
reconozca el rostro, y llevan en la mano el sable que el juego da a todo jefe de campo: las dos cosas son del juego.

| Figura                                                | Fuente                                                                                                                                                                                  | En el juego                                                      | Lo que es del juego                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Cáceres** (`m_tarapaca`, `m_miraflores`, `m_brena`) | Óleo de Nicolás Palas (1894) y fotografía de uniforme: levita oscura de dos filas de botones, cuello y puños rojos, bigote unido a las patillas                                         | Esa levita, pantalón rojo y botas altas                          | Las hombreras planas, el cinturón, las botas altas y el rojo del pantalón como traje de campaña. El mismo traje en las tres misiones |
| **Bolognesi** (`m_tarapaca`, `m9_guerra_pacifico`)    | Prenda de su casa museo (Wikimedia Commons, «Ropa de Bolognesi.JPG»): azul oscuro, nueve botones dorados, puños rojos en punta                                                          | Esa levita, pantalón rojo y botas altas                          | Las hombreras planas, el cinturón, las botas altas y que la llevara en campaña                                                       |
| **San Martín** (`m_lima_1821`)                        | Basil Hall, _Extracts from a Journal_, junio de 1821 (<https://archive.org/stream/extractsfromjour00hall/extractsfromjour00hall_djvu.txt>; _leído_), para el rostro; óleo de hacia 1828 | Casaca azul bordada en oro, charreteras, pantalón blanco y botas | El faldón largo, la faja celeste y blanca y el dibujo del bordado                                                                    |
| **Melgar** (`m_junta_cusco`)                          | Su retrato conocido: levita oscura, chaleco blanco y pañuelo al cuello                                                                                                                  | Ese traje civil                                                  | Todo lo que queda por debajo del pecho, el cinturón de cuero y las ondas del pelo, que el retrato muestra liso                       |

## 5. Perú contemporáneo (s. XX–XXI)

- **Uniforme de campaña moderno** (pixelado/verde), **casco**, **fusil de asalto** y equipo ligero.
  Referencia general de uniformidad militar contemporánea; **sin detalle de fuente específica en los
  dossieres** (marcar como aproximación).

## 5bis. Figuras religiosas (unidades de conversión)

- **Amauta (Inca, Horizonte Tardío)**: sabio/maestro del Tahuantinsuyo (lengua, quipus, ritual). Sin
  atuendo militar: **uncu/túnica** y **sin armas**. — Garcilaso de la Vega, _Comentarios reales_ (1609);
  Cieza de León, _Crónica del Perú_.
- **Misionero (Virreinato en adelante)**: religiosos de las órdenes (dominicos, franciscanos, jesuitas)
  en las **doctrinas** y **reducciones** de indios. **Hábito talar** (túnica larga), **cruz/rosario**,
  **sin armas**. — Wikipedia, _Reducciones_ / _Extirpación de idolatrías_; Duviols, _La destrucción de
  las religiones andinas_.

---

## 6. Tabla spec de atuendo por era/civ (para el código)

| Era                                                     | Prenda                        | Tocado                                          | Arma principal                            | Protección                                                | Escudo |
| ------------------------------------------------------- | ----------------------------- | ----------------------------------------------- | ----------------------------------------- | --------------------------------------------------------- | ------ |
| Formativo (Caral/Chavín)                                | taparrabos + manta simple     | cinta de tela                                   | porra/macana de piedra                    | —                                                         | —      |
| Estados Regionales (Moche/Nazca/Recuay/Tiahuanaco/Wari) | uncu/túnica con tocapu        | casco cónico (metal) o diadema + orejeras       | porra + lanza/honda                       | túnica acolchada, backflap (Moche), disco pectoral (Wari) | rodela |
| Tahuantinsuyo (Inca/Chanca/Chimú/Chincha)               | uncu ajedrezado + canesú rojo | llawt'u + maskapaycha (élite), diadema+orejeras | porra + honda (sierra); arco (aux. selva) | casco acolchado                                           | rodela |

- **Killke y ayllus del valle (Intermedio Tardío, presentación)**: uncu simple, manta corta y **rodela**;
  sin maskapaycha ni metal imperial. Los honderos y porras son la abstracción de juego del señorío
  (`docs/design/tambotoco-model-mission.md`); no hay una prenda Killke documentada pieza por pieza.

| Virreinato (Realistas) | s. XVI: jubón/calzas/botas (reconstrucción plausible); s. XVIII: casaca/chupa azul, divisa roja | morrión (1535–1572) / tricornio (1780; el bicornio lo sustituye a finales de los años 1790) / bicornio (1810–1826) | fusil/arcabuz + sable/lanza | cuera (frontera) | — |
| Guerra del Pacífico, tropa peruana en sus misiones | línea: algodón blanco, vivos celestes; Reserva: blusa azul oscuro y pantalón gris azul; Ejército del Centro: tocuyo gris, vivos rojos | kepí oscuro; con banda blanca (Reserva) o roja (Centro); guerrilleros, sombrero con cinta roja | fusil; rejón los guerrilleros | — | — |
| República (Patriotas/Guerra del Pacífico) | guerrera/dormán azul, pantalón | kepí (chacó en gala) | Perú: Comblain II, Castañón (Chassepot modificado), Peabody(-Martini), Remington; Chile: Comblain II, Gras | — | — |
| Contemporáneo (Perú) | uniforme de campaña | casco | fusil de asalto | chaleco | — |

> **Abstracción de juego (Chavín/Paracas).** No hay prendas concretas documentadas para estas culturas (§2).
> El código usa la túnica compartida, el wrap/skirt, una cinta y una manta simple como base de presentación;
> Paracas reutiliza esa abstracción en Horizonte Temprano e Intermedio Temprano (no se postula un atuendo
> distinto para este último). La honda de la variante a distancia es un arma andina general
> (Métraux, _Weapons_), no una atribución específica a Chavín o Paracas.

> **Implementación riggeada (m7–m8).** Los soldados, fusileros y misioneros de Realistas/Patriotas/República/Chile usan el rig humanoide compartido con casaca, tocado y el arma de la tabla de era: el infante de línea (`soldier`) lleva una hoja de presentación (espada/sable) y el rol a distancia lleva el fusil de su cultura. Esa hoja abstrae tres datos distintos: la «espada» del soldado de 1535–1572 (§3), el «sable» de la línea realista/patriota (§6) y la «bayoneta sable» del decreto chileno de 1878 (§4); Perú y los demás ejércitos no documentan un sable de línea en esta spec, así que para ellos es una abstracción de presentación, no una prenda documentada. La vaina de la spec realista ya existía. El jinete montado lleva las riendas: la hoja se retira del cuerpo compartido al sentarlo. La caballería montada usa el rig montado (caballo Quaternius CC0 con el cuerpo de infantería como jinete, en el uniforme de su bando) con la paleta y el tocado de la tabla, salvo la caballería contemporánea de la República, que usa la variante tanque de `siege_rig.glb`; la variante `mounted_rebelde` de m7 representa caballería rebelde tardocolonial y **no** un atuendo tahuantinsuyo. El pelaje (bay, castaño, bay oscuro) y el aparejo (silla, manta, brida y estribos) son abstracciones de presentación, no una raza ni un regimiento concreto. La infantería rebelde de m7 (`rebelde_*`) usa una abstracción de vestimenta civil en tonos tierra: su línea lleva una lanza de presentación (no documentada; el dossier de 1780 solo registra que las armas de fuego rebeldes eran pocas y capturadas) y el rol a distancia, el fusil de la era (1780). Evidencia del pase: `docs/media/post-colonial-melee-before.webp` / `docs/media/post-colonial-melee-after.webp`. El Inca de 1536 (Cusco) y 1572 (Vilcabamba) **no** usa `rebelde_*`: conserva el rig andino (`inca_*`) y las armas de la tabla; `rebelde_*` queda reservado a 1780. No hay una prenda concreta documentada para los rebeldes de 1780 (`docs/historia/campanas/tupac_amaru.md` solo identifica a los bandos), así que es una abstracción de presentación, no un uniforme documentado ni un atuendo tahuantinsuyo. La artillería, el mortero y el tanque usan `siege_rig.glb` (diseño abstracto, sin una pieza o uniforme concreto). El Amauta andino (unidad `commissar`) no es un comisario colonial y también queda fuera. La revisión completa de atuendos y procedencia sigue pendiente en #241c.

> **Flecheros de la selva (`m_vilcabamba`, 1572).** El arco de los auxiliares de la selva consta (Métraux; Murúa sitúa flecheros en
> Huayna Pucará). No se ha leído ninguna fuente sobre la ropa concreta de los «chunchos» de 1572. El juego les da una
> túnica larga sin faja y una corona de plumas, a partir de lo que dibuja Guaman Poma para la gente del Antisuyu; la forma y los
> colores son una abstracción.

> **Implementación riggeada (cobertura restante, #327).** Caral, Cupisnique, Nazca, Chincha, Collas/Lupaca y
> Huanca usan el rig andino compartido. Donde las prendas concretas no están documentadas (§2), se reutiliza
> la abstracción general (túnica/wrap, cinta, manta simple y, cuando la tabla de era lo permite, rodela y
> macana); no se postulan prendas específicas. El Amauta (`commissar`) usa la variante `amauta` sin armas de su
> cultura andina; en la práctica el tech lo limita al Horizonte Tardío inca (§5bis). Los trabajadores y exploradores post-1532 usan la paleta de su cultura sin tocado
> ni arma, y el trabajador conserva el bulto de carga; es una abstracción de indumentaria civil no documentada.
> En las misiones de la República, el trabajador lleva camisa sin teñir y pantalón o falda oscuros, también sin fuente directa.
> La tropa peruana de 1879–1883 viste por misión (`REPUBLIC_MISSION_DRESS`). **Licencias aprobadas**: el blanco para toda la
> línea de Tarapacá y toda la infantería de Arica; los vivos celestes sobre la ropa blanca; la banda blanca en lugar
> del número en la gorra de la Reserva; el gris, y no el azul, en la Breña; y la cinta roja en todos los guerrilleros. El
> sombrero de fieltro de estos es una abstracción. Los oficiales, los jinetes, la Guarnición de Marina y los artilleros
> del Morro conservan el azul común, y la partida libre también.
> La República contemporánea usa una abstracción de uniforme de campaña moderno (verde) para sus humanoides:
> soldados y tiradores llevan casco, chaleco y fusil de asalto; el misionero, el trabajador y el explorador
> usan la indumentaria base sin casco ni armas. La infantería de línea ataca con `Sword_Regular_A` y las
> unidades a distancia disparan con `Rifle_Shoot` (clip propio derivado del CC0 `Pistol_Shoot`, con
> retroceso); los honderos andinos conservan `OverhandThrow`. Los vehículos contemporáneos (`vehicle_motorcycle`, `vehicle_aa`,
> `vehicle_rockets`) usan `vehicle_rig.glb`: moto, pieza antiaérea y lanzacohetes son siluetas genéricas de la
> República contemporánea, sin un modelo histórico concreto, y solo aparecen en la era contemporánea.

> **Héroes de campaña.** Los comandantes con nombre usan el mismo rig y las prendas ya documentadas de su
> cultura; el género declarado de cada uno elige cuerpo, falda o wrap, y el acento de presentación tiñe
> túnica, falda/wrap y cinta sin postular una prenda nueva. La túnica usa un tono teñido (más saturado y de
> valor distinto al de la piel) y una trama de contraste, para que se lea como tela y no como torso desnudo; el
> manto es el valor claro y la cinta y los amarres del manto, el oscuro. El manto de héroe reutiliza la manta
> simple de la abstracción general. No es un atuendo histórico específico ni un retrato.

> **Implementación riggeada (m4–m6).** Wari añade el disco pectoral (pecho/espalda); Chanca, la pintura
> facial en guerreros; Chimú, orejeras de metal; e Inca, el canesú rojo. Tiahuanaco comparte la
> diadema/abstracción textil porque sus prendas concretas no están documentadas. La túnica/wrap, el escudo, la
> macana y la honda son la abstracción compartida. La tabla de era es una spec general: en este pase no se
> modelan el casco/orejeras tiahuanacotas, el casco acolchado, el arco tiahuanacota, las máscaras chimú ni el
> tumi; la diadema tiahuanacota se representa con la cinta compartida y el canesú inca como una banda roja
> (sin tocapu ni llawt'u). La pintura chanca se limita a guerreros. El mapeo por era permite que Chanca y Chimú
> usen el rig en `m5`/`m6` aunque su periodo de definición sea Intermedio Tardío; no se cambia su roster.

> **Unidades únicas (#237).** Las unidades únicas reutilizan la variante de atuendo ya documentada de su
> civilización; no añaden prendas ni equipo nuevos. El Guerrero Moche usa el casco, la porra y la túnica con
> backflap de la fila moche; el Guerrero Recuay, las orejeras y la rodela de la fila de Estados Regionales;
> el Guardián Wari, el disco pectoral; el Guerrero Chanca, la pintura facial; el Guerrero Chimú, las orejeras de
> metal; el Guerrero Inca, el uncu con canesú rojo de la fila inca. La ficha y las fuentes están en
> [`unidades-unicas.md`](./unidades-unicas.md).

### Textiles por civilización (implementación)

El código (`CIV_TEXTILE` en `src/model/ProceduralModel.ts`) usa una textura de **uncu** por civilización: un patrón
que **abstrae motivos atestiguados del arte/textilería** de esa cultura (tocapu y ajedrezado con canesú rojo inca,
geometría wari/nazca/paracas, greca moche, felino chavín, felino/plumas chimú), **no** una reconstrucción de una
prenda concreta. Donde la prenda específica **no está documentada** (§2), el patrón es una **abstracción** —la misma
convención que los emblemas de `arquitectura.md` §2—; no se inventan prendas ni se presentan como reconstrucción
histórica. Las civilizaciones sin tradición textil/iconográfica registrada usan el textil andino genérico (`textile`).
Referencias de dominio público solo para Inca/Wari/Nazca (`PROVENANCE.md`); el resto de slots son prompt-only.
Los motivos concretos corresponden a los textiles de las secciones 1 y 2.

---

## 7. Fuentes

- Museo Larco — _Club Heads_: https://www.museolarco.org/en/exhibition/permanent-exhibition/online-exhibition/ritual-warfare-and-music/club-heads/
- Museo Larco — _Mochica Warrior Clothing_: https://www.museolarco.org/en/exhibition/permanent-exhibition/online-exhibition/ritual-warfare-and-music/mochica-warrior-clothing/
- Museo Larco — Catálogo (guerrero Wari ML301403; orejera Moche ML100849; guerrero Moche Lee ML301403).
- The Met — _Ear flare frontal_ (Moche): https://www.metmuseum.org/art/collection/search/309425
- The Met — _Profile Warrior Ornament_ (Moche): https://www.metmuseum.org/art/collection/search/315148
- The Met — _Tunic_ (Inca): https://www.metmuseum.org/art/collection/search/751901
- Métraux, A. — _Weapons_, Handbook of South American Indians, BAE Bull. 143, vol. 5, pp. 229–263.
- LACMA — _The Andean Uncu_: https://www.lacma.org/andean-uncu
- Dumbarton Oaks — _All T'oqapu Tunic_: https://museum.doaks.org/objects-1/info/23071
- Museo de América — _Uncu inca_: https://www.cultura.gob.es/museodeamerica/en/coleccion/america-prehispanica/uncu-inca.html
- Wikipedia — _Llawt'u_ (tocado inca; fuente secundaria).
- Sanz García, J. — _Virreinato de Perú: organización militar y uniformidades específicas_ (INISEG).
- Cànovas, A. — _Miniaturas Militares_ (Virreinato del Perú): http://miniaturasmilitaresalfonscanovas.blogspot.com/2011/10/el-virreinato-del-peru-y-la-capitania.html
- Wikipedia — _Soldado de cuera_ (fuente secundaria).
- _Uniformes de la Guerra del Pacífico II_ (armamento: Comblain, Peabody-Martini, Krupp).
- Saona, J. — _La Guerra del Pacífico 1879–1884_ (gdp1879): uniforme chileno (decreto 1878), soldado peruano.
- Decreto del 12 de julio de 1880, uniforme del Ejército de Reserva (_leído_): https://gdp1879.blogspot.com/2015/08/uniforme-de-la-reserva.html
- _Uniformes en la Guerra del Pacífico_ I y II (citas de Carey-Brenton y de _La Patria_; solo en extracto): https://www.scribd.com/document/629190271/Uniformes-de-La-Guerra-Del-Pacifico
- _Revista de Marina_ n.º 3 (2020), uniforme del batallón Guarnición de Marina (_leído_): https://www.revistademarina.pe/
- Cuya-Vera, R. — _La campaña de La Breña_ (_leído_): https://www.grau.pe/campana-terrestre/la-campana-de-la-brena/
- Garcilaso de la Vega, I. (1609) — _Comentarios reales de los incas_; Cieza de León, P. — _Crónica del Perú_ (amauta).
- Wikipedia — _Reducciones_, _Extirpación de idolatrías_ (fuente secundaria); Duviols, P. — _La destrucción de las religiones andinas_ (misioneros).
- Zona Arqueológica Caral — _Tesoros de Caral del mes de julio_ (pareja de Miraya): https://zonacaral.gob.pe/en/noticias/tesoros-de-caral-del-mes-de-julio/
- Infobae — _Pareja de Miraya_: https://www.infobae.com/peru/2026/10/29/juntos-por-la-eternidad-exhiben-la-pareja-de-miraya-esculturas-de-un-hombre-y-una-mujer-de-alto-estatus-de-la-cultura-caral/
- El Peruano — _El entierro de una dama_ (Áspero): https://elperuano.pe/noticia/269105-el-entierro-de-una-dama
- El Comercio — _Caral: ¿cuál fue el rol de la mujer…?_ (Dama de los Cuatro Tupus): https://elcomercio.pe/tecnologia/ciencias/caral-cual-fue-el-rol-de-la-mujer-en-la-formacion-de-la-primera-civilizacion-de-america-noticia/
- Rick, J. — _Context, construction, and ritual in the development of authority at Chavín de Huántar_ (en extracto): https://www.researchgate.net/publication/287773510_Context_construction_and_ritual_in_the_development_of_authority_at_Chavin_de_Huantar
- Fernández López — revista _Márgenes_ (indumentaria andina y moche): https://revistas.uv.cl/index.php/margenes/article/download/4519/4404/20255
- Scher, S. — _From Cloth to Clay_, Art Institute of Chicago (en extracto): https://www.artic.edu/digital-publications/36/perspectives-on-instability/18/from-cloth-to-clay-identities-and-impermanence-in-moche-ceramics
- The Met — gorro wari de cuatro puntas (en extracto): https://www.metmuseum.org/art/collection/search/316976
- Knobloch, P. — _Who Was Who in the Middle Horizon Andean Prehistory_: http://whowaswhowari.sdsu.edu/WWWAgents.html
- Wikipedia — _Chavín de Huántar_, _Moche culture_, _Wari culture_ (fuentes secundarias).
- Garcilaso de la Vega, I. (1609) — _Comentarios reales_, I.22–23, IV, V, VII y VIII (llautu, borlas, orejeras, telas y peinado).
- Xerez, F. de (1534) — _Verdadera relación de la conquista del Perú_: https://archive.org/details/verdaderarelaci00xere
- Museo Chileno de Arte Precolombino — _Identidad y poder del vestuario_ (vestuario inca), _Awakhuni_ y _Chimú: laberintos de un traje sagrado_.
- Gayoso, H. — _La vestimenta de los moche_ (cita a Oviedo y Zárate): https://arqueologiadelperu.com/la-vestimenta-de-los-moche/
- Encyclopedia.com — _America, South: History of Dress_ (fuente secundaria).
