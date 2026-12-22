# La Guerra Civil model mission

Design and status of `m6b_guerra_civil`, the Inca civil war mission of La Senda del Sol. It follows the
model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign quality
bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)). The historical facts and their certainty live
in [`docs/historia/campanas/guerra_civil_inca.md`](../historia/campanas/guerra_civil_inca.md); this document
only references them.

## The historical problem

After Huayna Cápac's death, Huáscar held Cusco and Atahualpa the north. In 1532 Atahualpa's generals
Chalcuchímac and Quizquiz left the royal road at Curahuasi and came down by Cotabamba (Sarmiento, chs.
LXIV–LXVII):

- **First day, Huanacu-pampa.** Huáscar won: Arampa Yupanqui killed Tomay Rima in a small ravine, and at
  sunset Huáscar fired the grass. Atahualpa's men withdrew across the river.
- **Next day, the ravine.** Chalcuchímac ambushed the ravine, took Tupac Atao, and pulled Huáscar from his
  litter with his own hands.
- **The litter ruse.** He sent the litter back to the plain. The Cusco host took it for its Inca and was
  routed at the narrow bridge of Cotabamba, where many drowned.
- **Quiuipay.** The victors made the houses of Quiuipay, half a league from Cusco, their quarters; there the
  Cusco ayllus came to acknowledge Atahualpa.

Historians call the battle Quipaipan. Atahualpa won the civil war, but the Spanish took him at Cajamarca in
November 1532.

## Acts

| Act                        | Place                         | Player action                                                                                                                        | Historical idea                                          |
| -------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| I · El camino de Cotabamba | Curahuasi, the road, the ford | Deliver 200 maize to the qollqas, research the quipu count, a work turn raises the row, march down the road, take the ford and cross | Storehouses fed the armies (LeVine 1992); Sarmiento LXIV |
| II · El primer día         | Huanacu-pampa                 | Hold the line 120 s; Tomay Rima falls; the grass burns; withdraw across the river with at least six men                              | Huáscar wins the first day and fires the ichu (LXIV)     |
| III · La emboscada         | The ravine, the plain, bridge | Man both flanks, each with its general; beat Tupac Atao; take Huáscar at his litter with Chalcuchímac; the litter ruse; the bridge   | The ambush, the capture and the rout (LXV)               |
| IV · Las casas de Quiuipay | Half a league from Cusco      | Under the truce: occupy the houses, build a stone depot, deliver 150 stone, repair them, receive the ayllus, send the chasquis       | The victors' quarters and Cusco's submission (LXV–LXVII) |

Supporting objectives:

- **Protect:** Quizquiz and Chalcuchímac must stay alive.
- **Optional:** an Act IV walk round Quiuipay.

Engine pieces the acts use, all in `src/campaign` (none in `src/sim`):

- **Named wave units:** a wave unit can carry a `tag`. Arampa Yupanqui is one.
- **Tagged strikes:** `strike.entityTag` hits that named unit wherever it stands. This is how Tomay Rima falls.
- **Fires that go out:** `MissionFire.until` puts the grass fire out when the withdrawal completes.
- **Lead holds:** a hold with `leadTag` needs that general inside it. This is used for the flanks, the litter
  and the ruse.

**Huáscar is not a unit.** A unit could be killed, and he was taken alive. His capture is the hold at the
litter, once the squadron is beaten.

## Map

A native 320 m field built by [`scripts/build_quipaipan_heightmap.py`](../../scripts/build_quipaipan_heightmap.py)
(321 samples), with every point in [`src/model/defs/quipaipanCamp.ts`](../../src/model/defs/quipaipanCamp.ts):

- **North-west:** the camp at Curahuasi and the qollqa terrace.
- **West:** the Cotabamba road, running south. A stream from the north edge to the river bend separates it
  from the Cusco valley.
- **The Cotabamba river:** it runs west along z≈175, then turns south. It has **one ford** (the shallow bar,
  marked as a ford in the heightfield) and **one narrow bridge**. The bridge is a 4 m walkable causeway, drawn
  as logs on stone abutments with rope rails (`src/rendering/quipaipanBridge.ts`).
- **South-west:** the ravine of the ambush, west of the ford, with its two flanks.
- **South-east:** the Huanacu-pampa plateau, Huáscar's position beyond it, and the gully Arampa comes down.
- **North-east:** the houses of Quiuipay, three quarries at the foot of the sierra beside them, and Cusco.

The ford and the bridge are the only crossings. `tests/geographic-heightfields.test.ts` checks that the map
splits into separate regions without them and joins with them.

**The map folds the geography.** Curahuasi, Cotabambas, Huanacu-pampa and Quiuipay are tens of kilometres
apart; the briefing says so. Cusco's fine stone came from Rumiqolqa and Sacsayhuamán; the quarries by Quiuipay
are a game convenience.

`unitSpeedScale` is 0.9. The crossing time stays inside the band that `tests/campaign-scale.test.ts` enforces.

## Site

`quipaipan_site` draws the shared Cusco composition moved to the north-east (`QUIPAIPAN_CUSCO`, built with
`quipaipanCityBlockers()`), plus the army's works. Cusco's skirts are generated by `yarn skirts` for that
anchor. The phases are:

| Phase            | Drawn                                                                    | Reached by    |
| ---------------- | ------------------------------------------------------------------------ | ------------- |
| `camp`           | `qollqa_works` beside the camp                                           | start         |
| `qollqas`        | `qollqa_row`: four storehouses on the levelled terrace                   | `a1_qollqas`  |
| `quiuipay_works` | the houses of Quiuipay with their walls part-raised                      | `a4_quiuipay` |
| `quiuipay`       | the houses repaired: the kanchas, the hall and the house of the prisoner | `a4_obra`     |

The heritage entry `quiuipay` is now «Casas de Quiuipay». Its certainty reads: the houses are documented
(Sarmiento); the plan is inferred.

## Economy and units

- **Both armies are Inca:** warriors (`INCA_WARRIOR`), soldiers and slingers (`INCA_SLINGER`). There are no
  horses, firearms, archers, market or amauta converter.
- **The generals:** Quizquiz, Chalcuchímac and Tomay Rima are named Inca warriors.
- **Huáscar's army** is the authored waves of the two days, with `enemy.economy: false` and
  `attacks: false`.
- **Reinforcements:** in the night after the fire, the men scattered by it rejoin their companies (sixteen
  units, an abstraction noted in the dossier).
- **Act IV economy:** the stone goes to a «Cantera» (`REFINERY`, the stone depot) built near the houses.
- **Unique technologies:** «Quipus de las Qollqas» (+10 % food gathering) and «Chasquis a Atahualpa»
  (+5 population).
- The narrator is Atahualpa, who is not at the front.

## Opening and closing

- **Cinema intro:** Cusco (`cine-cusco`), the campaign map from Curahuasi to Huanacu-pampa, and the army on
  the Cotabamba road (`cine-quipaipan`). Regenerate with
  `node scripts/capture_cinema.mjs --mission=m6b_guerra_civil`.
- **Act cards and epilogue:** captured in engine by
  [`scripts/capture_cusco_inca_intro.mjs`](../../scripts/capture_cusco_inca_intro.mjs) on the 320 m map,
  with both armies staged as Inca troops:
  - the qollqas above the camp (`intro-guerra`);
  - the first day with the grass burning between the lines (`intro-quipaipan`);
  - the ambush in the ravine (`intro-captura`);
  - the houses of Quiuipay (`intro-quiuipay`);
  - a dusk epilogue over Quiuipay and Cusco (`intro-epilogo`).
- **Briefing and art:** `MISSION_ART` and the briefing keep the approved authored render
  (`m6b_guerra_civil-intro`).
- **Victory:** the four acts. The epilogue narrates Cusi Yupanqui and Cajamarca.
- **Defeat:** Quizquiz or Chalcuchímac dies.

## Tutorial

Non-blocking steps:

1. The qollqas.
2. The formation, at the crossing.
3. The withdrawal.
4. The flanks: control groups Ctrl+1 and Ctrl+2, one per general.

## Tests and evidence

- **Data:** `tests/campaign.test.ts`, `tests/campaign-waves.test.ts`, `tests/campaign-layout.test.ts`,
  `tests/authored-sites.test.ts` and `tests/geographic-heightfields.test.ts`.
- **E2E playtest:** `campaign-playtest.spec.ts` plays the four acts with real orders: gathering, deliveries
  at the heritage card, research, attack-moves, generals held behind the host, the flanks and the depot.
- **E2E save:** `save-campaign.spec.ts` saves and loads while the houses of Quiuipay are repaired.
- **Bench:** `scripts/bench_scene.mjs --mission=m6b_guerra_civil [--stage=late|battle]`:

  | Stage   | Triangles | Draw calls | Cap (draw calls) |
  | ------- | --------- | ---------- | ---------------- |
  | Opening | ~739k     | 597        | 610              |
  | Late    | ~624k     | 472        | 570              |

  Both are software figures. The opening cap was re-recorded from 595 for the 320 m map.

- **Save compatibility:** `SAVE_VERSION` 45 drops older m6b saves, whose objectives and map predate the four
  acts on 320 m.

## Pacing

The real-command bot plays the four acts in about 14 min of simulated time:

| Objective                   | Time  |
| --------------------------- | ----- |
| Maize delivered             | 0:55  |
| Qollqas finished            | 1:57  |
| Crossing                    | 4:01  |
| Line held on the first day  | 6:01  |
| Huáscar taken               | 7:53  |
| The bridge                  | 9:05  |
| Stone delivered at Quiuipay | 12:37 |
| Chasquis sent               | 13:57 |

The playtest locks the total at 12–25 min. A player who reads the cards and works the flanks by hand should
land near twice that. A human playtest is still needed.

## Open items

1. A human playtest of the full path, above all the balance of Acts II and III.
2. A human art review of the 320 m terrain, the bridge and the new act-card captures.
3. The opening sits over the 600k art-direction triangle target, as m7 and m9 do.
