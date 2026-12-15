# Vilcabamba 1572 — model mission

**Mission:** `m_vilcabamba` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1572) ·
**Status:** four acts at Caral quality, rebuilt on the 320 m map on 2026-12-14; pending the art review
of the galgas and cargo pieces and the human playtest.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Historical problem

Toledo's 1572 expedition ended the neo-Inca state. Huayna Pucará resisted while Vilcabamba was evacuated,
occupied and burned; Túpac Amaru I fled to the lower Urubamba and was captured. The mission is a **fighting
withdrawal**: defend the pucará, evacuate the refuge and save part of the court. The capture and execution
are told in the epilogue, off-screen. Sources and certainty:
[`docs/historia/campanas/vilcabamba.md`](../historia/campanas/vilcabamba.md).

The map compresses the historical geography: Huayna Pucará, about two days from the refuge in the
documentation, is drawn beside it, and the expedition's entry is north-east although it came from Vitcos and
Pampaconas. The compression is declared in the briefing, the Codex and the dossier; it is not presented as
an archaeological plan.

## Acts

| Act | Place | Player action | Historical idea |
| --- | --- | --- | --- |
| I · Las galgas (abr 1572) | The ridge north of the pucará | Gather stone and wood into the depot, then raise the parapet and the boulder heaps in two work turns paid from the store; the vanguard probes the crew | The defenders waited with boulders ready above the road |
| II · La defensa | Huayna Pucará | Clear the north access, release the galgas on the column, keep the crest, hold the fort, withdraw to the south gate | Huayna Pucará resisted the expedition |
| III · La salida de la corte | The refuge's south gate | Store the court's provisions, make up the cargo in two turns under a Cañari raid, then form the column at the way out (it burns) | The court left with what it could carry and fired the rest |
| IV · La ciudad en llamas (24 jun) | Lower Urubamba | Cross and clear the ford, optionally delay the pursuit, regroup, and bring the court into the lower Urubamba | The court fled downriver; the capture is told in the epilogue |

Optional: keep the crest with slingers, keep the ford to the camp open, open the jungle trails, delay the rear guard. Curi Paucar is an **optional** protect goal: his presence at the ford rallies a rear-guard reinforcement, and losing him costs that support, not the court. Túpac Amaru I is a briefing card and narrator; his capture is not a player-controlled survival objective. The Inca's capture and execution are narrated in the epilogue; no counterfactual victory is offered.

## Economy

The mission follows Caral's pattern: **gather → depot → call the work → the store pays the materials as the turn runs**.

- The court starts with a **«Depósito de la corte»** (a `MILL` tagged `deposito`) that takes food, wood and stone.
- Stone comes from outcrops around the camp; wood from the cloud forest; food from berries and fields.
- `a1_piedra` and `a3_viveres` are `gather` objectives with a `stockpile`: the resources must be in store, not handed to a card.
- `a1_galgas_obras`, `a1_galgas`, `a3_fardos_obras` and `a3_fardos` are worker `hold` turns with `consume.store: MILL` and `consume.materials` (stone/wood, then food/wood). They are started from `startsAt` buttons on the galgas and fardos cards and raise a site phase through `raisesPhase`.
- No objective is a `deliver`: there is no «Entregar materiales» at the works.
- Food has two uses: the crew's upkeep and the evacuation cargo. Once the fardos turns close the cargo, the provisions are committed to it and no later turn consumes them; the retreat is not gated on the remaining food pool.
- Starting stores are 150 food, 20 wood, 200 silver and 0 stone, below what the works ask, so the valley has to supply them.

## Map and site

- 320 m jungle field, 321 height samples over 320 m (1 m), painted ground 128² (~2.5 m), worker crossing ≈2:28 (`unitSpeedScale: 0.9`).
- `scripts/build_geographic_heightmaps.py` authors the field natively at 320: the historical core keeps its positions, the map grows around it. Cloud-forest walls west and east, the Chontabamba/Urubamba meander with two fords (the garrison road and the escape road), the pucará spur, and a low south-west corridor for the withdrawal.
- `vilcabamba_site` keeps its own mission heightfield and draws a low cloud-forest refuge from the **Wari kit's domestic pieces** ([`wari-chanca-sites.md`](./wari-chanca-sites.md)): thatch longhouses, a small plaza, the Huayna Pucará tower and a stone perimeter wall with a wide south gate; the town around it is manzanas of `room_row` laid by `scripts/city_skirts.ts`. The retired procedural refuge (`SiteLandmarks`) is gone; the real Vilcabamba (Espíritu Pampa) has no surveyed heightfield in the repo, so the composition is an abstraction.
- The court's works are Cusco kit pieces drawn by phase beside the refuge (`src/model/defs/vilcabambaWorks.ts`): `huayna` (the parapet going up), `galgas_obras` (the parapet gaining height), `galgas` (heaps ready), `carga` (a ramada by the south gate with a few bundles), `fardos_obras` (more bundles tied) and `fardos` (the loads ready). The heightfield levels a terrace under the parapet and a pad under the ramada.
- Player camp in the valley, Huayna Pucará on the height, Spanish column from the Cusco road, escape to the lower Urubamba.
- Own in-engine captures (`scripts/capture_virreinato_arc.mjs`), documented in `PROVENANCE.md`.

## Galgas

The galgas are not only a card. Once the access is cleared, an Act II work turn with a worker on the crest releases them: a `strike` (100 damage, radius 18) on the road below the parapet, a `withdraw` of the survivors and a narration. The player chooses the moment: release early to save the crew, or wait until the column is under the crest. There is no simulated rock physics; the existing strike effect carries the consequence within the frame budget.

## Enemy

- Arbieto's column is an **expedition, not a settlement**: `enemy.economy: false`, `start.enemyOpeningUnits: false` and `enemy.attacks: false` keep its camp but stop the peasant economy, and leave the offensive to the authored waves.
- The column marches in `column` order and plays `volley` or `charge`; the Cañari auxiliaries take the east trail in `host` order. Every wave names an entry point and a destination.
- As a `retirada` mission, the camp can fall without ending it; the court's objectives decide. An E2E test razes the centre and checks that only losing every unit ends it.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, as the Tarapacá pilot): Huayna Pucará in the cloud forest at dusk (`cine-selva`, push-in); a campaign map painted from this terrain where Toledo's expedition comes down the Cusco road past Arbieto's camp onto the pucará while the garrison climbs from the court's camp; the garrison facing Arbieto's vanguard (`cine-pucara`, pan). It states the mission, not its outcome: the evacuation and the escape open as act cards, the capture and execution in the epilogue. Regenerate with `node scripts/capture_cinema.mjs --mission=m_vilcabamba [--only=cine-pucara]`.
- Briefing art `media/vilcabamba/intro-pucara.webp`; four act cards: `intro-galgas`, `intro-pucara`, `intro-fardos` and `cine-llamas`; epilogue `intro-epilogo`. Regenerate with `node scripts/capture_virreinato_arc.mjs --mission=m_vilcabamba --only=ID`.
- All captures are regenerated after the geometry change; no stale image is reused.

## Tutorial

Four non-blocking steps: supplying the depot from the quarry, the pucará held in defensive stance on the crest, guarding the porters, and queuing the escape route.

## Tests and evidence

- `tests/vilcabamba.test.ts`: the six phases and proxies, the depot economy and the absence of deliveries, the two turns per work, the galgas strike, the tactical Act II holds, the Act IV regroup, the optional protect, the fire tied to the evacuation, no invented lines attributed to the cast, the tutorial.
- Data: `tests/campaign.test.ts`, `tests/campaigns.test.ts`, `tests/campaign-scale.test.ts` (320 m), `tests/geographic-heightfields.test.ts` (321 samples, 320 m, two fords, one walkable component), `tests/campaign-contract.test.ts`, `tests/wari-architecture-kit.test.ts`, scale/layout/profile guards.
- Real commands: `tests/e2e/vilcabamba.spec.ts` (the two turns from the card, the strike, the Act II holds, and the loss of the camp without defeat) and `tests/e2e/campaign-playtest.spec.ts` (the four acts, no resource top-up, real gather/call/hold/attack orders). Pacing lock: the bot takes ~12.6–15.1 simulated minutes across runs, inside 9–20.
- Save/load in Act III (`save-campaign.spec.ts`); `SAVE_VERSION` 43 drops pre-rebuild Vilcabamba saves.

## Saves

`SAVE_VERSION` 43 drops Vilcabamba saves from before the 320 m rebuild (their objectives and phases no longer exist); `REPLAY_VERSION` 87.

## Performance

`bench_scene.mjs` on 2026-12-14, software renderer (structural counts; the caps are structural, and the GPU frame pass remains pending on real hardware): opening 541,723 triangles / 418 draw calls (caps 700k / 540), late (`fardos`) 559,201 / 422 (caps 820k / 470), battle (`t_columna`) 480,599 / 293 in the last run, varying a few calls with the procedural vegetation (caps 520k / 310). The battle draw cap moved 295 → 310: the two-front Act II and the procedural vegetation's run-to-run variation left no headroom at 295.

## Open items

1. Art review of `galgas_works`, `galgas`, `fardos_works` and `fardos` (`reviewed: false` in their manifests) after the Blender pass. During each work turn the construction rises with the timer (`raisesPhase`, `RuntimeController.updateSiteWork`), but the intermediate *standing* asset is the same GLB until the final swap: a distinct mid-phase model belongs to this art pass.
2. A human no-cheat playtest.
3. A GPU frame-time pass on real hardware: the structural counts are under the caps, but SwiftShader is not a GPU benchmark.
