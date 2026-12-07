# Vilcabamba 1572 — model mission

**Mission:** `m_vilcabamba` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1572) ·
**Status:** four acts at Caral quality since 2026-12-06 (the kit refuge accepted 2026-11-23); pending the art
review of the galgas and cargo pieces and the human playtest.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Historical problem

Toledo's 1572 expedition ended the neo-Inca state. Huayna Pucará resisted while Vilcabamba was evacuated,
occupied and burned; Túpac Amaru I fled to the lower Urubamba and was captured. The mission is a **fighting
withdrawal**: defend the fortress, evacuate the refuge and save part of the court. The capture and execution
are told in the epilogue, off-screen. Sources and certainty:
[`docs/historia/campanas/vilcabamba.md`](../historia/campanas/vilcabamba.md).

## Acts

| Act                         | Place                    | Player action                                                                                                                              | Historical idea                                              |
| --------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| I · Las galgas (abr 1572)   | The ridge north of the pucará | Deliver 250 stone at the parapet's card, raise it and roll up the boulders in a 35 s work turn while the vanguard probes the crew       | The defenders waited with boulders ready above the road      |
| II · La defensa             | Huayna Pucará            | Hold it 75 s with six units against the column (soldiers, Cañari allies, a rider and an arquebusier)                                      | Huayna Pucará resisted the expedition                         |
| III · La salida de la corte | The refuge's south gate  | Deliver 300 food at the ramada, make up the cargo in a 30 s work turn under a Cañari raid, then lead the way out of the refuge (it burns) | The court left with what it could carry and fired the rest   |
| IV · La ciudad en llamas (24 jun) | Lower Urubamba     | Hold the escape road 60 s with five units against the column that enters on it                                                            | The court fled downriver; the capture is told in the epilogue |

Optional: open the jungle trails across the ford (Act III, pays 150 wood and 100 food). Curi Paucar is a
**required** protect goal, visible from Act I: the captain who opens the escape is the mission's own way to lose
the court. The Inca's capture and execution are narrated in the epilogue; no counterfactual victory is offered.

Since 2026-12-06 the mission follows Caral's pattern: the court's works are **raised by hand**. A work turn is a
worker `hold` that eats 1.5 food/s from the stores; the deliveries use the field card «Entregar materiales» at the
`vilcabamba_galgas` and `vilcabamba_fardos` heritage proxies. Before, the mission was three acts (a 45 s hold, a
reach and a 45 s hold) with 900 food and 300 stone in stock.

## Map and site

- 256 m jungle transect, painted ground every 2 m, worker crossing ≈2:22.
- `vilcabamba_site` keeps its own mission heightfield (`VILCABAMBA_HEIGHTFIELD`) and draws a low
  cloud-forest refuge from the **Wari kit's domestic pieces** ([`wari-chanca-sites.md`](./wari-chanca-sites.md)):
  three thatch longhouses, a small plaza, the Huayna Pucará tower and a stone perimeter wall that keeps a wide
  south gate; the town around it is manzanas of `room_row` laid by `scripts/city_skirts.ts` (the domestic
  ranges outside the walls), so the Act II town reads as a settlement, not a single compound. The retired procedural refuge (`SiteLandmarks`) is gone; the real Vilcabamba (Espíritu Pampa)
  has no surveyed heightfield in the repo, so the composition is an abstraction.
- The court's works are Cusco kit pieces drawn by phase beside the refuge (`src/model/defs/vilcabambaWorks.ts`):
  `huayna` (the galgas parapet going up on the slope north of the refuge, west of the column's road), `galgas`
  (the parapet readied with its boulders), `carga` (a ramada by the south gate with a few bundles) and `fardos`
  (the loads ready). The heightfield levels a terrace under the parapet and a pad under the ramada
  (`VILCABAMBA_GALGAS` / `VILCABAMBA_FARDOS` in `scripts/build_geographic_heightmaps.py`). Presentation crews
  (masons, a watch, porters and the court carrying the loads to the way out) follow the phases; the
  `vilcabamba_fardos` card appears with the cargo (`heritageSince`).
- Player camp in the valley, Huayna Pucará on the height, Spanish column from the Cusco road, escape to the
  lower Urubamba.
- Own in-engine captures (`scripts/capture_virreinato_arc.mjs`), documented in `PROVENANCE.md`.

## Economy and cast

- `INCA` vs `HUESTE_INDIANA`; period-locked Viceroyalty.
- The refuge lives on what it gathers: 150 food, 500 wood, 300 silver and 40 stone at the start, so the galgas'
  stone and the court's food come from the quarry and the berries by the camp.
- Units: workers, Inca warriors, Inca slingers, soldiers and scouts; no horses or firearms for the player.
  The slingers are trained at the «Casa de armas»; the Yachaywasi hosts the loom and quipu techs. No market
  or Spanish doctrine.
- Arbieto's column is an **expedition, not a settlement**: `enemy.economy: false`,
  `start.enemyOpeningUnits: false` and `enemy.attacks: false` keep its camp but stop the peasant economy, and
  leave the offensive to the authored waves: a two-man probe at the galgas crew, the column on the pucará when
  Act II opens, a pursuit on the pucará when it is left, Cañari scouts at the porters and the column on the
  escape road. As a `retirada` mission, the camp can fall without ending it; the court's objectives decide.
- The refuge burns once the court is out (`a3_evacua`) through `MissionDef.fires` (ADR 0011); the fire is presentation only.
  It burns the refuge's longhouses (`VILCABAMBA_REFUGE_FIRES`, read from the kit layout), not the valley floor:
  the drawn site is «Vilcabamba y Huayna Pucará», so the settlement label sits below its south gate and
  `a3_evacua` is the way out of it, past the cargo ramada, where the escape road leaves for the lower Urubamba.
  The Act IV card (`cine-llamas`) is that fire, captured with `node scripts/capture_cinema.mjs --mission=m_vilcabamba --only=cine-llamas`.
  `docs/media/vilcabamba-fires-after.webp` is the capture:
  `node scripts/capture_mission_fires.mjs --mission=m_vilcabamba --zoom=42 --out=docs/media/vilcabamba-fires`.
- Túpac Amaru I is a briefing card and narrator; his capture is not a player-controlled survival objective.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, as the Tarapacá pilot): Huayna Pucará in the cloud forest at dusk
  (`cine-selva`, push-in); a campaign map painted from this terrain where Toledo's expedition comes down the
  Cusco road (`VILCABAMBA_CUSCO_ROAD`) past Arbieto's camp onto the pucará while the garrison climbs from the
  court's camp (constants shared with the layout, objectives and waves); the garrison facing Arbieto's
  vanguard (`cine-pucara`, pan). It states the mission, not its outcome: the evacuation and the escape to the
  lower Urubamba open as act cards, the capture and execution in the epilogue. Regenerate with
  `node scripts/capture_cinema.mjs --mission=m_vilcabamba [--only=cine-pucara]`.
- Briefing art `media/vilcabamba/intro-pucara.webp`; four act cards: `intro-galgas` (the parapet going up,
  `huayna`), `intro-pucara`, `intro-fardos` (the cargo being made up, `carga`) and `cine-llamas`; epilogue
  `intro-epilogo`. Regenerate with `node scripts/capture_virreinato_arc.mjs --mission=m_vilcabamba --only=ID`.

## Tutorial

Four non-blocking steps: supplying the ridge with stone (the parapet's deliveries), the pucará held in defensive
stance, guarding the porters (in aggressive stance: a defensive line does not leave the wall for the workers), and
the queued escape route.

## Tests and evidence

- `tests/vilcabamba.test.ts`: the four phases and proxies, the four acts and hidden goals, the deliveries over the
  starting stock, the way out a march from the porters, the waves on objectives, the works clear of the refuge, the
  tutorial.
- Data: `tests/campaign.test.ts`, `tests/campaigns.test.ts`, `tests/wari-architecture-kit.test.ts`, scale/layout/
  profile guards.
- Real commands: `tests/e2e/vilcabamba.spec.ts` (the pucará waits for the galgas, then the garrison holds it).
- Real-command playtest through the four acts (`campaign-playtest.spec.ts`): the workers quarry and hand the stone
  over in 50-unit loads through the parapet's card, the army guards the crew and holds the pucará with Curi Paucar
  out of the column's way, the workers gather and deliver the food and make up the cargo under the army's guard,
  the court leaves and the army covers the flight. Pacing lock: the bot takes ~9.3 simulated minutes (stone 2:40,
  galgas 3:16, Huayna Pucará 4:44, food 6:38, cargo 7:08, the way out 7:12, the flight 9:17), locked to 9–20. It
  left `release-playtest.spec.ts`, whose generic driver cannot hand materials over.
- Save/load while the court makes up its cargo (`save-campaign.spec.ts`). The opening row is in `yarn bench:check`.

## Saves

`SAVE_VERSION` 20 drops Vilcabamba saves from before the rework (their objectives and phases no longer exist);
`REPLAY_VERSION` 73.

## Performance

`bench_scene.mjs --gpu` on 2026-12-06: opening 505,128 triangles / 354 draw calls (main read 529,458 / 357: the
canopy keeps clear of the works), late (the `fardos` phase, galgas and loads standing, the court's porters
walking) ~532,000 / ~400 (main 512,919 / 360). The late call cap moved from 400 to 440; the opening cap
(700k / 540) is unchanged.

## Open items

1. Art review of `galgas_works`, `galgas`, `fardos_works` and `fardos` (`reviewed: false` in their manifests).
2. A human no-cheat playtest.
