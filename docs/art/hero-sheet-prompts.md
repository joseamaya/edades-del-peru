# Prompts de lámina para los héroes candidatos

Prompts listos para ChatGPT, uno por candidato de la sección 7 de
[`heroes-from-sheet.md`](heroes-from-sheet.md). Cada uno es la **parte fija** (formato de la lámina) más
dos líneas propias: **Personaje** y **Vestimenta**, redactadas a partir de
[`docs/historia/atuendos.md`](../historia/atuendos.md), del archivo de su campaña y de su ficha en
`src/model/defs/commanders.ts`. Antes de pasarle la lámina al pipeline, revisa los cuatro puntos del final.

Ya hechos: Túpac Amaru II (m7), Manco Inca (`m_cusco_1536`) y, en `m_tambotoco`, Ayar Manco, Mama Huaco,
Mama Ocllo, Ayar Cachi, Ayar Uchu y Ayar Auca. Con lámina pendiente: Mama Ipacura y Mama Raua.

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

### Mama Ipacura (lámina pendiente)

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

### Mama Raua (lámina pendiente)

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

Todos visten la marca inca que documenta `atuendos.md`: **uncu** (túnica sin mangas hasta las rodillas)
ajedrezado con **canesú rojo en V** (asociado al mando militar), tela **cumbi**, franjas de **tocapu**, y
**orejeras de oro**. La **maskapaycha** (borla roja) es solo del Sapa Inca: ninguno de estos la lleva. Los
cuatro son `abstraction`: no hay retrato atestiguado, el rostro es una representación.

### Cusi Yupanqui — `m5_yahuar_pampa` (c. 1438)

> Personaje: Cusi Yupanqui, príncipe inca hacia 1438, poco antes de ser coronado como Pachacútec, hombre
> andino joven adulto de unos 25 años, complexión fuerte, rostro decidido, cabello negro corto.
>
> Vestimenta: uncu de tela cumbi hasta las rodillas con ajedrezado blanco y negro, canesú rojo en forma de V
> en el pecho y una franja ancha de tocapu (motivos geométricos de colores) en la cintura. En la cabeza, el
> llawt'u (banda trenzada de lana de colores que rodea la cabeza) sin borla. Orejeras de oro en forma de
> disco. Casco acolchado de algodón ajustado sobre el llawt'u. Sandalias andinas de cuero (usuta), piernas
> desnudas bajo la túnica. Sin capa ni manto.

### Túpac Yupanqui — `m6_chimu_inca` (c. 1460–1470)

> Personaje: Túpac Yupanqui, hijo de Pachacútec y general inca hacia 1465, hombre andino joven de unos 20
> años, delgado y atlético, mirada seria, cabello negro corto.
>
> Vestimenta: uncu de tela cumbi hasta las rodillas, cubierto entero de tocapu (cuadros con motivos
> geométricos de colores: rojo, amarillo, negro y blanco) en lugar de ajedrezado, con canesú rojo en V en el
> pecho. En la cabeza, el llawt'u de lana de colores sin borla. Orejeras de oro grandes en forma de disco.
> Sandalias andinas de cuero (usuta), piernas desnudas bajo la túnica. Sin capa ni manto.

El uncu de tocapu completo lo distingue de Cusi Yupanqui y de Manco. Está documentado como prenda de élite
(Dumbarton Oaks, _All T'oqapu Tunic_), pero no como prenda suya.

### Quizquiz — `m6b_guerra_civil` (c. 1532)

> Personaje: Quizquiz, general veterano del ejército de Atahualpa hacia 1532, hombre andino de unos 45 años,
> complexión robusta, rostro curtido y severo, cabello negro corto con algunas canas.
>
> Vestimenta: uncu de lana de camélido hasta las rodillas con ajedrezado negro y blanco y canesú rojo en V,
> franja de tocapu sencilla en la cintura. Casco acolchado de algodón de color rojo oscuro. Orejeras de oro en
> forma de disco. Sandalias andinas de cuero (usuta), piernas desnudas bajo la túnica. Sin capa ni manto.

### Curi Paucar — `m_vilcabamba` (1572)

> Personaje: Curi Paucar, capitán neoinca de Vilcabamba en 1572, hombre andino de unos 35 años, delgado y
> fibroso, rostro firme, cabello negro corto.
>
> Vestimenta: uncu de lana de camélido hasta las rodillas, más gastado y sencillo que el de la corte, con
> ajedrezado marrón oscuro y crema y canesú rojo en V desvaído; faja tejida en la cintura. Llawt'u de lana
> sin borla. Orejeras de oro pequeñas. Sandalias andinas de cuero (usuta), piernas desnudas bajo la túnica.
> Sin capa ni manto.

La versión gastada es una abstracción de presentación: las fuentes lo citan como capitán, no describen su
ropa.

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

### Melgar — `m_junta_cusco` (1814–1815)

> Personaje: Mariano Melgar en 1815, poeta arequipeño y auditor de guerra de la Junta, hombre joven
> de unos 24 años, delgado, rostro fino y pensativo, cabello oscuro ondulado peinado hacia delante y patillas.
>
> Vestimenta: levita civil oscura de principios del siglo XIX hasta medio muslo, cuello alto con pañuelo
> blanco anudado al cuello, chaleco claro, pantalón ajustado de color crema y botas negras de caña media.
> Cinturón de cuero con cartuchera. Sin sombrero ni capa.

Es `documented`: el rostro debe seguir su retrato conocido. La ropa civil con cartuchera es una abstracción:
dirigía la artillería rebelde, pero no se documenta un uniforme.

## Independencia

### San Martín — `m_lima_1821` (1821)

> Personaje: José de San Martín en 1821, general argentino de unos 43 años, complexión firme, rostro
> de nariz aguileña, cejas pobladas, cabello oscuro corto y patillas largas.
>
> Vestimenta: casaca militar de general de principios del siglo XIX, azul oscuro, cerrada y larga hasta medio
> muslo, con cuello alto rojo bordado en dorado, charreteras doradas y botonadura dorada; pantalón blanco
> ajustado y botas altas negras de montar. Faja en la cintura. Cabeza descubierta (sin bicornio). Sin capa.

Es `documented`: el rostro debe seguir sus retratos de la época. El uniforme sigue la iconografía conocida
de sus retratos; `atuendos.md` aún no tiene una ficha del Ejército de los Andes, así que el detalle de
vueltas y bordados es de presentación.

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

### Micaela Bastidas — `m7_tupac_amaru` (1780)

> Personaje: Micaela Bastidas en 1780, esposa de Túpac Amaru II y organizadora de la intendencia de la
> rebelión, mujer andina de unos 36 años, complexión delgada y firme, rostro sereno y decidido, cabello negro
> largo recogido en una trenza a la espalda.
>
> Vestimenta: falda larga y amplia de lana (bayeta) de color oscuro que llega hasta los tobillos, blusa de
> manga larga de lienzo claro, y una lliclla (manta pequeña tejida con franjas de colores) sobre los hombros,
> cerrada en el pecho con un tupu (alfiler) de plata. Faja tejida en la cintura. Zapatos sencillos de cuero.
> Sin sombrero, sin capa larga.

Es `documented` en `commanders.ts`, pero no hay retrato contemporáneo: sus imágenes conocidas son
posteriores, así que el rostro es una representación. `atuendos.md` no documenta la ropa de las mujeres en
1780: falda, lliclla y tupu son una **abstracción plausible** del vestido andino tardocolonial, no un
atuendo atestiguado de ella. La lliclla debe quedar corta y pegada a los hombros, sin tapar los brazos.

## Antes de pasar la lámina al pipeline

1. Los cuatro paneles muestran a la misma persona con la misma ropa, y el perfil mira a la derecha.
2. Los pies están sobre la misma línea y se ve un hueco entre los brazos y el cuerpo.
3. No hay objetos en las manos, ni capa, ni sombrero de ala.
4. En los personajes `documented` (Pizarro, Pumacahua, Melgar y San Martín), el rostro se parece a su
   retrato conocido. Si no, regenera la lámina.

Guárdala en `review/hero_sheet/<id>/sheet.png`. El `id` es el de `commanders.ts` (`cusi_yupanqui`,
`tupac_yupanqui`, `quizquiz`, `curi_paucar`, `pizarro`, `pumacahua`, `melgar`, `san_martin`,
`micaela_bastidas`).
