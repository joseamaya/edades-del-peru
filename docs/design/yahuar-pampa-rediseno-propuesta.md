# Yahuar Pampa: propuesta de rediseño

> Histórico: describe la versión de cuatro actos. La vigente tiene cinco (`chanca-model-mission.md`).

Propuesta para aprobar antes de montar nada. No cambia código. El diseño vigente está en
[`chanca-model-mission.md`](./chanca-model-mission.md) y los hechos y su certeza en
[`../historia/campanas/yahuar_pampa.md`](../historia/campanas/yahuar_pampa.md).

## El problema

La crónica cuenta a unos pocos que se quedan contra una multitud, y a un príncipe que se lanza en persona contra la
imagen del enemigo. La misión tiene el escenario y los datos, pero no se juega así. Medido en la partida automática
(9,2 minutos simulados):

- **La defensa es un reloj, no una batalla.** Los dos primeros objetivos del asalto se cumplen al pasar 60 y 45
  segundos, se venza o no a la columna. Durante la segunda columna caen dos chancas.
- **No hay tensión.** De los 22 combatientes del Cusco caen 3 en todo el asalto. Ningún pucará baja del 89 %. Cuando
  el jugador ya marcha a Ichupampa quedan vivos unos 21 de los 49 chancas que atacaron.
- **El tercer ataque se puede ignorar.** La columna del sur va al pucará del suroeste, pero el objetivo pide
  sostener Carmenca, a unos 55 metros. Se cumple sin pelear con ella.
- **Perder Carmenca no cuesta nada.** Caen tres de las seis pircas y no pasa nada: el acto I no tiene consecuencia
  en el II.
- **Lo mejor es esconder al héroe.** Cusi Yupanqui es una unidad normal cuya muerte es la derrota. El bot lo aparta
  del combate y termina intacto. En Sarmiento hace lo contrario.
- **Los jefes chancas no existen en el tablero.** El juego dice que Asto Huaraca y Tomay Huaraca han caído después de
  derribar un edificio.
- **El acto IV es una lista.** Seis pasos obligatorios de obra en el mismo lugar, sin decisión ni riesgo: la tercera
  parte del tiempo de la partida.

La partida es una sola y el bot no juega como una persona: sirve para ver qué exige la misión, no si divierte.

## La idea

**Los que se quedaron eligen cómo recibir a los chancas, y Cusi Yupanqui decide la batalla en persona.** La secuencia
de Sarmiento no cambia. Tres reglas:

1. **Lo que se prepara en el acto I decide el II.** Nunca alcanza para todo.
2. **Una columna se vence; no se espera a que pase el tiempo.**
3. **Cada batalla se gana con un gesto distinto:** la primera, quitándoles la imagen de Uscovilca; la segunda,
   venciendo a sus dos sinchis.

## Los personajes

| Personaje                 | En las crónicas                                                                                                      | En el juego                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Cusi Yupanqui**         | Acude a los puntos en peligro y va contra la imagen de Uscovilca (Sarmiento XXVII); decapita a Asto Huaraca (XXVIII) | Guerrero más fuerte que los demás. Es él quien debe llegar a la imagen y a la casa del Sol. Si muere, derrota |
| **Chañan Curi Coca**      | Pelea en Chocos-chacona y ayuda a rechazar a los chancas (Sarmiento XXVII)                                           | Manda a los vecinos que cubren esa entrada. Unidad con nombre                                                 |
| **Asto Huaraca**          | Desafía al Cusco y muere en Ichupampa (Sarmiento XXVIII); en Cieza escapa con unos 500 (XLV)                         | Capitán enemigo con nombre: guarda la imagen y manda en Ichupampa                                             |
| **Tomay Huaraca**         | Muere en Ichupampa (Sarmiento XXVIII)                                                                                | Capitán enemigo con nombre: manda un ala; si cae, su gente huye                                               |
| **Apu Mayta, Vicaquirao** | Se quedan con Cusi Yupanqui (Sarmiento XXVI)                                                                         | Solo voces en los diálogos, como consejeros                                                                   |
| **Viracocha, Urco**       | Se van a Chita; después les llevan los despojos (Sarmiento XXVII–XXVIII)                                             | Acto IV (ver la decisión 2)                                                                                   |

## Los actos

### Acto I · Los que se quedaron (preparar con lo que hay)

1. Reconocer Carmenca, como hoy. Es el tutorial: corto y guiado.
2. **Nuevo: los chancas llegan a una hora.** Un contador visible dice cuánto falta, unos cuatro o cinco minutos.
   Cerrar la línea de Carmenca sigue siendo obligatorio, pero con menos pircas.
3. **Nuevo: tres preparativos opcionales, y tiempo para uno o dos.**
   - **Hoyos** en las entradas: obreros cavando. Los primeros chancas que pasan caen en ellos. Es la defensa que
     Cieza sí cuenta (cap. XLV).
   - **Más pircas** en Carmenca: la columna tarda más en entrar.
   - **Tierras a quien venga:** levantar casas trae vecinos a defender la ciudad. Cieza cuenta esa oferta (XLV).
4. Si el contador se acaba antes, el asalto empieza igual. Si el jugador está listo, puede adelantarlo.

### Acto II · Por cuatro partes (la batalla)

Sarmiento dice «cuatro partes»; hoy se juegan tres, en fila.

1. **Las entradas se atacan solapadas.** Carmenca recibe el golpe principal, el oeste un flanqueo y Chocos-chacona
   una carga. La cuarta es un amago por el norte, que Sarmiento no nombra. Cada columna se da por rechazada al
   limpiar su entrada.
2. **Chañan Curi Coca** sostiene Chocos-chacona con pocos vecinos. El jugador decide si la ayuda o confía en ella.
3. **Se puede retroceder.** Si Carmenca cae, los chancas bajan a la plaza y se pelea allí, con más dificultad. Solo
   se pierde si cae la sede o muere Cusi Yupanqui.
4. **Clímax: la imagen de Uscovilca.** Queda en el llano, tras la columna principal, y la guardan Asto y Tomay
   Huaraca. Cusi Yupanqui debe abrirse paso hasta ella. En el orden de Sarmiento: él carga, bajan los hombres de los
   cerros, y los chancas ceden, abandonan la imagen y huyen. Los dos sinchis escapan a Ichupampa. El jugador ve
   nacer la leyenda de los pururaucas en vez de leerla.

### Acto III · Ichupampa (campo abierto)

1. **El desafío.** Asto Huaraca exige sumisión y Cusi Yupanqui responde. Solo diálogo.
2. **La batalla deja de ser el derribo de un edificio.** El ejército chanca espera formado fuera del campamento, en
   dos cuerpos: el de Tomay Huaraca y el de Asto Huaraca, con sus lanzas largas.
3. **El jugador elige el orden.** Vencer primero a Tomay es el orden de Sarmiento: rompe un ala y deja a Asto solo,
   pero da tiempo a que lleguen refuerzos. Ir directo a Asto es más rápido y más duro.
4. Reconocer antes el campamento sigue siendo opcional, y ahora sirve: descubre dónde está cada sinchi.
5. La persecución hacia Andahuaylas, como hoy.

### Acto IV · Pachacútec (el poder y la obra)

1. **Nuevo: los despojos.** Cusi Yupanqui los lleva en persona al inca Viracocha, que los pisa en señal de triunfo.
   De vuelta al Cusco, la gente de Urco y la suya pelean en la retaguardia; otros dicen que fue una emboscada de
   Urco (Sarmiento XXVIII). Cusi Yupanqui no se detiene: el objetivo es que llegue a la ciudad, no ganar la pelea.
   El jugador decide cuánta gente deja atrás para cubrirlo. Es un choque corto y el último de la misión.
2. **La borla.** Cusi Yupanqui recibe el poder en la casa del Sol (Sarmiento XXIX). Debe estar presente él.
3. **La obra, más corta.** Hoy son seis pasos obligatorios; quedan tres: depósito y acopio juntos, y dos turnos de
   obra. Las siete fases del monumento se siguen viendo.
4. El cierre en el patio, unido a la última fase.

## Duración

| Tramo     | Hoy (bot, medido) | Propuesta (bot, estimado) |
| --------- | ----------------- | ------------------------- |
| Acto I    | ~2 min            | ~5 min                    |
| Acto II   | ~2,5 min          | ~6 min                    |
| Acto III  | ~1,5 min          | ~4 min                    |
| Acto IV   | ~3 min            | ~4 min                    |
| **Total** | **~9 min**        | **~19 min**               |

Sigue siendo más corta que Caral (~27 min del bot), a propósito: es una misión de batalla. Lo que dura para una persona no se ha
medido.

## Qué se inventa y cómo se dice

| Añadido                                             | Base                                                                            | Cómo se avisa                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------- |
| Cuánto falta para el asalto                         | Ninguna fuente da plazos                                                        | Dossier: abstracción de juego            |
| Que los chancas caigan en los hoyos                 | Cieza cuenta que se cavaron; no dice quién cayó ni qué efecto tuvieron          | Dossier; el diálogo no lo da por hecho   |
| El amago por el norte                               | Sarmiento dice «cuatro partes» y solo nombra Chocos-chacona                     | Carta de acto y dossier                  |
| Chañan Curi Coca al mando de los vecinos            | Sarmiento la cuenta peleando, no mandando                                       | Dossier                                  |
| La imagen quieta en el llano                        | Sarmiento la hace llevar en andas; los chancas la abandonan                     | Dossier                                  |
| Que Asto y Tomay Huaraca escapen con vida del Cusco | Sarmiento los pone guardando la imagen y luego en Ichupampa; no cuenta su huida | Dossier                                  |
| Cuánta gente cubre la retaguardia y cómo acaba      | Sarmiento no dice quién empezó ni quién ganó                                    | Dossier; el diálogo da las dos versiones |
| Dos cuerpos en Ichupampa, uno por sinchi            | Sarmiento no da el orden de batalla                                             | Dossier                                  |

**Dos versiones que no coinciden:** en Sarmiento Asto Huaraca muere; en Cieza escapa y luego sirve al inca. La
misión sigue a Sarmiento y lo dice, como hoy.

**A corregir en el dossier, se apruebe o no el rediseño:**

- Da a los quechuas como aliados de Cusi Yupanqui. No aparecen en los capítulos de Sarmiento y Cieza que leí:
  hay que buscarles fuente o quitarlos.
- No menciona a Chañan Curi Coca.

**A comprobar antes de escribir los diálogos:** Betanzos, que el dossier cita por un resumen, para los despojos y la
borla.

## Qué hay que construir

Casi todo existe ya en otras misiones: los hoyos (Cusco 1536), los capitanes enemigos con nombre, la huida al perder
la batalla y los objetivos que exigen a un personaje concreto (Tambotoco).

1. La fuerza de Cusi Yupanqui y de Chañan Curi Coca, y las fichas de Chañan Curi Coca y Tomay Huaraca. Son datos.
2. **El contador visible hasta el asalto.** Es lo único que quizá pida interfaz; primero miraría si basta con el
   tiempo que ya muestran los objetivos.
3. La misión reescrita: objetivos, columnas, textos y tutorial.
4. Las pruebas: datos, partida automática y guardado. La automática debe exigir que haya bajas y que las columnas
   se venzan, para que la defensa no vuelva a ser un reloj.
5. La documentación y las capturas de las tarjetas de acto. Las partidas guardadas de esta misión dejarán de
   servir.

**Riesgos:**

- **Las cuatro columnas a la vez** suben el coste de la escena. Hay que medirlo; si no cabe, entran más escalonadas.
- **La gente de Urco** jugaría en el bando enemigo, que es chanca. Hay que comprobar que se vean como incas.
- **La dificultad.** Hoy es demasiado fácil y se puede pasar al otro extremo. Un tutorial que se pierde a la primera
  espanta: por eso Carmenca puede caer sin perder la partida.

**Convivencia con el rediseño de personajes:** Cusi Yupanqui, Chañan Curi Coca, Asto Huaraca y Tomay Huaraca no
tienen modelo de héroe. La misión se monta con los modelos actuales y no toca los ficheros de esa sesión; pedir
modelos nuevos queda para ella.

## Lo que necesito que decidas

1. **¿Apruebas la dirección general?** Preparativos con tiempo limitado, columnas que hay que vencer y Cusi Yupanqui
   al frente.
2. **¿Entra el choque con la gente de Urco en el acto IV?** Lo recomiendo: está en Sarmiento, casi nadie lo conoce y
   le da conflicto al acto más plano. A cambio, enfrenta a incas con incas y alarga la misión unos dos minutos.
3. **¿El asalto empieza solo cuando se acaba el tiempo?** Lo recomiendo, con aviso y margen amplio. La alternativa es
   que el jugador lo inicie siempre, más amable pero sin urgencia.
4. **¿Se puede perder Carmenca y seguir?** Lo recomiendo. La alternativa es que perderla sea la derrota.
