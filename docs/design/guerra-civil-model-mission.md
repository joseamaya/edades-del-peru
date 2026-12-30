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

- **Before the battle.** The Collas of Arampa Yupanqui killed Tomay Rima in a small ravine.
- **First day, Huanacu-pampa.** They fought until sunset; Huáscar fired the grass and Atahualpa's men withdrew
  across the river.
- **Next day, the ravine.** Chalcuchímac ambushed the ravine, took Tupac Atao, and pulled Huáscar from his
  litter with his own hands.
- **The litter ruse.** He rode the litter to the plain. The falling curtain was the signal to attack; the Cusco host
  was routed at the narrow bridge of Cotabamba, where many drowned.
- **Quiuipay.** The victors made the houses of Quiuipay, half a league from Cusco, their quarters; there the
  Cusco ayllus came to acknowledge Atahualpa.

Historians call the battle Quipaipan. Atahualpa won the civil war, but the Spanish took him at Cajamarca in
November 1532.

## Acts

| Act                        | Player action                                                                                                                                                             | Source                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| I · El camino de Cotabamba | Feed the army at the qollqas, march, take the ford. **Choice:** help Tomay Rima or form on the plateau                                                                    | Sarmiento LXIV           |
| II · Huanacu-pampa         | Hold the plateau for a day (195 s) against Huáscar's divisions, which stand in view and go in by turns; fall back to the dry grass; leave before the fire reaches the men | Sarmiento LXIV           |
| III · La noche             | The omen. **Choice:** spies or sleep. Hide the army on both crests before dawn                                                                                            | Sarmiento LXV; Pachacuti |
| IV · La quebrada           | «¡Ahora!», «¡Cerrad la quebrada!», close the mouth with Quizquiz, take Huáscar with Chalcuchímac, drop the curtain, reach the bridge                                      | Sarmiento LXV            |
| V · Quiuipay               | Occupy the houses, climb Yauina, send the pardon, stand round the seated ayllus                                                                                           | Sarmiento LXV–LXVI       |

What each word costs, from the headless bot (men left at the end):

| Choice                 | Early or careless                                   | On time          |
| ---------------------- | --------------------------------------------------- | ---------------- |
| Tomay Rima             | Form: his company dies, the Collas hit the flank    | Help: 8 men join |
| «¡Ahora!»              | The rear escapes; Huáscar brings 36 men, not 25     | Nobody escapes   |
| The curtain            | From afar: a rearguard holds the bridge (−5 to −10) | The host breaks  |
| The curtain, too close | A wounded man warns them: a pitched fight (−20)     |                  |

- **Protect:** Quizquiz and Chalcuchímac. They have six times a warrior's hit points (`heroMight.ts`) because the
  mission sends them into the thick of it.
- **Defeat:** either general dies, or the litter crosses the ford again.

Engine pieces, all data-driven (`src/campaign/types.ts`):

- **`signal` objectives:** a button on the HUD; two in one `group` are an either/or choice.
- **`waits` / `advance`:** a formed body that stands in reserve until its word, or until it is attacked in earnest.
- **`covers`:** ground where the player's men lie unseen and hold their fire. One cover walks with the litter.
- **`lookouts`:** ground seen from the heights through the fog of war, so each word is given by eye.
- **`fates`:** `untouchable` (Huáscar) and `captive` (Tupac Atao, Titu Atauchi, Huanca Auqui).
- **`burn` hazard:** a grass fire whose front moves with the wind and hurts either side.
- **`layout.litter`** with an heir, a canopy and a curtain; **`layout.assembly`** for people who sit.
- **`hold.keepsTime`:** leaving the ground stops the clock instead of starting it over.

## Map

A native 320 m field built by [`scripts/build_quipaipan_heightmap.py`](../../scripts/build_quipaipan_heightmap.py)
(321 samples), with every point in [`src/model/defs/quipaipanCamp.ts`](../../src/model/defs/quipaipanCamp.ts):

- **North-west:** the camp at Curahuasi and the qollqa terrace.
- **West:** the Cotabamba road, running south. A stream from the north edge to the river bend separates it
  from the Cusco valley.
- **The Cotabamba river:** it runs west along z≈175, then turns south. It has **one ford** (the shallow bar,
  marked as a ford in the heightfield) and **one narrow bridge**. The bridge is a 4 m walkable causeway, drawn
  as logs on stone abutments with rope rails (`src/rendering/logBridge.ts`).
- **South-west:** the ravine of the ambush, west of the ford, between two flanks nine metres high.
- **South-east:** the Huanacu-pampa plateau, Huáscar's position beyond it, and the gully Arampa comes down.
- **North-east:** the houses of Quiuipay, and Cusco.

The ford and the bridge are the only crossings. `tests/geographic-heightfields.test.ts` checks that the map
splits into separate regions without them and joins with them.

**The map folds the geography.** Curahuasi, Cotabambas, Huanacu-pampa and Quiuipay are tens of kilometres
apart; the briefing says so.

`unitSpeedScale` is 0.9. The crossing time stays inside the band that `tests/campaign-scale.test.ts` enforces.

## Site

`quipaipan_site` draws the shared Cusco composition moved to the north-east (`QUIPAIPAN_CUSCO`, built with
`quipaipanCityBlockers()`), plus the army's works. Cusco's skirts are generated by `yarn skirts` for that
anchor. The phases are:

| Phase      | Drawn                                                  | Reached by |
| ---------- | ------------------------------------------------------ | ---------- |
| `camp`     | the four storehouses and the houses of Quiuipay, whole | start      |
| `quiuipay` | the same, now the victors' quarters                    | Act V      |

The heritage entry `quiuipay` is now «Casas de Quiuipay». Its certainty reads: the houses are documented
(Sarmiento); the plan is inferred.

## Units

- **Both armies are Inca:** warriors (`INCA_WARRIOR`), soldiers and slingers (`INCA_SLINGER`). There are no
  horses, firearms, archers, market or amauta converter.
- **The generals:** Quizquiz, Chalcuchímac and Tomay Rima are named Inca warriors.
- **Huáscar's army** is the authored waves of the two days, with `enemy.economy: false` and
  `attacks: false`.
- **No economy:** nothing is gathered, raised or trained. In the night the men scattered by the fire rejoin their
  companies (twelve units, an abstraction noted in the dossier).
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
  - the night in the ravine (`intro-noche`);
  - the ambush in the ravine (`intro-captura`);
  - the houses of Quiuipay (`intro-quiuipay`);
  - a dusk epilogue over Quiuipay and Cusco (`intro-epilogo`).
- **Briefing and art:** `MISSION_ART` and the briefing keep the approved authored render
  (`m6b_guerra_civil-intro`).
- **Victory:** the five acts. The epilogue narrates Cusi Yupanqui and Cajamarca.

## Tutorial

Non-blocking steps: the army is all there is; the formation; the choice buttons; the withdrawal; the two groups on the
crests (Ctrl+1, Ctrl+2) and «¡Ahora!».

## Tests and evidence

- **Played:** `tests/guerra-civil.test.ts` plays the mission three ways (all on time; both traps sprung too soon; the
  curtain too late) and loses it once by leaving the mouth of the ravine open.
- **Rules:** `tests/ambush-rules.test.ts` covers signals, hiding, lookouts, fates and the fire.
- **E2E playtest:** `campaign-playtest.spec.ts` plays the five acts giving every word with its HUD button.
- **E2E save:** `save-campaign.spec.ts` saves and loads at dawn, with the men on the crests.
- **Bench:** `scripts/bench_scene.mjs --mission=m6b_guerra_civil [--stage=late|battle]`:

  | Stage   | Triangles | Draw calls | Cap (draw calls) |
  | ------- | --------- | ---------- | ---------------- |
  | Opening | ~739k     | 597        | 610              |
  | Late    | ~624k     | 472        | 570              |

  Both are software figures. The opening cap was re-recorded from 595 for the 320 m map.

- **Save compatibility:** `SAVE_VERSION` 55 drops older m6b saves.

## Pacing

The bot, which never stops to think, needs about 970 s of mission time: some 11 minutes at the campaign pace (1.5×).
The goal is 18–20 minutes for a person. **That is not measured yet:** it needs a human playtest.

## Open items

1. A human playtest of the full path, its length and the balance of Act II.
2. A human art review of the 320 m terrain, the bridge and the new act-card captures.
3. The opening sits over the 600k art-direction triangle target, as m7 and m9 do.
