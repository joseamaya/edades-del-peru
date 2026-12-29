# Moche kit: Huacas de Moche and Chan Chan

The two north-coast missions draw their architecture from a shared Blender kit: the Huacas del Sol y de la
Luna (`m3_moche_recuay`) and the Chimú compound of Chan Chan (`m6_chimu_inca`). Both are project-owned
representative massings, **not surveys and not historical photographs**.

## Sources

- [`../historia/arquitectura.md`](../historia/arquitectura.md), [`../historia/civilizaciones/moche.md`](../historia/civilizaciones/moche.md)
- [`../historia/campanas/moche_recuay.md`](../historia/campanas/moche_recuay.md),
  [`../historia/campanas/chimu_inca.md`](../historia/campanas/chimu_inca.md)
- [`moche-sacred-site.md`](./moche-sacred-site.md), [`chimu-site.md`](./chimu-site.md)

## Runtime source

- Pieces: `src/assets/architecture/moche/moche_<piece>_lod{0,1}.glb` (13 pieces, 26 files).
- Builder: `scripts/blender/build_moche_architecture_kit.py` on the shared `scripts/blender/arch_kit.py`
  (the Caral method: bmesh masses, box-projected UVs at world scale, a COLOR_0 tint, shared PBR detail sets
  at runtime). Kit scene `art-src/blender/scenes/moche_architecture_kit.blend` (Git LFS).
- Uncompressed exports and per-piece manifests (triangles, materials, bounds, budget, `confidence`,
  sources, collision, review state) in `art-src/blender/exports/moche/architecture/`; the
  game copies are meshopt-compressed with `yarn art:models --only=architecture/moche/<file>.glb`.
- Layout: [`../../src/model/defs/mocheCity.ts`](../../src/model/defs/mocheCity.ts) places both
  compositions and derives each site's blockers from the same placements (`layoutBlockers`).
  `WorldViewDecor` bakes them with `ArchitectureCity`; the sites set `hideModel` and `simulationCollision`,
  so the headless match blocks the same buildings. The old `moche_site` and `chimu_compound` GLBs stay in
  the registry and are no longer drawn.
- `?lod=0` previews LOD0.

## Terrain measurement

Sampled from the authored heightfields before placing. `ArchitectureCity` seats each piece on the lowest
ground under its footprint and sinks it 0.08 m; the pads below are what the layouts were checked against:

| Site                                                           | Pad   |
| -------------------------------------------------------------- | ----- |
| Huacas de Moche (the flat huacas terrace, `mocheHeightmap.ts`) | 6.0 m |
| Chan Chan (the Chimú terrace, `chimuHeightmap.ts`)             | 5.0 m |

Every placement seats within 0.1 m of its pad (a piece whose footprint reaches the pad edge sits on the
lowest ground under it). The Huaca de la Luna's back reaches the foot of Cerro Blanco, which buries it by up
to about a metre, as the temple was built against the hill.

## Materials

Eleven Principled materials for the whole kit, ≤ 4 per piece, no textures in the GLBs. At runtime the shared
PBR detail sets are mapped by `ARCH_SURFACES`.

| Material                    | Runtime set                     | Use                                           |
| --------------------------- | ------------------------------- | --------------------------------------------- |
| `MAT-Arch_MocheAdobe`       | `plaster_detail`, kept colour   | Huaca tiers, walls, halls, platforms          |
| `MAT-Arch_MocheAdobeDark`   | `plaster_detail`, kept colour   | Copings, kerbs, shadowed adobe                |
| `MAT-Arch_MochePlaster`     | `plaster_detail`, kept colour   | Lime-plastered summit rooms                   |
| `MAT-Arch_MocheFriezeCream` | `plaster_detail`, kept colour   | White frieze registers                        |
| `MAT-Arch_MocheFriezeRed`   | `plaster_detail`, kept colour   | Red frieze registers and bands, elite dado    |
| `MAT-Arch_MocheOchre`       | `plaster_detail`, kept colour   | Yellow frieze registers and bands             |
| `MAT-Arch_MocheEarth`       | `plaster_detail`, kept colour   | Packed plaza floor, earth roofs, ramps        |
| `MAT-Arch_MocheWood`        | `wood`                          | Door leaves, lintels, benches                 |
| `MAT-Arch_MocheDark`        | `plaster_detail`, kept colour   | Doors, niches, openings, jars                 |
| `MAT-Arch_MocheCane`        | `plaster_detail`, kept colour   | Cane-mat roofs of the compounds and workshops |
| `MAT-Arch_MocheWater`       | `plaster_detail`, low roughness | The ciudadelas' pools                         |

LOD0 ≤ 5k and LOD1 ≤ 1.5k triangles per piece, with the three Luna stages, the Sol and the two Inca-centre stages as
monument pieces
(≤ 8k / 2.4k).

## Pieces

| Asset              | Composition                                                                                      | Footprint                   |
| ------------------ | ------------------------------------------------------------------------------------------------ | --------------------------- |
| `luna_old`         | The older Huaca de la Luna temple: five stepped tiers with frieze registers, upper temple, ramp  | 22 × 20 m                   |
| `luna_fill`        | The rebuild: the new platform's first tiers, the old temple's upper tiers and the chambered fill | 30 × 24 m                   |
| `luna_new`         | The new temple: seven stepped tiers with frieze registers, upper temple on pillars, long ramp    | 30 × 24 m                   |
| `plaza_luna`       | Plaza 1: packed floor, low walls on three sides with a gate, altar bench                         | none (walkable)             |
| `sol`              | Four battered bodies stepping up to the back, painted bands, summit rooms, front arm and ramp    | 30 × 30 m                   |
| `compound`         | Walled patio, partitions, two rooms under a cane roof, bench, jars                               | 10 × 8 m                    |
| `compound_elite`   | Plastered walls with a red dado, bench patio, roofed portico on posts                            | 14 × 11 m                   |
| `workshop`         | Low-walled yard, cane ramada, large jars, hearth                                                 | 10 × 8 m                    |
| `adobe_yard`       | Mud pit, drying rows of adobes, cured stacks, ramada                                             | none (walkable)             |
| `burial_platform`  | Chimú: one low battered body, a side ramp, the open T-shaped tomb and rows of cells on top       | 12.9 × 7 m                  |
| `podium`           | Chimú: the low bench that closes the plaza, with its short ramp                                  | 10 × 3 m                    |
| `huachaque`        | Chimú: a stepped pool with reeds, the ciudadela's sunken reservoir (drawn above ground)          | 9 × 7 m                     |
| `plaza`            | Chimú: packed-earth floor inside a low adobe kerb                                                | none (walkable)             |
| `niche_wall`       | Chimú wall with four recessed niches on the front                                                | 10.1 × 1.5 m                |
| `audiencia`        | Three walls in a U on a raised floor, inner niches, gabled roof of cane and mud                  | 7.2 × 6.4 m                 |
| `ciudadela_wall`   | Chimú: a 12 m run of the battered perimeter wall, 6.5 m high, with a checker frieze              | 12.2 × 2.9 m                |
| `ciudadela_gate`   | Chimú: the same wall with the single 3 m doorway and plastered jambs                             | 12.2 × 2.9 m (doorway open) |
| `depositos`        | Chimú: a block of six storerooms in two rows, each cell with its own roof                        | 9.1 × 7.1 m                 |
| `dam_works`        | The crew's heaps at the canal intake: stone, earth baskets, stakes                               | 5.8 × 3.6 m                 |
| `dam`              | A stone-and-earth bank across the canal with a row of stakes                                     | 7 × 3.4 m                   |
| `inca_tambo_works` | Inca centre under construction: footings, half-raised walls, scaffolds, adobe stacks             | 24.4 × 18.6 m               |
| `inca_tambo`       | Inca centre: adobe enclosure, kallanka under a cane roof, ushnu, trapezoid doorways              | 24.4 × 18.6 m               |

## Compositions

- **Huacas de Moche (`m3_moche_recuay`).** The documented arrangement, compressed: the Huaca del Sol west
  with its ramp to the north, the Huaca de la Luna east against Cerro Blanco with its stepped façade facing
  west over Plaza 1, and the urban core of compounds and workshops between and around them (a west block
  south of the Sol, two buildings north of the plaza, an east block south of the Luna, two more blocks added
  as the city grows). An avenue from the south stays open to the plaza; the player's base lies south-west.
  The mission runs on 320 m: the 256 m composition stretches ×1.25 (the site anchor is `(205, 135)`, Plaza 1
  `(205, 115)`) and the kit pieces keep their size. The huacas are phased (see
  [`moche-sacred-site.md`](./moche-sacred-site.md)): the Templo Viejo in use, the adobe yard, the fill and
  then the **Templo Nuevo east of the old one**, plus the Sol's own bodies and summit, raised by the
  player's work turns. The adobes come from the valley's clay bank, not from stone quarries.
- **Chan Chan (`m6_chimu_inca`).** Three walled ciudadelas (`ciudadela_wall`, `ciudadela_gate`) with a street
  between each pair. Each follows the three sectors of the excavated plans, from its north doorway: the plaza with the
  `podium` and its ramp; the `audiencia`s and `depositos`; the `burial_platform` and the `huachaque`. Houses and
  workshops stand outside the walls and in the valleys on the way, and the `fortaleza` of Paramonga stands on its
  hill from the `fortaleza` phase. See [`chimu-site.md`](./chimu-site.md).

At Chan Chan the ramps are solid and included in the footprints. At the Huacas de Moche the Luna and Sol
ramps stay walkable so units reach the façade foot; the Sol's front arm is solid.

## Attested elements and abstractions

| Element                                     | Source status                                                                                                                               | In game                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Huaca del Sol                               | Documented platform built in segments of marked adobes; original height inferred                                                            | Four battered bodies, painted bands, front arm and ramp.                                    |
| Huaca de la Luna                            | Documented superposed temples, each filling and encasing the one before                                                                     | Three stages: old temple, fill, new temple.                                                 |
| Stepped façade with friezes                 | Documented (registers in red, yellow, white and black)                                                                                      | Colour panels per tier, never iconographic copies.                                          |
| Plaza 1                                     | Documented plaza in front of the façade                                                                                                     | Walled plaza with a gate and an altar bench.                                                |
| Urban core                                  | Documented compounds and workshops between the huacas                                                                                       | Representative compounds, elite residences and workshops.                                   |
| Adobe yard                                  | Marked adobes documented; yard location and plan not                                                                                        | A yard beside the Luna, opened by the canal.                                                |
| Chan Chan compound and audiencias           | Three sectors, U-shaped audiencias (~4 m², raised floor, gable), stores, pool, burial platform with side ramp and T-shaped tomb: documented | Reduced; audiencias enlarged; their orientation and the roofs' cane and mud are the game's. |
| Ciudadela perimeter and single entrance     | Documented: high battered walls with one north entrance                                                                                     | A compressed perimeter with one doorway; height and run inferred.                           |
| Storerooms (depósitos)                      | Documented rows of storerooms inside the ciudadelas                                                                                         | Two blocks with trapezoid niches; counts inferred.                                          |
| Fortress of Paramonga                       | Ruin with stepped terraces and corner bastions documented; authorship debated                                                               | Three battered terraces with bastions, on a hill.                                           |
| Exact dimensions, tier counts, niche counts | Not reproduced                                                                                                                              | Marked `inferred` in the manifests; never a survey.                                         |

## Evidence

`docs/media/moche-kit-before-after.webp` (1772 × 978 WebP q74): two rows, the Huacas de Moche and Chan
Chan, before and after the kit, same mission, seed, camera and light. Produced with:

```
yarn shot moche --url="/?mission=m3_moche_recuay&seed=777&fog=0&intro=0" \
  --click --site --height=70 --no-hud --no-labels --wait=8000
yarn shot chimu --url="/?mission=m6_chimu_inca&seed=777&fog=0&intro=0" \
  --click --site --height=52 --no-hud --no-labels --wait=8000
mkdir -p review/moche-after
cp review/moche_0.png review/moche-after/moche_0.png
cp review/chimu_0.png review/moche-after/chimu_0.png
# before row: run the same two commands from a worktree at the parent commit, then copy its
# review/moche_0.png and review/chimu_0.png into review/moche-before/
node scripts/sites_sheet.mjs --before=review/moche-before --after=review/moche-after \
  --rows=moche,chimu --captions="Moche · ~500 d. C.,Chan Chan · c. 1470" \
  --out=docs/media/moche-kit-before-after.webp \
  --footer="Moche kit · Huacas de Moche and Chan Chan · scripts/blender/build_moche_architecture_kit.py"
```

The two cinematic stills that look at the sites were regenerated with the kit:

```
node scripts/capture_cinema.mjs --mission=m3_moche_recuay --only=cine-huacas
node scripts/capture_cinema.mjs --mission=m3_moche_recuay --only=cine-plaza
node scripts/capture_cinema.mjs --mission=m6_chimu_inca --only=cine-costa
```

The five-state phase sheet is `docs/media/moche-works-2026-12-10.webp`, rebuilt by
`node scripts/capture_moche_works.mjs` (old temple, adobe yard, fill, new temple and exchange).

## Tests

- `tests/moche-architecture-kit.test.ts` — §4.2 budgets, ≤ 4 materials per piece, the ten kit materials,
  both layouts against the pieces, the blocker sets, the open avenue and façade foot, the Luna's phases and
  crews, the 2 m passages and the site collision/proxies.
- `tests/moche-acts.test.ts` — the four acts, the Depósito's stockpile, the two Luna turns, the stall and
  the urban-core exchange.
- `tests/authored-sites.test.ts`, `tests/architecture-layout-blockers.test.ts`.
- `tests/e2e/moche-campaign.spec.ts`, `tests/e2e/chimu-campaign.spec.ts` and the `campaign-completable`
  cases for m3 and m6.
