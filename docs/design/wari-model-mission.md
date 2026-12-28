# El Horizonte Medio model mission

Design and status of `m4_wari`, the Wari–Tiahuanaco mission of La Senda del Sol. It follows the
model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign quality
bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)). The historical facts and their certainty live
in [`docs/historia/campanas/wari_tiahuanaco.md`](../historia/campanas/wari_tiahuanaco.md); this document only
references them.

## The historical problem

Wari and Tiahuanaco were two coeval supra-regional states that spread the staff-god cult. No single
Wari–Tiahuanaco war is documented and no ruler is known, so the mission's weapon is the state itself: the
network of provincial centres and roads, the city whose workshops keep it together, and
presence on the frontier. The competition is measured in influence, not in an invented battle.

The mission compresses a territory, and says so: Conchopata lies about 10 km from the Wari capital and Cerro
Baúl about 575 km south-east in Moquegua. The 320 m map is a playable compression, never a claim that these
places are neighbours.

## Acts

Four acts on the model pattern: each one is a chain of hidden goals revealed by the previous one.

| Act | Place | Player action | Historical idea |
| --- | --- | --- | --- |
| I · Conchopata | The productive settlement | Condition three andenes, open the canal, raise a depot, three dwellings and the potters' workshop; the community grows and stores pots | Potters lived and worked in the same compounds |
| II · The capital | Wari | Dismantle Moraduchayuq's sunken temple, raise the patio groups, the enclosure and a residential quarter; weavers and a brewery; fill the feast's baskets and celebrate the plaza offering | The capital grows by sectors; cloth and feasts are instruments of the state |
| III · The network | Capital and provincial nodes | Raise the capital's own centre and two provincial ones, bring both bonds to 80 with caravans of tunics and pots, then hold them at 60 with a wellbeing of 50 through 60 s of drought, with the south asking for pots and the north for tunics | Rule through local leaders and shared goods, not conquest |
| IV · Cerro Baúl | The southern enclave | Reach the mesa, raise its centre and brewery, bind it to the capital, exchange with the Tiahuanaco sector, hold three bonds for 60 s (an optional toast of chicha in the capital brings every centre closer) and serve the closing feast | Coexistence on the frontier; the excavated brewery |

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
- **The living city** (`WARI_CITY` on the shared `City`): dwellings go from a stone-and-mud room to a house with a
  yard and the planned patio group. Conchopata drinks from the canal, which the drought dries; the capital's two
  quarters have conduits. Three workshops: pots (houses, feasts and centres), tapestry tunics (centres) and chicha
  (feasts only: it spoils, so no caravan carries it).
  An improving dwelling is rebuilt over its old rooms before the player's eyes (`homes.builders`, `HomeWorks`).
- **Neighbours** (`streets`): up to six figures about Conchopata, for water at the canal and to the potters, and about
  the capital, only to its workshops, since where its water came out is not known. The drought halves them and
  nobody goes to the dry canal. Each quarter wears its own patch of ground.
- **Crossings** (`canal.crossings`): two places where slabs lie over Conchopata's canal, invented by the game. Units and
  neighbours go round to them (`Pathfinder.setWaded` makes the water costly, never blocked).
- **The bonds** (`CityProvincesDef`, `src/campaign/CityProvinces.ts`): each centre that stands has a bond of 0..100
  that starts at 40 and cools by 0.15/s, twice as fast in the drought and 30 % slower with the quipus. An idle
  caravan at the capital's centre loads what the most distant centre asks (one tunic, one pot; Baúl only cloth, since
  it made its own pots), walks there, adds 16 points and brings home food, stone, wood or prestige goods. Caravans
  leave four pots in store for the houses and feasts. The leaders of the centres come to the capital's feasts
  (`CityDef.visitors` with `bond`): a group received adds 8 points everywhere.
- `city` goals accept `provinces` and `sustain`: seconds in which every condition is met, kept if one falls short.
- **Closings.** Acts I–III end in one line on what they leave, with its basis (`act.closing`), before the next is named.
- **Farewell.** The mission won, the camera goes over Conchopata's dwellings (counted, less the three given at the
  opening), the capital, the southern centre and Cerro Baúl, and then the epilogue.
- No enemy is active on the map: Tiahuanaco is a neighbouring sphere, not an army.

## Agriculture, water and the drought

The canal (`layout.canal`, irrigation) crosses Conchopata's fields and is opened by its act I goal. The drought
starts when both bonds are close, so the network is learnt in normal conditions and then tested. It halves farm
yield, dries the canal and with it Conchopata's houses, and doubles the cooling of the bonds. More caravans, more
andenes, the quipus and the irrigation tech are the answers. The dialogue says the Quelccaya evidence is
palaeoclimatic and older than Wari's height.

**Who eats** (150 game seconds, 100 real ones; optional, never a defeat; it may still be open as Act IV starts): three workers at the capital's seat open the store to the centres
(`a3_repartir`: 160 food, +18 bond, two houses leave), or three in Conchopata keep it for home (`a3_guardar`: +15
wellbeing, −18 bond). Undecided, bonds lose 9 and one house leaves. Caravans waiting with nothing to load are drawn
without their bales (`Unit.unladen`).

## Opening and closing

- Play opens close to Conchopata's people (`openingSeat`, height 60 instead of 123): a 4.5 s flight from the
  capital that waits for the title card. Conchopata, its fields, their canal and the road to the capital are known
  ground (`start.explored`); the provincial centres and Cerro Baúl are not.
- The administrative sector and Cheqo Wasi wait for the patios (`requires: 'a2_obra'`).
- Cinema intro: the Wari complex, a campaign map drawn from the mission's own places (Conchopata, the
  capital, the provincial route and the southern enclave) and a crew on the road. It does not tell the
  outcome.
- The three act cards captured in engine by [`scripts/capture_wari_intro.mjs`](../../scripts/capture_wari_intro.mjs).
- Victory: the network and the enclave hold; the epilogue narrates the Middle Horizon's transformation
  toward 1000–1100 AD without a single cause. Defeat: the seat loses its last people and any way to train
  more; a short store stalls the works but does not end the mission.

## Tutorial

Twelve non-blocking steps under «Cómo se juega», controls only; the story belongs to «Voz de los Andes».

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaign-contract.test.ts`, `tests/campaign-layout.test.ts`,
  `tests/authored-sites.test.ts`, `tests/wari-architecture-kit.test.ts`.
- Scale: `tests/campaign-scale.test.ts` enforces 320 m, 128² painted ground and the crossing band.
- The city and its bonds: `tests/wari-city.test.ts`.
- The supply contract (no longer used by this mission): `tests/mission.test.ts` (paid arrivals, empty-store arrivals, origin-checked
  arrivals, completed goals).
- E2E: `wari-campaign.spec.ts` (site, roads, acts, supply, enclave), `campaign.spec.ts` (network nodes and
  the southern route), `save-campaign.spec.ts` (network hold and supply counter round-trip),
  `campaign-playtest.spec.ts` (real orders, no cheats).
- Bench: `scripts/bench_scene.mjs` (opening and late views); `yarn bench:check`.
- Evidence: `yarn record --mission=m4_wari --mode=clip`, the intro/epilogue captures and
  `yarn qa:checklist --mission=m4_wari`.
- Save compatibility: `SAVE_VERSION` 52 rejects older m4 saves (their goals no longer exist).

## Pacing

The real-command bot plays the four acts with ordinary orders in **21.9 min** of simulated time (2026-12);
`campaign-playtest.spec.ts` locks it between 19 and 40 min. The bot never idles, so it is the fast bound; no person
has played this version yet.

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

## Building scale

The player's buildings take the shared `CITY_BUILDING_SCALE` ([`cityBuildingScale.ts`](../../src/campaign/defs/cityBuildingScale.ts)), as in Chavín: the seat 1.5,
the store, workshops and other civic buildings 1.22, the dwellings 1.12; fields keep their size. The opening
dwellings stand on a wider ring, a lane away from the site's own walls, and the opening groves keep off them. The
provincial centres the player raises are enlarged too.
The sizes are a game choice, not excavated measurements. A saved match keeps the size its buildings were raised at.
