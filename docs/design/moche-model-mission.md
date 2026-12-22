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

## Acts

| Act                             | Player action                                                                                                                                                                                                                                                     | Decision or threat                                                                                                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I · El valle y el agua          | Open the main gate; give the first turn of water to the community (2 workers) or the adobe makers (100 clay); sow three plots there; build the Depósito                                                                                                           | The other sector stays shut until Act III (`group: 'a1_turno'`)                                                                                                                        |
| II · Los constructores de adobe | An escort of 4 warriors and 2 honderos climbs to free a caravan while the crews bring clay, mud and stockpile; the El Niño rain: 4 workers cover the yard (120 s) and one shuts the gate (110 s); fill the Templo Viejo, reopen the canal, raise the Templo Nuevo | A band of 4 holds the road; uncovered adobes cost 100 clay and 20 wood; an open gate loses two chacras (`flood`)                                                                       |
| III · La ciudad de las huacas   | The Sol's first body, 4 houses, the sector that waited and two more plots, three workshops, the Sol's summit                                                                                                                                                      | Free order: pottery gives 150 food, the loom 3 slingers, the metal shop 2 Moche warriors                                                                                               |
| IV · La ruta de la sierra       | The Plaza and the goods basket; the Casa del guerrero; climb with 4 warriors, clear the road, build the exchange post, hold it, run the caravan, renew the friezes with the community gathered                                                                    | A band of 6 on the road, the escort recovers and two warriors come up as relief with the post's timber, then 8 from two sides (the camp and the dry quebrada); a truce opens the trade |

Optional: visit the Huaca de la Luna; walk the adobe yard and the urban core; learn the Moche metallurgy.

The ending is a transformation, not a conquest: the caravan returns, the friezes are renewed, and a drought and the
`late` phase frame the loss of power toward 800–850 AD.

Engine pieces this mission added, all reusable: `ObjectiveDef.deadline` (a countdown in the panel; past it the goal
fails), the `flood` effect, the `el_nino`/`clearing` environment events with their rain curtain, several locks on
one acequia gate, and prerequisites met by any alternative of a `group`.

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
rock) sampled at 128 × 128 over 320 m. The worker crosses in ≈2:09 of game time (1:26 real): people on
foot move at 1.035 (`unitSpeedByKind`) at a brisk walk (`briskWalk.ts`), a loaded worker keeps the 0.9 walk (`loadedPace`) and the scout runs at
6 m per real second. The heightfield keeps 257 samples over the 320 m map.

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
  slot of `well` nodes: there are no stone quarries for the huacas). The HUD and the node tooltip call the
  slot «Arcilla» here (`resourceNames`/`resourceIcons`), while the mission's titles speak of adobes. Three
  authored banks stand inside the `a2_arcilla` ring, so the circled ground always has clay to dig whatever
  the seed scatters, and the map's resource weights favour clay over the few silver mines. The adobe yard is
  the working site; a 12 s mud turn with 2 workers consumes wood, then the Depósito (`MILL`) holds the
  works' stock. Each monumental turn is a `hold` with `consume.materials` from the Depósito and
  `raisesPhase`; an empty store pauses the turn without resetting or double-charging it. Crew sizes (4–5
  workers) stand for the cuadrillas.
- **One ring at a time.** The HUD keeps one objective in focus (the panel's top row, or the row the player
  clicks) and the world draws only that goal's ground ring; the rest wait under a fold. `?rings=all` restores
  every ring for debugging. A work turn's ring also waits for its whole `requiresAll` gate, so a card that
  would refuse the call does not ask the player to walk there.
- **Works turns.** Luna fill (60 adobes, 20 wood), Templo Nuevo (80/30, 5 workers), Sol first body
  (60/20), Sol summit (80/30, 5 workers), frieze renovation (70/35, 5 workers). Quantities are game
  numbers, not volumes: the two huacas take more turns than Caral's one, so each turn is smaller. The
  frieze renovation is called from the Huaca de la Luna's card (the thin frieze facade stays a field
  card), and its goal is listed as pending once the Sol is crowned.
- **Workshops.** The ceramic workshop is a `SMELTER`, the textile one a `SAWMILL`, the metal one an
  `ARSENAL` and the barracks the «Casa del guerrero»; the market is the «Plaza de intercambio», drawn
  with its own Moche court (`market_moche`: adobe court, ramadas and goods). Each craft
  has a work batch (`hold` with `workAt` and the workshop as its `store`) started from that building's panel,
  with its duration, materials, upkeep and progress shown there. The three open together in Act III; the metal
  batch requires an explicit «Forjar pieza de metal» action and no worker ring. Each batch
  consumes raw materials from the player's
  stores: clay and firewood for pottery, cotton fibre for textiles, silver and charcoal for metal. Cotton
  is the engine's plant-fibre slot (`wood`), the same abstraction Caral documents for its nets, and the
  clay slot is never a metal input, even here where it is named Arcilla. Each batch names its product
  (`yields`), and the product is read back from the completed objective instead of stored twice:
  `Mission.craftedGoods()` is the basket. Silver is the game's metal, not a claim that Moche used money
  (the dossier says there was no documented Moche currency); the batches' surplus is sold at the plaza for
  the silver a caravan costs, and that sale is not the product. The three workshops open together.
- **Exchange.** Two mechanisms, both real: a caravan `supply` trip from the Plaza de intercambio to the
  exchange post (the arrival unloads goods from the player's stores, and the origin market is checked),
  and a goods hand-over at the urban core's field card: the `deliver` takes the basket of ceramic,
  textile and metal, refuses it until each workshop turn exists, and completes once. No hold is
  completed by waiting alone, and no raw resource stands in for the basket.
  The exchange post stands on the road the player cleared, and the caravan only leaves after the truce.
- **Recuay.** The camp is a scripted force (`enemy.economy: false`, `enemy.attacks: false`); its village
  remains, but only Act II's and Act IV's triggers send bands, and always to the road. They field the Recuay warrior
  (`RECUAY_WARRIOR`) and honderos.
- Moche workers, warriors and hondero (ranged) units; `UnitKind.MUSKETEER` is the project's legacy ranged
  id and renders as a hondero with a sling, not a firearm. No bow, no firearms, horses or engines.
- The narrator is an anonymous **Voz de los valles moche**: no Moche or Recuay ruler is known, so the mission
  invents no name. Four voices speak by their trade (water sharer, adobe maker, priestess, caravan guide).

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`): the huacas at dusk; a campaign map with the canal path and the clay
  haul; the plaza and the works. It does not tell the outcome: the act cards and the epilogue do.
- `MISSION_ART` (`m3_moche_recuay` → `media/moche/intro-valle.webp`) and the briefing use the valley capture.
- Victory: the exchange and the final wait complete; the epilogue (`media/moche/intro-epilogo.webp`)
  narrates the fragmentation toward 800–850 AD. Defeat: the valley base is lost.

## Tutorial

Sixteen non-blocking steps, from the canal to the frieze renovation. They explain each choice and its price; the
historical context stays in the briefing, the chapter cards and the Codex.

## Tests and evidence

- Data: `tests/moche-acts.test.ts` (the four acts, the adobe chain, the Luna and Sol turns, the workshop
  batches, the exchange and the transformation), `tests/moche-water.test.ts` (branch reach, finite flow
  and demand share), `tests/campaign.test.ts`, `tests/campaign-layout.test.ts`,
  `tests/authored-sites.test.ts`, `tests/moche-architecture-kit.test.ts`.
- Scale: `tests/campaign-scale.test.ts` enforces 320 m, 128² painted ground and the crossing band.
- E2E: `moche-campaign.spec.ts` (site, branch gates, a real caravan exchange, four acts, field cards,
  tutorial), `campaign-playtest.spec.ts` (real orders, no cheats) and `save-campaign.spec.ts` (the main
  gate and a branch gate, a partial adobe turn and the site phase round-trip).
  `campaign-completable.spec.ts` follows the shared contract.
- `SAVE_VERSION` 48 rejects older m3 saves (their objectives are gone).
- Bench: `scripts/bench_scene.mjs` measures the opening and the huacas plaza; `yarn bench:check`.

## Pacing

The real-command bot plays the four acts with ordinary orders (the two acequias, plots, clay and mud, the
Luna and Sol turns, the city's houses and workshop batches, the southern fields, the renovation, the metal
batch, the two markets and the caravan supply) and reaches the ending within the band
`campaign-playtest.spec.ts` locks (20–42 simulated minutes on the software renderer; 31.3 measured on 2026-12-22, down
from 41.9 and 57.7, which is about 21 real minutes at the campaign pace). Its first fight starts at minute 2.5, where
it used to wait until minute 24: the caravan rescue, two more starting workers, `crewSpeed` and a storm that clears
once both goals are met. The bot hauls
inefficiently and the model pattern's 30–40 min band is a human target, not claimed here: the human path
has not been measured. Caral's bot takes ~27 min.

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
