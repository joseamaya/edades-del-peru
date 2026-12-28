# Yahuar Pampa model mission

Design and status of `m5_yahuar_pampa`, the Inca–Chanca mission of La Senda del Sol. It follows the
model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign quality
bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)). The historical facts and their certainty live
in [`docs/historia/campanas/yahuar_pampa.md`](../historia/campanas/yahuar_pampa.md); this document only
references them.

## The historical problem

In 1438, by the traditional chronology, the Chanca confederation marched on Cusco. Viracocha and Inca Urco
fled; Cusi Yupanqui organised the defence with Cusco's allies and won. The tradition of the pururaucas turns
the defence into legend, and the documented outcome is the Chanca surrender and later integration as
military allies, with Cusi taking power as Pachacútec, who rebuilt the House of the Sun (Sarmiento, chs.
XXX–XXXI). The mission's arc: prepare the city with the people who stayed, beat the four columns, take the image of Uscovilca, win the open battle of Ichupampa, carry the spoils to Viracocha, and rebuild the Inticancha as the House of the Sun from the depot.

## Acts

| Act                              | Place                              | Player action                                                                                                                                                | Historical idea                                                                      |
| -------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| I · Los que se quedaron          | Carmenca, Susurpuquio              | Prepare against a 270 s clock: pircas and gate, pits, stakes, houses, the spring, messengers. **Decide**: parley with Asto Huaraca or wait for him           | Viracocha leaves; the pits and stakes and the parley (Cieza); the vision (Sarmiento) |
| II · Por cuatro partes           | Carmenca, the west, Chocos-chacona | Beat the Carmenca, west and south-west columns; a feint comes from the north                                                                                 | The assault «by four parts», Chañan Curi Coca                                        |
| III · La imagen de Uscovilca     | The pampa                          | Charge with Cusi Yupanqui while Apu Mayta and Vicaquirao break the guard's sides; take the image and pursue                                                  | The charge on the image; the onlookers who come down                                 |
| IV · La segunda batalla          | Ichupampa (open field)             | Gather the army, scout, cut the recruits' road with Vicaquirao, beat Tomay Huaraca's wing and Asto Huaraca's host                                            | Both sinchis die in the field                                                        |
| V · Los despojos y la casa nueva | Viracocha's camp, the wood, Cusco  | Take the spoils to Viracocha. **Decide**: ride on or ring the wood where Urco's men wait. Receive the fringe; depot, stockpile and two work turns; the plaza | Viracocha treads the spoils; Urco's ambush; Pachacútec rebuilds the House of the Sun |

Each act's goals are hidden until a trigger reveals them with its plaque (Act I's first goal opens with
the mission).

- **The clock.** `a1_plazo` is a 270 s `defend`, so the panel shows it. The assault starts by itself with whatever is
  ready, and the player can call it early (`a1_listo`). Every preparation is optional.
- **The parley** (`trato` group, 80 s into the clock). Talking replaces the clock with a night of 290 s (`a1_noche`), but
  the Chancas camp beside Carmenca and come in host order with 34 men behind a barrage; fewer fall in the pits (3
  strikes). Waiting leaves the shorter clock: 32 men come at a run, with no barrage, and 6 strikes catch them.
- **The wood** (`urco` group). Riding on brings 12 warriors and 6 slingers from both sides, and some of Viracocha's
  people join the prince. Ringing it asks each captain for 3 men on his side; closed, it catches 8 and 4 with a
  40-damage strike, and nobody joins. Riding in before it closes meets 9 and 5 unhurt.
- **Carried consequences.** The neighbours come to Ichupampa only if the messengers were sent, and more of them if
  Carmenca was never crossed (`a2_cede`).
- **People who look on** (`MissionDef.bystanders`): Viracocha, Urco and their court, the watchers on the hills. Real units
  that nobody can order, wound or count until their moment.
- **The image** is a carried litter (`litter.image`) with its bearers and a guard in three bodies. It is set down when
  the guard is beaten (`clearEnemies`), not when somebody reaches it.
- **Columns are beaten, not waited out.** `routCounts` closes a `destroy` goal when the tagged men are dead, broken or
  gone from the field. Only waves with a `formation` have morale, so every column carries one.
- **Garrisons hold.** The hosts at Ichupampa use `hold_works`; without it the enemy AI marched them past the prince to
  Cusco.
- **Named characters fight** (`heroMight`). Losing Cusi Yupanqui or the seat ends the mission; Apu Mayta, Vicaquirao and
  Chañan Curi Coca are only wounded. Both sinchis cannot be killed until the pursuit ends.
- **The truce** (`truce` effect) comes with the fringe (`t_borla`), after Urco's people have gone, since they play
  on the enemy side. The House of the Sun is built in peace.

The two work turns consume food and the stored stone and wood; the crew must stand inside the objective's radius and
the depot must stand, or the work stalls. `a5_acopio` is a stockpile gather (200 stone, 50 wood, 100 food) and each turn
takes its materials from the store as the timer runs.

## Map

A 320 m pilot ([`model-mission-pattern.md`](./model-mission-pattern.md) §3): the shared highland field, authored
on 256 m, is stretched 1.25 onto the 320 m map (`YAHUAR_MAP_SIZE`, `yahuarPoint` in
`src/model/defs/chancaSite.ts`), and every position authored on the old frame stretches with it while the kit
pieces keep their size. The heightfield keeps its 257 samples over the larger map (~1.25 m each); the painted
ground stays 128² (one sample every ~2.5 m). The worker crosses in ≈2:28 (`unitSpeedScale: 0.9`), inside the
model-mission band.

The mission samples the field **mirrored east-west** (`chancaPoint`, `CHANCA_SITE_HEIGHTMAP` and
`CHANCA_SITE_GROUND`): the Chancas came from the west and north-west (Sarmiento ch. XXVI: Ichupampa, five
leagues west of Cusco; Cieza, _Señorío_ ch. XLV: Vilcaconga and Carmenca). Vilcabamba reuses the unmirrored
field.

- **Cusco and the pampa** (south-east): the base, the four pucarás on the plaza's rim and the defending line;
  the Killke town and the Inticancha on the terrace east of the plaza (`YAHUAR_INTICANCHA` gateway facing
  west), and the Carmenca line north-west of the base (`YAHUAR_CARMENCA`). The town is a ring of nine kanchas
  round the pampa (`YAHUAR_KANCHAS`): two on Carmenca's spur, two in the upper town, two north and one south of
  the Inticancha, two on the southern edge, with storehouses up the eastern slope. The plaza between the base
  and the Inticancha's gateway stays open; the west, where the columns come in, stays clear.
- **The Carmenca line** (`YAHUAR_PIRCA_NODES`): six posts across the approach, perpendicular to the road from
  the camp, with a gap in the middle for the gate. The player covers each post; the gate is the controlled
  access the defenders sally through.
- **Relief** (`src/model/defs/yahuarRelief.ts`, Yahuar only): Sacsayhuamán rises north of the city, Carmenca's
  spur north-west of the plaza, the upper town climbs from the plaza toward the hill, and the Inticancha sits
  on its lower terrace; Sacsayhuamán's southern flank and Carmenca's eastern one are cut in 2 m andenes, and
  every kancha is levelled on its platform. The plaza and the pampa west and south of it stay flat; every slope
  a column crosses stays under `MAX_WALKABLE_SLOPE` (`tests/yahuar-relief.test.ts`). Heights keep Cusco's
  order, not its scale.
- **The Chanca camp** (north-west): the pucará with its two gates (south to the pampa, east toward Cusco),
  corner towers, the muster ground, and round it the tents, llama corral
  and hearths of a marching army. Its centre building stands
  inside the walls and decides nothing. The second battle is fought on the open grass south-west of it
  (`ICHUPAMPA_FIELD`), as Sarmiento tells it. Ichupampa is about five leagues (~25 km) from Cusco in the sources; the map
  compresses it to ≈130 m and the briefing and dossier say so. It is a spatial abstraction, not a claim that
  the camp was a hundred metres away.
- **Andahuaylas route** (far west): the destination that closes Act IV, by the road out of the camp. It is a
  reach point, not an authored road of the campaign.
- **Andean ridges and the dry quebrada** frame the pampa; the `andes` vegetation kit (molle, riverbank willow,
  ichu ×1.6, density 0.08) keeps the high-puna reading.

The roads (`MissionRoad`) trace the Carmenca approach, the Ichupampa road, the way toward Andahuaylas, the
southern approach and the quarry road to Sacsayhuamán. They are visual only and do not change pathfinding.

## Site

`chanca_site` draws the Chanca pucará from the shared Wari kit
([`wari-chanca-sites.md`](./wari-chanca-sites.md)) and Cusco itself from the Killke and Cusco kits, moved by
seven phases (`YAHUAR_PHASE_PLAN` in `src/model/defs/yahuarCusco.ts`):

| Phase        | Set by        | What stands                                                                                                         |
| ------------ | ------------- | ------------------------------------------------------------------------------------------------------------------- |
| `killke`     | start         | The Killke town (nine walled kanchas) and the old Inticancha shrine in its enclosure; a fieldstone heap at Carmenca |
| `defences`   | `t_asalto`    | The heap is used up; the pircas and the gate are the player's own                                                   |
| `desmonte`   | `a5_borla`    | The old shrine and enclosure are gone; the new plan is staked and corded over the rubble                            |
| `acopio`     | `a5_deposito` | The masons' yard stands while blocks are dressed and stacked                                                        |
| `muros`      | `a5_muros`    | The new enclosure at different courses, the gateway open                                                            |
| `recintos`   | `a5_recintos` | The halls rise inside the enclosure and the court is laid before the gateway                                        |
| `coricancha` | `a5_plaza`    | The finished House of the Sun: a 28 × 22 m kancha, gateway west, curved wall at the back, three halls               |

The old shrine and its enclosure last until `desmonte`; the plan piece fills that phase and leaves at `muros`,
so no two House-of-the-Sun states stand together. The House of the Sun's plan is inferred from the surviving
Inca walls under Santo Domingo, including the curved wall; the halls are simplified and the sequence of works
is a playable representation, not an archaeological one.

New Cusco pieces: `coricancha` (LOD0 11,220 / LOD1 2,816 triangles), `coricancha_works` (4,258 / 1,116),
`coricancha_plan` (496 / 316), `coricancha_halls` (6,672 / 1,508) and `stone_yard` (200 / 120), built by
[`scripts/blender/build_cusco_architecture_kit.py`](../../scripts/blender/build_cusco_architecture_kit.py)
(`YAHUAR_PIECES`, confidence _inferred_). The camp pieces from the Wari kit are `camp_tent` (138 / 78),
`corral` (124 / 94), `campfire` (150 / 120) and `idol` (140 / 120), all within the §4.2 budgets. Heritage
proxies: `cusco_inticancha`, `chanca_pucara` and `yahuar_carmenca`. Presentation crews (rigs, never units)
walk the town, dress stone in the yard, haul blocks during the works and visit the finished House of the Sun
(`YAHUAR_CREWS`).

Cusco in 1438 was already the Incas' capital, not a hamlet: a town of kanchas about the plaza, with the
Inticancha and the houses of earlier Incas. The stone city of fine masonry is Pachacútec's rebuilding after
the war, so the town is drawn in the Killke kit: fieldstone and mud walls and thatched dwellings. Each kancha
(`kanchaLayout`) is 18 × 16 m: `kancha_wall` runs with the gateway as a gap, two dwellings against the back
wall and a dwelling and a qollqa against the front.

## Economy and units

- The Chanca host is a marching army: `enemy.economy: false` and `start.enemyOpeningUnits: false` keep its camp
  but skip the peasant economy; a garrison of ten warriors and four slingers holds the centre inside the
  pucará. `enemy.attacks: false`: the authored columns carry the offensive, so nothing raids the Act I works
  before the assault and the integrated Chancas stay quiet through the rebuild. The three main columns play
  different tactics (`barrage` at Carmenca, `flank` on the west road, `volley` from the south-west) and march
  on different accesses.
- The player starts with five workers (the townspeople who stayed), twelve warriors, eight slingers and Cusi
  Yupanqui. Inca workers, warriors and slingers; no archers, no market and no Spanish techs: the legacy
  `MUSKETEER` remains the Chanca slinger, not a firearm.
- Starting resources: 500 food, 350 wood, 150 silver, 20 stone. The six posts and the gate cost 80 stone and
  40 wood, the pits 40 wood; the works consume 240 stone, 60 wood and 120 food, so the quarries at Sacsayhuamán (1,000 stone)
  and the andenes carry both moments. Silver only pays the period technologies.
- Four fortresses guard the Cusco opening; the enemy is active and aggressive with scripted waves. Each
  column forms up at its entry and marches on its access, so nothing materialises inside the defence.
- The narrator is **Cusi Yupanqui**, a documented figure; the pururaucas are presented as tradition, not as
  an attested event. Asto Huaraca and Tomay Huaraca are board units: they bring the image in Act III, leave it
  as the men of Cusco come on, and each leads his own body at Ichupampa.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`): Cusco and its pucarás with the Chanca camp on the heights
  (`cine-cusco`, push-in); a campaign map where the three Chanca columns draw themselves from the waves' real
  spawns to the accesses they attack; the Cusco line facing the first column on the pampa (`cine-defensa`,
  pan). It states the siege, not the counterattack or Pachacútec. Regenerate with
  `node scripts/capture_cinema.mjs --mission=m5_yahuar_pampa [--only=cine-defensa]`.
- The act cards captured in engine by
  [`scripts/capture_chanca_intro.mjs`](../../scripts/capture_chanca_intro.mjs), each in its site phase: the
  pircas at Carmenca, the Chanca host drawn up at Ichupampa and the finished House of the Sun, plus the dusk
  epilogue.
- `MISSION_ART` (`m5_yahuar_pampa` → `media/generated/campaigns/la-senda-del-sol/m5_yahuar/intro.webp`) uses the
  approved EEVEE render from `art-src/blender/chanca/chanca_intro.blend`; the in-engine captures are the
  act-card and epilogue evidence.
- Victory: the House of the Sun stands and the city gathers at its court. The epilogue narrates the
  integration and Pachacútec. Defeat: Cusco falls, Cusi dies, or a required defence fails.

## Tutorial

Non-blocking steps: the pirca posts against the clock, the gate, choosing a preparation, the army, groups, the
prince's charge, attack-move at Ichupampa, and the depot works. The historical context stays in the
briefing, the chapter cards and the Codex.

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaign-layout.test.ts`, `tests/authored-sites.test.ts`,
  `tests/yahuar-cusco.test.ts` (seven phases, kit GLBs, reachable posts/gate/depot/court, the five-act chain,
  the depot's stockpile and materials, no `deliver`, truce), `tests/wari-architecture-kit.test.ts` (both camp
  gates open, spacing, blockers) and `tests/campaign-waves.test.ts`.
- Scale: `tests/campaign-scale.test.ts` enforces 320 m, 128² painted ground and the crossing band.
- Battles: `tests/yahuar-battles.test.ts` runs the mission without a browser (late start, columns beaten or gone,
  sinchis who survive the first battle, the host breaking with Asto Huaraca, the truce of wounds between acts).
- E2E: `campaign-playtest.spec.ts` plays the five acts with `tests/yahuar-bot.ts`, giving each word with its HUD button; `save-campaign.spec.ts` saves during the rebuild (phase, truce, depot resources and work-turn
  progress survive); `hud-layout.spec.ts`.
- Branches: `tests/yahuar-played.test.ts` plays both answers of both decisions to victory.
- Bench: `yarn bench:check` for the opening, battle and late views (`scripts/bench_scene.mjs`).
- Save compatibility: `SAVE_VERSION` 57 rejects m5 saves from before the five acts; `REPLAY_VERSION` 103.
- Evidence: `yarn record --mission=m5_yahuar_pampa --mode=clip`, `yarn shot`, and the intro/epilogue captures.

## Pacing

Played with real orders and no browser, six combinations of the choices finish in **13.4 to 15.4 min**; the E2E locks its
own run to 12–28. The army that defends Cusco ends the image with 16 to 21 men, and Ichupampa costs 14 to 20 more. A
bot never hesitates: a person should take 25 to 30 min, which no human playtest has measured yet.

## Open items

1. The new Cusco and camp pieces (`coricancha_plan`, `coricancha_halls`, `camp_tent`, `corral`, `campfire`,
   `idol`) are exported `reviewed: false` and await a human visual review; the recaptured act cards await it too.
   The approved Blender intro render (`m5_chanca-intro`) stays approved.
2. Real-GPU performance measured on the reference iGPU:
   [`../development/site-view-performance.md`](../development/site-view-performance.md).
3. A human playtest to measure the full path.
