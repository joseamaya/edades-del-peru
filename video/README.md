# Videos del juego: trailers y episodios educativos

Un solo entorno para grabar, desde el juego real, dos tipos de video por misión:

- **Trailer de venta** (45–60 s): tiene que dar ganas de jugar la misión. Gancho en el momento más
  espectacular, sin texto. Promesa (título, quién eres). Escalada de 10–14 cortes rápidos de lo que haces en cada
  acto, con frases cortas sacadas de los objetivos reales y la mitad con HUD. Clímax en la gran batalla, y cierre
  con «juega gratis». Plan: `video/trailers.json`. Las misiones que todavía no tienen uno usan el trailer corto
  de `scripts/mission-trailers.json` (ver `docs/design/mission-trailers.md`).
- **Episodio educativo** (~2 min): enseña historia _a través del juego_. Pregunta gancho, contexto, pares
  **hecho → en el juego** (el dato histórico con una toma de cine y, después, cómo lo juegas, con partida real,
  HUD y un marco dorado), lo que el juego simplifica, y un reto para jugar la misión. Solo subtítulos, que duran
  lo que tarda leerlos.

Las dos cosas salen en 16:9 (YouTube, itch) y en 9:16 (TikTok, Reels).

## Comandos

```bash
yarn video lista                                   # episodios, bloques y tomas pendientes
yarn video trailer  --mission=m1_caral --gpu       # trailer en 16:9 y 9:16
yarn video episodio --mission=m1_caral --gpu       # episodio en 16:9 y 9:16
yarn video todo     --mission=all --gpu            # las 20 misiones, todo
yarn video episodio --mission=m1_caral --format=9x16 --preview=6 --only=b5 --gpu   # probar una toma
```

| Flag                               | Qué hace                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `--mission=a,b` / `all`            | Misiones (ids de `scripts/mission-trailers.json`)                                                |
| `--format=16x9` / `9x16` / `all`   | Formato; por defecto, los dos                                                                    |
| `--gpu`                            | Render por GPU (recomendado; sin él Chromium usa SwiftShader, mucho más lento)                   |
| `--preview=N`                      | Graba N frames repartidos por toda la toma y no monta: para revisar el encuadre. Deja los frames |
| `--only=b3,b5`                     | Graba solo esas tomas (útil con `--preview`)                                                     |
| `--keep-frames` / `--skip-capture` | Conserva los frames tras montar / monta con frames ya grabados                                   |

Salida, ignorada por git:

```
video/out/trailers/<formato>/<misión>.mp4 (+ -cover.jpg)
video/out/episodios/<formato>/episodio-NN-slug.mp4
video/out/.frames/…      frames temporales: se borran solos cuando el MP4 queda montado
```

`video/out/` solo guarda videos terminados. Nada en esa carpeta es una fuente: se puede borrar entera.

## Cómo se arma un episodio

```
video/episodios/NN-slug.md   el guion: texto, fuentes y la tabla de bloques (fuente del texto del video)
video/episodios.json         qué toma graba cada bloque y cuánto se captura
video/trailers.json          los trailers de venta: tomas, frases de impacto, toma del título (`titleShot`)
video/cut-episodio.mjs       montaje: tomas → subtítulos → música → tarjeta final
video/video.mjs              el comando `yarn video`
video/lib.mjs                lectura del plan y de los guiones
video/notas/                 notas de trabajo (errores de texto del juego encontrados al preparar episodios)
```

**El guion manda el texto.** La tabla de `## Guion` tiene una fila por bloque y una última fila de cierre
(`—` o `Cierre`) que va sobre la tarjeta final. El formato hecho/juego (`10-cusco-1536.md` es el modelo) usa
`| # | Tipo | Rótulo | Lo que se dice | Lo que se ve |`, con estos tipos: `gancho`, `contexto`, `hecho`, `juego`,
`simplifica` y `reto`. Un bloque `juego` sale con marco dorado y el rótulo «EN EL JUEGO» sobre una franja; lo que
dice tiene que coincidir con lo que la misión hace de verdad (sus objetivos). Los guiones viejos sin columna
`Tipo` siguen funcionando. Si cambias un subtítulo en el guion, el próximo montaje lo usa: no hay que copiar el
texto a ningún otro lado.

**El plan manda la imagen.** `video/episodios.json` tiene, por misión, el número, el slug, el archivo del guion,
la línea de la tarjeta final (`endLine`) y una toma por bloque, en orden:

```jsonc
{"name": "b2", "use": "cuts:amanecer", "seconds": 11}
{"name": "b5", "use": "trailers:juego", "seconds": 11, "rts": {"anchor": "site", "dz": 9, "toDz": -3}}
{"name": "b3", "use": "trailers:apertura", "seconds": 11, "pendiente": true}
```

- `use: "<fuente>:<toma>"` toma prestada una toma ya escenificada de la misma misión: `video`
  (`video/trailers.json`, el trailer de venta), `trailers`
  (`scripts/mission-trailers.json`), `cuts` (`mission-cuts.json`), `reels` (`mission-reels.json`) o
  `showcases` (`mission-showcases.json`). Los demás campos la sobrescriben (encuadre, filas de unidades,
  fases, hora del día). Sin `use`, la toma se escribe entera con los campos de `docs/design/mission-trailers.md`.
- `seconds` es lo que se graba. El montaje estira o acelera cada toma hasta lo que duran sus subtítulos
  (unos 8–14 s), así que conviene grabar 10–12 s para que el movimiento no se vea en cámara lenta.
- `setup` añade lo que la librería común no escenifica: `{"fishing": 2, "canal": true, "drought": true, "settle": 3}`.
  Para una leyenda con personajes con nombre (Tambotoco): `cast` pone a cada hermano en su marca
  (`{"tag": "ayar_cachi", "at": [95, 241], "to": [83, 246], "select": true}`), `party` lleva al resto de la
  partida a otro lugar, `memoryAt` aplica el efecto de memoria de la misión en un segundo de la toma (el
  hermano queda hecho piedra) y `routAt` hace huir a un grupo con la desbandada de la misión.
- Para que una toma muestre lo que pasa de verdad en la misión, `setup` aplica su propio guion, con segundos de la
  toma (`-1` = antes del primer frame): `effectsAt` (`{"at": 1.7, "trigger": "t_honda", "types": ["strike"]}`) lanza
  los efectos de un trigger, así las tropas que salen son las de la misión; `completeAt` da por cumplido un objetivo
  (la vara vuela, sale el arco iris; la toma lleva `"markers": true`) y `ordersAt` da una orden a quienes están cerca
  de un punto. Quien ya no está en la historia se retira con el efecto `memory` de su trigger. En la toma, `builds`
  levanta edificios sueltos del sitio (`[[0.2, "cancha_q"]]`) y `shake` hace temblar la cámara.
- En una toma de cine con `eye`/`look`, la captura centra la cámara del juego en lo que mira la lente: el
  terreno solo dibuja su detalle cerca de esa cámara, y sin eso un valle lejano sale lavado, casi blanco.
- `pendiente: true` marca un bloque que todavía usa una toma prestada que no muestra lo que pide el guion.
  `yarn video lista` muestra cada pendiente junto con la columna "lo que se ve" del guion.

### Escenificar una toma pendiente

1. `yarn video lista --mission=m_tambotoco` y leer qué debe verse.
2. Escribir la toma en `episodios.json`: partir de un `use` cercano y cambiar `anchor`, `camera`, `rows`,
   `phases` o `time`. Conviene usar anclas (`site`, `kit`, `base`, `hero`, `objective`, `canal`, `departure`)
   y no coordenadas fijas, porque las coordenadas dejan de servir cuando se mueve el sitio.
3. Probar: `yarn video episodio --mission=m_tambotoco --format=9x16 --preview=6 --only=b3 --gpu` y mirar los
   frames en `video/out/.frames/episodios/9x16/m_tambotoco/b3/`. Repetir en `16x9`.
4. Quitar `pendiente` y montar el episodio.

## Encuadrar tomas con la cámara de director

Las coordenadas escritas a mano no saben qué hay delante de la cámara. Una toma calculada así puede acabar
dentro de un templo. Es mejor encuadrar la toma en el juego y copiarla:

1. `yarn dev` y abrir `http://localhost:5173/?mission=m2_chavin&intro=0&fog=0&director=1`. Pulsar
   **COMENZAR MISIÓN**.
2. Con la cámara del juego, ir a la zona de la toma y pulsar **F8**. La cámara pasa a ser libre, y el HUD y
   los nombres de lugares se ocultan.
3. Moverse y encuadrar:

   | Tecla                        | Acción                                                                         |
   | ---------------------------- | ------------------------------------------------------------------------------ |
   | `W` `A` `S` `D`              | Mover                                                                          |
   | `R` / `F`                    | Subir / bajar                                                                  |
   | `Shift`                      | Más rápido                                                                     |
   | Arrastrar el ratón o flechas | Girar la cámara                                                                |
   | Rueda                        | Zoom (cambia el fov)                                                           |
   | `,` / `.`                    | Fase anterior / siguiente del sitio, para ver el templo como estará en la toma |
   | `G`                          | Guía vertical 9:16, para ver qué queda dentro del formato vertical             |
   | `H`                          | Ocultar el panel                                                               |
   | `F8`                         | Volver a la cámara del juego                                                   |

4. Pulsar `C` en el encuadre inicial y otra vez `C` en el final: la toma queda copiada en el portapapeles
   (también se muestra en la consola, F12). `V` copia una toma fija y `X` borra el inicio marcado.
5. Pegar esas líneas en la toma de `video/trailers.json` o `episodios.json`, en lugar de `anchor`/`camera`:

   ```json
   "phases": [[0, "apogee"]],
   "eye": [[125.5, 70, 226], [117.7, 70, 224.3]],
   "look": [[139.9, 0, 158.5], [132, 0, 156.9]],
   "fov": 48
   ```

   Las alturas son sobre el suelo, igual que en la captura.

Si el panel del director marca `⚠ cámara dentro de…` o `… pegado a la lente`, la toma saldrá mal.

**Comprobación al grabar.** Cada captura revisa la cámara en el primer frame, el del medio y el último de
cada toma. Al terminar, lista los problemas: cámara dentro de un edificio, bajo el suelo, o con una superficie
pegada a la lente que tapa buena parte del cuadro. Para revisar un plan entero en un par de minutos, antes de
grabarlo completo:

```bash
yarn video trailer --mission=m2_chavin --format=16x9 --preview=3 --gpu
```

## Reglas

- Es una recreación con el motor del juego, no una película histórica. Los títulos, lugares y héroes salen de
  las definiciones de las misiones. Los datos de cada guion se apoyan en las fuentes que cita.
- No se publica un texto sin revisarlo: el "texto para publicar" de cada guion es un borrador.
- Nunca dejar la única copia de un guion, un plan o un script en `review/` ni en `video/out/`: esas carpetas son
  desechables.
