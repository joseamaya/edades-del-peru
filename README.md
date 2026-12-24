# Edades del Perú

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![CI](https://github.com/joseamaya/edades-del-peru/actions/workflows/ci.yml/badge.svg)](https://github.com/joseamaya/edades-del-peru/actions/workflows/ci.yml)

A real-time strategy game about the history of Peru, from Caral to the War of the Pacific. Found cities, raise
monuments and fight the battles of each age, in the browser, with **Three.js** and **TypeScript**.

**▶ Play it free: <https://joseamaya.github.io/edades-del-peru/>**

![The Pyramid Mayor of Caral going up in stages, then the Chanca assault on Cusco](./docs/media/gameplay.gif)

- **Five campaigns, twenty missions**, all playable and all open from the start.
- **Cities before armies.** The four pre-Inca missions are about building and sustaining a living city; the later
  campaigns are about war.
- **Grounded in sources.** Dates, places, sides and commanders come from the dossiers in
  [`docs/historia/`](./docs/historia/), which cite their sources and mark what is documented and what is inferred.
- **No anachronisms.** A match belongs to one historical period, and only civilizations that coexisted can meet:
  Moche with Recuay, Chanca with Inca, never Moche with Chimú.

The interface and the historical content are in **Spanish**. The code and the technical docs are in English.

## Requirements to play

A desktop browser with **WebGL2** (recent Chrome, Edge, Firefox or Safari), a mouse and a keyboard. The game picks a
quality preset for your GPU and adapts it while you play.

## The campaigns: La Senda del Sol

| Campaign              | Dates            | Missions                                                                              |
| --------------------- | ---------------- | ------------------------------------------------------------------------------------- |
| **Culturas Preincas** | 3000 BCE–1000 CE | Caral · Chavín de Huántar · the Moche huacas · Wari                                   |
| **El Tahuantinsuyo**  | Legend–1532      | The Ayar siblings · Yahuar Pampa · the war against Chimú · the civil war              |
| **El Virreinato**     | 1532–1781        | The founding of Lima · the siege of Cusco (1536) · Vilcabamba (1572) · Túpac Amaru II |
| **La Independencia**  | 1814–1826        | The Cusco junta · the siege of Lima (1821) · Junín and Ayacucho · the Real Felipe     |
| **La República**      | 1879–1883        | Tarapacá · Arica · the redoubts of Miraflores · the Breña campaign                    |

Every mission is played in acts, with an in-engine intro, a historical briefing and an epilogue. Monuments and
field works rise in stages, as workers bring the materials and work on site.

In the pre-Inca missions, the city itself is the challenge. Families need food and goods, and workshops need
materials:

- **Caral** lives from both the coast and the valley.
- **Chavín** receives visitors at its temple.
- **Moche** shares out its water, faces El Niño and guards a raided frontier.
- **Wari** keeps its distant centres close.

Caral and Chavín have no enemy, because no war is documented there.

| Yahuar Pampa                                                            | The rebellion of Túpac Amaru II                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![Inca warriors meeting the Chanca line](./public/media/home/inca.webp) | ![Túpac Amaru II and his column in the plaza](./public/media/home/virreinato.webp) |
| **Junín and Ayacucho**                                                  | **La Breña**                                                                       |
| ![Miller's hussars charging](./public/media/home/independencia.webp)    | ![Cáceres and his infantry on the march](./public/media/home/republica.webp)       |

These scenes, and the animation above, are staged in the game engine: stylised recreations, not historical images.

### Learning while playing

- **Briefings** give the dates, the geography, the sides, the context and the sources of each mission.
- **In-game guidance** introduces what is new in each mission. It can be turned off in the options.
- **The Codex** (📖 in the menu) gathers the periods, the civilizations and the campaigns, with their dossiers.

## Controls

| Action                             | Key / mouse                                 |
| ---------------------------------- | ------------------------------------------- |
| Select / select an area            | Left click / drag                           |
| Select all of one type             | Double click                                |
| Select the whole army              | E                                           |
| Move, gather, attack               | Right click                                 |
| Attack-move                        | Ctrl + right click, or T                    |
| Queue orders / set a rally point   | Shift + right click                         |
| Assign / recall a control group    | Ctrl + 1–9 / 1–9                            |
| Next idle worker / all of them     | . / Ctrl + .                                |
| Pan                                | WASD, arrows, screen edges or middle button |
| Zoom                               | Wheel                                       |
| Save / recall a camera view        | Ctrl + F2–F4 / F2–F4                        |
| Last battle / city centre          | Space / H                                   |
| Follow a unit                      | F                                           |
| Rotate the camera (off by default) | Z / X                                       |
| Build a field / a dwelling         | G / V                                       |
| Slower / faster                    | < / >                                       |
| Pause                              | P                                           |
| Show the shortcuts                 | ?                                           |

Keyboard shortcuts can be reassigned in the options.

## Development

Requires **Node.js ≥ 20.19** and **Yarn 1**. Do not create a `package-lock.json`.

```bash
git clone https://github.com/joseamaya/edades-del-peru.git
cd edades-del-peru
yarn install
yarn dev          # http://localhost:5173
```

| Command               | What it does                                                                 |
| --------------------- | ---------------------------------------------------------------------------- |
| `yarn build`          | Type check, production build in `dist/` and size budget                      |
| `yarn preview`        | Serve the build                                                              |
| `yarn test`           | Unit tests (Vitest)                                                          |
| `yarn verify:fast`    | Quick gate: types, lint, import cycles, format, unit tests and build         |
| `yarn test:e2e:smoke` | Core browser tests (Playwright; first run `npx playwright install chromium`) |
| `yarn test:e2e`       | Every browser test                                                           |
| `yarn shot <name>`    | Screenshot of the game into `review/`                                        |

[`CONTRIBUTING.md`](./CONTRIBUTING.md) lists the other commands. To build for GitHub Pages, set
`VITE_BASE=/edades-del-peru/`.

### URL parameters for debugging

| Parameter             | Effect                                                                          |
| --------------------- | ------------------------------------------------------------------------------- |
| `?mission=ID`         | Start a mission, for example `m1_caral`                                         |
| `?menu=1` / `?menu=0` | Open the main menu / skip it                                                    |
| `?play=1`             | Start a skirmish (hidden from the menu in this release)                         |
| `?seed=777`           | Map seed; missions keep their own map                                           |
| `?fog=0`              | No fog of war                                                                   |
| `?intro=0`            | Skip the mission intro                                                          |
| `?speed=3`            | Game speed                                                                      |
| `?low=1`              | Low quality                                                                     |
| `?fps=1`              | Show the frame rate                                                             |
| `?mod=ID`             | Load a data mod from `public/mods/` ([modding guide](./docs/modding/README.md)) |

The mission ids are the file names in [`src/campaign/defs/missions/`](./src/campaign/defs/missions/).

### Project layout

```
src/
  core/       Game facade, camera, input, game loop, settings and hotkeys
  sim/        World data and height field, free of Three.js
  game/       Rules: pathfinding, combat, economy, AI, fog of war, saves and replays
  campaign/   Mission engine, living cities and the twenty missions
  entities/   Units, buildings, resources and projectiles
  model/      Definitions of periods, civilizations, units, buildings and sites
  rendering/  Terrain, water, sky, characters, architecture and post-processing
  ui/         HUD, menus, briefings and Codex
  audio/      Synthesised music and effects, and recorded ambience
  i18n/       Player-facing text (Spanish)
docs/         Design, history, art and technical decisions
art-src/      Blender and texture sources
scripts/      Captures, benchmarks and asset pipeline
tests/        Unit and browser tests
video/        Trailers and educational episodes
supabase/     Database for the anonymous play statistics
```

### Documentation

[`docs/README.md`](./docs/README.md) is the map of all the documentation. Good places to start:

- [`docs/GDD.md`](./docs/GDD.md): vision, scope and non-goals.
- [`docs/development.md`](./docs/development.md): how each subsystem works, and its traps.
- [`docs/design/campaign-quality-bar.md`](./docs/design/campaign-quality-bar.md): what a mission must meet, and
  the status of each one.
- [`docs/historia/README.md`](./docs/historia/README.md): the historical dossiers (in Spanish).
- [`docs/DECISIONS/`](./docs/DECISIONS/README.md): the technical decisions and their reasons.

## Status

The latest tagged release is **0.3.0**
([release notes](./docs/release/0.3.0-release-notes.md), in Spanish). `main` is ahead of it, with the living cities
of the pre-Inca campaign, among other changes. The published site is deployed
by hand, so it can be behind `main` too.

Every mission has an automated playthrough that uses only the player's own commands. A full playtest by people is
still pending.

## Privacy

The game can record an anonymous summary of each match (mission, result, time and match figures) to improve the
missions. Only a site published with the statistics configured does it; local builds send nothing. Players can turn it
off in _Opciones → Partida → Estadísticas anónimas_, and the browser's do-not-track signal is respected. Details in
[`docs/development.md`](./docs/development.md#anonymous-play-statistics).

## Historical note

The game simplifies the life of these societies, but it **does not invent** names, dates or battles. Where the record
is silent or debated, the dossiers say so. The bibliography is in
[`docs/historia/fuentes.md`](./docs/historia/fuentes.md).

## Contributing

Bug reports and ideas are welcome in the [issues](https://github.com/joseamaya/edades-del-peru/issues). Before sending
code, read [`CONTRIBUTING.md`](./CONTRIBUTING.md) and its golden rule: **do not invent history**.

## License

The code is under the [MIT license](./LICENSE). Some assets have their own licences: see
[`ATTRIBUTION.md`](./public/ATTRIBUTION.md) and [`PROVENANCE.md`](./PROVENANCE.md).
