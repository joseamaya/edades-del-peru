# Cusco 1536 — model mission

**Mission:** `m_cusco_1536` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1536) ·
**Status:** four acts on the 320 m map (2026-12); the pirca/qollqa art review and the human playtest are open.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Historical problem

Manco Inca's 1536 rebellion surrounded Cusco and fought for Sacsayhuamán. The Incas occupied the fortress on
5 May; the Spanish recovered it around the middle of the month. The city did not fall: the agricultural
calendar forced much of the army back to plant in August, the siege went on until early 1537 and Manco
withdrew to Ollantaytambo. The mission plays the siege as an **army that must be fed, dug in and eventually
withdrawn**, not as a capture. Sources and certainty:
[`docs/historia/campanas/cusco_1536.md`](../historia/campanas/cusco_1536.md).

## Acts

| Act | Place | Player action | Historical idea |
| --- | --- | --- | --- |
| I · El alzamiento (Apr 1536) | Manco's camp, campiña | Raise the army depot, reconnoitre the Cusco crossing, gather 150 maize then 100 stone + 60 timber, call the qollqa work turn from its card | An army of months lives on its storehouses |
| II · Sacsayhuamán (5–mid May) | The fortress | March to the ridge, clear the guard and hold the terraces with six units; then hold longer for a reward or withdraw the garrison | The Incas take the fortress; the Spanish recover it |
| III · El cerco | The pirca line, the plaza | Stockpile 150 stone + 50 timber, raise the pircas and dig the pits under the horse sally, then close the ring on the plaza; optional supply raid and depot guard | Pits and barricades against the horses; a hungry siege |
| IV · La siembra y la retirada (Aug 1536 – early 1537) | The fields, the camp, the pass, the road | Send workers to sow, regroup the army, hold the pass with the rearguard, take Manco and eight more units out | The planting disperses the army; Manco withdraws |

The fires of the city roofs are lit by `a2_sacsay` (`MissionDef.fires`, ADR 0011): presentation only.

## Map and site

- **320 m andes map**, native heightfield (`scripts/build_cusco1536_heightmap.py`, 161 samples every 2 m),
  painted ground at 128² (~2.5 m), `unitSpeedScale: 0.9` (worker crossing ≈2:28). `map.size` 320.
- The shared Cusco composition keeps its absolute anchor (`CUSCO_CITY_PLAZA` = 166.4, 174.13) and its 256 m
  frame: the extra land is new ground around it, so `m6b_guerra_civil` keeps its own 256 m city unchanged.
- Geography: Cusco in its basin; Sacsayhuamán on a ridge ~10 m above the plaza (shoulder at 14.6 m
  elevation against the plaza's 5.0) with a walkable road up its
  north side and the garrison's stairs at the east end; Manco's camp terrace west of the city; the campiña
  fields south-west; a quarry knoll west of the camp; a dry gorge west of the city, crossed at two fords; and
  the retreat corridor north-west to the map edge (the labelled «Camino a Ollantaytambo»).
- The heightfield levels pads under the city (`site.y` 5), the camp (6.2), the barricade line (4.6) and the
  retreat road (4.4). `tests/geographic-heightfields.test.ts` pins the site pad, the dry field and the single
  walkable component.
- `cusco_inca_site` has four phases (`src/model/defs/cusco1536Works.ts`): `alzamiento` (the qollqa terrace by
  the camp, its works and bundles), `qollqas` (the four storehouses stand), `pircas_obras` (two 12 m
  barricades either side of the campiña road, one pit dug and two marked) and `pircas` (the walls finished,
  three pits each in front, facing the city). The line is north-south so its blockers are the walls; the road
  keeps a 6 m gate. Presentation crews (porters, diggers, a watch) follow the phases.
- The city is the shared Cusco composition (`cuscoCity.ts`): plaza, ushnu, kallanka, wasi rows, kancha walls
  and the Sacsayhuamán terraces; the Spanish headquarters stand east of the plaza.

## Economy and cast

- `INCA` vs `HUESTE_INDIANA`; period-locked Viceroyalty.
- **Army depot**: a `MILL` named «Depósito del ejército» takes food, wood and stone. Stone is not dropped at the
  city centre, so the quarry haul has one destination.
- **No hand-over at the cards**: the qollqa and pirca turns are `hold` work turns started from their field
  cards, consuming the crew's food and the stored stone and timber (`consume.store: MILL` + `consume.materials`).
  An empty store pauses the work instead of finishing it.
- The qollqa row is the army's maize: completing it releases a stored reserve, it gates the siege and it is a
  possession the Spanish column can threaten. The pits in front of the pircas damage charging cavalry
  (`strike` filtered to horses, on a repeating trigger), so the barricade line is a real obstacle.
- Opening stock: 120 food, 100 wood, 0 silver, 0 stone. The maize, fieldstone and timber come from the
  campiña (berries and game by the camp, the quarry west of it).
- Units: workers, Inca warriors, Inca slingers, soldiers and scouts; no horses or firearms for the player.
  The slingers are trained at the «Casa de armas»; the Yachaywasi hosts the loom and quipu techs. No market.
- The Spanish city is a **besieged garrison**: `enemy.economy: false` and `start.enemyOpeningUnits: false`
  keep its centre and houses but stop the peasant economy; `enemy.attacks: false` keeps the authored sorties
  on their targets. Auxiliaries fight under the hueste's team colour with the «Aliado andino» label over the
  shared Andean rig (`modelAssets.ts` keeps the Inca warrior rig for `HUESTE_INDIANA`); they are not a separate
  model. Cañaris, chachapoyas, huancas and chancas are named in the dossier, not invented as new units.
- Manco Inca is a protected commander card; no invented likeness. The brief narrator lines are game-authored
  paraphrase, not quoted speech, and the dossier records them as an abstraction.

## Sacsayhuamán sequence

1. Act II opens with the march to the ridge foot.
2. `a2_sacsay`: clear the guard and hold the terraces with six units, 45 s.
3. `a2_sostener` (optional): hold 35 s under the counterattack for a reward.
4. `a2_repliegue`: withdraw at least four units to the rally.
5. On the withdrawal the Spanish garrison returns to the fortress; the act card states the documented
   recovery, and the siege continues from the heights around the city. The mission never leaves the Incas in
   permanent possession.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`), three beats: the besieged city; a campaign map drawn from this
  terrain with the army's march and the Spanish sorties; the command beat. Durations are sized to the text.
- Briefing art and three act cards (II–IV; the briefing already sets Act I, so there is no Act I card);
  epilogue image. The `intro-alzamiento` still is kept as an arc capture but is not wired to a card. The
  cinema stills and the arc cards were recaptured on 2026-12-14 from the 320 m geometry with
  `node scripts/capture_cinema.mjs --mission=m_cusco_1536` and
  `node scripts/capture_virreinato_arc.mjs --mission=m_cusco_1536`. In-engine captures have no human
  art-review gate (PROVENANCE); the reused site GLBs keep their own.
- In-game evidence for this pass: `review/` screenshots from `yarn shot`.

## Tutorial

Six non-blocking steps: the depot, the qollqa work turn, the fortress hold, the pirca turn under the horses,
the hungry ring and the regrouping withdrawal.

## Tests and evidence

- `tests/cusco-1536.test.ts`: 320 m and speed scale, the four phases and proxies, no `deliver` objectives, the
  depot-fed work turns, the stockpiles, the Sacsayhuamán occupation → withdrawal → Spanish return, the sowing
  and retreat split, the pits' cavalry filter, the barricade line clear of city and fortress, the tutorial.
- `tests/geographic-heightfields.test.ts`: the pad, dry ground, one walkable component and paint on the 320 m
  field. `tests/campaign-scale.test.ts`: the 320 m exception.
- Real commands: `tests/e2e/cusco-1536.spec.ts` (depot, qollqas, Sacsayhuamán, documented withdrawal) and
  `tests/e2e/campaign-playtest.spec.ts` (all four acts with ordinary orders; the bot takes ~12.9 simulated
  minutes, band locked 10–25). `tests/e2e/save-campaign.spec.ts` saves and reloads mid-Act III.

## Saves

`SAVE_VERSION` 43 drops Cusco 1536 saves from before this rework (their objectives and phases no longer
exist); `REPLAY_VERSION` 87.

## Performance

`bench_scene.mjs --mission=m_cusco_1536` on 2026-12-14 (SwiftShader; triangle and draw counts are
machine-independent): opening **765,804 / 572** (vegetation+fauna kit 23,400 / 15), late **790,902 / 473**
(kit 80,834 / 12) and battle **735,686 / 328** (kit 62,934 / 9). The caps were ratcheted to 810k / 620,
835k / 510 and 780k / 360 in `scripts/bench_scene.mjs`. A real-GPU frame-time pass is still pending.

## Open items

1. Art review of `pirca_works` and `pirca` (`reviewed: false` in their manifests) and of a possible finer
   qollqa sub-phase.
2. A human no-cheat playtest.
3. Recapture the intro, act cards and epilogue media from the 320 m geometry, then the human art review.
