# Conjunto chimú de Chan Chan (mission 6)

Scene design for `m6_chimu_inca`. The playable site is a project-owned low-poly
abstraction of a Chimú adobe compound and the Chan Chan political landscape. It
is **not** a survey and **not** a historical photograph.

## Sources

- `docs/historia/campanas/chimu_inca.md`
- `docs/historia/arquitectura.md`
- Colonial chronicles and public archaeology of Chan Chan.

## Runtime source

- Architecture kit: [`moche-chimu-sites.md`](./moche-chimu-sites.md) (`src/assets/architecture/moche/`,
  nineteen pieces, built by `scripts/blender/build_moche_architecture_kit.py`).
- Layout, phases, crews and blockers: `src/model/defs/chimuCity.ts`; named points: `src/model/defs/chimuSite.ts`.
  The site sets `hideModel` and `simulationCollision`.
- The retired `chimu_compound` GLB (`src/assets/sites/chimu/`, `build_mission_decor.py`) stays in the
  registry as a fallback and is no longer drawn.
- Authored heightfield: `src/model/defs/chimuHeightmap.ts`, generated natively on 320 m by
  `scripts/build_chimu_heightmap.py`: four river valleys with two fords each, desert between them, the hill of
  Paramonga, the Pacific to the west and eroded foothills to the east.
- A 1 m pathfinding grid and monument blockers. Construction is forbidden over the city, the new land and the hill.

## Attested elements and abstractions

| Element                                          | Source status                                                                  | In game                                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Ciudadelas of Chan Chan                          | Documented: nine or ten walled enclosures, one north entrance each             | Three, side by side and much reduced; no single named one is claimed.                                               |
| Plaza, audiencias, stores, pool, burial platform | Documented sectors (Museo Chileno de Arte Precolombino; CyArk; Palacio Rivero) | In that order from the doorway; no pyramid. Audiencias enlarged; roofs of cane and mud and orientation, the game's. |
| Quarters outside the walls                       | Documented (cane and adobe)                                                    | A few houses and workshops of the kit.                                                                              |
| Acequias and new farmland                        | Garcilaso VI.33                                                                | An old acequia that waters the plots and a new one the player opens; traces abstract.                               |
| Fortress of Paramonga                            | Ruin documented; authorship and function debated                               | Raised at the end, as Garcilaso tells; sizes compressed.                                                            |
| Cutting the city's water                         | Late tradition, unconfirmed                                                    | Told in the acequia's card, not played.                                                                             |
| Distances between the valleys                    | About 350 km of coast                                                          | Compressed into one map, and said so in the intro.                                                                  |

## Phases

`chimor`, `cautivos`, `llevados` or `libres`, `valles`, `rendicion`, `fortaleza`: see
[`chimu-model-mission.md`](./chimu-model-mission.md).

## Implementation

- Mission data: `src/campaign/defs/missions/m6_chimu_inca.ts`.
- Site registry: `src/model/defs/sites.ts`; loader: `src/rendering/siteModels.ts`.
- Heightfield: `scripts/build_chimu_heightmap.py` → `src/model/defs/chimuHeightmap.ts`.
- Heritage: `chimu_compound`, `chimu_canal` and `chimu_paramonga` in `src/model/defs/heritage.ts`.
- Tests: `tests/chimu-inca.test.ts`, `tests/moche-architecture-kit.test.ts`, `tests/e2e/campaign.spec.ts`,
  `tests/authored-sites.test.ts`, `tests/e2e/campaign-playtest.spec.ts`.

## Status

The model is a representative low-poly abstraction. Current captures are local review artifacts; there is no CI
pixel gate.
