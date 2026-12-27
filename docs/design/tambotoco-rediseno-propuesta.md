# Los hijos de Tambotoco: propuesta de rediseño

> **Histórico.** Sustituida por la misión en cinco actos del 2026-12-27.

Propuesta para aprobar antes de montar nada. No cambia código. El diseño vigente está en
[`tambotoco-model-mission.md`](./tambotoco-model-mission.md) y los hechos y su certeza en
[`../historia/campanas/tambotoco.md`](../historia/campanas/tambotoco.md).

## El problema

La misión es fiel a Sarmiento y está bien documentada, pero se juega como una lista de tareas:

- **Diez objetivos son el mismo gesto:** llevar gente a un círculo y esperar (el tambo, la ofrenda, el
  encuentro, el huarachico, la traza, las cuatro canchas y la siembra).
- **No hay amenaza:** un solo encuentro, de 3 guerreros contra 14 unidades del jugador.
- **No hay decisiones:** todo tiene un orden fijo.
- **Los Ayar no hacen nada propio:** son unidades normales con nombre.
- **Hay un tramo muerto:** el acopio del acto IV dura unos 11 minutos de los 25 del bot.
- **El valle habitado casi no existe en el juego:** la leyenda cuenta tres conflictos distintos con tres
  ayllus, y la misión los reduce a un encuentro y a «llega y abre la compuerta».

## La idea

**Cada hermano hace en el juego lo que hace en la leyenda, y cada ayllu del valle es un problema distinto.**
La secuencia de Sarmiento no cambia. Cambia quién ejecuta cada episodio (el jugador, con el personaje que
corresponde) y qué se le pide (explorar, decidir, combatir, sostener una obra bajo presión).

Tres reglas:

1. **Ningún acto repite la mecánica del anterior.**
2. **Un círculo de espera solo donde hay rito u obra**, y nunca dos seguidos.
3. **Todo lo que el juego añade a la crónica se dice en pantalla**, como hasta ahora.

## Los personajes

El motor no tiene habilidades de unidad. Lo que propongo usa piezas que ya existen (objetivos que exigen a una
unidad con nombre, golpes dirigidos, capitanes enemigos con nombre) más dos añadidos pequeños, descritos en
«Qué hay que construir».

| Personaje       | En la leyenda (Sarmiento)                                       | En el juego                                                                                                   |
| --------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Ayar Cachi**  | El más fuerte: con la honda parte cerros. Sus hermanos lo temen | Hondero con más daño. En el acto I abre un paso rompiendo un derrumbe. Después el jugador lo manda a la cueva |
| **Ayar Uchu**   | Se vuelve piedra en Huanacaure                                  | El jugador lo lleva a la huaca: es él quien se sienta en ella                                                 |
| **Ayar Auca**   | Vuela al sitio del Cusco y se vuelve piedra de posesión         | Explorador rápido: se adelanta solo desde Matahua y revela el valle antes de quedar en piedra                 |
| **Mama Huaco**  | Guerrera; lanza las varas; aconseja quitar el agua              | La más fuerte en combate; prueba la tierra en persona; da las órdenes del agua                                |
| **Ayar Manco**  | Conduce a los ayllus y funda                                    | Debe sobrevivir (hoy es opcional) y estar presente en la traza de Inticancha                                  |
| **Mama Ocllo**  | Madre de Sinchi Roca                                            | Lleva a Sinchi Roca: hay que protegerla desde Tambo Quiro                                                     |
| **Sinchi Roca** | Nace en Tambo Quiro; huarachico en Matahua                      | Aparece como unidad en Matahua, ya armado, tras el huarachico (depende de la sesión de personajes; ver abajo) |
| **Copalimayta** | Sinchi de los sauaseray; es capturado y cede sus tierras        | Capitán enemigo con nombre; se le captura llegando a él con Manco, no matándolo                               |

## Los actos

### Acto I · La salida (exploración)

1. Salir de la cueva y montar el campamento en Tambo Quiro: depósito, caza y tambo, como hoy. Es el
   tutorial; se queda corto y guiado.
2. **Nuevo: el paso de Ayar Cachi.** Un derrumbe cierra el camino a Haysquisro. Hay un rodeo largo, o Ayar
   Cachi lo rompe con la honda (llevarlo junto al derrumbe). El jugador ve su fuerza antes de perderlo.
3. **Nuevo: la traición la ejecuta el jugador.** En Haysquisro los hermanos deciden deshacerse de él. El
   objetivo es mandar a Ayar Cachi de vuelta a la cueva. Al entrar, queda emparedado y sale del tablero. Hoy
   esto pasa solo, en una línea de texto.

### Acto II · Huanacaure (rito)

1. Subir al cerro y visitar la huaca, como hoy.
2. **Cambio:** es Ayar Uchu quien debe llegar a la huaca. Al tocarla se vuelve piedra.
3. La ofrenda, como hoy: es el único círculo de espera del acto.
4. Opcional, como hoy: la quebrada, que anuncia la disputa del agua.

### Acto III · El valle habitado (tres ayllus, tres problemas)

Es el acto que más cambia. Hoy son un encuentro, un círculo y una investigación.

1. **Matahua.** El huarachico de Sinchi Roca (un círculo, como hoy). Al terminar, Sinchi Roca entra al
   tablero. Mientras, Ayar Auca se adelanta: el jugador lo lleva solo hasta el sitio del Cusco, descubre las
   aldeas del valle y allí queda en piedra.
2. **Las varas, como decisión activa.** Mama Huaco prueba la tierra en dos lugares que el jugador elige en
   qué orden visitar: en Colcapampa la vara no se hinca; en Huanaypata entra entera. Sustituye a la
   investigación en el depósito.
3. **Los huallas (choque corto).** Defienden Huanaypata. Con Mama Huaco al frente, tras el primer choque
   huyen y dejan sus chacras. El dossier pide sugerir la violencia de Mama Huaco, no mostrarla: se cuenta que
   huyen aterrados, sin detalle.
4. **Los sauaseray (batalla preparada).** Copalimayta guarda el centro del valle con más gente de la que el
   jugador trae. Aquí la economía tiene sentido: sembrar en Huanaypata, levantar casas y armar hombres antes
   de ir por él. Copalimayta se rinde cuando Manco llega hasta él tras vencer a su guardia, y cede sus
   tierras. Este tramo sustituye al acopio de 11 minutos: el jugador sigue juntando maíz, pero para algo que
   ve venir.

### Acto IV · Inticancha y el agua (obra bajo presión)

1. La traza junto a la piedra de Ayar Auca, con Manco presente.
2. **Cambio: las cuatro canchas en el orden que el jugador quiera**, cada una con su material (hoy todas
   piden lo mismo y van en fila).
3. **Nuevo: los alcabizas hostigan la obra.** Mientras se levantan las canchas, partidas pequeñas bajan a
   estorbar. No se acaban peleando: se acaban quitándoles el agua, como aconseja Mama Huaco.
4. **El agua como clímax.** La toma está guardada. Hay que tomarla, sostenerla y abrir la compuerta. Al
   perder el agua, los alcabizas ceden y hay tregua. El orden de Sarmiento se respeta: el agua va después de
   la fundación.
5. Andenes, riego, siembra e «Inticancha en uso», como hoy, sin el segundo círculo de espera seguido: la
   siembra se une al cierre.

## Duración

| Tramo     | Hoy (bot) | Propuesta (bot, estimado) |
| --------- | --------- | ------------------------- |
| Acto I    | ~4 min    | ~5 min                    |
| Acto II   | ~3 min    | ~3 min                    |
| Acto III  | ~2 min    | ~9 min                    |
| Acto IV   | ~16 min   | ~8 min                    |
| **Total** | ~25 min   | ~25 min                   |

Los tiempos de hoy son aproximados (el total y el acopio salen de la auditoría de la segunda campaña). La
duración total no cambia: lo que cambia es que el peso pasa de esperar un acopio a jugar el valle. La meta
para una persona sigue en 30–40 minutos.

## Qué se inventa y cómo se dice

| Añadido                                           | Base                                                              | Cómo se avisa                                   |
| ------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------- |
| El derrumbe que rompe Ayar Cachi                  | Sarmiento le atribuye partir cerros con la honda; el lugar no     | Dossier: abstracción de juego                   |
| Ayar Auca explora el valle antes de ser piedra    | Sarmiento lo hace volar al sitio; lo que ve por el camino no      | Dossier: abstracción de juego                   |
| La batalla con los sauaseray y su tamaño          | Sarmiento cuenta la captura de Copalimayta, no una batalla medida | Tarjeta de acto, como hoy                       |
| El hostigamiento de los alcabizas a la obra       | Sarmiento cuenta la disputa del agua, no incursiones              | Tarjeta de acto y dossier                       |
| Sinchi Roca armado como unidad tras el huarachico | El rito está en Sarmiento; su edad y su papel en combate no       | Dossier; no combate, solo acompaña y se protege |

**A comprobar en el texto de Sarmiento antes de escribir los diálogos** (no están en el dossier y no deben
entrar de memoria): el encargo con que mandan a Ayar Cachi a la cueva, quién lo empareda, y si Copalimayta
rechaza un primer intento antes de ser capturado.

## Qué hay que construir

Todo en `src/campaign` y en los datos de la misión, sin tocar `src/sim`:

1. **Quitar un obstáculo del mapa desde un disparador** (el derrumbe). Es el único efecto nuevo.
2. **Ajuste de vida y daño para una unidad con nombre**, para que Ayar Cachi y Mama Huaco se noten sin
   crear unidades nuevas.
3. La misión reescrita: objetivos, disparadores, oleadas, textos y tutorial.
4. Las pruebas: los datos de la misión, la partida automática y el guardado.
5. La documentación y las capturas de las tarjetas de acto.

Lo demás ya existe: objetivos que exigen a una unidad con nombre, capitanes enemigos con nombre, captura por
presencia, objetivos alternativos, tregua y oleadas con horario.

## Convivencia con el rediseño de personajes

La otra sesión está rehaciendo los modelos de los Ayar (PR #887 y #890). Para no chocar:

- **No toco sus ficheros:** los modelos de héroe (`src/assets/models/*_hero.glb`), `modelAssets.ts`,
  `modelAssetRegistry.ts` ni los guiones de `scripts/blender/hero_sheet` y `scripts/blender/heroes`.
- **`commanders.ts`:** solo añado entradas nuevas al final (Copalimayta y, si procede, Sinchi Roca), sin
  editar las de los Ayar.
- **Riesgo a confirmar antes de montar:** pasar a Ayar Cachi de soldado a hondero cambia el tipo de unidad
  sobre el que se monta su modelo de héroe. Hay que comprobar con el modelo nuevo que la animación de la
  honda funciona; si no, Ayar Cachi sigue como soldado y solo cambia su fuerza.
- **Sinchi Roca y Copalimayta no tienen modelo propio.** En la primera entrega usan modelos existentes;
  pedir modelos nuevos queda para la sesión de personajes.
- **Dos entregas:**
  1. La lógica de la misión, que no depende de ningún modelo.
  2. Lo que dependa de modelos nuevos, cuando el rediseño de personajes esté fusionado.

## Lo que necesito que decidas

1. **¿Apruebas la dirección general** (cada hermano juega su episodio, tres ayllus distintos, obra bajo
   presión)?
2. **¿Ayar Cachi vuelve a la cueva por orden del jugador?** Es el momento más fuerte de la propuesta y
   también el más incómodo: el jugador traiciona a su mejor unidad.
3. **¿Sinchi Roca entra como unidad** o se queda en el texto hasta que tenga modelo propio?
4. **¿La batalla con Copalimayta** puede perderse (derrota real) o solo retrasarse?
