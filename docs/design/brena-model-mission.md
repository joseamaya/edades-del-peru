# La Breña 1882 — model mission

**Mission:** `m_brena` · **Campaign:** La República · **Period:** Republic (1882; Huamachuco 1883 in the epilogue) ·
**Status:** four acts (2026-12-08); implemented and art-accepted (the Independence kit draws the site since 2026-11-25); pending the human playtest.

## Historical problem

After Lima fell, Cáceres kept the war alive in the central highlands with mobile columns, campesino and
indigenous support, ambushes and galgas. The campaign did not win the war; it sustained resistance until
Huamachuco and the Treaty of Ancón. Sources and certainty: [`docs/historia/campanas/brena.md`](../historia/campanas/brena.md).

## Acts

The mission follows the Caral four-act pattern (2026-12-08): an act plaque (`model-mission-pattern.md` §11) opens each act, the later acts'
objectives stay hidden until they start, and the communities' own works rise as site phases through
deliveries and worker work turns ([`brenaWorks.ts`](../../src/model/defs/brenaWorks.ts)).

1. **The communities** (card `intro-mantaro`, phase `comunidades`). Three `HOUSE` nodes in the Mantaro
   valley represent the communities that provide guides, food and guerrillas; completing the network brings
   eight community defenders.
2. **The galgas and the ambush** (card `intro-galgas`, phase `galgas_obras`). Carry 400 stone to the slope
   east of the pass (`deliver`, heritage proxy `brena_galgas`) and keep workers at it for 35 s (`hold` with
   `afterPhase: 'galgas'`, the crew eats 1.5 food/s). Only when the galgas stand does the Chilean column march
   (`t_galgas_listas`); its first unit in the pass takes the rockfall, and five units hold the pass for 45 s.
3. **The July 1882 offensive** (card `intro-huamachuco`, 9 July). Clear the Chilean garrison of Concepción (a
   `reach` with `clearEnemies`; the town sits 26 m west of the Chilean camp, so the objective does not
   contain the enemy base).
4. **The stores** (card `intro-acopio`, phase `acopio_obras`, 10 July). Carry 400 food to the communities'
   depot south of Concepción (proxy `brena_acopio`), make up the loads with a 35 s work turn
   (`afterPhase: 'acopio'`), then hold the road north toward La Oroya for 40 s against the evacuating column.
   The column starts at Pucará, about 60 m south of the depot, and passes by it: Cáceres warns to send the
   crew north, past Concepción (the way back to the camp crosses the column's road).
   Victory is the Chilean evacuation of the valley (outcome `resistencia`). The Chilean forces are infantry
   and riflemen, without the siege battery — the same lesson as Arica's artillery.

Huamachuco (La Libertad, 10 July 1883) is ~540 km north of the Mantaro and is not placed on this map: the
victory text and the epilogue tell it (the Peruvian attack on the cerro Sazón, the exhausted ammunition, the
Chilean charge, Cáceres' escape to Ayacucho and the executions), not staged. An earlier version put a
"Huamachuco" hold inside the Mantaro valley with the roles reversed (historical-fidelity audit, 2026-12).

## Map and site

- 256 m andes transect, painted ground every 2 m, worker crossing ≈2:22.
- `brena_site` draws its own **sierra-central camp** from the Independence kit
  ([`independence-site.md`](./independence-site.md)) on the Mantaro heightfield (`MANTARO_HEIGHTFIELD`, the mission's override): two community houses, the
  hacienda/camp store, three tents, a stone corral, an earth bank and the well around the parade ground.
  There is no chapel, so the camp reads as a guerrilla camp rather than a second Ayacucho. The site keeps
  the camp anchor `(179.7, 94.7)` east of Concepción; the mission focus and act III objective stay on the town.
- The Mantaro is a permanent river: a wet channel around x≈136 with one ford at z≈147 under both roads that
  cross it (`scripts/build_geographic_heightmaps.py`). North-south order follows the valley: Concepción
  (north), Marcavalle, Pucará (south).
- The houses, hacienda, tents, corral, earth bank and well block from the same layout
  (`brenaCityBlockers`), and the site opts into `simulationCollision`; the central lane stays open for the
  columns.
- Player camp in the Mantaro, communities across the valley, enemy column from the north-east.
- Since the four-act pass the site has the phases `comunidades → galgas_obras → galgas → acopio_obras →
acopio`: the Cusco kit draws the galgas and the depot's loads going up and standing, the Independence kit
  the depot's tents, with phase-scoped blockers, build keepouts that leave the three community nodes free,
  and presentation-only crews (`BRENA_CREWS`). The galgas' slope and the depot are inferred (dossier
  certainty table).
- Own in-engine captures (`scripts/capture_republica_arc.mjs`), documented in `PROVENANCE.md`.

## Economy and cast

- `REPUBLIC` vs `CHILE`; period-locked Republic.
- Units: workers, republican defenders, riflemen, cavalry, hussars and scouts; one captured artillery piece
  is scripted, not trainable (the valley has no artillery workshop).
- Cáceres is a protected commander card; no invented likeness.

- The Chilean counter-guerrilla column is a **field force**: `enemy.economy: false` and
  `start.enemyOpeningUnits: false` keep its camp but stop the peasant economy, sawmill and mill. Its pressure
  is the authored columns at the pass, the Concepción garrison and the evacuating column (infantry and
  riflemen; the battery is not part of the assault).

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, as the Tarapacá pilot): the Mantaro valley with the camp and
  Concepción beyond (`cine-mantaro`, push-in); a campaign map painted from this terrain with the camp, the
  three community nodes (`BRENA_COMMUNITY_1..3`) and the Chilean column from `BRENA_ENEMY` to `BRENA_PASS`
  (the wave's own spawn and target); guerrillas and a Chilean column trading fire in the valley
  (`cine-paso`, pan). The July offensive is not shown: the act cards and the epilogue tell it.
  Regenerate the two 1920x1080 stills with `node scripts/capture_cinema.mjs --mission=m_brena
[--only=cine-paso]`. The paso shot is staged in the open valley north-west of the camp: staged on the pass
  itself, live fire showed as yellow blast rings in the frame.
- Briefing art `media/brena/intro-mantaro.webp`; act cards `intro-mantaro`, `intro-galgas` and
  `intro-acopio` (captured at the `galgas_obras` and `acopio_obras` phases) and `intro-huamachuco` (the file
  name predates the July-offensive act; the still shows the camp composition by the town, with no Huamachuco
  landmark); epilogue `intro-epilogo`. Regenerate with `node scripts/capture_republica_arc.mjs
--mission=m_brena [--only=ID]`.

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaigns.test.ts`, scale/layout/profile guards.
- Completable: `tests/e2e/campaign-completable.spec.ts`.
- Kit: `tests/independence-architecture-kit.test.ts` (budgets, materials, the camp blockers and lanes).
- Real commands: `tests/e2e/brena.spec.ts` builds the three communities with ordinary place/build orders.
- Layout: `tests/e2e/hud-layout.spec.ts` and `campaign.spec.ts`.
- Acts: `tests/brena-acts.test.ts` (hidden objectives, act cards, deliveries, work turns, phases, the
  tutorial).
- Real-command full path: the four-act playtest in `tests/e2e/campaign-playtest.spec.ts` builds the three
  community houses, quarries and delivers the stone, stacks the galgas, holds the pass, clears Concepción,
  stocks the depot, makes up the loads and holds the road to La Oroya with ordinary orders (about 15.9
  simulated minutes, inside the 9–20 minute pacing lock). It replaced the generic `release-playtest.spec.ts`,
  whose driver cannot hand materials over; Breña was the last mission on it. The opening, late and battle
  rows are in `yarn bench:check` (the battle row now opens on the column marching onto the standing galgas).
- Saves: `tests/e2e/save-campaign.spec.ts` round-trips a save while the galgas go up; save 29 / replay 82
  reject older mid-mission Breña saves.
- Open: human no-cheat playtest.
