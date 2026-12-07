import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';

/**
 * The colonial city shared by Lima (1535, 1821), Cusco (1780, 1814): the Plaza Mayor with its cathedral,
 * cabildo, portales and balconied houses, plus two residential manzanas, assembled from the colonial
 * architecture kit (`scripts/blender/build_colonial_architecture_kit.py`). One composition, placed at
 * each site's own anchor; the mission docs record what is documented and what is an abstraction.
 */
export const COLONIAL_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

/** The phase in which a colonial mission's city stands (the founding traza is `traza`). */
export const COLONIAL_CITY_PHASE = 'ciudad';

/** The phase in which a founding city goes up (Lima 1535–1536): its buildings stand as works. */
export const COLONIAL_WORKS_PHASE = 'obras';

/** The buildings that rise through the works phase, each with its half-raised piece. */
const WORKS_ASSET: Partial<Record<string, string>> = {
  catedral: 'catedral_works',
  portal: 'portal_works',
  casona: 'casona_works',
  casona_row: 'casona_row_works',
};

const ONE: [number, number, number] = [1, 1, 1];

const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({
  x: anchor.x + dx,
  z: anchor.z + dz,
});

/**
 * Solid footprints of the kit pieces in model space (the Blender bounds, game +Z = Blender -Y): the walls,
 * not the roof overhangs or the balcony. The plaza floor has none and stays walkable; the fountain does.
 */
export const COLONIAL_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  catedral: { minX: -12.2, maxX: 12.2, minZ: -6.3, maxZ: 6.3 },
  cabildo: { minX: -8.1, maxX: 8.1, minZ: -4.6, maxZ: 4.6 },
  casona: { minX: -4.6, maxX: 4.6, minZ: -4.1, maxZ: 4.1 },
  casona_row: { minX: -14.7, maxX: 14.7, minZ: -4.1, maxZ: 4.1 },
  portal: { minX: -5.1, maxX: 5.1, minZ: -2.1, maxZ: 2.1 },
  pileta: { minX: -1.8, maxX: 1.8, minZ: -1.8, maxZ: 1.8 },
  patio_wall: { minX: -5.1, maxX: 5.1, minZ: -0.35, maxZ: 0.35 },
  // The works keep the finished walls' outline; the scaffolds and the adobe stacks in front stay walkable.
  catedral_works: { minX: -12.2, maxX: 12.2, minZ: -6.3, maxZ: 6.3 },
  casona_works: { minX: -4.6, maxX: 4.6, minZ: -4.1, maxZ: 4.1 },
  casona_row_works: { minX: -14.7, maxX: 14.7, minZ: -4.1, maxZ: 4.1 },
  portal_works: { minX: -5.1, maxX: 5.1, minZ: -2.1, maxZ: 2.1 },
};

/** Metres: the plaza's half-depth and the ring of buildings around it (see the kit's manifest bounds). */
const PLAZA_HALF_Z = 13;
const RING_X = 18.5;

/**
 * The plaza composition around `anchor`. `since` delays every building to a construction phase (Lima 1535
 * opens on the traced plaza and the city stands in Act II). With `works`, the buildings that have a works
 * piece stand half raised from that phase and are replaced by the finished piece at `since`; the patio walls
 * rise with the works, the paving and the fountain wait for the finished city.
 */
export function colonialLayoutAt(
  anchor: { x: number; z: number },
  since?: string,
  options: { omit?: readonly string[]; works?: string } = {},
): readonly ArchPlacement[] {
  const works = since ? options.works : undefined;
  const building = (placement: ArchPlacement): ArchPlacement => {
    if (!since) return placement;
    const raised = WORKS_ASSET[placement.asset];
    if (works && raised)
      return { ...placement, asset: raised, phaseAssets: { [since]: placement.asset }, since: works };
    if (works && placement.asset === 'patio_wall') return { ...placement, since: works };
    return { ...placement, since };
  };
  /** One residential manzana on a side of the plaza: two rows of casonas and the wall that closes it. */
  const manzana = (side: 1 | -1): ArchPlacement[] =>
    [32, 46]
      .map((dx) =>
        building({
          asset: 'casona_row',
          ...at(anchor, side * dx, 0),
          // Both rows open onto the street between them, not back to back.
          rotY: (dx === 32 ? 1 : -1) * side * (Math.PI / 2),
          scale: ONE,
        }),
      )
      .concat(building({ asset: 'patio_wall', ...at(anchor, side * 54, 0), rotY: Math.PI / 2, scale: ONE }));
  const placements = [
    // In a founding phase the plaza itself is still being laid out: the packed-earth traza and its cords
    // are drawn by `ColonialLife`, so the paving and the fountain carry the city's `since` too.
    building({ asset: 'plaza', ...at(anchor, 0, 0), rotY: 0, scale: ONE, lift: 0.04 }),
    building({ asset: 'pileta', ...at(anchor, 0, 0), rotY: 0, scale: ONE, lift: 0.16 }),
    // The cathedral closes the north side, its front (game +Z) on the plaza.
    building({ asset: 'catedral', ...at(anchor, 0, -PLAZA_HALF_Z - 6.5), rotY: 0, scale: ONE }),
    // The cabildo faces it from the south.
    building({ asset: 'cabildo', ...at(anchor, 0, PLAZA_HALF_Z + 5.5), rotY: Math.PI, scale: ONE }),
    // Arcades on the east and west sides, houses between them.
    building({ asset: 'portal', ...at(anchor, -RING_X, 0), rotY: Math.PI / 2, scale: ONE }),
    building({ asset: 'portal', ...at(anchor, RING_X, 0), rotY: -Math.PI / 2, scale: ONE }),
    ...[-14.5, 14.5].flatMap((dz) =>
      [-1, 1].map((sx) =>
        building({
          asset: 'casona',
          ...at(anchor, sx * RING_X, dz),
          // Front (+Z) toward the plaza: west houses look east, east houses look west.
          rotY: -sx * (Math.PI / 2),
          scale: ONE,
        }),
      ),
    ),
    // A patio wall closes the cathedral's atrium.
    building({ asset: 'patio_wall', ...at(anchor, 0, -PLAZA_HALF_Z - 15.4), rotY: 0, scale: ONE }),
    // Two more manzanas east and west: a second row of casonas facing a north-south street, its outer
    // side closed by a patio wall. The south-west stays open for the camp-to-plaza route.
    ...manzana(1),
    ...manzana(-1),
  ];
  const omit = options.omit;
  return omit?.length
    ? placements.filter((placement) => !omit.includes(placement.phaseAssets?.[since ?? ''] ?? placement.asset))
    : placements;
}

/** Every building of the composition blocks, from the same placements the renderer bakes. */
export function colonialCityBlockers(
  anchor: { x: number; z: number },
  since?: string,
  options: { omit?: readonly string[]; works?: string } = {},
) {
  return layoutBlockers(colonialLayoutAt(anchor, since, options), COLONIAL_KIT_FOOTPRINTS);
}
