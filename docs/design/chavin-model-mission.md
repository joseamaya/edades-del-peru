# Chavín model mission (m2 redesign)

Design and status for rebuilding `m2_chavin` to the standard of the Caral model mission
([`model-mission-pattern.md`](./model-mission-pattern.md)). The historical facts and their certainty
live in [`docs/historia/campanas/chavin.md`](../historia/campanas/chavin.md); this document is the
implementation contract.

## Goals

1. **Live the period.** The player arrives at a living ceremonial centre on the Mosna valley terrace,
   not at today's ruins.
2. **One historical problem, one mechanic.** Chavín's power is ceremonial prestige: offerings and
   pilgrimage fund the temple's construction and its long-distance exchange.
3. **End with the documented outcome.** The mission closes with the fragmentation of Chavín's
   influence, framed as history rather than as the player's failure.
4. **No invented history.** No named rulers, no Chavín–Paracas war, no closed chronology.

## Mission structure

Target length: 30–40 minutes. Four acts inside one `MissionDef` (`src/campaign/defs/missions/m2_chavin.ts`).

| Act | Date            | Historical idea                           | Mechanic                                                                  | Site phase                                                            |
| --- | --------------- | ----------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| I   | c. 950 a.C.     | The oracle receives pilgrims and gifts    | Reach the site; hand over the first offerings of food                     | `old_temple_foundation`                                               |
| II  | Generations     | The Old Temple and the Lanzón gallery     | Depot, andenes, stockpile, two work turns; hold the plaza; build the fair | `old_temple_wings` → `old_temple`                                     |
| III | c. 700 a.C.     | The New Temple and long-distance exchange | Stockpile and two work turns; research; great pilgrimage                  | `new_temple_foundation` → `new_temple_body` → `new_temple` → `apogee` |
| IV  | c. 500–400 a.C. | Influence fragments; documented decline   | Tour the centre and its record; the fair goes out                         | `decline`                                                             |

- Act objectives start `hidden: true` except Act I and are revealed by triggers.
- Chapter cards (`act` effect) open between acts and pause the mission clock.
- Optional goals: Plaza Circular, gallery, Portada de las Falcónidas, the major offering. They never gate
  victory and are summarised in the epilogue.
- `narrator: 'Voz de los peregrinos'`; no invented speaker.
- The centre already exists when the mission opens (Plaza Circular, foundations, gallery). The player completes
  the Old Temple and then raises the New Temple; this is not a city founded from nothing, as Caral is.
- Act IV's `decline` is a presentation phase set when the tour completes; it adds no timed goal. The tour is
  the last required objective, and the fair going out and the fires dying show the documented outcome without
  inventing a closing ritual.

The briefing subtitle uses the mission window **c. 950–400 a.C.** (Burger 2019; Rick et al. 2009 agree on
the end); the period badge shows the full **Horizonte Temprano · 1200–200 a.C.** Both are intentional: the
mission covers the life of the ceremonial centre, as the dossier explains.

## Map

- 320 m `andes` transect since the Caral-quality pass: the heightfield, river, fords and positions were
  authored on 256 m (`CHAVIN_TRANSECT_SIZE`) and stretch by `CHAVIN_STRETCH`; the painted ground keeps its
  128 samples (one every ~2.5 m). Built by `scripts/build_chavin_heightmap.py`.
- Sequence: highland ridges → Huachecsa river → valley floor → ceremonial terrace → Mosna river → ridges.
  The Huachecsa runs west to east north of the terrace and joins the Mosna, which runs north to south past
  the temple's east flank (`CHAVIN_RIVER_PATH`; one ford over the Mosna east of the terrace).
- The site keeps its authored heightfield, river, fords and ceremonial terrace; the kit draws the temple
  by phases. `layout.terrain` is not used: under an authored site the heightfield is the only source, so the
  mission does not duplicate the river or the terrace.
- The works are anchored on Edificio B and Edificio A, not on `ref: 'site'` (the Plaza Circular): the crew
  must stand at the temple it is building. The quarries sit on the valley floor by the camp and the south
  apron, close to the site and reachable; their exact fronts are a game abstraction.

## Site phases

`ChavínPhase` and `CHAVIN_PHASE_PLAN` live in `src/model/defs/chavinCity.ts`.

| Phase                   | Stands                                                          |
| ----------------------- | --------------------------------------------------------------- |
| `old_temple_foundation` | Terraces, Plaza Circular, Edificio B foundation, gallery        |
| `old_temple_wings`      | Finished wings of the Old Temple; Edificio B still a foundation |
| `old_temple`            | Finished Edificio B / Templo Viejo                              |
| `new_temple_foundation` | Edificio A foundation; the south wing is gone                   |
| `new_temple_body`       | Finished Edificio A; the Portada and Plaza Mayor still wait     |
| `new_temple`            | Portada de las Falcónidas and Plaza Mayor                       |
| `apogee`                | Fair tents, pilgrims and the living centre                      |
| `decline`               | The fair goes out, the fires die and the centre empties         |

Heritage cards stand from their phase (`CHAVIN_HERITAGE_SINCE`), and their blockers only block once the
building exists. The hidden source GLB keeps the click proxies; the kit draws the visible city. The work
turns use `raisesPhase` and `grows: true` so the wings, Edificio B, Edificio A and the Portada rise while
the crew works (`ArchitectureCity.setRising` now follows the active kit city, not only Caral's).

## Economy

- `allowedBuildings`: `HOUSE`, `MILL`, `FARM`, `MARKET`; `allowedUnits`: `WORKER`, `SCOUT`.
- `startingEra: REGIONAL_STATES` is the internal tech level that `HistoricalPeriod.EARLY_HORIZON` maps to
  (`EARLY_HORIZON`/`EARLY_INTERMEDIATE` share it); the mission is 950–400 B.C. on every card and in the
  briefing, because the HUD prints the period, not the era (`statsPeriod` does the same for the end-of-match
  stats). `tests/defs.test.ts` enforces the mapping.
- No military: there is no documented Chavín–Paracas war.
- Technologies are filtered by period, civilization and the mission's `allowedTechs`, which must match the
  buildings the mission allows: only `irrigation_canal` and `chavin_pilgrimage` (both researched at the town
  centre). The loom needs an institute and silver metallurgy a smelter, which this mission never builds.
- **Offerings are food and labour, not silver.** The dossier records no silver as an offering; the opening
  offering (`a1_ofrenda`, 100 food in two loads) and the optional major offering (200 food) use the field
  card's deliver button. The 100 starting silver is only the fair's trade stock (the Mercado costs 40) and
  stands for the exotic goods of the long-distance exchange; `resources.mine` is 0.
- **Monumental projects (Caral pattern).** Each temple is a `gather` stockpile (160 stone/80 wood/120 food
  for the Old Temple; 220/110/160 for the New), a first `hold` with `awaitsCall` + `startsAt` on the temple's
  card, and two 20 s work turns that consume food and the store's stone and wood while `raisesPhase` grows the
  next piece. An empty Depósito pauses the turn, never resets or double-charges it. The opening 250 wood is
  spent by the Depósito, two andenes and the fair (190), so the stockpile's 80 wood is a real haul, not a
  free residual.
- The Depósito (`MILL`) is the project's store: `buildingDropTypes` gives it food, wood and stone; the centre
  keeps food and wood and the fair takes food, wood and silver, so the stone is carried to the Depósito.
- `chavin_pilgrimage` costs food and wood and grants +5 carrying capacity: the pilgrims bring porters and
  goods, an abstraction of the pilgrimage's labour and exchange.
- The opening offering waits for the arrival trigger: as a visible goal it opened with the mission and could
  be handed over before the column reached the ceremonial centre.
- The market is the game's abstraction for the pilgrimage fair and is labelled «Feria de peregrinos» in its
  card.

## Opening, briefing and closing

- Cinema intro (`introStyle: 'cinema'`, see the Tarapacá pilot): the ceremonial terrace by the Mosna
  (`cine-valle`, push-in); a campaign map painted from this terrain where the pilgrims' road to the temple
  and the Mosna road from the ford draw themselves from the mission's constants (`CHAVIN_BASE`,
  `CHAVIN_SITE_FOCUS`, `CHAVIN_RIVER_Z`, `CHAVIN_FORD_X`), with no enemy; pilgrims arriving at the Old
  Temple (`cine-plaza`, pan). It does not tell the decline. Stills:
  `node scripts/capture_cinema.mjs --mission=m2_chavin [--only=cine-plaza]`. The chapter-card stills use
  `capture_chavin_intro.mjs` (`old_temple`, `new_temple`, `decline`); the five-state contact sheet is
  generated by `node scripts/capture_chavin_works.mjs`.
- `MISSION_ART.m2_chavin` registers the mission's own art; the briefing never borrows another mission's
  image.
- Chapter cards use `intro-templo`, `intro-nuevo` and `intro-declive`; the epilogue uses `intro-declive`.
- Chapter-card captures are generated by `scripts/capture_chavin_intro.mjs`; the phase sheet by
  `scripts/capture_chavin_works.mjs`. Both are documented in `PROVENANCE.md` as game captures, never
  historical photographs.

## Tutorial

Eleven non-blocking steps: site, offering, Depósito, andenes, the Old Temple works, pilgrimage, fair, the New
Temple works, research, the great pilgrimage and the record. They advance on what the player does and never
repeat the briefing; the works steps explain the `startsAt` button and the store-fed turns.

## Art and provenance

- Source: `art-src/blender/chavin/chavin_lod0_clean.blend` / `chavin_lod1_clean.blend`.
- Kit builder: `scripts/blender/build_chavin_architecture_kit.py`.
- Pieces: Edificio A/B and foundations, Portada, Plaza, terraces and fair tent; LOD0/LOD1 per piece.
- The Lanzón scan remains removed; the game uses the project-owned reconstructed Lanzón.
- New manifests start `reviewed: false`; a human review records `reviewer`/`reviewedAt` before the Art
  gate can be marked Met.
- Intro render: `art-src/blender/site-intros/m2_chavin/m2_chavin.blend`, built by
  `scripts/blender/build_site_intro.py --mission=m2_chavin`, uses the Chavín heightmap and the site model
  with masonry materials, the circular court and figures. The record `m2_chavin-intro` was approved by a
  recorded human review; `MISSION_ART` uses the generated WebP and the in-engine captures remain evidence.
  Regenerate with
  `blender --background --python scripts/blender/build_site_intro.py -- --mission=m2_chavin`.

## Human art review

The kit and the four current in-engine site views were reviewed on 2026-11-17 and approved as a stylized
abstraction: the temple massing, Plaza Circular, Portada and pilgrim fair read at the RTS camera, with
representative rather than surveyed forms. Contact sheet:
[`../media/chavin-kit-review.webp`](../media/chavin-kit-review.webp). The approved campaign intro remains
`m2_chavin-intro`.

## Performance

- `scripts/bench_scene.mjs` includes the Chavín opening and late (apogee) views; `yarn bench:check`
  asserts both.
- Measured on 2026-12-09 after the 320 m stretch and the two temple projects (software, `--assert`):
  opening 365,208 triangles / 200 calls; late (apogee) 388,676 / 303 calls, both within the 450k / 600k
  budgets and their call caps. The ground cover still uploads only the chunks in view and far rigs draw the
  simplified geometry. `yarn bench:check` re-runs both views; the hardware re-run is pending (SwiftShader is
  not a GPU benchmark).

## Open items

1. The kit is a source-derived simplification; the exact construction sequence is debated. The new
   `old_temple_wings` and `new_temple_body` are inferred game stages, not a surveyed sequence.
2. Seasonal flood and the late-period details of the decline are not simulated. The `decline` phase removes
   the fair and stops the fires; it does not invent a closing ritual (Caral's sealing is documented, Chavín's
   is not).
3. The real-command bot reaches victory in ~22 min of simulated time (`campaign-playtest.spec.ts` locks it
   between 12 and 35 min): the two projects, the stockpiles and the pilgrimages approach the 30–40 minute
   target. A manual playtest is still pending.
4. Phase evidence: [`docs/media/chavin-works-2026-12-10.webp`](../media/chavin-works-2026-12-10.webp)
   shows the wings, the finished Old Temple, the Edificio A body, the New Temple with its Portada and the
   decline on the 320 m map. Regenerate it with `node scripts/capture_chavin_works.mjs`; the chapter cards
   were re-captured with `scripts/capture_chavin_intro.mjs`. The Chavín opening/late benches pass (see
   Performance).
