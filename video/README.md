# Videos del juego: trailers y episodios educativos

Un solo entorno para grabar, desde el juego real, dos tipos de video por misión:

- **Trailer** (15–30 s): cinemático, con tarjeta de título, una toma de juego con HUD y tarjeta final.
  Plan: `scripts/mission-trailers.json` (ver `docs/design/mission-trailers.md`).
- **Episodio educativo** (~90 s): enseña la historia de la misión en siete bloques. Cada bloque es una toma
  con su rótulo y sus subtítulos, que duran lo que tarda leerlos. No lleva voz: los subtítulos cuentan la historia.

Las dos cosas salen en 16:9 (YouTube, itch) y en 9:16 (TikTok, Reels).

## Comandos

```bash
yarn video lista                                   # episodios, bloques y tomas pendientes
yarn video trailer  --mission=m1_caral --gpu       # trailer en 16:9 y 9:16
yarn video episodio --mission=m1_caral --gpu       # episodio en 16:9 y 9:16
yarn video todo     --mission=all --gpu            # las 20 misiones, todo
yarn video episodio --mission=m1_caral --format=9x16 --preview=6 --only=b5 --gpu   # probar una toma
```

| Flag | Qué hace |
| --- | --- |
| `--mission=a,b` / `all` | Misiones (ids de `scripts/mission-trailers.json`) |
| `--format=16x9` / `9x16` / `all` | Formato; por defecto, los dos |
| `--gpu` | Render por GPU (recomendado; sin él Chromium usa SwiftShader, mucho más lento) |
| `--preview=N` | Graba N frames por toma y no monta: para revisar el encuadre. Deja los frames |
| `--only=b3,b5` | Graba solo esas tomas (útil con `--preview`) |
| `--keep-frames` / `--skip-capture` | Conserva los frames tras montar / monta con frames ya grabados |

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
video/cut-episodio.mjs       montaje: tomas → subtítulos → música → tarjeta final
video/video.mjs              el comando `yarn video`
video/lib.mjs                lectura del plan y de los guiones
video/notas/                 notas de trabajo (errores de texto del juego encontrados al preparar episodios)
```

**El guion manda el texto.** La tabla de `## Guion` tiene una fila por bloque, `| # | rótulo | subtítulo |
lo que se ve |`, y una última fila de cierre (`—` o `Cierre`) que va sobre la tarjeta final. Si cambias un
subtítulo en el guion, el próximo montaje lo usa; no hay que copiar el texto a ningún otro lado.

**El plan manda la imagen.** `video/episodios.json` tiene, por misión, el número, el slug, el archivo del guion,
la línea de la tarjeta final (`endLine`) y una toma por bloque, en orden:

```jsonc
{"name": "b2", "use": "cuts:amanecer", "seconds": 11}
{"name": "b5", "use": "trailers:juego", "seconds": 11, "rts": {"anchor": "site", "dz": 9, "toDz": -3}}
{"name": "b3", "use": "trailers:apertura", "seconds": 11, "pendiente": true}
```

- `use: "<fuente>:<toma>"` toma prestada una toma ya escenificada de la misma misión: `trailers`
  (`scripts/mission-trailers.json`), `cuts` (`mission-cuts.json`), `reels` (`mission-reels.json`) o
  `showcases` (`mission-showcases.json`). Los demás campos la sobrescriben (encuadre, filas de unidades,
  fases, hora del día). Sin `use`, la toma se escribe entera con los campos de `docs/design/mission-trailers.md`.
- `seconds` es lo que se graba. El montaje estira o acelera cada toma hasta lo que duran sus subtítulos
  (unos 8–14 s), así que conviene grabar 10–12 s para que el movimiento no se vea en cámara lenta.
- `setup` añade lo que la librería común no escenifica: `{"fishing": 2, "canal": true, "drought": true, "settle": 3}`.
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

## Reglas

- Es una recreación con el motor del juego, no una película histórica. Los títulos, lugares y héroes salen de
  las definiciones de las misiones. Los datos de cada guion se apoyan en las fuentes que cita.
- No se publica un texto sin revisarlo: el "texto para publicar" de cada guion es un borrador.
- Nunca dejar la única copia de un guion, un plan o un script en `review/` ni en `video/out/`: esas carpetas son
  desechables.
