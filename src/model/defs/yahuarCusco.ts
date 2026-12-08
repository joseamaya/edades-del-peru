import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { yahuarPoint } from './chancaSite';
import { CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import type { SitePhasePlan } from './sitePhases';
import { KILLKE_KIT_FOOTPRINTS } from './tambotocoCity';

/**
 * Yahuar Pampa's Cusco (`m5_yahuar_pampa`): the Killke town Cusi Yupanqui defends, the pircas raised at the
 * Carmenca approach before the Chanca assault, and the House of the Sun that Pachacútec rebuilds after the
 * victory (Sarmiento, chs. XXX–XXXI). The Chanca pucará stays on the heights north-west (`wariChancaCity.ts`).
 *
 * The phases follow the mission's acts:
 * - `killke`: the town and its old Inticancha, the Killke shrine Tambotoco ends on.
 * - `defences`: the pircas across the Carmenca approach stand (Act I's work turn).
 * - `rebuild_works`: years later the old shrine is gone and the new House of the Sun goes up, with the masons'
 *   yard beside it; the pircas have been cleared.
 * - `coricancha`: the House of the Sun stands finished.
 *
 * Positions are authored in world metres on the 256 m map, mirrored like the rest of the field (`chancaPoint`),
 * and stretched onto the 320 m map (`yahuarPoint`); the offsets round each anchor keep their size. The base
 * pampa is a 5 m plateau; the House of the Sun sits on the 3 m terrace east of it, its gateway facing the
 * plaza.
 */
export const YAHUAR_PHASE_PLAN: SitePhasePlan = {
  phases: ['killke', 'defences', 'rebuild_works', 'coricancha'],
  initial: 'killke',
};

const ONE: [number, number, number] = [1, 1, 1];
const HALF_PI = Math.PI / 2;
/** Yaw that turns a kit piece (front +Z) to face west (-X), towards the plaza. */
const FACE_WEST = -HALF_PI;
const at = (anchor: { x: number; z: number }, dx: number, dz: number) => ({ x: anchor.x + dx, z: anchor.z + dz });

/** The Inticancha, then the House of the Sun, on the terrace east of the plaza. */
export const YAHUAR_INTICANCHA = yahuarPoint({ x: 205, z: 148 } as const);
/** The gateway of the House of the Sun (its front faces west): where the deliveries and the crew stand. */
export const YAHUAR_INTICANCHA_GATE = yahuarPoint({ x: 191, z: 148 } as const);
/** The masons' yard south of the works. */
export const YAHUAR_STONE_YARD = yahuarPoint({ x: 205, z: 172 } as const);
/**
 * The Carmenca approach: where the first column comes onto the plateau from the north-west. The pircas run
 * across it in three segments with gaps, so the defenders can still sally (Cieza, Señorío ch. XLV, describes
 * hidden pits with stones in the approaches; the game draws the parapets, not the pits).
 */
export const YAHUAR_CARMENCA = yahuarPoint({ x: 139, z: 142 } as const);
/** Along the pirca line (south-west to north-east), one segment's spacing. */
const CARMENCA_STEP = { dx: 8, dz: -8 };
/** The pirca's long axis runs along the line: x' = x cos + z sin with the line heading (1, -1). */
const CARMENCA_YAW = Math.PI / 4;

/** The Killke town round the old Inticancha (Killke kit: the shrine, houses and storehouses). */
export const YAHUAR_KILLKE_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'shrine', ...YAHUAR_INTICANCHA, rotY: FACE_WEST, scale: ONE, until: 'rebuild_works' },
  { asset: 'house', ...at(YAHUAR_INTICANCHA, -6, -24), rotY: Math.PI, scale: ONE },
  { asset: 'house_earth', ...at(YAHUAR_INTICANCHA, 6, -25), rotY: Math.PI, scale: ONE },
  { asset: 'house', ...at(YAHUAR_INTICANCHA, 16, -14), rotY: FACE_WEST, scale: ONE },
  { asset: 'house_earth', ...at(YAHUAR_INTICANCHA, 18, 14), rotY: FACE_WEST, scale: ONE },
  { asset: 'qollqa', ...at(YAHUAR_INTICANCHA, 20, -2), rotY: 0, scale: ONE },
  { asset: 'qollqa', ...at(YAHUAR_INTICANCHA, 20, 4), rotY: 0, scale: ONE },
  { asset: 'ramada', ...at(YAHUAR_STONE_YARD, 10, 6), rotY: 0, scale: ONE },
];

/** The House of the Sun going up on the old shrine's ground, then finished; the yard while it rises. */
export const YAHUAR_CUSCO_LAYOUT: readonly ArchPlacement[] = [
  {
    asset: 'coricancha_works',
    phaseAssets: { coricancha: 'coricancha' },
    ...YAHUAR_INTICANCHA,
    rotY: FACE_WEST,
    scale: ONE,
    since: 'rebuild_works',
  },
  { asset: 'stone_yard', ...YAHUAR_STONE_YARD, rotY: Math.PI, scale: ONE, since: 'rebuild_works', until: 'coricancha' },
];

/**
 * The Carmenca works in the highland kit (drawn with the Chanca pucará): a heap of fieldstone marks the spot
 * while the stone comes in, then three low pircas stand until the years after the war clear them.
 */
const PIRCA: [number, number, number] = [0.8, 0.5, 0.8];
export const YAHUAR_CARMENCA_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'stone_yard', ...at(YAHUAR_CARMENCA, 3, 4), rotY: CARMENCA_YAW, scale: ONE, until: 'defences' },
  ...[-1, 0, 1].map((k): ArchPlacement => ({
    asset: 'pukara_wall',
    ...at(YAHUAR_CARMENCA, k * CARMENCA_STEP.dx * 1.4, k * CARMENCA_STEP.dz * 1.4),
    rotY: CARMENCA_YAW,
    scale: PIRCA,
    since: 'defences',
    until: 'rebuild_works',
  })),
];

/** The House of the Sun blocks as one compound; the works block on the same plan. */
const CORICANCHA_FOOTPRINT: ArchFootprint = { minX: -14, maxX: 14, minZ: -14.9, maxZ: 11 };
export const YAHUAR_CUSCO_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  coricancha_works: CORICANCHA_FOOTPRINT,
  coricancha: CORICANCHA_FOOTPRINT,
  stone_yard: { minX: -4.2, maxX: 4.2, minZ: -2.7, maxZ: 3.2 },
};

/** The town and the House of the Sun block in the phases they stand; the pircas block with the pucará. */
export function yahuarCuscoBlockers() {
  return [
    ...layoutBlockers(YAHUAR_KILLKE_LAYOUT, KILLKE_KIT_FOOTPRINTS),
    ...layoutBlockers(YAHUAR_CUSCO_LAYOUT, YAHUAR_CUSCO_FOOTPRINTS),
  ];
}

/**
 * The presentation-only crews (rigs, never units): Killke townspeople between the plaza and the old shrine,
 * labourers raising the pircas, the masons hauling dressed blocks from the yard to the rising walls, and the
 * people of the new Cusco walking to the finished House of the Sun.
 */
export const YAHUAR_CREWS = {
  townspeople: {
    route: [yahuarPoint({ x: 170, z: 150 }), yahuarPoint({ x: 186, z: 146 }), at(YAHUAR_INTICANCHA_GATE, -1, 0)],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { killke: 5, defences: 5, coricancha: 6 } as Record<string, number>,
  },
  masons: {
    route: [at(YAHUAR_STONE_YARD, -5, -1), yahuarPoint({ x: 192, z: 166 }), at(YAHUAR_INTICANCHA_GATE, 0, 5)],
    stations: [
      yahuarPoint({ x: 194.5, z: 140, yaw: HALF_PI }),
      yahuarPoint({ x: 196, z: 160.5, yaw: Math.PI }),
      yahuarPoint({ x: 214, z: 160.5, yaw: Math.PI }),
    ],
    phases: { rebuild_works: 8 } as Record<string, number>,
  },
} as const;
