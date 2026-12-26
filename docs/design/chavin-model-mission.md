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

| Act | Reference stage                | Historical idea                                    | Mechanic                                                                                                                           | Site phase                       |
| --- | ------------------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| I   | Separate Mound                 | The community starts the first mound and gallery   | Depósito, stockpile, first work turn                                                                                               | `community` → `separate_mound`   |
| II  | Expansion, Consolidation       | U-shaped platforms and water management            | Chacras, dwellings by the Wacheqsa, platform turns, drainage gate, gallery hold                                                    | `expansion` → `consolidation`    |
| III | Consolidation, Black and White | Plazas, fine stone, galleries and the oracle       | Pottery and corral, fine-stone haul, stonework tech, Circular Plaza, first visitors, Portada, water rite, Lanzón, great pilgrimage | `plazas` → `black_white`         |
| IV  | Black and White, Support       | Apogee, ceremony, maintenance and loss of activity | Edificio A, pututos, exchange, patio groups, offering, tour, maintenance, closing                                                  | `apogee` → `support` → `decline` |

- Act objectives are hidden and revealed by triggers except Act I's opening goals.
- Acts open on a plaque without stopping play.
- Optional goals: the gallery visit (Act I) and the tour (Act IV). They never gate victory.
- **The quake** (Act IV): with the centre at its height the ground shakes, stones fall from the west face and the
  gallery and its drain are choked. A crew of six has 80 s before the aftershock: shoring the face first
  (`a4_apuntalar`, 45 s) saves it; clearing the gallery first (`a4_galeria`) brings the visitors and the drain back
  sooner (`CityDef.closure`), but the face falls and `a4_levantar` costs far more stone. Both end in the support walls.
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

| Phase            | Stands                                         |
| ---------------- | ---------------------------------------------- |
| `community`      | Dwellings, masons' camp; no temple             |
| `separate_mound` | First mound / Edificio B foundation            |
| `expansion`      | U-shaped wings                                 |
| `consolidation`  | Finished Edificio B                            |
| `plazas`         | Circular Plaza                                 |
| `black_white`    | Edificio A foundation, Portada and Plaza Mayor |
| `apogee`         | Finished Edificio A, fair and pilgrims         |
| `support`        | Maintenance works                              |
| `decline`        | The fair goes out and the fires die            |

Every piece's `since`/`until` must be in the plan (tested). `raisesPhase` is presentation only: each work
turn also has a `site_phase` trigger effect. Heritage cards stand from their phase
(`CHAVIN_HERITAGE_SINCE`), and the canal gate card (`chavin_canal`) stands from the opening, locked
until Act II.

## Economy

- `allowedBuildings`: `HOUSE`, `MILL`, `FARM`, `SAWMILL` (pottery), `INSTITUTE` (llama corral), `SMELTER` (bone and
  shell workshop), `MARKET`. `allowedUnits`: `WORKER`, `SCOUT`.
- `MILL` is the Depósito: it takes food, wood and stone; the work turns consume from it.
- Three explicit stockpiles (first mound, expansion, plazas) plus work-turn material consumption for the
  later stages. Quantities are game numbers, not measured volumes.
- No shicras, no irrigation tech, no silver mine. The silver the visitors leave is the
  game's abstraction of long-distance goods (spondylus, obsidian, fine ceramics), not literal silver.
- Chacras feed the crews. No andenes: no Formative agricultural terraces are documented at Chavín, so neither
  the FARM nor the terrain shows them. The chacra grows potato, quinoa and a little maize.
- `chavin_stonework` replaces `chavin_pilgrimage`: the Lanzón is a gallery, not a technology.

## The living city

`CHAVIN_CITY` wakes with the first mound (the shared `City` system; Burger 2019 describes country people moving in
around the centre to provide for it and its visitors).

| Part           | Evidence                                                                                                                                                              | In the game                                                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Dwellings      | Wacheqsa: cane and mud; above that quarter, rooms of stone and mud with alleys (Mesía Montenegro 2023). La Banda: rooms about a stone patio (Rosenfeld 2023)           | Three levels that improve near a river, with food, then bowls and a workshop near           |
| Llamas         | Bones turn from deer to llama (Miller and Burger 1995)                                                                                                                | Corral: a feast and the bone carvers take llamas                                            |
| Bowls          | A midden of large meals with over half bowls (Mesía Montenegro 2023)                                                                                                  | Pottery: dwellings and feasts take bowls                                                    |
| Bone and shell | La Banda's workshop: 152 worked bones (Rosenfeld 2023); unfinished Spondylus beads (Burger 2019)                                                                      | Workshop: takes llamas and the visitors' goods; its pieces are the offering                 |
| Visitors       | Pilgrimage is an interpretation                                                                                                                                       | Groups with a countdown; received, they leave goods and the renown rises; ignored, it falls |
| Drainage       | The canals drained the rain; supply is a hypothesis                                                                                                                   | The gate must stay open; the dwellings drink from the rivers                                |

An improving dwelling is rebuilt over its old rooms before the player's eyes (`homes.builders`, `HomeWorks`), as in
Caral. The superposed quarters of the Wacheqsa are documented; the household at work and the patio's works are not.

Up to six neighbours leave the dwellings for the nearest river bank (`homes.rivers`) or workshop and wear the ground
of the riverside quarter (`CityDef.streets`). Presentation only, never by an altar.

Families per dwelling, quantities, times, group sizes, renown and the pottery's and corral's plans are the game's.
The visitors on the road are the group the panel counts, with a llama for every three or so.

## Water and galleries

- `MissionCanal` with `irrigation: false`: the gate drains the terrace and carries the ritual water.
  The same gate is opened in Act II, closed and reopened for the Act III water rite, and kept open.
- The wet-season event follows the drainage objective. No water-level simulation is added: the
  sequence is an authored abstraction of a much larger hydraulic network.
- Galleries are places: a worker hold clears and ventilates the first gallery; a priest-led hold in the
  Lanzón gallery is the oracle milestone. The player trains the specialist at the communal seat once the
  Portada stands (`unitTraining`); the place, the cost and the time are the game's.

## Pilgrims, ceremony and pututos

- Visitors come in groups of 6, 9 and 12 as the plaza, the Portada and the Edificio A stand; see «The living city».
- The exchange is the `MARKET` labelled «Ramadas de intercambio»: with it each group leaves half as much again. No
  market or fair is attested; the goods are.
- The pututu cue is a synthesized conch-trumpet sound in `AudioEngine` (`pututu()`), fired by the
  `ritual` effect's `sound: 'pututu'`. It is not a recording and no specific ceremony is invented.
- No Chavín–Paracas war: the enemy seat is inactive and shares the player's civilization.

## Opening, briefing and closing

- Play opens close to the community (`openingSeat`, height 60 instead of 85): a 4.5 s flight from the terrace that
  waits for the title card. The dwellings, the Wacheqsa, the local quarry and the terrace are known ground
  (`start.explored`): the community has worked them for generations, so no goal asks to find them.
- Act I runs one way: the Depósito in its ring between the dwellings and the quarry, the stockpile beside it, and
  then the terrace, where the camera glides when the materials are in. It used to send the crew east to explore
  the terrace, back west for the store and the quarry, and east again.
- Cinema intro with three beats: the confluence and terrace, the community and the rivers, the work
  ahead. Existing in-engine captures are reused.
- Chapter cards: Act II, III and IV. Each takes leave of the act before it in one line that names its basis (`closing`).
- Farewell: the mission won, the camera goes over the riverside dwellings, the bone and shell workshop, the Circular
  Plaza and the temple before the epilogue (`farewell`, `FarewellTour`), counting what the player really raised.
- Epilogue: the documented decline; the community remains.
- Briefing, Codex, dossier and certainty table all state the chronology debate and the abstractions.

## Tutorial

Fifteen non-blocking steps in the «Cómo se juega» panel. They only explain controls and the city; the story is
told by the community's voice in the middle of the screen.

## Persistence and compatibility

- `SAVE_VERSION` 51 drops m2 saves from before the living city: their later works would wait for goals never opened.
- `SAVE_VERSION` 39 drops m2 saves from the old pilgrim-camp mission; the new sequence cannot be placed
  in them.
- The mission id, campaign gate and progress key are unchanged.

## Tests

- `tests/chavin-acts.test.ts`: the four-act flow, the empty-store pause and the phase restore.
- `tests/chavin-city.test.ts` and `tests/site-crew-group.test.ts`: dwellings, drainage, visitors and workshops.
- `tests/chavin-architecture-kit.test.ts`: phase plan, layout frame and phase-name consistency.
- `tests/campaign.test.ts`: community opening, stockpiles, water objectives, priest-led Lanzón, late
  pilgrims and tech allowlist.
- `tests/e2e/chavin-campaign.spec.ts`: site/kit loading, the four acts and the briefing/tutorial.
- `tests/e2e/campaign-playtest.spec.ts`: real-command playtest.
- `tests/save-migrations.test.ts`: the v38 → v39 drop.

## Status

The mission data, site phases, canal gate, tutorial, tech replacement, pututu cue and save migration
are implemented. The automated no-cheat playtest completes every required objective and the
documented decline in **25 and 33 min of simulated time** in two runs (band 12-40; it was 54 before the living city, whose growing
population raises the works faster). No human playtest has been timed yet. The chapter-card and epilogue captures were regenerated on the new phases
(`capture_chavin_intro.mjs`); human art review of the captures is pending and the existing kit pieces
are reused.

## Building scale

`MissionDef.buildingScale` (`CITY_BUILDING_SCALE`, shared by the four pre-Inca cities) raises the player's buildings larger than their kind: the communal seat 1.5, the
store, workshops and exchange 1.22, the dwellings 1.12. Model, footprint, spacing and door reach grow together,
the opening dwellings stand on a wider ring (10 m) with a lane beside the seat, and the opening groves keep 20 m
from it so no crown hides the village. The sizes are a game choice: no published room measurements were found.
A building saves its scale, so a match begun before this keeps its town. The mission's other numbers are the same.
