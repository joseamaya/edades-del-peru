# Republican architecture kit (Arica, Real Felipe, Tarapacá, Miraflores)

**Status:** Living. The kit draws the authored Republican sites (Arica 1880, the Real Felipe 1824–1826,
Tarapacá 1879 and the Miraflores village of 1881) from one set of Blender pieces, one placement file and one
blocker list.
It is a project-owned low-poly abstraction, **not** a survey and **not** a historical photograph.

## Sources

- `docs/historia/arquitectura.md`
- `docs/historia/campanas/guerra_del_pacifico.md`, `real_felipe.md`, `tarapaca.md`
- [`arica-site.md`](./arica-site.md), [`real-felipe-model-mission.md`](./real-felipe-model-mission.md),
  [`tarapaca-model-mission.md`](./tarapaca-model-mission.md)

## Runtime source

- Script: `scripts/blender/build_republic_architecture_kit.py`; kit scene
  `art-src/blender/scenes/republic_architecture_kit.blend` (Git LFS).
- Game GLBs: `src/assets/architecture/republic/republic_<piece>_lod0.glb` and `_lod1.glb` (14 pieces,
  28 files, 278,320 B ≈ 272 KB), meshopt-compressed with `yarn art:models --only=<basenames>`. Uncompressed exports
  and per-piece manifests live in `art-src/blender/exports/republic/architecture/`.
- Registration: `ArchitectureKitId` `republic` in `src/model/defs/architectureKit.ts`;
  `KIT_URLS.republic` (`import.meta.glob`) and `ARCH_SURFACES` in `src/rendering/architectureKit.ts`.
- Layout and collision: `src/model/defs/republicCity.ts` places each composition
  (`ARICA_CITY_LAYOUT`, `REAL_FELIPE_CITY_LAYOUT`, `TARAPACA_CITY_LAYOUT`, `MIRAFLORES_CITY_LAYOUT` — the
  1881 village: chapel, adobe houses, well and corral on a packed street); `layoutBlockers` derives every
  site's blockers from the same placements. `WorldViewDecor` bakes the city with `ArchitectureCity`; the
  four site definitions set `simulationCollision: true`, so the headless match blocks the same buildings.
- Retired: the `arica_site` battery GLB is no longer drawn (`hideModel`; it remains a registry fallback),
  and the mission-scoped `real-felipe`, `tarapaca-village`, `tarapaca-heights` and `tarapaca-pachica`
  procedural landmarks are gone.

## Materials

Eight Principled materials for the whole kit, box-projected UVs at world scale, a COLOR_0 tint and no
textures in the GLBs. At runtime the shared PBR detail sets are mapped by `ARCH_SURFACES`.

| Material | Runtime set | Use |
| --- | --- | --- |
| `MAT-Arch_RepublicBrick` | `wall_brick`, warm tint and lift | Real Felipe curtains, bastions and magazine |
| `MAT-Arch_RepublicStone` | `wall_fieldstone`, lifted | Battery, fort bases, kerbs, corral, parapet, outcrops |
| `MAT-Arch_RepublicAdobe` | `plaster_detail`, kept colour | Warehouse, quebrada houses and chapel |
| `MAT-Arch_RepublicEarth` | `plaster_detail`, kept colour | Earth gable roofs and flat parapet roofs |
| `MAT-Arch_RepublicWood` | `wood` | Pier, doors, lintels, gun carriages, flagpole |
| `MAT-Arch_RepublicPaving` | `plaster_detail`, kept colour | Packed-earth terrace, village plaza |
| `MAT-Arch_RepublicPlaza` | `ground_plaza`, warmed and lifted | Real Felipe courtyard paving, the one Republican floor seen at dusk |
| `MAT-Arch_RepublicDark` | `plaster_detail`, kept colour | Openings, embrasures, gun muzzles |

Maximum 4 materials per piece; LOD0 ≤ 5k and LOD1 ≤ 1.5k triangles, with the chapel and the bastion as
monument pieces (≤ 8k / 2.4k). Every piece is terrain-conformed; floors and the pier have no footprint and
stay walkable.

## Terrain measurement

Sampled from the authored heightfields before placing. `ArchitectureCity` seats each piece on the lowest
ground under its footprint (floors use the highest and a `lift`); the heights below are the pads the kit
was checked against:

| Pad | Height |
| --- | --- |
| Arica port terrace | 4.0 m |
| Callao fort pad (the mission overrides the site heightfield) | 3.535 m |
| Tarapacá village | 6.942 m |
| Tarapacá crest | 9.0–9.5 m |
| Pachica | 6.94 m |

## Pieces

| Asset | Composition | Footprint |
| --- | --- | --- |
| `apron` | Arica's paved port terrace and Tarapacá's packed plaza | none (floor) |
| `battery` | Five-gun stone rampart, terreplein, magazine, flagpole | 13 × 7.4 m |
| `warehouse` | Adobe port warehouse with a loading door and earth roof | 10 × 6 m |
| `pier` | Timber landing on piles | none (walkable) |
| `curtain` | 12 m brick curtain on a stone base, crenellated | 12 × 2.1 m |
| `bastion` | Pentagonal Real Felipe corner bastion | 10 × 8.5 m |
| `magazine` | Vaulted brick magazine under an earth roof | 8 × 6 m |
| `fort_plaza` | Paved fort courtyard | none (floor) |
| `well` | Stone well with timber frame | 2.2 × 2.2 m |
| `chapel` | Adobe nave, earth roof and espadaña | 7 × 10 m |
| `adobe_house` | Flat-roofed quebrada house with a low parapet | 8 × 6 m |
| `corral_wall` | 10 m stone corral wall | 10 × 0.7 m |
| `parapet` | 20 m stone crest parapet | 20 × 1 m |
| `outcrop` | Low rock outcrop for the heights | 3.4 × 2.8 m |

## Compositions

- **Arica.** The 30 × 22 m packed terrace, the battery facing the Pacific, the warehouse behind it and the
  pier running west. Only the battery and warehouse block; the apron and pier are walkable. The battery
  card still points at the drawn piece.
- **Real Felipe.** Four closed curtains on the north and east, four open 4 m sally gates on the south and
  west (the scripted sortie leaves through them), four corner bastions, a 30 × 24 m courtyard, the magazine
  in the north-west quadrant and the well in the south-east one. The courtyard stays open; the generic
  enemy centre and houses still spawn inside the fort, as the mission's besieged garrison.
- **Tarapacá.** The 18 × 11 m plaza at the village centre, the chapel closing the west end, two rows of
  three adobe houses (`adobe_row`) plus two outlying houses, the east street clear for the first Chilean
  column, the crest parapet and three outcrops, and the Pachica hamlet with its four houses and three-wall
  corral. The houses, chapel, corral, parapet and
  outcrops block; the plaza and street stay walkable.
- **Miraflores (1881).** The village the redoubts defended: a packed street with the chapel at its west end,
  two rows of three adobe houses (`adobe_row`), a well and a three-wall corral; the east side stays open for
  the patriot camp. It replaces the colonial Plaza Mayor that earlier missions reused; the redoubts
  themselves are the player's forts at the objective nodes.

## Attested elements and abstractions

| Element | Source status | In game |
| --- | --- | --- |
| Port terrace, battery and warehouse | Documented port functions and defensive works | Kit pieces on the authored terrace. |
| Real Felipe bastions and curtains | Documented fort form | Kit trace; the 24 m side and gate positions are compressed for the RTS scale. |
| Adobe village, chapel and corral | Documented quebrada settlement | Kit houses, chapel with espadaña and stone corral. |
| Trench/parapet on the heights | Documented defensive line | Stone parapet and outcrops. |
| Exact plans, bay counts, gun counts | Not reproduced | Marked plausible in the manifests; never presented as a survey. |

## Evidence

`docs/media/republic-sites-before-after.webp` (1652×1351 WebP q74): three rows, Arica, Real Felipe and
Tarapacá, before and after the kit, same mission, seed, camera and light. Produced with:

```
yarn shot republic-arica --url="/?mission=m9_guerra_pacifico&seed=777&fog=0&intro=0" \
  --click --site --height=54 --no-hud --no-labels --wait=7000
yarn shot republic-real-felipe --url="/?mission=m_real_felipe&seed=777&fog=0&intro=0" \
  --click --site --height=56 --no-hud --no-labels --wait=7000
yarn shot republic-tarapaca --url="/?mission=m_tarapaca&seed=777&fog=0&intro=0" \
  --click --site --height=48 --no-hud --no-labels --wait=7000
mkdir -p review/republic-after
cp review/republic-arica_0.png review/republic-after/arica_0.png
cp review/republic-real-felipe_0.png review/republic-after/real-felipe_0.png
cp review/republic-tarapaca_0.png review/republic-after/tarapaca_0.png
# before row: run the same three commands from a worktree at the parent commit, then
# copy its review/republic-*_0.png into review/republic-before/{arica,real-felipe,tarapaca}_0.png
node scripts/republic_sites_sheet.mjs --before=review/republic-before --after=review/republic-after \
  --out=docs/media/republic-sites-before-after.webp
```

The courtyard has its own before/after, `docs/media/republic-fort-courtyard-before-after.webp`, because
`MAT-Arch_RepublicPlaza` is the only material used by a single piece (`fort_plaza`). Run the Real Felipe
command above **without** the change in `src/rendering/architectureKit.ts`
(`git diff -- src/rendering/architectureKit.ts > /tmp/fort.patch && git checkout -- src/rendering/architectureKit.ts`)
and copy `review/republic-real-felipe_0.png` to `review/fort-before/real-felipe_0.png`; reapply the patch
(`git apply /tmp/fort.patch`), capture again and copy to `review/fort-after/real-felipe_0.png`. Then:

```
node scripts/republic_sites_sheet.mjs --before=review/fort-before --after=review/fort-after \
  --rows=real-felipe --out=docs/media/republic-fort-courtyard-before-after.webp \
  --footer="Real Felipe courtyard · MAT-Arch_RepublicPlaza · scripts/blender/build_republic_architecture_kit.py"
```

The frames come from two live runs, so the sea, the trees and the units move between them; the fort,
camera and light are the same, and the courtyard is the only intentional difference.

The grey `ground_plaza` set read cold grey and near-black in the courtyard shadow under the cool dusk light
of `m_real_felipe`, so the mapping is warmed and lifted (`tint 0xf2e2c4`, `lift 1.7`) with flatter joints
(`normal 0.35`), in the direction of the colonial paving but stronger and flatter than it. The texture set
and the geometry are untouched: it is a runtime mapping change in `ARCH_SURFACES`, not a new render or a
historical claim.

The courtyard still received only the blue hemisphere light: at `timeOfDay: 'dusk'` (`t = 0.28`, a sun
about 11° above the horizon) the walls shadowed almost all of it, so even the warmed slab read navy. The
mission now sets `timeOfDayValue: 0.33` (a sun about 28°), the light its `cine-bastion` still already uses
(`time: 0.33` in `scripts/cinema-shots/independencia.mjs`), so the patio reads warm without changing the
dusk label or the intro. The still is unchanged and now matches the live mission. Evidence:
`docs/media/republic-fort-courtyard-light-before-after.webp`.

## Tests

- `tests/republic-architecture-kit.test.ts` — §4.2 budgets, ≤ 8 materials, the paving/plaza split, game
  GLBs and `ARCH_SURFACES`, every layout asset in the kit, the four blocker sets and the site collision.
- `tests/site-landmarks.test.ts` — the four Republican sites no longer use procedural landmarks; Vilcabamba
  keeps its refuge.
- `tests/authored-sites.test.ts`, `tests/tarapaca-battle.test.ts`, `tests/architecture-layout-blockers.test.ts`.
- `tests/e2e/real-felipe.spec.ts`, `tests/e2e/tarapaca.spec.ts`, the m9 playtest and the three
  `campaign-completable` cases.
