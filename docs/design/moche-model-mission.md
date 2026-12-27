# La Ciudad de las Huacas model mission

Design and status of `m3_moche_recuay`, the Moche mission of La Senda del Sol. It follows the model-mission
pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign quality bar
([`campaign-quality-bar.md`](./campaign-quality-bar.md)). The historical facts and their certainty live in
[`docs/historia/campanas/moche_recuay.md`](../historia/campanas/moche_recuay.md) and
[`docs/historia/civilizaciones/moche.md`](../historia/civilizaciones/moche.md); this document only references
them.

## The historical problem

Moche society built one of the great urban and ceremonial centres of the Early Intermediate Period on an
arid coast, with irrigation agriculture, adobe monumental architecture, craft workshops and long-distance
exchange. The mission's mechanic is the making of that centre: water for the fields, adobes for the huacas,
workshops for the city and goods for the exchange. Recuay is a contemporary highland neighbour with an
attested armed component on the southern frontier (Lau 2004; Proulx 1982; Wilson 1988), not an invader of the
Huacas de Moche: the player climbs to the sierra road and fights there, and no band is ever sent to the valley.

## Audit (2026-12) and what changed

Before this pass the mission had a real adobe and monument economy, but several systems were only
representational:

- The canal was one trace with one binary gate. `a1_campos` counted plots up to 52.5 m from the canal
  while irrigation reached 17.5 m, so the goal could be met with unwatered fields, and the gate was never
  touched again.
- The ceramic and textile «workshops» were renamed dropsites with no production (the ceramic one did
  not even accept clay); the metallurgy was a +10 % attack technology.
- The exchange was a 20 s caravan hold that consumed nothing, and the market never took part.
- Three «store food» goals and two build-count goals padded Act III; the drought only arrived after the
  exchange.

This pass adds a branch network with a finite shared flow, moves the field goals inside the real reach,
gives each workshop a batch that consumes raw materials, replaces the fake hold with a caravan supply
and a craft hand-over, and re-cuts the acts around those mechanics. The flow is a capacity/demand share,
not a flow simulation, and it is uniform among connected plots: what differentiates a field is its
distance to the trace, whether its branch is open, and the season. The workshops' products are named
goods (`ObjectiveDef.yields`) read back from the completed work turn, not a second inventory:
`Mission.craftedGoods()` derives the basket from the objective state the save already carries, so a
restored save cannot duplicate it. District bonuses were left out on purpose: they would duplicate the
four-resource economy.

## Redesign (2026-12-22)

The mission was a list of works and waits: ten "bring a crew and hold" goals, 17.6 bot minutes storing 800 food,
no threat and an optional fight. It now follows Tambotoco's rules
([`tambotoco-rediseno-propuesta.md`](./tambotoco-rediseno-propuesta.md)): no act repeats the previous one's
mechanic, the environment is the rival until Act IV, every loss is real but recoverable, and what the game adds is
said on screen or in the dossier.

## The living city

Moche is the project's trial of a city builder with a frontier: the player keeps a city alive, and the huacas, the
trade and the warriors all come out of how well it lives. The system is `MissionDef.city` (`src/campaign/City.ts`)
and only Moche uses it.

- **Dwellings.** Each Vivienda improves on its own in 40 s of good life (`CityHomes`): quincha house (1 family) →
  adobe compound (2: food, an open canal within 18 m) → great compound (3: also vessels and a workshop within 40 m).
  Each level also raises the population limit. One that lacks what its level needs for 170 s falls back; the El Niño
  rain is shorter, so shutting the gate costs none.
  An improving dwelling is rebuilt over its old rooms before the player's eyes (`homes.builders`, `HomeWorks`).
- **Farewell.** The mission won, the camera goes over the dwellings (counted), the workshops, the Luna and the Sol
  before the epilogue (`farewell`, `FarewellTour`); it can be skipped.
- **Neighbours.** Up to six figures go from the dwellings to the acequia, with a clay jar, or to a workshop, and wear
  the ground (`streets`, `Neighbours`). With the gate shut nobody goes for water.
- **Crossings** (`canal.crossings`): logs and trodden earth over the channel, three on the main canal and one on each
  acequia, invented by the game. People go round to them; the water stays walkable (`Pathfinder.setWaded`).
- **Place.** The main canal waters the west edge of the residential sector and the workshops lie east of it; the
  city's acequia brings both together. A label beside the cursor says what a spot has while a dwelling is placed. A
  workshop works 4 % faster per family within 40 m, up to 50 %.
- **Staying.** The victory screen offers to go on in the city (`Mission.stay`): it keeps living with no goals left,
  and it can be saved.
- **Needs.** The city needs water (the canal's share), food (0.11 a second per family) and, from Act III, vessels. The wellbeing bar drifts toward their weighted sum.
- **What it changes.** At 60 or more a worker joins every 50 s while there is housing; under 25 one leaves. The
  huaca works run between 0.6× and 1.4× with it. Discontent alone never loses the mission: six workers stay.
- **Hunger and thirst** (`CityDef.hardship`, `src/campaign/CityHardship.ts`; only Moche for now). An empty store is
  announced after 4 s and stops the workshops. After 45 s without food, or 240 s without water (longer than the rain),
  a dwelling empties every 18 s and takes a worker with it. Once fed, an empty dwelling fills again in 40 s. A city
  with every dwelling empty for 60 s is lost. A load that reaches an empty store only forgives the instant it lasts.
  Measured with the bot (2026-12): no dwelling emptied in a normal game; four after a 2 min famine, back
  in about 2 min; the mission lost 4.5 min into a famine without end.
- **Two crises with a choice.** After the rain the low ground by the canal is mud for 110 s: four workers can sow it in
  25 s for 300 food a minute later, while the temple waits for the same hands. Once the Sol has its first body, sand walks for
  150 s over the fields that drank first: five workers clear it in 40 s, or two new chacras by the other acequia
  give the old ones up. Undecided, the sand buries up to three. Only hands taken off their trade count (`handsFree`).
  With the bot (2026-12): won in 18.2 min taking both on, in 20.9 min ignoring them.
- **Disasters are seen where they happen** (`MissionLayout.hazards`, `src/rendering/HazardLayer.ts`): brown water
  covers the fields while the gate stands open under the rain and drains once it is shut; it leaves mud that is sown,
  grows or cracks; the dune buries furrows and acequia. Fields without water turn to straw (`FieldWither`). A hungry
  house has no smoke; an empty one loses its roof, and its people walk out of the valley (`LeavingFamilies`): figures,
  not units, standing for people the city has already lost.
- **Workshops.** They work on their own while they have materials and room in the store; the card in the building
  panel stops and resumes them. Pottery fills houses and caravans, the loom makes textiles, the forge metal pieces.
- **Warriors.** With a Casa del guerrero, metal pieces equip warriors and textiles honderos, above a reserve of 4.
- **Road.** With a Plaza at each end, the idle caravans travel by themselves: two vessels bring ore and timber, once the store holds
  more than the six the city keeps. The road pays only by barter.

The rates live in `MOCHE_CITY`; they are game numbers, not historical estimates.

## Acts

| Act                             | Player action                                                                                                                                                                  | Decision or threat                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I · El valle y el agua          | Open the main gate; give the first turn of water to the community (2 workers) or the adobe makers (100 clay); sow three plots; build the Depósito                              | The other sector stays shut until Act III                                                                                                                  |
| II · Los constructores de adobe | The city wakes; free the caravan held on the road while the crews stock clay, timber and food; answer the El Niño rain; close the Templo Viejo and raise the Nuevo in one work | Uncovered adobes and an open gate cost materials and two chacras; with the gate shut the city goes thirsty                                                 |
| III · La ciudad de las huacas   | Sixteen families living well, the three workshops' stores, a Plaza at each end of the road, the Sol's body and summit                                                          | The post is raided, 25 s after the road opens and 110 s after each raid beaten, until the player buys the pass (vessels and textiles, 4 Recuay allies) or storms the quebrada camp (ore) |
| IV · La ruta de la sierra       | 75 s to muster, the battle for the post in two blows (5 clubs, then 4 more with the 3 slingers 60 s later), the renewed friezes with the community in the plaza                                                                                   | A host of 12 in all; four more by the quebrada if the camp was left standing                                                                                      |

Optional: visit the Huaca de la Luna; open the acequia that waited; learn the Moche metallurgy.

No band is ever sent against the valley or the huacas. The ending is a transformation, not a conquest.

## Map

A 320 m transect generated by [`scripts/build_moche_heightmap.py`](../../scripts/build_moche_heightmap.py),
authored on a 192 m frame and stretched ×1.25 (`MOCHE_STRETCH`):

- **Pacific shore and beach** (west), with a low fishing hamlet on the shore.
- **Moche river** from the north-east to the sea, north of the huacas, with one ford.
- **Irrigated valley fan** (west and centre): a grid of plots with earth borders and fallow plots, the clay
  bank among the fields, algarrobo and riverside willows.
- **Huacas terrace** (centre-east): Huaca del Sol west, Plaza 1 and the Huaca de la Luna east, the urban core
  between and south of them, Cerro Blanco rising behind the Luna.
- **Dry quebrada and Andean foothills** (south-east), the sierra route and the Recuay camp.

Painted ground uses `MOCHE_GROUND` (beach sand, valley grass and dirt, Huacas terrace dirt, clay, foothills
rock) sampled at 128 × 128 over 320 m. The worker crosses in ≈2:09 of game time (1:26 real): it
follows the shared campaign walk ([`model-mission-pattern.md`](./model-mission-pattern.md) §3). The heightfield keeps 257 samples over the 320 m map.

## Site

`moche_site` draws the Huacas del Sol y de la Luna from the shared Moche kit
([`moche-chimu-sites.md`](./moche-chimu-sites.md)); its heritage proxies, blockers, corridor and construction
keepout follow the same layout, and `houseZones` reserve the residential sector for the player's dwellings.
The huacas are rebuilt by phase ([`moche-sacred-site.md`](./moche-sacred-site.md)):
`old_temple → adobe_yard → new_temple_fill → new_temple → sol_first → sol_second → renovation → late`.
The Templo Nuevo is a separate volume **east** of the old one (Uceda and Morales 2010), not a renamed same
spot; the fill stays as the buried core. The Sol has its own work turns. `MOCHE_PHASE_PLAN` drives the
pieces (`since`/`until`/`grows`), and the work turns raise the phase with `raisesPhase`.

## Economy and units

- **Water network.** The canal is an authored path from the river intake past the huacas' west side into
  the fields (`MissionCanal.path`), with the gate as the Act I mechanic (`canal_open`, heritage
  `moche_canal`) and an irrigation reach of 14 m, so where the player sows along the trace matters. Two
  secondary acequias (`MissionCanal.branches`, each with its own sluice gate and `canal_open` objective)
  feed the community's fields and the city's southern sector: one in Act I and the other in Act III, in the
  order the player chose. The river carries water
  for `capacity` plots: every connected field beyond it lowers the irrigation share of all of them, so
  opening a branch, sowing more fields or losing a field changes the harvest. There is no flow
  simulation: the abstraction is a capacity/demand share, deterministic and save-safe. The canal card
  lists each gate and the current share; the farm panel shows the resulting bonus.
- **Adobe chain (Caral pattern, Moche material).** Clay is gathered from the clay bank (the `stone` resource
  slot of `well` nodes: there are no stone quarries for the huacas), which the HUD calls «Arcilla» here. Three
  authored banks stand inside the `a2_acopio` ring, so the circled ground always has clay to dig whatever the seed
  scatters. Each monumental turn is a `hold` with `consume.materials` and `raisesPhase`; an empty store pauses the
  turn without resetting or double-charging it. Pottery uses the same clay, so the player chooses between both.
- **A ring for every open goal** (`Mission.ringGoals`). The focused one (the panel's top row, or the row the player
  clicks) is bright and the rest are faint, so leaving the caravan for later does not hide where the next goals
  are. Goals on the same ground share one circle. `?rings=all` draws them all at full strength for debugging. A work turn's ring also waits for its whole `requiresAll` gate, so a card that
  would refuse the call does not ask the player to walk there.
- **Works turns.** The Luna's fill and Templo Nuevo in one, the Sol's first body, its summit and the frieze
  renovation, each called from the huaca's card. Quantities are game numbers, not volumes.
- **Workshops.** The ceramic workshop is a `SMELTER`, the textile one a `SAWMILL`, the metal one an `ARSENAL` and
  the barracks the «Casa del guerrero»; the market is the «Plaza de intercambio» (`market_moche`). Cotton is the
  engine's plant-fibre slot (`wood`), the same abstraction Caral documents for its nets. Silver is the game's metal,
  not a claim that Moche used money: vessels are bartered on the road.
- **Recuay.** The camp is a scripted force (`enemy.economy: false`, `enemy.attacks: false`); every band is sent by
  a trigger, and always to the road or its quebrada. They field the Recuay warrior and honderos.
- Moche workers, warriors and hondero (ranged) units; `UnitKind.MUSKETEER` is the project's legacy ranged
  id and renders as a hondero with a sling, not a firearm. No bow, no firearms, horses or engines.
- The narrator is an anonymous **Voz de los valles moche**: no Moche or Recuay ruler is known, so the mission
  invents no name. Four voices speak by their trade (water sharer, adobe maker, priestess, caravan guide).

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`): the huacas at dusk; a campaign map with the canal path and the clay
  haul; the plaza and the works. It does not tell the outcome: the act cards and the epilogue do.
- `MISSION_ART` (`m3_moche_recuay` → `media/moche/intro-valle.webp`) and the briefing use the valley capture.
- Victory: the feast and the final wait complete; the epilogue (`media/moche/intro-epilogo.webp`)
  narrates the fragmentation toward 800–850 AD. Defeat: the valley base is lost.

## Tutorial

Eleven non-blocking steps, from the canal to the frieze renovation. They explain each choice and its price; the
historical context stays in the briefing, the chapter cards and the Codex.

## Tests and evidence

- Data: `tests/moche-acts.test.ts` (the four acts by both ways of settling the road, the city's
  growth and decline, its dwellings and workshops, staying after the victory, the rain and the raids), `tests/moche-water.test.ts` (branch reach, finite flow
  and demand share), `tests/campaign.test.ts`, `tests/campaign-layout.test.ts`,
  `tests/authored-sites.test.ts`, `tests/moche-architecture-kit.test.ts`.
- Scale: `tests/campaign-scale.test.ts` enforces 320 m, 128² painted ground and the crossing band.
- E2E: `moche-campaign.spec.ts` (site, the city panel, a workshop card, caravans on their own,
  field cards, tutorial), `campaign-playtest.spec.ts` (real orders, no cheats) and `save-campaign.spec.ts` (the main
  gate and a branch gate, a partial adobe turn and the site phase round-trip).
  `campaign-completable.spec.ts` follows the shared contract.
- `SAVE_VERSION` 49 rejects older m3 saves (their objectives are gone).
- Bench: `scripts/bench_scene.mjs` measures the opening and the huacas plaza; `yarn bench:check`.

## Pacing

The real-command bot in `campaign-playtest.spec.ts` runs the city with ordinary orders and wins in 22 simulated
minutes (about 15 real ones at the campaign pace; 2026-12-23, with dwellings that improve). Before them it took 19.9,
and a probe of the other branch, buying the pass, 19.5. The first fight comes at minute 1.8, armies are in contact for
86 s, and the longest stretch without an enemy in contact is 810 s, while the bot saves timber for the road. The bot plays without hesitation: a
person should take longer, and that has not been measured.

## Performance

`scripts/bench_scene.mjs` asserts the opening (`yarn bench:check`). The 320 m site, the extra Templo Nuevo and
the two urban blocks add kit draws: the hardware re-run on the reference iGPU is open
([`../development/site-view-performance.md`](../development/site-view-performance.md)).

## Open items

1. Real-GPU performance measured on the reference iGPU after the new kit pieces.
2. A human playtest to measure the full path.
3. Human art review of the new phase captures (the intro stills predate the eastward Templo Nuevo).
4. A mission-scoped resource label: the adobe slot still reads «Piedra» in the generic HUD.
5. The Luna's frieze renovation and the Sol summit change the site phase and dialogue; richer visible
   volume/frieze variants need new kit pieces.

## Building scale

The player's buildings take the shared `CITY_BUILDING_SCALE` ([`cityBuildingScale.ts`](../../src/campaign/defs/cityBuildingScale.ts)), as in Chavín: the seat 1.5,
the store, workshops and other civic buildings 1.22, the dwellings 1.12; fields keep their size. The opening
dwellings stand on a wider ring, a lane away from the site's own walls, and the opening groves keep off them. The
Recuay camp keeps its own size, and the workshops still fit their reserved plots.
The sizes are a game choice, not excavated measurements. A saved match keeps the size its buildings were raised at.
