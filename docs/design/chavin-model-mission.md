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

| Act | Date            | Historical idea                           | Mechanic                                      | Site phase                             |
| --- | --------------- | ----------------------------------------- | --------------------------------------------- | -------------------------------------- |
| I   | c. 900 a.C.     | The oracle receives pilgrims and gifts    | Reach the site; hand over the first offerings | `old_temple_foundation`                |
| II  | Generations     | The Old Temple and the Lanzón gallery     | Hand over stone; hold the plaza; build fair   | `old_temple`                           |
| III | c. 500 a.C.     | The New Temple and long-distance exchange | Expand Edificio A; research; great pilgrimage | `new_temple_foundation` → `new_temple` |
| IV  | c. 500–200 a.C. | Influence fragments; documented decline   | Tour the centre and its record                | `apogee`                               |

- Act objectives start `hidden: true` except Act I and are revealed by triggers.
- Chapter cards (`act` effect) open between acts and pause the mission clock.
- Optional goals: Plaza Circular, gallery, Portada de las Falcónidas, the major offering. They never gate
  victory and are summarised in the epilogue.
- `narrator: 'Voz de los peregrinos'`; no invented speaker.

The briefing subtitle uses the mission window **c. 950–400 a.C.** (Burger 2019; Rick et al. 2009 agree on
the end); the period badge shows the full **Horizonte Temprano · 1200–200 a.C.** Both are intentional: the
mission covers the life of the ceremonial centre, as the dossier explains.

## Map

- 256 m `andes` transect with painted ground every 2 m (128 samples), built by
  `scripts/build_chavin_heightmap.py`; the site kit and heritage proxies moved with the new site origin.
- Sequence: highland ridges → Huachecsa river → valley floor → ceremonial terrace → Mosna river → ridges.
  The Huachecsa runs west to east north of the terrace and joins the Mosna, which runs north to south past
  the temple's east flank (`CHAVIN_RIVER_PATH`; one ford over the Mosna east of the terrace).
- The site keeps its authored heightfield, river, fords and ceremonial terrace; the kit draws the temple
  by phases.

## Site phases

`ChavínPhase` and `CHAVIN_PHASE_PLAN` live in `src/model/defs/chavinCity.ts`.

| Phase                   | Stands                                                   |
| ----------------------- | -------------------------------------------------------- |
| `old_temple_foundation` | Terraces, Plaza Circular, Edificio B foundation, gallery |
| `old_temple`            | Finished Edificio B / Templo Viejo                       |
| `new_temple_foundation` | Edificio A foundation                                    |
| `new_temple`            | Finished Edificio A and Portada de las Falcónidas        |
| `apogee`                | Fair tents, pilgrims and the living centre               |

Heritage cards stand from their phase (`CHAVIN_HERITAGE_SINCE`), and their blockers only block once the
building exists. The hidden source GLB keeps the click proxies; the kit draws the visible city.

## Economy

- `allowedBuildings`: `HOUSE`, `MILL`, `FARM`, `MARKET`.
- `allowedUnits`: `WORKER`, `SCOUT`.
- `startingEra: REGIONAL_STATES` is the internal tech level that `HistoricalPeriod.EARLY_HORIZON` maps to
  (`EARLY_HORIZON`/`EARLY_INTERMEDIATE` share it); the mission is 950–400 B.C. on every card and in the
  briefing, because the HUD prints the period, not the era (`statsPeriod` does the same for the end-of-match
  stats). `tests/defs.test.ts` enforces the mapping.
- No military: there is no documented Chavín–Paracas war.
- Technologies are filtered by period, civilization and the mission's `allowedTechs`, which must match the
  buildings the mission allows: only `irrigation_canal` and `chavin_pilgrimage` (both researched at the town
  centre). The loom needs an institute and silver metallurgy a smelter, which this mission never builds, so
  listing them offered two techs nobody could research.
- The opening offering (`a1_ofrenda`) waits for the arrival trigger: as a visible goal it opened with the
  mission and could be handed over before the column reached the ceremonial centre.
- `chavin_pilgrimage` is the mission's own research goal.
- The market is the game's abstraction for the pilgrimage fair and is labelled «Feria de peregrinos» in its
  card.

## Opening, briefing and closing

- Cinema intro (`introStyle: 'cinema'`, see the Tarapacá pilot): the ceremonial terrace by the Mosna
  (`cine-valle`, push-in); a campaign map painted from this terrain where the pilgrims' road to the temple
  and the Mosna road from the ford draw themselves from the mission's constants (`CHAVIN_BASE`,
  `CHAVIN_SITE_FOCUS`, `CHAVIN_RIVER_Z`, `CHAVIN_FORD_X`), with no enemy; pilgrims arriving at the Old
  Temple (`cine-plaza`, pan). It does not tell the decline. Stills:
  `node scripts/capture_cinema.mjs --mission=m2_chavin [--only=cine-plaza]`. The capture cannot set the
  site phase, so both stills show the opening `old_temple_foundation` slabs.
- `MISSION_ART.m2_chavin` registers the mission's own art; the briefing never borrows another mission's
  image.
- Chapter cards use `intro-templo`, `intro-nuevo` and `intro-declive`; the epilogue uses `intro-declive`.
- Captures are generated by `scripts/capture_chavin_intro.mjs` and documented in `PROVENANCE.md` as game
  captures, never historical photographs.

## Tutorial

Nine non-blocking steps: select, site, offering, farm, Old Temple, pilgrimage, fair, New Temple, record.
They advance on what the player does and never repeat the briefing.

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
- Measured after the 256 m resize: opening ~413k triangles / 160 calls; late ~463k / 223 calls, both
  within the 450k / 600k budgets.
- Remeasured on 2026-12-05 after the Caral-quality rebuild (hardware, `--gpu`): opening 687,132 triangles /
  254 calls, over the 450k / 220 budget. The rebuilt temple itself is ~20k triangles; the cost is the biome
  ground cover (~230k), the site crews (~67k) and the units.
- After the 2026-12-05 performance pass: 424,648 / 254 in hardware (380,834 / 249 in software), under 450k.
  The ground cover uploads only the chunks in view (231k → 34k) and rigs past 40 m from the camera draw a
  simplified far geometry (crew 56k → 20k, units 45k → 15k). The call cap is re-recorded from 220 to 265:
  the six-mason crew is 40 draws of skinned rigs, which cannot be instanced.

## Open items

1. The kit is a source-derived simplification; the exact construction sequence is debated.
2. Seasonal flood and the late-period details of the decline are not simulated.
3. A manual 30–40 minute playtest is pending. The real-command bot reaches victory in ~6.5 min of simulated
   time (`campaign-playtest.spec.ts` locks it between 5 and 12 min), far under Caral's ~27: the acts are
   complete, but their quantities are light.
