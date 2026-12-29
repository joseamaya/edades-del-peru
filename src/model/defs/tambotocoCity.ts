import { layoutBlockers, type ArchFootprint, type ArchPlacement, type ArchitectureKitId } from './architectureKit';
import { type SitePhasePlan } from './sitePhases';
import {
  TAMBOTOCO_CANCHAS,
  TAMBOTOCO_CAVE,
  TAMBOTOCO_CAVE_YAW,
  TAMBOTOCO_INTICANCHA_HUTS,
  TAMBOTOCO_SHRINE,
  TAMBOTOCO_SHRINE_HUTS,
  TAMBOTOCO_SUN_HOUSE,
  TAMBOTOCO_TAMBO_HUTS,
  TAMBOTOCO_VILLAGES,
  type AylluHut,
} from './tambotocoLayout';
import type { SiteBlocker } from './sites';

/**
 * Tambotoco's domestic architecture, drawn from the Killke/ayllu kit
 * (`scripts/blender/build_killke_architecture_kit.py`). Every hut, qollqa and ramada in
 * `tambotocoLayout.ts` is mapped to a kit piece here, and the same placement list yields the site
 * blockers, so what is drawn and what blocks cannot drift. The hill of the three windows, Huanacaure's
 * huaca, the plaza, yards, terraces and fields are ground and stay procedural
 * (art-direction §4.2).
 */
export const KILLKE_KIT: ArchitectureKitId = 'killke';

/**
 * The site's construction phases follow the acts: the tambo at Tambo Quiro goes up (Act I's work turn),
 * the huaca is reached, Inticancha is traced, and `fundada` adds the lived-in settlement. The four canchas are
 * single builds (`TAMBOTOCO_CANCHAS`), raised in the order the player chooses.
 */
export const TAMBOTOCO_PHASE_PLAN: SitePhasePlan = {
  phases: ['cave', 'tambo', 'huanacaure', 'inticancha', 'fundada'],
  initial: 'cave',
};

/** The summit slab of the shrine piece; the huaca rests on it. */
export const KILLKE_SHRINE_TOP = 2.41;

const HOUSE_WALL = 2.55;
const QOLLQA_WALL = 2.35;
const RAMADA_POST = 2.45;

interface Piece {
  /** Model wall dimensions used to scale the piece to an authored hut. */
  readonly width: number;
  readonly depth: number;
  readonly wall: number;
  /** Roof apex above the model datum. */
  readonly apex: number;
  /** Solid footprint in model space (game +Z = Blender -Y), eaves included. */
  readonly footprint: ArchFootprint;
}

/** A fieldstone hut: the three plans share walls and eaves, and only their roofs differ in height. */
const hut = (apex: number): Piece => ({
  width: 6.4,
  depth: 4.4,
  wall: HOUSE_WALL,
  apex,
  footprint: { minX: -3.7, maxX: 3.7, minZ: -2.75, maxZ: 2.75 },
});

/** Model dimensions of each kit piece (see the manifests in `art-src/blender/exports/killke`). */
const PIECES = {
  hut_straight: hut(4.589),
  hut_apse: hut(4.705),
  hut_oval: hut(4.793),
  store_round: {
    width: 3.2,
    depth: 3.2,
    wall: QOLLQA_WALL,
    apex: 4.209,
    footprint: { minX: -2.05, maxX: 2.05, minZ: -2.05, maxZ: 2.05 },
  },
  sun_house: {
    width: 7,
    depth: 4.8,
    wall: 2.9,
    apex: 5.292,
    footprint: { minX: -4.05, maxX: 4.05, minZ: -2.95, maxZ: 2.95 },
  },
  ramada: {
    width: 3.6,
    depth: 2.8,
    wall: RAMADA_POST,
    apex: 3.78,
    footprint: { minX: -2.0, maxX: 2.0, minZ: -1.74, maxZ: 1.74 },
  },
} satisfies Record<string, Piece>;

type PieceId = keyof typeof PIECES;
type HutPieceId = Exclude<PieceId, 'sun_house'>;

/**
 * Solid footprints in model space, one table with the model dimensions above. They include the eaves,
 * so no unit stands under a roof and clips the wall; the buried plinth is inside them.
 */
export const KILLKE_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...(Object.fromEntries(Object.entries(PIECES).map(([id, piece]) => [id, piece.footprint])) as Record<
    PieceId,
    ArchFootprint
  >),
  shrine: { minX: -4.7, maxX: 4.7, minZ: -5.45, maxZ: 4.0 },
  // The half-raised walls have no eaves: the footing's top is the solid outline.
  hut_works: { minX: -3.45, maxX: 3.45, minZ: -2.45, maxZ: 2.45 },
};

/** The kit piece an authored hut draws. */
export function hutPieceId(hut: AylluHut): HutPieceId {
  if (hut.kind === 'storehouse') return 'store_round';
  if (hut.kind === 'shed') return 'ramada';
  return `hut_${hut.plan ?? 'straight'}`;
}

/**
 * The authored hut scaled to its dimensions. Each piece is seated at the ground under its centre: a
 * hillside hut cuts into the slope and the buried footing shows as a coursed foundation downhill — the
 * procedural kit's stance, with a deeper modelled footing so nothing floats. The round store keeps one
 * scale on both ground axes.
 */
export function hutPlacement(hut: AylluHut, since?: string): ArchPlacement {
  const piece = hutPieceId(hut);
  const model = PIECES[piece];
  const round = piece === 'store_round';
  const roundScale = (hut.w + hut.d) / 2 / model.width;
  return {
    asset: piece,
    x: hut.x,
    z: hut.z,
    rotY: hut.ry ?? 0,
    scale: [round ? roundScale : hut.w / model.width, hut.wall / model.wall, round ? roundScale : hut.d / model.depth],
    seat: 'centre',
    ...(since ? { since } : {}),
  };
}

/**
 * The same hut going up: the works piece in the hut's frame, standing from `since` until the hut replaces it.
 * A round store keeps one scale on both ground axes, as its finished piece does.
 */
export function hutWorksPlacement(hut: AylluHut, since: string | undefined, until: string): ArchPlacement {
  const house = PIECES.hut_straight;
  const round = hutPieceId(hut) === 'store_round';
  const side = (hut.w + hut.d) / 2;
  return {
    asset: 'hut_works',
    x: hut.x,
    z: hut.z,
    rotY: hut.ry ?? 0,
    scale: [
      round ? side / house.width : hut.w / house.width,
      hut.wall / house.wall,
      round ? side / house.width : hut.d / house.depth,
    ],
    seat: 'centre',
    ...(since ? { since } : {}),
    until,
  };
}

/** Roof apex above the hut's ground, used to start its smoke at the ridge instead of mid-air. */
export function hutApex(hut: AylluHut): number {
  const model = PIECES[hutPieceId(hut)];
  return model.apex * (hut.wall / model.wall);
}

/** Huanacaure's stepped platform; the huaca stands on its summit slab. */
const SHRINE_PLACEMENT: ArchPlacement = {
  asset: 'shrine',
  x: TAMBOTOCO_SHRINE.x,
  z: TAMBOTOCO_SHRINE.z,
  rotY: 0,
  scale: [1, 1, 1],
};

/** The House of the Sun: it stands from the moment Inticancha is traced, before any of the quarters. */
const SUN_HOUSE_PLACEMENT: ArchPlacement = {
  asset: 'sun_house',
  x: TAMBOTOCO_SUN_HOUSE.x,
  z: TAMBOTOCO_SUN_HOUSE.z,
  rotY: TAMBOTOCO_SUN_HOUSE.ry,
  scale: [
    TAMBOTOCO_SUN_HOUSE.w / PIECES.sun_house.width,
    TAMBOTOCO_SUN_HOUSE.wall / PIECES.sun_house.wall,
    TAMBOTOCO_SUN_HOUSE.d / PIECES.sun_house.depth,
  ],
  seat: 'centre',
  since: 'inticancha',
};

/** A house of a quarter: it grows with that quarter's work turn and stands once it is done. */
function canchaPiece(placement: ArchPlacement, build: string): ArchPlacement {
  return { ...placement, since: 'inticancha', build, grows: true };
}

function canchaBuild(hut: AylluHut): string {
  const cancha = TAMBOTOCO_CANCHAS.find((c) => c.name === hut.cancha);
  if (!cancha) throw new Error(`Inticancha hut ${hut.x},${hut.z} has no cancha`);
  return cancha.build;
}

/**
 * All kit pieces of the site: the shrine, the two shrine huts, the three hamlets, the tambo at Tambo Quiro
 * (its works from the start, its huts from `tambo`), the House of the Sun and Inticancha's four quarters, each
 * house standing once its own quarter is raised.
 */
export const TAMBOTOCO_KIT_LAYOUT: readonly ArchPlacement[] = [
  SHRINE_PLACEMENT,
  SUN_HOUSE_PLACEMENT,
  ...TAMBOTOCO_SHRINE_HUTS.map((hut) => hutPlacement(hut)),
  ...TAMBOTOCO_VILLAGES.flatMap((village) => village.huts.map((hut) => hutPlacement(hut))),
  ...TAMBOTOCO_TAMBO_HUTS.map((hut) => hutWorksPlacement(hut, undefined, 'tambo')),
  ...TAMBOTOCO_TAMBO_HUTS.map((hut) => hutPlacement(hut, 'tambo')),
  ...TAMBOTOCO_INTICANCHA_HUTS.map((hut) => canchaPiece(hutPlacement(hut), canchaBuild(hut))),
];

/**
 * The hill of the three windows is ground, not a kit piece: three boxes along its turned length. Every other
 * solid piece comes from the kit layout. The shrine's heritage proxy stays a separate heritage/camera contract.
 */
export function tambotocoBlockers(): SiteBlocker[] {
  const hill = [-6, 0, 6].map((along) => ({
    x: TAMBOTOCO_CAVE.x + Math.cos(TAMBOTOCO_CAVE_YAW) * along,
    z: TAMBOTOCO_CAVE.z - Math.sin(TAMBOTOCO_CAVE_YAW) * along,
    w: 8,
    d: 8,
  }));
  return [...hill, ...layoutBlockers(TAMBOTOCO_KIT_LAYOUT, KILLKE_KIT_FOOTPRINTS)];
}
