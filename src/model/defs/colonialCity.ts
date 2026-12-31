import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { SINGLE_PHASE, type SitePhasePlan } from './sitePhases';

/**
 * The colonial city of Lima (1821): the Plaza Mayor with its cathedral,
 * cabildo, portales and balconied houses, plus two residential manzanas, assembled from the colonial
 * architecture kit (`scripts/blender/build_colonial_architecture_kit.py`). The Cusco has its own
 * (`cuscoColonialCity.ts`); the mission docs record what is documented and what is an abstraction.
 */
export const COLONIAL_PHASE_PLAN: SitePhasePlan = SINGLE_PHASE;

/** The phase in which a colonial mission's city stands (Lima 1821). */
export const COLONIAL_CITY_PHASE = 'ciudad';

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
  casa_paja: { minX: -3.3, maxX: 3.3, minZ: -2.2, maxZ: 2.6 },
  // The valley of the Mantaro.
  valle_paja: { minX: -3, maxX: 3, minZ: -2, maxZ: 2 },
  valle_teja: { minX: -3, maxX: 3, minZ: -2, maxZ: 2 },
  valle_ruina: { minX: -3, maxX: 3, minZ: -2, maxZ: 2 },
  valle_patio_paja: { minX: -3.6, maxX: 3.6, minZ: -4, maxZ: 4 },
  valle_patio_teja: { minX: -3.6, maxX: 3.6, minZ: -4, maxZ: 4 },
  casas_paja: { minX: -3.9, maxX: 4.6, minZ: -4.5, maxZ: 5.1 },
  galeria: { minX: -4.8, maxX: 4.8, minZ: -3.1, maxZ: 3 },
  // The Cusco. A run of portales blocks whole: men under the arches could not be seen or picked.
  catedral_cusco: { minX: -20.8, maxX: 20.8, minZ: -7.5, maxZ: 7.6 },
  compania: { minX: -13.5, maxX: 13.5, minZ: -10.9, maxZ: 9 },
  merced: { minX: -5.8, maxX: 5.8, minZ: -11.1, maxZ: 11.4 },
  portales: { minX: -10, maxX: 10, minZ: -3.6, maxZ: 3.6 },
  manzana: { minX: -13, maxX: 13, minZ: -11, maxZ: 11 },
  manzana_adobe: { minX: -13, maxX: 13, minZ: -11, maxZ: 11 },
  crujia: { minX: -6.4, maxX: 6.4, minZ: -2.9, maxZ: 2.9 },
};

/** Metres: the plaza's half-depth and the ring of buildings around it (see the kit's manifest bounds). */
const PLAZA_HALF_Z = 13;
const RING_X = 18.5;

/** The plaza composition around `anchor`. `since` delays every building to a construction phase. */
export function colonialLayoutAt(anchor: { x: number; z: number }, since?: string): readonly ArchPlacement[] {
  const building = (placement: ArchPlacement): ArchPlacement => (since ? { ...placement, since } : placement);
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
  return [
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
}

/** Every building of the composition blocks, from the same placements the renderer bakes. */
export function colonialCityBlockers(anchor: { x: number; z: number }, since?: string) {
  return layoutBlockers(colonialLayoutAt(anchor, since), COLONIAL_KIT_FOOTPRINTS);
}
