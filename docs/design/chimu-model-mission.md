# La Guerra del Norte model mission

Design and status of `m6_chimu_inca`, the Chimú–Inca mission of La Senda del Sol. It follows the
model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign quality
bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)). The historical facts and their certainty live
in [`docs/historia/campanas/chimu_inca.md`](../historia/campanas/chimu_inca.md); this document only
references them.

## The historical problem

The mission follows **Garcilaso** (_Comentarios reales_, VI, 32–33): a long war up four valleys, from Paramonga to
the valley of Chimu, won in the field and closed by a surrender. The first version of the mission turned on
cutting the canal of Chan Chan, a late tradition that neither Garcilaso, Cieza nor Sarmiento tells; it was
rewritten in December 2026 after comparing the Inca missions with the pace of a modern RTS.

## Acts

| Act                    | Ground                | Player action                                                                                                                  | Source                                                                                       |
| ---------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| I · Paramonga          | First ford and valley | Form the line on a clock, win the entrance, hold it against two columns, then a lull to refill the ranks                       | Garcilaso: a hard fight for the entrance and the camp                                        |
| II · Huarmey           | Second valley         | Pursue with two allied yunga bodies, beat the valley's men twice; decide about the captives by walking the prince to one place | "Reencuentros y peleas" in Huallmi; the allies' old enmity; the decision is ours             |
| III · El Santa         | Third valley          | Split the army on the eve, hold two fords, then three returns with a pause before each; feed the army with the workers         | The most warlike people, who held for many days; the flank and the count of returns are ours |
| IV · El valle de Chimu | Fourth valley         | Cross when ready, hold against 92 men in four calls until the relief from Cusco, then break the lord's own 26                  | The call to all valleys; Cieza's near defeat                                                 |
| V · La rendición       | Before Chan Chan      | Form the troops, receive the lord on his litter, open the new acequia                                                          | The prostration, the new acequias and the trophy fortress                                    |

- Every wave is made of real units with a `tag`; the beaten men seen running to Huarmey are the ones who fight there.
- The captives are people of the scene (`CHIMU_CREWS.captives`), never units.
- `t_apuro` brings the relief early if the prince falls below 60 % health; the host then breaks off and forms
  again before the city, and the calls still to come are dropped.
- `enemy.scripted` leaves Chimor without an AI (it turned the waves on the camp), so they carry `press: true`: a man
  left without orders marches on, and a broken wave rallies to come back until too few are left.
- `unlessAny` tells the two answers apart. `requiresAll` cannot: a goal of a `group` counts as met by its sibling.
- Every fight is announced by a `wait` with `countdown`: the clock is the time to form, feed or train. The crossing into
  the valley of Chimu has none, so the player chooses when the host answers.
- There is no assault on Chan Chan: the war is won in the field.

## Map

[`scripts/build_chimu_heightmap.py`](../../scripts/build_chimu_heightmap.py) builds the 400 m field natively: the valleys stand 58, 62 and 112 m apart, so the army marches between them. The 320 m of the
first version left Huarmey and the Santa 16 m from each other. World
metres, x east, z south; named points in [`chimuSite.ts`](../../src/model/defs/chimuSite.ts). Four rivers cross it
(`river.tributaries`), each with a road ford at x≈130 and another upstream at x≈214. `unitSpeedScale` is 0.91, so a
worker crosses in the model-mission band. The crops are `field` patches of `MissionLayout.hazards`
(`FieldCrops.ts`): they stand on the painted plots, and the new land's grow with the `acequia_crop` event.

## Site

[`chimuCity.ts`](../../src/model/defs/chimuCity.ts): three walled ciudadelas with a single north doorway each,
quarters outside the walls, a village in every valley, and the fortress of Paramonga.

| Phase                 | Set by              | What changes                                               |
| --------------------- | ------------------- | ---------------------------------------------------------- |
| `chimor`              | start               | Townspeople and farmers at work                            |
| `cautivos`            | Huarmey taken       | Its people held by the river                               |
| `llevados` / `libres` | the player's choice | They are gone, or back in their village                    |
| `valles`              | Act IV              | Nobody works the land: the men have been called up         |
| `rendicion`           | Act V               | Crews at the new acequia                                   |
| `fortaleza`           | the acequia is open | The fortress of Paramonga stands on its hill (`fortaleza`) |

## Characters

- Túpac Yupanqui, Cuismancu, Chuquimancu and Minchancaman are commanders with their own dress.
- The allied bodies wear the mission-side culture `yungas` (`MISSION_TAG_CULTURE`), apart from the Inca's.
- `RoyalLitter.ts` carries Minchancaman with four bearers (`MissionLayout.litter`). `litter_down` sets it on the
  ground and `homage` bows him before the prince (`courtPose.ts`). Both are saved events, so a loaded match agrees.

## Economy and units

Workers, warriors and honderos; no archers, market or Spanish techs. `enemy.economy` and `enemy.attacks` are off:
the lord of Chimu fights with the hosts the script calls up.

## Opening and closing

Cinema intro (`introStyle: 'cinema'`): two in-engine stills and the campaign map. The stills, the four act cards and
the epilogue are captured with `node scripts/capture_cinema.mjs --mission=m6_chimu_inca`.

## Intro render

- `art-src/blender/site-intros/m6_chimu_inca/m6_chimu_inca.blend`, built by
  `scripts/blender/build_site_intro.py --mission=m6_chimu_inca`, stages the Chan Chan enclosure: adobe walls,
  niches, gate steps, courtyard rooms and the Inca column outside.
- The record `m6_chimu-intro` was approved by a recorded human review; `MISSION_ART` uses the generated
  WebP and the in-engine captures remain evidence.
- Regenerate with `blender --background --python scripts/blender/build_site_intro.py -- --mission=m6_chimu_inca`.

## Tests and evidence

- `tests/chimu-inca.test.ts` (ground, phases, acts, the choice), `tests/campaign-scale.test.ts`,
  `tests/authored-sites.test.ts`, `tests/moche-architecture-kit.test.ts`.
- `campaign-playtest.spec.ts` plays the five acts twice with real orders, once for each answer to the captives.
- `SAVE_VERSION` 53 rejects older m6 saves: they would stand on ground that is no longer there.
