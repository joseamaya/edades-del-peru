# Prompts de lámina para los héroes candidatos

Prompts listos para ChatGPT, uno por candidato de la sección 7 de
[`heroes-from-sheet.md`](heroes-from-sheet.md). Cada uno es la **parte fija** (formato de la lámina) más
dos líneas propias: **Personaje** y **Vestimenta**, redactadas a partir de
[`docs/historia/atuendos.md`](../historia/atuendos.md), del archivo de su campaña y de su ficha en
`src/model/defs/commanders.ts`. Antes de pasarle la lámina al pipeline, revisa los cuatro puntos del final.

Ya hechos: Túpac Amaru II (m7), Manco Inca (`m_cusco_1536`) y, en `m_tambotoco`, Ayar Manco, Mama Huaco,
Mama Ocllo, Mama Ipacura, Mama Raua, Ayar Cachi, Ayar Uchu y Ayar Auca: los ocho hermanos.

## Parte fija

Pégala siempre igual y añade debajo las dos líneas del personaje:

> Hoja de personaje para un videojuego, una sola imagen horizontal de 1536×1024 con cuatro paneles en fila
> sobre fondo gris claro liso: (1) cuerpo entero de frente, (2) cuerpo entero de perfil mostrando su lado
> derecho y mirando hacia la derecha de la imagen, (3) cuerpo entero de espaldas, (4) primer plano de la
> cabeza y los hombros de frente. Mismo personaje, misma ropa y misma escala en las tres vistas de cuerpo
> entero, pies sobre la misma línea, postura relajada con los brazos colgando ligeramente separados del cuerpo
> y las manos abiertas, sin objetos en las manos. Luz uniforme y suave, sin sombras proyectadas, vista
> ortográfica.

## Ayar Manco — `m_tambotoco` (hecho)

> Personaje: Ayar Manco, jefe de los ocho hermanos Ayar en el relato del origen del Cusco, hombre andino adulto
> de unos 35 años, complexión fuerte y ancha de hombros, rostro sereno y firme, pómulos marcados, cabello negro
> liso y suelto hasta los hombros.
>
> Vestimenta: uncu sencillo de lana de camélido, túnica sin mangas que llega justo por encima de las rodillas,
> con ajedrezado de cuadros medianos en ocre dorado y marrón oscuro, sin canesú y sin tocapu. En la cabeza, un
> llawt'u sencillo: una banda trenzada de lana marrón y ocre que rodea la frente, sin borla ni plumas. Sin
> orejeras, sin joyas de metal, sin collar. Piernas y brazos desnudos, sandalias andinas de cuero (usuta)
> atadas al tobillo. Sin manta, sin capa y sin casco.

Killke, no Inca imperial (`atuendos.md`): uncu simple, sin maskapaycha, tocapu ni orejeras de oro. El
ajedrezado, la banda y el pelo suelto siguen su ficha en `commanders.ts`. La vara de oro de la tradición la
añade el juego en la mano; la lámina va sin objetos.

## Los demás Ayar — `m_tambotoco`

Misma base Killke que Ayar Manco: uncu sencillo, banda tejida, sin metal. Color, patrón y peinado siguen la
ficha de cada uno en `commanders.ts`; las plumas de Ayar Uchu y Ayar Auca se dejaron fuera, como en Mama
Huaco. A la parte fija se le añadió «Estilo realista pintado, sin texto ni rótulos en la imagen».

### Ayar Cachi (hecho)

> Personaje: Ayar Cachi, el más fuerte de los hermanos Ayar en el relato del origen del Cusco, hombre andino
> adulto de unos 35 años, muy corpulento, de espalda y hombros muy anchos, brazos gruesos, rostro duro y
> ceñudo, mandíbula ancha, pómulos marcados, cabello negro liso y suelto hasta los hombros.
>
> Vestimenta: uncu sencillo de lana de camélido, túnica sin mangas que llega justo por encima de las rodillas,
> con franjas verticales anchas en ocre anaranjado y marrón oscuro, sin canesú y sin tocapu. En la cabeza, una
> banda tejida sencilla de lana marrón oscuro que rodea la frente, sin borla. Piernas y brazos desnudos,
> sandalias andinas de cuero (usuta) atadas al tobillo. Sin orejeras, sin joyas de metal, sin collar, sin
> plumas, sin manta, sin capa y sin casco.

### Ayar Uchu (hecho)

> Personaje: Ayar Uchu, uno de los hermanos Ayar en el relato del origen del Cusco, el que queda convertido en
> piedra en Huanacaure, hombre andino adulto de unos 30 años, complexión delgada y fibrosa, rostro alargado y
> grave, pómulos marcados, cabello negro liso y suelto hasta los hombros.
>
> Vestimenta: uncu sencillo de lana de camélido, túnica sin mangas que llega justo por encima de las rodillas,
> con ajedrezado de cuadros medianos en azul añil y crema, sin canesú y sin tocapu. En la cabeza, una banda
> tejida sencilla de lana azul oscuro que rodea la frente, sin borla. Piernas y brazos desnudos, sandalias
> andinas de cuero (usuta) atadas al tobillo. Sin orejeras, sin joyas de metal, sin collar, sin plumas, sin
> manta, sin capa y sin casco.

### Ayar Auca (hecho)

> Personaje: Ayar Auca, el menor de los hermanos Ayar en el relato del origen del Cusco, hombre andino joven
> de unos 25 años, complexión ágil y atlética, rostro despierto y resuelto, pómulos marcados, cabello negro
> liso recogido en un moño alto sobre la coronilla.
>
> Vestimenta: uncu sencillo de lana de camélido, túnica sin mangas que llega justo por encima de las rodillas,
> con bandas horizontales en zigzag en verde oscuro y verde claro, sin canesú y sin tocapu. En la cabeza, una
> banda tejida sencilla de lana verde oscuro que rodea la frente, sin borla. Piernas y brazos desnudos,
> sandalias andinas de cuero (usuta) atadas al tobillo. Sin orejeras, sin joyas de metal, sin collar, sin
> plumas, sin manta, sin capa y sin casco.

### Mama Ipacura (hecha)

> Personaje: Mama Ipacura, también llamada Mama Cura, una de las cuatro hermanas Ayar en el relato del origen
> del Cusco, mujer andina adulta de unos 40 años, complexión robusta, rostro redondo y tranquilo, pómulos
> marcados, cabello negro liso recogido en un moño bajo en la nuca.
>
> Vestimenta: anacu sencillo de lana de camélido, vestido envolvente sin mangas que llega hasta media
> pantorrilla, con ajedrezado de cuadros medianos en verde azulado (turquesa oscuro) y crema, ceñido a la
> cintura con una faja tejida (chumpi) en marrón y crema. Sobre los hombros, una lliclla corta de lana color
> crema con un borde verde azulado, pegada a los hombros y sin tapar los brazos, cerrada en el pecho con un
> tupu sencillo de cobre. En la cabeza, un paño de lana verde azulado enrollado ceñido alrededor de la cabeza
> como un turbante bajo, que deja ver la frente. Brazos desnudos, sandalias andinas de cuero (usuta) atadas al
> tobillo. Sin joyas de oro ni plata, sin orejeras, sin plumas, sin capa larga.

### Mama Raua (hecha)

> Personaje: Mama Raua, la más joven de las cuatro hermanas Ayar en el relato del origen del Cusco, mujer
> andina joven de unos 22 años, complexión delgada, rostro ovalado y atento, pómulos marcados, cabello negro
> liso, largo y suelto, que cae recto por la espalda hasta media espalda y deja libres los hombros por
> delante.
>
> Vestimenta: anacu sencillo de lana de camélido, vestido envolvente sin mangas que llega hasta media
> pantorrilla, con franjas verticales anchas en naranja quemado y ocre, ceñido a la cintura con una faja
> tejida (chumpi) en marrón y crema. Sobre los hombros, una lliclla corta de lana color crema con un borde
> naranja, pegada a los hombros y sin tapar los brazos, cerrada en el pecho con un tupu sencillo de cobre. En
> la cabeza, una banda tejida naranja oscuro que rodea la frente. Brazos desnudos, sandalias andinas de cuero
> (usuta) atadas al tobillo. Sin joyas de oro ni plata, sin orejeras, sin plumas, sin capa larga.

## Incas y generales andinos

Los nobles visten lo que documenta `atuendos.md` (sección 2ter): **uncu** claro de cumbi con una banda de **tocapus**,
**llautu** de cuatro o cinco vueltas, **orejeras de oro** y un manto del color de cada personaje. El ajedrezado y el
casco son de los guerreros. La borla roja de sien a sien es solo del Inca; la **borla menor**, amarilla y roja en la
sien derecha, la llevan los de sangre real, y los generales de Atahualpa van sin ella. Los cuatro son `abstraction`:
no hay retrato atestiguado; el rostro, el dibujo de los tocapus y el color, el largo y el nudo del manto son del juego.

### Cusi Yupanqui — `m5_yahuar_pampa` (c. 1438) (hecho)

> Personaje: Cusi Yupanqui, príncipe inca hacia 1438, poco antes de ser coronado como Pachacútec, hombre
> andino joven adulto de unos 25 años, complexión fuerte, rostro decidido, pómulos marcados, sin barba,
> cabello negro muy corto.
>
> Vestimenta: uncu de tela cumbi fina color crema claro, túnica recta de una sola pieza, sin mangas, hasta
> las rodillas, lisa y sin cinturón, con una sola banda horizontal ancha de tocapus (cuadrados con motivos
> geométricos en rojo, ocre, negro y crema) a la altura de la cintura. Sobre los hombros, un manto corto de
> lana rojo ladrillo que cae solo por la espalda hasta la cintura, anudado con un nudo sencillo en el pecho
> y sin tapar los brazos. En la cabeza, un llautu: cordón trenzado de lana de varios colores que da cuatro o
> cinco vueltas ceñidas alrededor de la cabeza como una vincha, y en la sien derecha una borla pequeña
> amarilla y roja. Orejeras de oro en forma de disco. Brazos desnudos, piernas desnudas bajo la túnica,
> sandalias andinas de cuero (usuta) atadas al tobillo. Sin casco, sin plumas, sin corona, sin flecos rojos
> sobre la frente, sin collar, sin capa larga.

### Túpac Yupanqui — `m6_chimu_inca` (c. 1460–1470) (hecho)

> Personaje: Túpac Yupanqui, hijo de Pachacútec y general inca hacia 1465, hombre andino joven de unos 20
> años, delgado y atlético, rostro alargado, mirada seria, pómulos marcados, sin barba, cabello negro muy
> corto.
>
> Vestimenta: uncu de tela cumbi fina color crema claro, túnica recta de una sola pieza, sin mangas, hasta
> las rodillas, lisa y sin cinturón, con dos bandas horizontales seguidas de tocapus (cuadrados con motivos
> geométricos en azul, rojo, amarillo, negro y crema) a la altura de la cintura. Sobre los hombros, un manto
> corto de lana azul que cae solo por la espalda hasta la cintura, anudado con un nudo sencillo en el pecho
> y sin tapar los brazos. En la cabeza, un llautu: cordón trenzado de lana de varios colores que da cuatro o
> cinco vueltas ceñidas alrededor de la cabeza como una vincha, y en la sien derecha una borla pequeña
> amarilla y roja, visible también en la vista de perfil. Orejeras de oro en forma de disco. Brazos
> desnudos, piernas desnudas bajo la túnica, sandalias andinas de cuero (usuta) atadas al tobillo. Sin
> casco, sin plumas, sin corona, sin flecos rojos sobre la frente, sin collar, sin capa larga.

La lámina dio una sola banda de tocapus entre listas oscuras, y así se quedó. Su vista de espaldas puso la borla en el
lado contrario: en el modelo va en la sien derecha.

### Quizquiz — `m6b_guerra_civil` (c. 1532) (hecho)

> Personaje: Quizquiz, general veterano del ejército de Atahualpa hacia 1532, hombre andino de unos 45 años,
> complexión robusta, rostro ancho, curtido y severo con arrugas en la frente, sin barba, cabello negro muy
> corto con algunas canas.
>
> Vestimenta: uncu de tela cumbi color crema claro, túnica recta de una sola pieza, sin mangas, hasta las
> rodillas, lisa y sin cinturón, con una sola banda horizontal ancha de tocapus (cuadrados con motivos
> geométricos en verde, ocre, negro y crema) a la altura de la cintura. Sobre los hombros, un manto corto de
> lana verde oscuro que cae solo por la espalda hasta la cintura, anudado con un nudo sencillo en el pecho y
> sin tapar los brazos. En la cabeza, un llautu: cordón trenzado de lana de varios colores que da cuatro o
> cinco vueltas ceñidas alrededor de la cabeza como una vincha, sin ninguna borla ni adorno. Orejeras de oro
> en forma de disco. Brazos desnudos, piernas desnudas bajo la túnica, sandalias andinas de cuero (usuta)
> atadas al tobillo. Sin casco, sin plumas, sin corona, sin borlas, sin flecos sobre la frente, sin collar,
> sin capa larga.

### Curi Paucar — `m_vilcabamba` (1572) (hecho)

> Personaje: Curi Paucar, capitán inca de Vilcabamba en 1572, hombre andino de unos 35 años, delgado y
> fibroso, rostro firme y enjuto, pómulos marcados, sin barba, cabello negro liso hasta la mandíbula.
>
> Vestimenta: uncu de lana, túnica recta de una sola pieza, sin mangas, hasta las rodillas, sin cinturón,
> gastada por la campaña, con un ajedrezado regular de cuadros grandes marrón oscuro y crema en todo el cuerpo
> y un canesú liso rojo desvaído en forma de V sobre el pecho y la espalda. En la cabeza, un llautu: cordón
> trenzado de lana de color ocre y rojo oscuro que da cuatro vueltas ceñidas alrededor de la cabeza como una
> vincha, sin ninguna borla ni adorno. Orejeras de oro pequeñas en forma de disco. Brazos desnudos, piernas
> desnudas bajo la túnica, sandalias andinas de cuero (usuta) atadas al tobillo. Sin manto, sin capa, sin
> casco, sin plumas, sin corona, sin borlas, sin collar, sin bolsa.

La lámina pintó el canesú de un rojo vivo: en el modelo va más apagado. La versión gastada es una abstracción
de presentación: las fuentes lo citan como capitán, no describen su ropa.

### Chalcuchímac — `m6b_guerra_civil` (hacia 1532) (hecho)

> Personaje: Chalcuchímac, general veterano del ejército de Atahualpa hacia 1532, hombre andino de unos 50
> años, alto, enjuto y nervudo, rostro largo y anguloso, mejillas hundidas, nariz aguileña, mirada astuta,
> arrugas marcadas junto a la boca, sin barba, cabello gris muy corto.
>
> Vestimenta: uncu de tela cumbi color crema claro, túnica recta de una sola pieza, sin mangas, hasta las
> rodillas, lisa y sin cinturón, con una sola banda horizontal ancha de tocapus (cuadrados con motivos
> geométricos en ocre dorado, marrón, negro y crema) a la altura de la cintura. Sobre los hombros, un
> manto corto de lana color ocre tostado que cae solo por la espalda hasta la cintura, anudado con un nudo
> sencillo en el pecho y sin tapar los brazos. En la cabeza, un llautu: cordón trenzado de lana de varios
> colores que da cuatro o cinco vueltas ceñidas alrededor de la cabeza como una vincha, sin ninguna borla
> ni adorno. Orejeras de oro en forma de disco. Brazos desnudos, piernas desnudas bajo la túnica,
> sandalias andinas de cuero (usuta) atadas al tobillo. Sin casco, sin plumas, sin corona, sin borlas, sin
> flecos sobre la frente, sin collar, sin capa larga.

La lámina pintó la banda como un cinturón de escalones: en el modelo son cuadrados de tocapu tejidos en la túnica
(`pattern.inlay.tocapus`). El color del manto y los tocapus son una abstracción de presentación.

### Túpac Amaru I — `m_vilcabamba` (1572) (hecho)

> Personaje: Túpac Amaru I, último Inca de Vilcabamba en 1572, hombre andino de unos 28 años, delgado,
> rostro ovalado y sereno, mirada grave, pómulos marcados, sin barba, cabello negro liso y corto por
> encima de las orejas.
>
> Vestimenta: uncu de terciopelo rojo carmesí oscuro, túnica recta de una sola pieza, sin mangas, hasta
> las rodillas, lisa, sin dibujos y sin cinturón. Sobre los hombros, un manto corto del mismo terciopelo
> carmesí, un tono más oscuro que la túnica, que cae solo por la espalda hasta la cintura, anudado con un
> nudo sencillo en el pecho y sin tapar los brazos. En la cabeza, un llautu: cordón trenzado de lana de
> varios colores que da cuatro o cinco vueltas ceñidas alrededor de la cabeza como una vincha, y colgando
> de él una mascapaicha: un fleco corto y recto de lana roja que cubre la frente de sien a sien y termina
> por encima de las cejas, sin tapar los ojos. Orejeras de oro en forma de disco. Brazos desnudos, piernas
> desnudas bajo la túnica, zapatos andinos bajos de lana tejida con listas de varios colores. Sin casco,
> sin plumas, sin corona de metal, sin collar, sin bordados de oro, sin capa larga.

El traje sigue a Baltasar de Ocampo (1610; en Markham, _History of the Incas_, Hakluyt Society, 1907, p. 224): manto y
camiseta de terciopelo carmesí, zapatos de lana de la tierra de varios colores y la mascapaicha con su fleco sobre la
frente. Ocampo lo describe entrando preso al Cusco; que lo llevara en Vilcabamba es una suposición del juego. La lámina
dio el pelo hasta la mandíbula, que se queda, y una suela de esparto en los zapatos, que se quita.

### Huáscar — `m6b_guerra_civil` (1532) (hecho)

> Personaje: Huáscar, Inca del Cusco en 1532, hombre andino de unos 25 años, alto, delgado y de piernas
> largas, piel morena, rostro largo y poco agraciado, mandíbula estrecha, nariz larga, ceño duro y mirada
> desconfiada, sin barba, cabello negro liso y muy corto. Vestimenta: uncu de tela cumbi, túnica recta de
> una sola pieza, sin mangas, hasta las rodillas y sin cinturón: la mitad de arriba lisa de color azul
> intenso, en la cintura tres filas horizontales seguidas de tocapus (cuadrados pequeños iguales con motivos
> geométricos en rojo, amarillo, negro y crema) tejidas en la misma túnica, y la parte de abajo lisa de
> color verde. Sobre los hombros, un manto corto de lana fina azul claro liso que cae solo por la espalda
> hasta la cintura, anudado con un nudo sencillo en el pecho y sin tapar los brazos. En la cabeza, un
> llautu: cordón trenzado de lana de varios colores que da cuatro o cinco vueltas ceñidas alrededor de la
> cabeza como una vincha, y colgando de él una mascapaicha: un fleco corto y recto de lana roja que cubre la
> frente de sien a sien y termina por encima de las cejas, sin tapar los ojos. Orejeras de oro grandes en
> forma de disco. Brazos desnudos, piernas desnudas bajo la túnica, con cuatro ataderos: una cinta estrecha
> de lana roja con fleco corto debajo de cada rodilla y otra igual en cada tobillo. Sandalias andinas de
> cuero (usuta). Sin casco, sin plumas, sin corona de metal, sin collar, sin cinturón, sin capa larga, sin
> armas.

## Siglo XVI y Junta del Cusco

### Pizarro — `m_lima` (1536)

> Personaje: Francisco Pizarro en 1536, conquistador español de unos 58 años, delgado y enjuto, rostro
> alargado, barba y cabello canosos.
>
> Vestimenta: jubón de cuero y lana en tonos pardos con faja roja en la cintura, calzas oscuras y botas altas
> de cuero hasta la rodilla. Sin morrión ni sombrero (cabeza descubierta). Espada envainada al cinto. Sin
> capa.

`atuendos.md` §3: para el siglo XVI la ropa es una **reconstrucción plausible** (morrión, jubón/coleto,
calzas, botas, faja roja), no un uniforme documentado. Pizarro figura como `documented` y hay retratos
posteriores, pero el rostro sigue siendo una representación. **Pendiente**: en `m_lima` es **caballería**, y
el pipeline aún no sienta un héroe en el caballo. El modelo necesitará antes soporte de jinete (o que deje de
ir montado). El morrión se deja fuera porque los cascos con ala o cresta necesitan un constructor nuevo.

### Pumacahua — `m_junta_cusco` (1814)

> Personaje: Mateo García Pumacahua en 1814, cacique de Chinchero y jefe militar de la Junta del Cusco, hombre
> andino anciano de unos 74 años, complexión recia, rostro surcado de arrugas, cabello canoso corto.
>
> Vestimenta: casaca militar azul oscuro de principios del siglo XIX, larga hasta medio muslo, con cuello alto
> y vueltas rojas en los puños, charreteras doradas y botones dorados; chaleco claro, pantalón blanco ajustado
> y botas altas negras. Faja roja en la cintura. Cabeza descubierta (sin bicornio). Sin capa.

Es `documented`: conviene que el rostro siga su retrato conocido. La casaca evoca su grado de brigadier
(abstracción de presentación: no se ha comprobado su uniforme concreto en 1814). **Pendiente**: en la misión
es **caballería**, como Pizarro.

### Melgar — `m_junta_cusco` (1814–1815) (hecho)

> Personaje: Mariano Melgar en 1815, poeta arequipeño y auditor de guerra de la Junta del Cusco, hombre
> joven de 24 años, delgado, piel clara, rostro ovalado y fino, frente cubierta en parte por el cabello,
> ojos oscuros grandes, cejas finas y arqueadas, nariz recta, boca pequeña, expresión pensativa y serena,
> completamente afeitado, sin barba ni bigote, cabello negro liso y corto peinado hacia delante en
> mechones. Vestimenta civil de principios del siglo XIX: levita de paño azul muy oscuro, abierta en el
> pecho en una V y abrochada en la cintura con botones oscuros, con cuello vuelto y solapas anchas, mangas
> largas y faldón recto hasta medio muslo; debajo, chaleco blanco liso; cuello de camisa blanco alto y
> pañuelo blanco anudado al cuello; pantalón ajustado de color crema; botas negras de caña media hasta
> debajo de la rodilla; cinturón de cuero marrón sencillo sobre la levita. Cabeza descubierta. Sin
> sombrero, sin capa, sin banda, sin charreteras, sin insignias, sin medallas, sin guantes, sin
> cartuchera, sin sable, sin armas.

Es `documented`: el rostro y el pelo siguen su retrato conocido. Todo lo que queda por debajo del pecho, y el cinturón,
es del juego. La lámina salió con el chaleco crema y un cinturón de tela; el modelo los corrige (`bake.recolor` y
`bake.keep_out`).

## Independencia

### San Martín — `m_lima_1821` (1821) (hecho)

> Personaje: José de San Martín en 1821, general y Protector del Perú, hombre de 43 años, alto, erguido y
> bien proporcionado, porte muy militar, tez morena aceitunada, nariz grande y aguileña, ojos negros
> grandes y penetrantes, cejas negras gruesas, cabello negro espeso corto y algo ondulado peinado hacia
> delante, patillas negras muy pobladas que bajan de las orejas por la mandíbula, con el bigote y el
> mentón afeitados. Vestimenta: casaca militar de general de principios del siglo XIX de paño azul muy
> oscuro, cerrada por delante, con cuello alto azul bordado en dorado, pechera con bordado dorado de hojas
> a ambos lados de una fila central de botones dorados, puños azules con bordado dorado y charreteras
> doradas pequeñas pegadas a los hombros, con una faja estrecha de seda celeste y blanca ceñida a la
> cintura y el faldón recto hasta medio muslo; pañuelo negro asomando apenas en el cuello; pantalón blanco
> ajustado; botas altas negras de montar hasta debajo de la rodilla. Cabeza descubierta. Sin bicornio, sin
> sombrero, sin capa, sin banda cruzada en el pecho, sin medallas, sin guantes, sin sable ni vaina, sin
> armas.

Es `documented`. El rostro sigue el retrato al óleo de hacia 1828 y lo que escribe Basil Hall, que lo vio en junio de 1821
(_Extracts from a Journal_, <https://archive.org/stream/extractsfromjour00hall/extractsfromjour00hall_djvu.txt>). El
faldón largo y la faja celeste y blanca son del juego.

## La República

### Bolognesi — `m_tarapaca` y `m9_guerra_pacifico` (1879–1880) (hecho)

> Personaje: Francisco Bolognesi en 1880, coronel del ejército peruano y defensor de Arica, hombre de 63
> años, complexión media y recia, porte erguido y digno, piel clara curtida, frente ancha y despejada,
> cabello canoso corto peinado hacia un lado, cejas pobladas, ojos hundidos de mirada serena, nariz recta,
> bigote blanco grueso con las puntas hacia los lados y perilla blanca corta en el mentón, mejillas
> afeitadas. Vestimenta de campaña: levita militar de paño azul muy oscuro, casi negro, cerrada, con una
> sola fila vertical de nueve botones dorados en el centro, cuello alto rojo con un galón dorado, puños
> rojos terminados en punta con galón dorado y hombreras planas doradas sin flecos, ceñida a la cintura
> con un cinturón de cuero negro de hebilla dorada y con el faldón recto hasta medio muslo; pantalón rojo
> recto y ajustado; botas altas negras hasta debajo de la rodilla. Cabeza descubierta. Sin quepí, sin
> sombrero, sin capa, sin banda cruzada, sin charreteras de flecos, sin medallas, sin guantes, sin sable
> ni vaina, sin armas.

Es `documented`. La levita azul oscuro de nueve botones dorados y los puños rojos en punta son los de la prenda de su casa
museo (Commons, «Ropa de Bolognesi.JPG»). Las hombreras planas, las botas altas y la cabeza descubierta son del juego.

### Cáceres — `m_tarapaca`, `m_miraflores` y `m_brena` (1879–1883) (hecho)

> Personaje: Andrés Avelino Cáceres hacia 1880, coronel del ejército peruano, hombre ayacuchano de unos 45
> años, delgado, erguido y fibroso, piel trigueña, rostro alargado y enjuto, pómulos marcados, frente alta
> con entradas, cabello castaño oscuro corto y ondulado, cejas rectas, mirada severa, bigote unido a unas
> patillas largas y muy pobladas que bajan por las mejillas a ambos lados, con el mentón afeitado.
> Vestimenta de campaña, usada y con algo de polvo: levita militar de paño azul muy oscuro, cerrada, con
> dos filas verticales de botones dorados, cuello alto rojo con un galón dorado, puños rojos con galón
> dorado y hombreras planas doradas sin flecos, ceñida a la cintura con un cinturón de cuero negro de
> hebilla dorada y con el faldón recto hasta medio muslo; pantalón de paño rojo oscuro, recto y ajustado;
> botas altas negras de montar hasta debajo de la rodilla. Cabeza descubierta. Sin quepí, sin sombrero,
> sin capa, sin poncho, sin banda cruzada, sin charreteras de flecos, sin medallas, sin guantes, sin sable
> ni vaina, sin armas.

Es `documented`. El rostro y la levita siguen el óleo de Nicolás Palas (1894) y su fotografía de uniforme. Las hombreras
planas, las botas altas y la cabeza descubierta son del juego.

## Heroínas

Usan la base femenina (`art-src/heroes/hero_base_f.glb`; ver la sección 6 de la guía).

### Mama Huaco — `m_tambotoco` (hecha)

> Personaje: Mama Huaco, una de las cuatro hermanas Ayar en el relato del origen del Cusco, la guerrera del
> grupo, mujer andina adulta de unos 30 años, complexión fuerte y atlética, rostro firme y decidido, pómulos
> marcados, cabello negro liso recogido en un moño alto sobre la coronilla.
>
> Vestimenta: anacu sencillo de lana de camélido, vestido envolvente sin mangas que llega hasta media
> pantorrilla, con franjas verticales anchas en rojo oscuro y rojo ladrillo, ceñido a la cintura con una faja
> tejida (chumpi) en marrón y crema. Sobre los hombros, una lliclla corta de lana color crema con un borde
> rojo, pegada a los hombros y sin tapar los brazos, cerrada en el pecho con un tupu sencillo de cobre. En la
> cabeza, una banda tejida roja oscura que rodea la frente. Brazos desnudos, sandalias andinas de cuero
> (usuta) atadas al tobillo. Sin joyas de oro ni plata, sin orejeras, sin plumas, sin capa larga.

### Mama Ocllo — `m_tambotoco` (hecha)

> Personaje: Mama Ocllo, una de las cuatro hermanas Ayar en el relato del origen del Cusco, la que enseña a
> hilar y tejer, mujer andina adulta de unos 30 años, complexión media, rostro sereno y amable, pómulos
> marcados, cabello negro liso largo recogido en dos trenzas que caen por la espalda.
>
> Vestimenta: anacu sencillo de lana de camélido, vestido envolvente sin mangas que llega hasta media
> pantorrilla, con bandas horizontales en zigzag en morado y violeta oscuro, ceñido a la cintura con una faja
> tejida (chumpi) en crema y morado. Sobre los hombros, una lliclla corta de lana color crema con un borde
> morado, pegada a los hombros y sin tapar los brazos, cerrada en el pecho con un tupu sencillo de cobre. En
> la cabeza, una banda tejida morada oscura que rodea la frente. Brazos desnudos, sandalias andinas de cuero
> (usuta) atadas al tobillo. Sin joyas de oro ni plata, sin orejeras, sin plumas, sin capa larga.

Killke, no Inca imperial: sin oro, plata ni orejeras. `atuendos.md` no documenta el vestido de las mujeres
Killke pieza por pieza: anacu, lliclla, chumpi y tupu son una **reconstrucción de presentación**. Colores,
patrón y peinado siguen su ficha en `commanders.ts`. La honda y el palo de cavar los añade el juego en la
mano; las plumas del tocado de Huaco se dejaron fuera porque las piezas finas sueltas no se ajustan bien.

### Micaela Bastidas — `m7_tupac_amaru` (1780) (hecha)

> Personaje: Micaela Bastidas en 1780, esposa de Túpac Amaru II y organizadora de los víveres y la gente de la
> rebelión, mujer andina de unos 36 años, delgada y firme, rostro sereno y decidido, pómulos marcados, cabello
> negro largo peinado con raya al medio y recogido en una sola trenza que cae recta por el centro de la
> espalda.
>
> Vestimenta de una mujer del Cusco del siglo XVIII: falda larga y amplia de bayeta de lana color marrón muy
> oscuro, lisa, que cae recta hasta los tobillos y deja ver los zapatos; blusa de lienzo crema de manga larga
> hasta la muñeca, sin encajes; faja tejida con motivos geométricos ceñida a la cintura; y sobre los hombros
> una lliclla, manta pequeña de lana rojo púrpura con una franja tejida de colores cerca del borde, que cubre
> los hombros y la parte alta de la espalda hasta media espalda, cerrada en el pecho con un tupu de plata, sin
> tapar los antebrazos. Zapatos sencillos de cuero oscuro. Sin sombrero, sin montera, sin capa larga, sin
> delantal, sin collar, sin aretes, sin armas.

La vista de frente dejó dos mechones que parecían trenzas a los lados: el modelo lleva solo la trenza de la espalda, y
unos zapatos cerrados sin la costura del empeine.

Es `documented` en `commanders.ts`, pero no hay retrato contemporáneo: sus imágenes conocidas son
posteriores, así que el rostro es una representación. `atuendos.md` no documenta la ropa de las mujeres en
1780: falda, lliclla y tupu son una **abstracción plausible** del vestido andino tardocolonial, no un
atuendo atestiguado de ella.

## Antes de pasar la lámina al pipeline

1. Los cuatro paneles muestran a la misma persona con la misma ropa, y el perfil mira a la derecha.
2. Los pies están sobre la misma línea y se ve un hueco entre los brazos y el cuerpo.
3. No hay objetos en las manos, ni capa, ni sombrero de ala.
4. En los personajes `documented` (Pizarro, Pumacahua, Melgar y San Martín), el rostro se parece a su
   retrato conocido. Si no, regenera la lámina.

Guárdala en `review/hero_sheet/<id>/sheet.png`. El `id` es el de `commanders.ts` (`curi_paucar`, `pizarro`,
`pumacahua`, `melgar`, `san_martin`, `micaela_bastidas`).
