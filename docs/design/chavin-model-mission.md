# Chavín model mission (m2 redesign)

Design and status for `m2_chavin` as a construction mission in the Caral pattern
([`model-mission-pattern.md`](./model-mission-pattern.md)). The historical facts and their certainty
live in [`docs/historia/campanas/chavin.md`](../historia/campanas/chavin.md); this document is the
mission implementation contract, while the scene and site design is in
[`chavin-sacred-site.md`](./chavin-sacred-site.md).

## Goals

1. **Build the centre, do not arrive at it.** The player starts as a local community on the west side of
   the Mosna terrace and raises the ceremonial centre over generations.
2. **One historical problem, one mechanic per act.** Stone hauling and the Depósito (I), drainage and
   galleries (II), plazas, fine stone and the oracle (III), ceremony, exchange and maintenance (IV).
3. **Follow the archaeological sequence, not the old two-temple labels.** The act backbone is Kembel's
   five-stage model (Separate Mound, Expansion, Consolidation, Black and White, Support),
   compressed and labelled as a model. The Circular Plaza's date is debated and is not presented as
   settled.
4. **End with the documented outcome.** The centre loses its ceremonial function around 500–400 BC; the
   community stays. No invented war, invasion, ruler or closing ritual.

## Mission structure

Four acts in one `MissionDef` (`src/campaign/defs/missions/m2_chavin.ts`).

| Act | Reference stage | Historical idea | Mechanic | Site phase |
| --- | --- | --- | --- | --- |
| I | Separate Mound | The community starts the first mound and gallery | Quarry, Depósito, stockpile, first work turn | `community` → `separate_mound` |
| II | Expansion, Consolidation | U-shaped platforms and water management | Platform turns, drainage gate, gallery hold, chacras | `expansion` → `consolidation` |
| III | Consolidation, Black and White | Plazas, fine stone, galleries and the oracle | Fine-stone haul, stonework tech, Circular Plaza, Portada, water rite, Lanzón, great pilgrimage | `plazas` → `black_white` |
| IV | Black and White, Support | Apogee, ceremony, maintenance and loss of activity | Edificio A, pututos, fair, tour, maintenance, closing | `apogee` → `support` → `decline` |

- Act objectives are hidden and revealed by triggers except Act I's opening goals.
- Chapter cards open between acts and pause the mission clock.
- Optional goals: the gallery visit (Act I), the first visitors (Act III) and the major offering
  (Act IV). They never gate victory.
- The narrator is «Voz de la comunidad»; no ruler or priest is named.

## Map

- 320 m `andes` transect (`CHAVIN_MAP_SIZE`), 256 m heightfield stretched by `CHAVIN_STRETCH`, painted
  ground at 128 samples, `unitSpeedScale: 0.9` (documented 320 m exception).
- Sequence: highland ridges → Wacheqsa → valley floor → ceremonial terrace → Mosna → ridges. The
  Wacheqsa runs west to east north of the terrace and joins the Mosna, which runs north to south past
  the east flank; one ford crosses the Mosna.
- The community base is the west residential sector; the ceremonial terrace is the site. The exact
  residential plan is an abstraction (La Banda is documented across the Mosna).
- Two abstract stone sources: the local quarry on the west slope and the fine-stone quarry on the
  north-west edge, a long haul away. Their real fronts are not mapped.
- The drainage canal runs from the Wacheqsa, past the terrace, to the Mosna; its gate is the authored
  point and its trace is representative (Bustamante, Crousillat and Rick 2021).
- The heightfield is kept: the confluence, terrace and slopes are already coherent with the documented
  setting. Corrections are mission anchors, labels, roads and canteras, not a new survey.

## Site phases

`CHAVIN_PHASE_PLAN` lives in `src/model/defs/chavinCity.ts`:

`community → separate_mound → expansion → consolidation → plazas → black_white → apogee → support → decline`

| Phase | Stands |
| --- | --- |
| `community` | Dwellings, masons' camp; no temple |
| `separate_mound` | First mound / Edificio B foundation |
| `expansion` | U-shaped wings |
| `consolidation` | Finished Edificio B |
| `plazas` | Circular Plaza |
| `black_white` | Edificio A foundation, Portada and Plaza Mayor |
| `apogee` | Finished Edificio A, fair and pilgrims |
| `support` | Maintenance works |
| `decline` | The fair goes out and the fires die |

Every piece's `since`/`until` must be in the plan (tested). `raisesPhase` is presentation only: each work
turn also has a `site_phase` trigger effect. Heritage cards stand from their phase
(`CHAVIN_HERITAGE_SINCE`), and the canal gate card (`chavin_canal`) stands from the opening, locked
until Act II.

## Economy

- `allowedBuildings`: `HOUSE`, `MILL`, `FARM`, `MARKET`. `allowedUnits`: `WORKER`, `SCOUT`.
- `MILL` is the Depósito: it takes food, wood and stone; the work turns consume from it.
- Three explicit stockpiles (first mound, expansion, plazas) plus work-turn material consumption for the
  later stages. Quantities are game numbers, not measured volumes.
- No shicras, no irrigation tech, no silver mine. The silver granted with the great pilgrimage is the
  game's abstraction of long-distance goods (spondylus, obsidian, fine ceramics), not literal silver.
- Chacras feed the crews. No andenes: no Formative agricultural terraces are documented at Chavín, so neither
  the FARM nor the terrain shows them. The chacra grows potato, quinoa and a little maize.
- `chavin_stonework` replaces `chavin_pilgrimage`: the Lanzón is a gallery, not a technology.

## Water and galleries

- `MissionCanal` with `irrigation: false`: the gate drains the terrace and carries the ritual water.
  The same gate is opened in Act II, closed and reopened for the Act III water rite, and kept open.
- The wet-season event follows the drainage objective. No water-level simulation is added: the
  sequence is an authored abstraction of a much larger hydraulic network.
- Galleries are places: a worker hold clears and ventilates the first gallery; a priest-led hold in the
  Lanzón gallery is the oracle milestone. The priest arrives by `reinforce` when the late architecture
  justifies it.

## Pilgrims, ceremony and pututos

- Caravans arrive after the centre stands (Act III visitors and great pilgrimage, Act IV fair).
- The exchange is the `MARKET` labelled «Ramadas de intercambio» plus a two-worker exchange hold: building
  the space alone is not the exchange. No market or fair is attested; the goods are.
- The pututu cue is a synthesized conch-trumpet sound in `AudioEngine` (`pututu()`), fired by the
  `ritual` effect's `sound: 'pututu'`. It is not a recording and no specific ceremony is invented.
- No Chavín–Paracas war: the enemy seat is inactive and shares the player's civilization.

## Opening, briefing and closing

- Cinema intro with three beats: the confluence and terrace, the community and the rivers, the work
  ahead. Existing in-engine captures are reused.
- Chapter cards: Act II, III and IV.
- Epilogue: the documented decline; the community remains.
- Briefing, Codex, dossier and certainty table all state the chronology debate and the abstractions.

## Tutorial

Twelve non-blocking steps: crew, site, Depósito, stone, first mound, water, gallery, chacras, plaza,
Lanzón, pututos and the final tour. They advance on what the player does and never repeat the briefing.

## Persistence and compatibility

- `SAVE_VERSION` 39 drops m2 saves from the old pilgrim-camp mission; the new sequence cannot be placed
  in them.
- The mission id, campaign gate and progress key are unchanged.

## Tests

- `tests/chavin-acts.test.ts`: the four-act flow, the empty-store pause and the phase restore.
- `tests/chavin-architecture-kit.test.ts`: phase plan, layout frame and phase-name consistency.
- `tests/campaign.test.ts`: community opening, stockpiles, water objectives, priest-led Lanzón, late
  pilgrims and tech allowlist.
- `tests/e2e/chavin-campaign.spec.ts`: site/kit loading, the four acts and the briefing/tutorial.
- `tests/e2e/campaign-playtest.spec.ts`: real-command playtest.
- `tests/save-migrations.test.ts`: the v38 → v39 drop.

## Status

The mission data, site phases, canal gate, tutorial, tech replacement, pututu cue and save migration
are implemented. The automated no-cheat playtest completes all twenty required objectives and the
documented decline in **54 min of simulated time** (band 12-60): above the 30-40 min target, recorded as
an exception because the bot hauls inefficiently and the campaign has four construction acts. A human
playtest may be shorter. The chapter-card and epilogue captures were regenerated on the new phases
(`capture_chavin_intro.mjs`); human art review of the captures is pending and the existing kit pieces
are reused.
