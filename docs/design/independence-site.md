# Independence kit: Ayacucho and Breña

**Status:** Living. The kit draws Rancas and Quinua (`m8_independencia`) and the
Mantaro towns of La Breña (`m_brena`) from one set of Blender pieces, one placement file and one
blocker source. It is a project-owned low-poly abstraction, **not** a survey and **not** a historical
photograph.

## Sources

- `docs/historia/arquitectura.md`
- `docs/historia/campanas/independencia.md`, `brena.md`
- [`independencia-model-mission.md`](./independencia-model-mission.md),
  [`brena-model-mission.md`](./brena-model-mission.md)

## Runtime source

- Script: `scripts/blender/build_independence_architecture_kit.py`; kit scene
  `art-src/blender/scenes/independence_architecture_kit.blend` (Git LFS).
- Game GLBs: `src/assets/architecture/independence/independence_<piece>_lod0.glb` and `_lod1.glb`
  (8 pieces, 16 files, 176,056 B ≈ 172 KB), meshopt-compressed with `yarn art:models --only=<basenames>`.
  Uncompressed exports and per-piece manifests live in
  `art-src/blender/exports/independence/architecture/`.
- Registration: `ArchitectureKitId` `independence` in `src/model/defs/architectureKit.ts`;
  `KIT_URLS.independence` (`import.meta.glob`) and `ARCH_SURFACES` in `src/rendering/architectureKit.ts`.
- Layout and collision: `src/model/defs/independenceCity.ts` (`BRENA_CITY_LAYOUT`) and `independenceWorks.ts`
  (`INDEPENDENCE_SITE_LAYOUT`) place the compositions; `layoutBlockers` derives each site's blockers from
  the same placements. `WorldViewDecor` bakes the city with `ArchitectureCity`; both site definitions set
  `simulationCollision: true`, so the headless match blocks the same pieces.
- Retired: the `independence_site` chapel/camp GLB is a registry fallback and is not loaded (`hideModel`).

## Terrain measurement

Sampled from the authored heightfields before placing. `ArchitectureCity` seats each piece on the lowest
ground under its footprint (the parade ground uses the highest and a `lift`). The relief levels a pad under each place.

## Materials

Eight Principled materials for the whole kit, box-projected UVs at world scale, a COLOR_0 tint and no
textures in the GLBs. At runtime the shared PBR detail sets are mapped by `ARCH_SURFACES`.

| Material                       | Runtime set                                                                                                     | Use                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `MAT-Arch_IndependencePlaster` | `plaster_detail`, kept colour                                                                                   | Chapel and hacienda walls                  |
| `MAT-Arch_IndependenceAdobe`   | `plaster_detail`, kept colour                                                                                   | Community houses and hearths               |
| `MAT-Arch_IndependenceTile`    | `tile`, 50 % saturation, warm sand tint, 12° hue rotation towards orange, lifted (shared with the colonial kit) | Chapel, tower and hacienda roofs           |
| `MAT-Arch_IndependenceStone`   | `wall_fieldstone`, lifted                                                                                       | Bases, camp walls, wells, kerbs            |
| `MAT-Arch_IndependenceWood`    | `wood`                                                                                                          | Doors, tent poles, well frame, cross       |
| `MAT-Arch_IndependenceCanvas`  | `plaster_detail`, kept colour                                                                                   | Tents                                      |
| `MAT-Arch_IndependenceEarth`   | `plaster_detail`, kept colour                                                                                   | Packed parade ground, earth roofs and bank |
| `MAT-Arch_IndependenceDark`    | `plaster_detail`, kept colour                                                                                   | Openings, belfry and tent entrance         |

Maximum 4 materials per piece; LOD0 ≤ 5k and LOD1 ≤ 1.5k triangles, with the chapel as the monument piece
(≤ 8k / 2.4k).

## Pieces

| Asset             | Composition                                                            | Footprint    |
| ----------------- | ---------------------------------------------------------------------- | ------------ |
| `chapel`          | 14 × 8 m nave, three-arch front, bell tower, tile gable roof and cross | 14 × 8 m     |
| `hacienda`        | One-storey campaign store with a three-arch porch and tile roof        | 9 × 6 m      |
| `community_house` | Adobe house with a flat earth roof and hearth                          | 6 × 4 m      |
| `tent`            | Canvas A-frame on a ridge pole, pegs and dark entrance                 | 3 × 2.4 m    |
| `camp_wall`       | 10 m stone camp wall with a coping                                     | 10 × 0.7 m   |
| `parade_ground`   | 24 × 16 m packed-earth parade ground with a stone kerb                 | none (floor) |
| `well`            | Stone well with two posts and a crossbar                               | 2.2 × 2.2 m  |
| `earthwork`       | 10 m earth bank with a stone revetment                                 | 10 × 1.4 m   |

## Compositions

- **La Independencia (`m8_independencia`).** Four places on one 320 m map (2026-12-29), in
  `src/model/defs/independenceWorks.ts`: the review ground at Rancas with the army's messes in the open, the forge that shoes the horses and a shed
  of maize; the mouth of the mine; the church, square and houses of Quinua; and the farmhouse of the northern ravine. Site phases
  `rancas → sierra → vivac` change the camps. The straw houses are the colonial kit's (`INDEPENDENCE_HOUSES_LAYOUT`), the messes a `camp` marker
  with `open`, and the totora `environs.reeds`. Everything that stands blocks (`independenceWorksBlockers`); the squares are bare ground (`ESPLANADES`).
- **Breña (`m_brena`).** Seven towns of the Mantaro on one 320 m map (2026-12-29): Comas, Sicaya, Chupaca, Concepción,
  Huancayo, Pucará and Tarma, plus the outpost of Marcavalle and the ruins of Tarmatambo. Chupaca and Concepción swap
  their houses for burnt walls by site phase; `MissionMarkers` lays the pitched roofs.

## Attested elements and abstractions

| Element                               | Source status                                  | In game                                             |
| ------------------------------------- | ---------------------------------------------- | --------------------------------------------------- |
| Church of Quinua                      | Documented village; plan not reproduced        | Nave, three-arch front, bell tower and tile roof.   |
| Camps of Rancas and Quinua            | Campaign context                               | Men asleep round their fires; tents on the summit.  |
| Farmhouse and walls on the pampa      | Inferred                                       | A straw-roofed house and a low pirca.               |
| Towns of the Mantaro                  | Documented places, inferred plans              | Houses, chapels, a hacienda and tents.              |
| Exact chapel, camp plan or tent count | Not reproduced                                 | Marked plausible in the manifests; never a survey.  |

## Evidence

`docs/media/independence-kit-before-after.webp` (two rows, Ayacucho and Breña, before and after, same
mission, seed, camera and light). It shows the 2026-11-25 kit on the maps of that day. Produced with:

```
yarn shot independence-m8 --url="/?mission=m8_independencia&seed=777&fog=0&intro=0" \
  --click --site --height=56 --no-hud --no-labels --wait=7000
yarn shot independence-brena --url="/?mission=m_brena&seed=777&fog=0&intro=0" \
  --click --site --height=56 --no-hud --no-labels --wait=7000
mkdir -p review/independence-after
cp review/independence-m8_0.png review/independence-after/m8_0.png
cp review/independence-brena_0.png review/independence-after/brena_0.png
# before row: run the same two commands from a worktree at the parent commit, then copy its
# review/independence-*_0.png into review/independence-before/{m8,brena}_0.png
node scripts/independence_sites_sheet.mjs --before=review/independence-before \
  --after=review/independence-after --out=docs/media/independence-kit-before-after.webp
```

## Tests

- `tests/independence-architecture-kit.test.ts` — §4.2 budgets, 8 materials, game GLBs and
  `ARCH_SURFACES`, every layout asset in the kit, both blocker sets and the site collision.
- `tests/authored-sites.test.ts`, `tests/site-landmarks.test.ts`, `tests/campaign-layout.test.ts`.
- `tests/e2e/brena.spec.ts`, the m8 playtest and the `m8_independencia`/`m_brena` completable cases.
