# Cusco 1536 — model mission

**Mission:** `m_cusco_1536` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1536) ·
**Status:** four acts at Caral quality since 2026-12-06 (site view approved 2026-11-23; the city draws the same
composition as `m6b`); pending the art review of the pirca pieces and the human playtest.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Historical problem

Manco Inca's 1536 rebellion surrounded Cusco and fought for Sacsayhuamán. The city did not fall: the
agricultural calendar forced the army back to plant, and Manco withdrew to Ollantaytambo. The mission
plays the siege as an **army that must be fed and dug in**, not as a capture: the qollqas that feed it, the
fortress, the pits and barricades against the horses, the hungry ring round the plaza and the withdrawal.
Sources and certainty: [`docs/historia/campanas/cusco_1536.md`](../historia/campanas/cusco_1536.md).

## Acts

| Act                          | Place                   | Player action                                                                                                                                                               | Historical idea                                                        |
| ---------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| I · El alzamiento (abr 1536) | Manco's camp, campiña   | Deliver 300 maize at the qollqas' card, raise the row in a 25 s work turn                                                                                                   | An army of months lives on its storehouses                             |
| II · Sacsayhuamán (5 may)    | The fortress            | Hold it 60 s with six units against the picket that climbs from the plaza; the roofs burn when it falls                                                                     | The Incas occupy the nearly empty fortress; the city burns             |
| III · El cerco               | The campiña road, plaza | Deliver 200 fieldstone behind the line, raise the pircas and dig the pits in a 35 s work turn while a cavalry sally rides at the crew, then hold the plaza 75 s at 6 food/s | Pits, flooded fields and barricades against the horses; a hungry siege |
| IV · La retirada (ago 1536)  | Road to Ollantaytambo   | Bring Manco to the road and regroup eight units on it for 20 s                                                                                                              | The planting disperses the army; Manco withdraws                       |

Optional: cut the city's supplies (Act III, pays 200 food and 100 silver). The mission never stages the later
«Santiago» hagiography.

Since 2026-12-06 the mission follows Caral's pattern: the army's works are **raised by hand**. A work turn is a
worker `hold` that eats 1.5 food/s from the stores (`WORK_TURN`); the deliveries use the field card «Entregar
materiales» at the `cusco_qollqas` and `cusco_pircas` heritage proxies. Before, the mission was three acts
(fortress, siege, a retreat that ended in seconds because the camp sits beside the road) with 900 food in stock.

## Map and site

- 256 m andes transect, painted ground every 2 m, worker crossing ≈2:22. The heightfield
  (`scripts/build_geographic_heightmaps.py`) levels a pad under the barricade line (`CUSCO1536_PIRCAS`) so the
  pits are not buried in the campiña's terraces.
- `cusco_inca_site` has four phases (`src/model/defs/cusco1536Works.ts`): `alzamiento` (the qollqa terrace by the
  camp, two storehouses at their first courses, a ramada and the crew's heaps), `qollqas` (the four storehouses
  stand), `pircas_obras` (two 12 m barricades traced either side of the campiña road, one pit dug and two marked
  out) and `pircas` (the walls finished, three pits each in front, facing the city). The line is north-south so its
  blockers are the walls, not the box round a diagonal; the road stays open as a 6 m gate. Presentation crews
  (porters, diggers, a watch) follow the phases. The `cusco_pircas` card appears with the works (`heritageSince`).
- The city is the shared Cusco composition (`cuscoCity.ts`); Sacsayhuamán on the heights, the Spanish
  headquarters east of the plaza, the retreat north of the camp.
- Own in-engine captures (`scripts/capture_virreinato_arc.mjs`), documented in `PROVENANCE.md`.

## Economy and cast

- `INCA` vs `HUESTE_INDIANA`; period-locked Viceroyalty.
- Units: workers, Inca warriors, Inca slingers, soldiers and scouts; no horses or firearms for the player.
  The slingers (`INCA_SLINGER`) are trained at the «Casa de armas»; the Yachaywasi hosts the loom and quipu
  techs. No market or Spanish doctrine.
- The army lives on what it gathers: 150 food, 500 wood, 300 silver and 40 stone at the start, so the maize, the
  fieldstone and the siege's food come from the campiña (berries and game by the camp, the quarries west of it).
- The Spanish city is a **besieged garrison**: `enemy.economy: false` and `start.enemyOpeningUnits: false`
  keep its centre and houses but stop the peasant economy. `enemy.attacks: false` keeps the authored waves on
  their targets: the picket at Sacsayhuamán when Act II opens, the counterattack when it falls, the cavalry
  sally at the pirca crew and the sortie against the ring. The qollqas are never raided. The sortie enters from
  the city outskirts, clear of both the siege ring and its own spawn spread.
- The city roofs burn from `a2_sacsay` through `MissionDef.fires` (ADR 0011); the fire is presentation only.
- Manco Inca is a protected commander card; no invented likeness.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, as the Tarapacá pilot): the besieged plaza with Sacsayhuamán behind
  it (`cine-ciudad`, push-in); a campaign map painted from this terrain where Manco's army marches from
  `CUSCO_1536_CAMP` on Sacsayhuamán, the Spanish sally from the plaza against it and the sortie enters
  dashed from `CUSCO_1536_SORTIE` (constants shared with the objectives and waves); Manco's warriors on the
  terraces as a Spanish sortie climbs from the plaza (`cine-fortaleza`, pan). It states the mission, not its
  outcome. Regenerate with `node scripts/capture_cinema.mjs --mission=m_cusco_1536 [--only=cine-fortaleza]`.
- Briefing art `media/cusco-1536/intro-ciudad.webp`; four act cards: `intro-alzamiento` (the qollqas going up),
  `intro-sacsay`, `intro-pircas` (the barricades traced, `pircas_obras`) and `intro-retirada`; epilogue
  `intro-epilogo`. Regenerate with `node scripts/capture_virreinato_arc.mjs --mission=m_cusco_1536 --only=ID`.
  The burning roofs are `docs/media/cusco-fires-before.webp` / `docs/media/cusco-fires-after.webp`, captured
  with `node scripts/capture_mission_fires.mjs --out=docs/media/cusco-fires`.

## Tutorial

Four non-blocking steps: supplying the army (the qollqas' deliveries), holding a fortress with a unit count,
guarding a work turn from the cavalry, and the siege that eats food.

## Tests and evidence

- `tests/cusco-1536.test.ts`: the four phases and proxies, the four acts and hidden goals, the deliveries over
  the starting stock, the waves only after the army marches, the barricade line clear of the city and
  Sacsayhuamán, the tutorial.
- Data: `tests/campaign.test.ts`, `tests/campaigns.test.ts`, `tests/architecture-layout-blockers.test.ts`,
  scale/layout/profile guards.
- Real commands: `tests/e2e/cusco-1536.spec.ts` (the fortress waits for the qollqas, then six units take it).
- Real-command playtest through the four acts (`campaign-playtest.spec.ts`): the workers gather the maize and
  hand it over in 50-unit loads through the qollqas' card, the army takes the fortress, the workers quarry and
  deliver the stone and raise the pircas under the army's guard, the army holds the plaza while the workers keep
  the store, and Manco and the army withdraw. Pacing lock: the bot takes ~9.7 simulated minutes (maize 0:57,
  qollqas 2:04, Sacsayhuamán 3:44, stone 4:16, pircas 5:46, the siege 8:18, the regrouped army 9:45), locked to
  9–20. It left `release-playtest.spec.ts`, whose generic driver cannot hand materials over.
- Save/load while the pircas go up (`save-campaign.spec.ts`). The opening row is in `yarn bench:check`.

## Saves

`SAVE_VERSION` 19 drops Cusco 1536 saves from before the rework (their objectives and phases no longer exist);
`REPLAY_VERSION` 72.

## Performance

`bench_scene.mjs --gpu` on 2026-12-06: opening 805,873 triangles / 437 draw calls (main read 787,958 / 410: the
qollqa works, their porters and the levelled pad), late (the `pircas` phase, qollqas and barricades standing)
793,708 / 461. The opening cap moved from 800k to 830k; the late cap (900k / 480) is unchanged.

## Open items

1. Art review of `pirca_works` and `pirca` (`reviewed: false` in their manifests).
2. A human no-cheat playtest.
