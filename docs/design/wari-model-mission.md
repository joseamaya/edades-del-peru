# El Horizonte Medio model mission

Design and status of `m4_wari`, the Wari–Tiahuanaco mission of La Senda del Sol. It follows the
model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign quality
bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)). The historical facts and their certainty live
in [`docs/historia/campanas/wari_tiahuanaco.md`](../historia/campanas/wari_tiahuanaco.md); this document only
references them.

## The historical problem

Wari and Tiahuanaco were two coeval supra-regional states that spread the staff-god cult. No single
Wari–Tiahuanaco war is documented and no ruler is known, so the mission's weapon is the state itself: the
network of provincial centres and roads, the andenes that feed it, the caravans that provision it, and
presence on the frontier. The competition is measured in influence, not in an invented battle.

The mission compresses a territory, and says so: Conchopata lies about 10 km from the Wari capital and Cerro
Baúl about 500 km south-east in Moquegua. The 320 m map is a playable compression, never a claim that these
places are neighbours.

## Acts

Four acts on the model pattern: each one is a chain of hidden goals revealed by the previous one.

| Act | Place | Player action | Historical idea |
| --- | --- | --- | --- |
| I · Conchopata | The productive settlement | Condition three andenes by the canal, open its gate, raise a depot and the workshops, learn storage ceramics, keep a surplus | Agriculture, craft production and stored surplus fund the state |
| II · The capital | Wari | Stock the depot, dismantle Moraduchayuq's sunken temple, deliver stone, raise the patio groups, the administrative enclosure and the families' houses, celebrate the plaza offering | The capital grows by sectors; the patio group is the state's architecture |
| III · The network | Capital and provincial nodes | Found two provincial centres, give each its depot, run food south and stone north between them, hold the junction | Planned centres, roads and caravans articulate a diverse territorial integration |
| IV · Cerro Baúl | The southern enclave | Reach the mesa, raise its centre, provision it with a real caravan run, exchange with the Tiahuanaco sector, hold through the drought | Contact and coexistence on the frontier, not an invented war |

Optional: visit Conchopata's D-shaped precinct (Act I); tour Cheqo Wasi, the great enclosure and the painted
walls (Act II); research irrigation canals and supply the third centre (Act III); tour the enclave and the
Tiahuanaco sector (Act IV).

## Map

320 m, following the Caral recipe (§3 of the pattern): the heightfield is authored on a 256 m transect
([`scripts/build_wari_heightmap.py`](../../scripts/build_wari_heightmap.py)) and sampled over the 320 m map
(`WARI_MAP_SIZE` in [`wariSite.ts`](../../src/model/defs/wariSite.ts)), with `unitSpeedScale: 0.9` (worker
crossing ≈ 2:28) and 128² painted ground.

The transect is a coherent Ayacucho reading, not a copy of another mission's landscape:

- **South-west: Conchopata and its fields.** The settlement, the canal and its gate, the potters' workshop and
  the terraces, on the lower valley pad.
- **Centre: the Wari capital.** A wide flat shelf with the ceremonial core, Moraduchayuq, Cheqo Wasi and the
  walled administrative enclosure, framed by dry quebradas.
- **North-east: the provincial node** on the high puna shelf, with the northern quarries on the ridges.
- **South-east: the southern node and Cerro Baúl.** The route descends toward the southern mesa, where the
  Wari enclave and the Tiahuanaco sector share the ground.
- **Rims:** high puna and cordillera close the basin; a pass keeps the southern route open.

## Site

`wari_site` draws one highland composition on the 320 m map: the capital, Conchopata's monumental cluster
and Cerro Baúl. Phases: `capital` (opening core), `patio_works`, `patio_groups`, `in_use` (the city with its
fabric and painted walls), `frontier` (the southern enclave), `late` (the Horizon's close).

The capital is not complete at the opening. Most of its enclosure, galleries, chambers and outer fabric are
raised by the player's work turns (`raisesBuild`, `grows`) or appear at `in_use`; only the ceremonial core
and the old sunken temple stand from the start. Moraduchayuq keeps its documented sequence: the old temple is
dismantled, the patio foundation goes up, and the finished patio groups follow the second turn.

Heritage cards: the D-shaped temple, the plaza, the great enclosures, the painted panels, Moraduchayuq,
Cheqo Wasi, Conchopata's D-shaped precinct, Cerro Baúl and the Tiahuanaco sector.

## Economy and the network

- Wari workers and caravans (plus the opening scout); no war camp, soldiers or guardian, since the mission
  documents no war; no arsenal, stable, pucará, walls or towers, and no ranged units. The institute and the
  smelter are the state workshops.
- The depot (`MILL`) accepts food, wood and stone: the works and the caravan supply draw from it.
- `wari_ceramics` (Vasijas de Almacenamiento) at the institute gives +5 carry capacity: the pottery workshop
  is an economic building, not scenery.
- **The network mechanic.** A caravan trade run already earns silver by distance. The mission extends it
  with the `supply` objective: when a caravan finishes a run at a market inside the goal's circle, the goal
  takes its goods from the player's stores and counts the arrival; an empty store wastes the trip. Each
  provincial centre is a cell (administrative seat + depot) and the two centres provision each other in both
  directions (food south, stone north). A supply that names `from` only counts when the run started at that
  centre, so goods travel the authored way instead of appearing beside the target. The authored roads also
  give caravans a speed bonus while they walk them (`src/game/missionRoads.ts`): the network is
  infrastructure, not only scenery, and distance and relief stay the cost.
- Cerro Baúl sustains a caravan hold (`hold` with `unitKind: CARAVAN`) fed from the depot, the pattern Moche
  already uses.
- No enemy is active on the map: Tiahuanaco is a neighbouring sphere, not an army.

## Agriculture, water and the drought

The canal (`layout.canal`, irrigation) crosses Conchopata's fields and is opened by its act I goal; farms on
terraced, moist or canal-watered ground keep the existing yield bonuses. The drought starts after the first
provincial supply, not when Act III opens: one route is run in normal conditions and the second has to be
kept with the rains failing. It ramps over 40 s, halves farm yield, dries the canal (from 0.35 drought),
turns the haze dusty and dries the riparian trees. Storage, more andenes, the market exchange (caravan
silver into food) and the irrigation tech are the answers; the mission never attributes the Horizon's end to
the drought alone. The dialogue says the Quelccaya evidence is palaeoclimatic and its link to Wari's
expansion a hypothesis.

## Opening and closing

- Cinema intro: the Wari complex, a campaign map drawn from the mission's own places (Conchopata, the
  capital, the provincial route and the southern enclave) and a crew on the road. It does not tell the
  outcome.
- The three act cards captured in engine by [`scripts/capture_wari_intro.mjs`](../../scripts/capture_wari_intro.mjs).
- Victory: the network and the enclave hold; the epilogue narrates the Middle Horizon's transformation
  toward 1000–1100 AD without a single cause. Defeat: the seat loses its last people and any way to train
  more; a short store stalls the works but does not end the mission.

## Tutorial

Non-blocking steps for the new actions: idle workers, andenes and the canal, the depot and workshops, the
capital's work turns, the network, caravans, the frontier hold. The briefing and the Codex keep the depth.

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaign-contract.test.ts`, `tests/campaign-layout.test.ts`,
  `tests/authored-sites.test.ts`, `tests/wari-architecture-kit.test.ts`.
- Scale: `tests/campaign-scale.test.ts` enforces 320 m, 128² painted ground and the crossing band.
- The supply contract: `tests/mission.test.ts` (paid arrivals, empty-store arrivals, origin-checked
  arrivals, completed goals).
- E2E: `wari-campaign.spec.ts` (site, roads, acts, supply, enclave), `campaign.spec.ts` (network nodes and
  the southern route), `save-campaign.spec.ts` (network hold and supply counter round-trip),
  `campaign-playtest.spec.ts` (real orders, no cheats).
- Bench: `scripts/bench_scene.mjs` (opening and late views); `yarn bench:check`.
- Evidence: `yarn record --mission=m4_wari --mode=clip`, the intro/epilogue captures and
  `yarn qa:checklist --mission=m4_wari`.
- Save compatibility: `SAVE_VERSION` 41 rejects older m4 saves (their 256 m coordinates and act sequence
  cannot be carried over); `REPLAY_VERSION` 85.

## Pacing

The real-command bot plays the four acts with ordinary orders and reaches the ending in about 30 min of
simulated time; `campaign-playtest.spec.ts` locks it between 24 and 40 min. A human path is slower, so the
30–40 min model band is plausible but still needs a human playtest.

## Performance

`scripts/bench_scene.mjs` asserts the Wari opening and late views. The 320 m scene and the added sectors
were remeasured on 2026-12-12 in the software renderer: opening **370,065 / 171** (kit 70,506 / 10), late
**451,253 / 368** (kit 107,690 / 6), under the 480k / 228 / 100k / 20 and 525k / 375 / 110k / 12 caps. The
hardware run is an open item (SwiftShader is not a GPU benchmark). See
[`../development/site-view-performance.md`](../development/site-view-performance.md).

## Open items

1. Human art review of the rebuilt 320 m capital, Conchopata, Cerro Baúl and the new captures.
2. Real-GPU performance on the reference iGPU.
3. A human playtest to measure the full path.
4. New kit pieces for the kiln and workshop are composed from the existing Wari kit; a dedicated piece is
   an art decision for the next pass.
