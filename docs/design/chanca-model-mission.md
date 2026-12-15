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
XXX–XXXI). The mission's arc: raise the pircas with the people who stayed, hold the assault, beat the host at
Ichupampa, and rebuild the Inticancha as the House of the Sun from the depot.

## Acts

| Act                             | Place               | Player action                                                                                                                                       | Historical idea                                                                     |
| ------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| I · Los que se quedaron         | Carmenca approach   | Walk the spur; cover six marked posts with pircas and raise a gate in the gap; optional: visit the Inticancha                                    | The people who stayed defend the city; Cieza describes defences in the approaches   |
| II · La pampa de sangre         | Cusco and the pampa | Hold 60 s against the Carmenca column, 45 s against the west column, then retake Carmenca with the allies from the hills                            | The assault «by four parts» is repulsed; the pururaucas are tradition               |
| III · La segunda batalla        | Ichupampa (camp)    | March to the height, optionally reconnoitre the camp, assault its two gates, destroy the centre, open the route toward Andahuaylas                 | Asto and Tomay Huaraca die at Ichupampa; the host surrenders and later joins        |
| IV · El que transforma el mundo | The Inticancha      | Dismantle the old shrine, raise the depot, stock it, then call three work turns that consume it; gather the city at the court (optional tour)      | Pachacútec rebuilds the House of the Sun and begins the new Cusco                    |

Each act's goals are hidden until a trigger reveals them with its chapter card (Act I's first goal opens with
the mission). The route out declares the truce (`truce` effect): the Chancas join the Inca, so Act IV is built
in peace. The three work turns consume food (1.5 per second) and the stored stone and wood; the crew must stand
inside the objective's radius and the depot must stand, or the work stalls. No stone is handed over at the
monument: `a4_acopio` is a stockpile gather and each turn takes its materials from the store as the timer runs.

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
  corner towers, the muster ground, the shrine of Uscovilca on its altar, and round it the tents, llama corral
  and hearths of a marching army. The centre building stands **inside** the walls, so Act III is an assault,
  not a field fight beside them. Ichupampa is about five leagues (~25 km) from Cusco in the sources; the map
  compresses it to ≈130 m and the briefing and dossier say so. It is a spatial abstraction, not a claim that
  the camp was a hundred metres away.
- **Andahuaylas route** (far west): the destination that closes Act III, by the road out of the camp. It is a
  reach point, not an authored road of the campaign.
- **Andean ridges and the dry quebrada** frame the pampa; the `andes` vegetation kit (molle, riverbank willow,
  ichu ×1.6, density 0.08) keeps the high-puna reading.

The roads (`MissionRoad`) trace the Carmenca approach, the Ichupampa road, the way toward Andahuaylas, the
southern approach and the quarry road to Sacsayhuamán. They are visual only and do not change pathfinding.

## Site

`chanca_site` draws the Chanca pucará from the shared Wari kit
([`wari-chanca-sites.md`](./wari-chanca-sites.md)) and Cusco itself from the Killke and Cusco kits, moved by
seven phases (`YAHUAR_PHASE_PLAN` in `src/model/defs/yahuarCusco.ts`):

| Phase        | Set by              | What stands                                                                                                     |
| ------------ | ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `killke`     | start               | The Killke town (nine walled kanchas) and the old Inticancha shrine in its enclosure; a fieldstone heap at Carmenca |
| `defences`   | `a1_acceso` built   | The heap is used up; the pircas and the gate are the player's own                                                        |
| `desmonte`   | `a4_desmonte`       | The old shrine and enclosure are gone; the new plan is staked and corded over the rubble                         |
| `acopio`     | `a4_deposito`       | The masons' yard stands while blocks are dressed and stacked                                                     |
| `muros`      | `a4_muros`          | The new enclosure at different courses, the gateway open                                                         |
| `recintos`   | `a4_recintos`       | The halls rise inside the enclosure and the court is laid before the gateway                                     |
| `coricancha` | `a4_casa`           | The finished House of the Sun: a 28 × 22 m kancha, gateway west, curved wall at the back, three halls             |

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
  before the assault and the integrated Chancas stay quiet through the rebuild. The three columns play
  different tactics (`barrage` at Carmenca, `flank` on the west road, `volley` from the south-west) and march
  on different accesses.
- The player starts with five workers (the townspeople who stayed), twelve warriors, eight slingers and Cusi
  Yupanqui. Inca workers, warriors and slingers; no archers, no market and no Spanish techs: the legacy
  `MUSKETEER` remains the Chanca slinger, not a firearm.
- Starting resources: 500 food, 350 wood, 150 silver, 20 stone. The six posts and the gate cost 80 stone and
  40 wood; the works consume 300 stone, 80 wood and 150 food, so the quarries at Sacsayhuamán (1,000 stone)
  and the andenes carry both moments. Silver only pays the period technologies.
- Four fortresses guard the Cusco opening; the enemy is active and aggressive with scripted waves. Each
  column forms up at its entry and marches on its access, so nothing materialises inside the defence.
- The narrator is **Cusi Yupanqui**, a documented figure; the pururaucas are presented as tradition, not as
  an attested event. Asto Huaraca is briefed as the Chanca command in the camp and is not a board unit
  (`commanderNotes`).

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`): Cusco and its pucarás with the Chanca camp on the heights
  (`cine-cusco`, push-in); a campaign map where the three Chanca columns draw themselves from the waves' real
  spawns to the accesses they attack; the Cusco line facing the first column on the pampa (`cine-defensa`,
  pan). It states the siege, not the counterattack or Pachacútec. Regenerate with
  `node scripts/capture_cinema.mjs --mission=m5_yahuar_pampa [--only=cine-defensa]`.
- The three act cards (II–IV) captured in engine by
  [`scripts/capture_chanca_intro.mjs`](../../scripts/capture_chanca_intro.mjs), each in its site phase: the
  pircas at Carmenca, the Chanca pucará from the pampa and the finished House of the Sun, plus the dusk
  epilogue.
- `MISSION_ART` (`m5_yahuar_pampa` → `media/generated/campaigns/la-senda-del-sol/m5_yahuar/intro.webp`) uses the
  approved EEVEE render from `art-src/blender/chanca/chanca_intro.blend`; the in-engine captures are the
  act-card and epilogue evidence.
- Victory: the House of the Sun stands and the city gathers at its court. The epilogue narrates the
  integration and Pachacútec. Defeat: Cusco falls, Cusi dies, or a required defence fails.

## Tutorial

Non-blocking steps: the pirca posts (cover each marked point and leave the gap), the gate, the army, groups,
the allies' counterattack, the camp counterattack, and the depot works. The historical context stays in the
briefing, the chapter cards and the Codex.

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaign-layout.test.ts`, `tests/authored-sites.test.ts`,
  `tests/yahuar-cusco.test.ts` (seven phases, kit GLBs, reachable posts/gate/depot/court, the four-act chain,
  the depot's stockpile and materials, no `deliver`, truce), `tests/wari-architecture-kit.test.ts` (both camp
  gates open, spacing, blockers) and `tests/campaign-waves.test.ts`.
- Scale: `tests/campaign-scale.test.ts` enforces 320 m, 128² painted ground and the crossing band.
- E2E: `campaign-playtest.spec.ts` plays the four acts with real orders (pirca posts and gate, two defences,
  the allies' counterattack, the camp assault, the route, the depot, three work turns and the final
  gathering); `save-campaign.spec.ts` saves during the rebuild (phase, truce, depot resources and work-turn
  progress survive); `hud-layout.spec.ts`.
- Bench: `yarn bench:check` for the opening, battle and late views (`scripts/bench_scene.mjs`).
- Save compatibility: `SAVE_VERSION` 44 rejects m5 saves from before this rebuild; `REPLAY_VERSION` 88.
- Evidence: `yarn record --mission=m5_yahuar_pampa --mode=clip`, `yarn shot`, and the intro/epilogue captures.

## Pacing

The real-command bot finishes in about **8.8 min** of simulated time (pircas and gate ≈1:12, the two
defences and the allies' counterattack ≈3:42, the camp assault ≈4:52, the route ≈5:22, the depot and the
three work turns ≈5:50–7:14, the final gathering ≈8:48). The E2E locks it to 8–20 min; Caral's bot takes
about 27. The 270 s of pure defending is gone: the defence is 60 + 45 s plus a contested counterattack, and
the player acts in every beat. A human playtest is still needed to measure the full path; the bot's time is
not a human duration.

## Open items

1. The new Cusco and camp pieces (`coricancha_plan`, `coricancha_halls`, `camp_tent`, `corral`, `campfire`,
   `idol`) are exported `reviewed: false` and await a human visual review; the recaptured act cards await it too.
   The approved Blender intro render (`m5_chanca-intro`) stays approved.
2. Real-GPU performance measured on the reference iGPU:
   [`../development/site-view-performance.md`](../development/site-view-performance.md).
3. A human playtest to measure the full path.
