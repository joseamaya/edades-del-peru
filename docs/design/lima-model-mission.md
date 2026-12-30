# La Ciudad de los Reyes model mission

**Mission:** `m_lima` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1535–1536) ·
**Status:** five acts on its own 320 m map (2026-12-30); the human playtest is open.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Why it was rebuilt

Measured on the four-act version: 10.2 minutes, 6.5 of them before the siege and about 3.5 gathering timber; 109 seconds
with an enemy near; won with 37 of 39 fighters and without the optional relief. Quizu died in his camp, which no source
says, and the city of 1536 had tiled houses, a paved plaza and a fountain. Now nothing is gathered, the city is low adobe
under cane mats, and Quizu dies in its streets. Sources, disagreements and the eight agreed licences:
[`lima.md`](../historia/campanas/lima.md).

## Acts

| Act                                | What the player does                                                        | Choice                                       |
| ---------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------- |
| I · La traza (January 1535)        | Meets Taulichusco, lays the cords of the plaza, raises the first houses     | The lot to strengthen: houses, store, stable |
| II · Los socorros (mid 1536)       | Rides into a ravine under falling rocks and brings out whom he can          | Six riders or ten                            |
| III · La noche de Ate (August)     | Rides out with Lerma, meets the army and falls back fighting                | Warn the city, or slow the vanguard          |
| IV · El cerco                      | Holds the city for several days and covers the valley people who bring food | Storm the hill, or keep the horses           |
| V · Las calles                     | Lets Quizu in and looses the hidden horse                                   | The moment: early he escapes, late it is lost |

- Each choice is a set of `signal` objectives of one group; an undecided one closes by itself with a default.
- The riders are counted: `jinete_1..24`, each with a `cae_N` mark. Whoever falls is missing from every later act.
- The rocks are real: `strike.rocks` rolls them down (`RollingRocks`) and the blow lands when they do.
- Quizu comes on a litter (`litter.falls`): it stays in the street when he falls.
- The mission is lost with the plaza held by the enemy in Act IV or V. Nothing optional ends it.

## Map and site

- `src/model/defs/lima1535Valley.ts` names the places; `scripts/build_lima1535_heightmap.py` repeats them.
- The Rímac runs east to west in two arms round a gravel island. No bridge: `heightField.fords` with an `x` centre keeps
  two bars knee-deep and walkable.
- `src/model/defs/lima1535Works.ts` lays out the city on `lima_site`. Phases: `valle` (Taulichusco's compound and the hamlets) →
  `traza` (stakes and cords) → `casas` → `ciudad`. The three lots of the choice are site builds (`raisesBuild`).
- Kit pieces of `build_colonial_architecture_kit.py`: `rancho`, `solar`, `iglesia`, `almacen`, `caballeriza`, `casa_curaca`,
  `traza`. The four `*_works` pieces of the old version were removed.
- Later Limas keep their own data: `lima_1821_site` still uses the tiled colonial kit.

## Evidence

- `tests/lima-1535-played.test.ts`: four winning paths, the horses early, in time and late, a player who decides nothing and
  one who stands idle and loses. `tests/lima.test.ts`: structure and map.
- `tests/e2e/campaign-playtest.spec.ts` plays the five acts through the HUD's buttons; `campaign.spec.ts` grows the city
  phase by phase; `save-campaign.spec.ts` saves in the siege.
- The automatic player takes 9.6 to 10.5 minutes, act cards apart, and ends with 12 to 68 men.
- Stills: `node scripts/capture_cinema.mjs --mission=m_lima`.

## Saves

`SAVE_VERSION` 68 drops saves of this mission from before the rework; `REPLAY_VERSION` 112.

## Performance

`bench_scene.mjs --gpu` on 2026-12-30 (triangles / draw calls): opening 338,363 / 199, late 384,525 / 208, battle
602,756–658,656 / 232–254 over two runs. The four-act battle read 663,154 / 360.

## Open items

1. A human playtest.
2. Art review of the seven new kit pieces (`reviewed: false` in their manifests).
3. The approved briefing render (`m_lima-intro`) shows the tiled city: the briefing uses the in-engine still until a new one is
   approved (`OUTDATED_INTRO_RENDERS`).
