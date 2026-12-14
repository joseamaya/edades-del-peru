import { layoutBlockers, type ArchFootprint, type ArchPlacement, type ArchitectureKitId } from './architectureKit';
import { type SitePhasePlan } from './sitePhases';
import {
  TAMBOTOCO_CANCHAS,
  TAMBOTOCO_CAVE,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_INTICANCHA_HUTS,
  TAMBOTOCO_SHRINE,
  TAMBOTOCO_SHRINE_HUTS,
  TAMBOTOCO_TAMBO_HUTS,
  TAMBOTOCO_VILLAGES,
  type AylluHut,
} from './tambotocoLayout';
import type { SiteBlocker } from './sites';

/**
 * Tambotoco's domestic architecture, drawn from the Killke/ayllu kit
 * (`scripts/blender/build_killke_architecture_kit.py`). Every hut, qollqa and ramada in
 * `tambotocoLayout.ts` is mapped to a kit piece here, and the same placement list yields the site
 * blockers, so what is drawn and what blocks cannot drift. The cave and Huanacaure heroes keep their
 * own GLBs; the paved plaza, canchas, terraces and fields are ground and stay procedural
 * (art-direction §4.2).
 */
export const KILLKE_KIT: ArchitectureKitId = 'killke';

/**
 * The site's construction phases follow the acts: the tambo at Tambo Quiro goes up (Act I's work turn),
 * the huaca is reached, Inticancha is traced and its four canchas rise one work turn at a time
 * (`cancha_q` … `cancha_y`), and `fundada` adds the lived-in settlement.
 */
export const TAMBOTOCO_PHASE_PLAN: SitePhasePlan = {
  phases: ['cave', 'tambo', 'huanacaure', 'inticancha', 'cancha_q', 'cancha_ch', 'cancha_s', 'cancha_y', 'fundada'],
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

/** Model dimensions of each kit piece (see the manifests in `art-src/blender/exports/killke`). */
const PIECES = {
  house: {
    width: 6.4,
    depth: 4.4,
    wall: HOUSE_WALL,
    apex: 4.4,
    footprint: { minX: -3.65, maxX: 3.65, minZ: -2.8, maxZ: 2.8 },
  },
  house_earth: {
    width: 6.4,
    depth: 4.4,
    wall: HOUSE_WALL,
    apex: 4.35,
    footprint: { minX: -3.6, maxX: 3.6, minZ: -2.75, maxZ: 2.75 },
  },
  qollqa: {
    width: 3.2,
    depth: 3.2,
    wall: QOLLQA_WALL,
    apex: 4.21,
    footprint: { minX: -2.12, maxX: 2.12, minZ: -2.12, maxZ: 2.12 },
  },
  ramada: {
    width: 3.6,
    depth: 2.8,
    wall: RAMADA_POST,
    apex: 3.78,
    footprint: { minX: -2.0, maxX: 2.0, minZ: -1.74, maxZ: 1.74 },
  },
} as const satisfies Record<string, Piece>;

type HutPieceId = keyof typeof PIECES;

/**
 * Solid footprints in model space, one table with the model dimensions above. They include the eaves,
 * so no unit stands under a roof and clips the wall; the buried plinth is inside them.
 */
export const KILLKE_KIT_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...(Object.fromEntries(Object.entries(PIECES).map(([id, piece]) => [id, piece.footprint])) as Record<
    HutPieceId,
    ArchFootprint
  >),
  shrine: { minX: -4.7, maxX: 4.7, minZ: -5.45, maxZ: 4.0 },
  // The half-raised walls have no eaves: the footing's top is the solid outline.
  hut_works: { minX: -3.45, maxX: 3.45, minZ: -2.45, maxZ: 2.45 },
  // A 6 m run of kancha wall; its footing's top is the solid outline.
  kancha_wall: { minX: -3.05, maxX: 3.05, minZ: -0.55, maxZ: 0.55 },
};

/** The kit piece an authored hut draws. */
export function hutPieceId(hut: AylluHut): HutPieceId {
  if (hut.kind === 'storehouse') return 'qollqa';
  if (hut.kind === 'shed') return 'ramada';
  return hut.wallColor === 'earth' ? 'house_earth' : 'house';
}

/**
 * The authored hut scaled to its dimensions. Each piece is seated at the ground under its centre: a
 * hillside hut cuts into the slope and the buried footing shows as a coursed foundation downhill — the
 * procedural kit's stance, with a deeper modelled footing so nothing floats. The round qollqa keeps one
 * scale on both ground axes.
 */
export function hutPlacement(hut: AylluHut, since?: string): ArchPlacement {
  const piece = hutPieceId(hut);
  const model = PIECES[piece];
  const round = piece === 'qollqa';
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
 * A round qollqa keeps one scale on both ground axes, as its finished piece does.
 */
export function hutWorksPlacement(hut: AylluHut, since: string | undefined, until: string): ArchPlacement {
  const house = PIECES.house;
  const round = hutPieceId(hut) === 'qollqa';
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

/** Huanacaure's stepped platform; the huaca GLB sits on its summit slab. */
const SHRINE_PLACEMENT: ArchPlacement = {
  asset: 'shrine',
  x: TAMBOTOCO_SHRINE.x,
  z: TAMBOTOCO_SHRINE.z,
  rotY: 0,
  scale: [1, 1, 1],
};

/** The site phase of each cancha, in the order the settlement raises them. */
const CANCHA_PHASES = ['cancha_q', 'cancha_ch', 'cancha_s', 'cancha_y'] as const;

/** Cancha name to its phase, so a hut's phase never lives in a parallel list. */
const CANCHA_PHASE = new Map<string, string>(TAMBOTOCO_CANCHAS.map((cancha, i) => [cancha.name, CANCHA_PHASES[i]!]));

const INTICANCHA_HUT_PHASES = TAMBOTOCO_INTICANCHA_HUTS.map((hut) => {
  const phase = hut.cancha ? CANCHA_PHASE.get(hut.cancha) : undefined;
  if (!phase) throw new Error(`Inticancha hut ${hut.x},${hut.z} has no cancha phase`);
  return phase;
});

/**
 * The outer wall run of each cancha, the one Killke piece that marks it as an enclosure. It sits 9 m
 * out from the plot centre and rises with its cancha; the plaza-facing side stays open as the gateway.
 */
const CANCHA_WALLS: readonly ArchPlacement[] = TAMBOTOCO_CANCHAS.map((cancha, i) => {
  const ox = Math.sign(cancha.dx - TAMBOTOCO_INTICANCHA.x) * 9;
  const oz = Math.sign(cancha.dz - TAMBOTOCO_INTICANCHA.z) * 9;
  return {
    asset: 'kancha_wall',
    x: cancha.dx + ox,
    z: cancha.dz + oz,
    rotY: ox !== 0 ? Math.PI / 2 : 0,
    scale: [1, 1, 1],
    since: CANCHA_PHASES[i]!,
  };
});

/**
 * All kit pieces of the site: the shrine, the two shrine huts, the three hamlets, the tambo at Tambo Quiro
 * (its works from the start, its huts from `tambo`) and Inticancha (a hut's works run from the plaza's trace
 * until its own cancha stands, and each cancha's wall rises with it).
 */
export const TAMBOTOCO_KIT_LAYOUT: readonly ArchPlacement[] = [
  SHRINE_PLACEMENT,
  ...TAMBOTOCO_SHRINE_HUTS.map((hut) => hutPlacement(hut)),
  ...TAMBOTOCO_VILLAGES.flatMap((village) => village.huts.map((hut) => hutPlacement(hut))),
  ...TAMBOTOCO_TAMBO_HUTS.map((hut) => hutWorksPlacement(hut, undefined, 'tambo')),
  ...TAMBOTOCO_TAMBO_HUTS.map((hut) => hutPlacement(hut, 'tambo')),
  ...TAMBOTOCO_INTICANCHA_HUTS.flatMap((hut, i) => {
    const phase = INTICANCHA_HUT_PHASES[i]!;
    return [hutWorksPlacement(hut, 'inticancha', phase), hutPlacement(hut, phase)];
  }),
  ...CANCHA_WALLS,
];

/**
 * The cave mouth is a hero GLB with its own authored footprint; every other solid piece comes from
 * the kit layout. The shrine's heritage proxy stays a separate heritage/camera contract.
 */
export function tambotocoBlockers(): SiteBlocker[] {
  return [
    { x: TAMBOTOCO_CAVE.x, z: TAMBOTOCO_CAVE.z, w: 11, d: 9 },
    ...layoutBlockers(TAMBOTOCO_KIT_LAYOUT, KILLKE_KIT_FOOTPRINTS),
  ];
}
