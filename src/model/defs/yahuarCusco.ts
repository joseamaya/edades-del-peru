import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { yahuarPoint } from './chancaSite';
import { CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import type { SitePhasePlan } from './sitePhases';
import { KILLKE_KIT_FOOTPRINTS } from './tambotocoCity';

/**
 * Yahuar Pampa's Cusco (`m5_yahuar_pampa`): the Killke town Cusi Yupanqui defends, the pircas raised at the
 * Carmenca approach before the Chanca assault, and the House of the Sun that Pachacútec rebuilds after the
 * victory (Sarmiento, chs. XXX–XXXI). The Chanca camp stays on the heights north-west (`wariChancaCity.ts`).
 *
 * The phases follow the mission's acts:
 * - `killke`: the town and its old Inticancha, the small House of the Sun Tambotoco ends on.
 * - `defences`: the player's pircas stand across the Carmenca approach and the stone heap is used up (Act I).
 * - `desmonte`: the old house and its enclosure are taken down; the plan and the rubble remain.
 * - `acopio`: the masons' yard stands while the stone is dressed and stacked.
 * - `muros`: the new enclosure goes up on the old plan.
 * - `recintos`: the halls rise inside the enclosure.
 * - `coricancha`: the House of the Sun stands finished.
 *
 * Positions are authored in world metres on the shared 256 m field, mirrored like the rest of it (`chancaPoint`),
 * and stretched onto the 320 m map (`yahuarPoint`); the offsets round each anchor keep their size. The base
 * pampa is a 5 m plateau; the House of the Sun sits on the 3 m terrace east of it, its gateway facing the
 * plaza.
 */
export const YAHUAR_PHASE_PLAN: SitePhasePlan = {
  phases: ['killke', 'defences', 'desmonte', 'acopio', 'muros', 'recintos', 'coricancha'],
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
/** The court before that gateway: the level floor between the plaza and the terrace, in world metres. */
export const YAHUAR_COURT = { ...at(YAHUAR_INTICANCHA_GATE, -8, 0), w: 38 * 0.35, d: 30 * 0.5 } as const;
/** The masons' yard south-east of the works, beside the kancha south of the Inticancha. */
export const YAHUAR_STONE_YARD = yahuarPoint({ x: 217, z: 170 } as const);
/**
 * The Carmenca approach: where the first column comes onto the plateau from the north-west. The player raises
 * the pircas across it, leaving gaps to sally through (Cieza, Señorío ch. XLV, describes hidden pits with stones
 * in the approaches; the game has the parapets, not the pits).
 */
export const YAHUAR_CARMENCA = yahuarPoint({ x: 139, z: 142 } as const);
/** The stone heap faces along the approach line (south-west to north-east). */
const CARMENCA_YAW = Math.PI / 4;
/** Unit vector along the Carmenca line: the approach comes from the north-west, the pircas cross it. */
const CARMENCA_LINE = { x: 0.581, z: -0.814 } as const;
/**
 * The pirca points across the Carmenca approach, in world metres: six posts on the line, a gap in the middle
 * for the gate the Cusco forces sally through. The player covers each with a wall segment (`network`).
 */
export const YAHUAR_PIRCA_NODES = [-15, -9, -3, 3, 9, 15].map((t) => ({
  x: YAHUAR_CARMENCA.x + CARMENCA_LINE.x * t,
  z: YAHUAR_CARMENCA.z + CARMENCA_LINE.z * t,
}));
/**
 * Where the Chancas set down the image of Uscovilca, on the open pampa west of the plaza, in world metres. The
 * chronicle has it borne on men's shoulders behind the assault; the game stands it still so it can be reached.
 */
export const YAHUAR_IMAGE = { x: 142, z: 192 } as const;
/** Half-width of a pirca post: one 2.3 m segment covers it, two neighbouring posts stay a wall apart. */
export const YAHUAR_PIRCA_NODE_RADIUS = 2.6;

/**
 * One kancha of the Killke town: a walled compound of fieldstone runs (`kancha_wall`, 6 m each) round a narrow
 * court, its gateway a gap in the short side on local -X. Two dwellings stand against the back wall (local -Z)
 * and a dwelling and a qollqa against the front, all opening on the court. `rotY` turns the whole compound
 * (multiples of a quarter turn keep the blockers tight); `flip` swaps the front pair so neighbours differ.
 * The outline is 18 x 16 m; the court is ~3.7 m between the rows.
 */
const KANCHA_W = 18;
const KANCHA_D = 16;
const KANCHA_GATE = 2.4;
const WALL_RUN = 6;
/** The levelled platform under a kancha (`yahuarRelief.ts`): its outline and a metre round it. */
export const KANCHA_PAD = { w: KANCHA_W + 2, d: KANCHA_D + 2 } as const;
interface KanchaOptions {
  readonly flip?: boolean;
  /** An enclosure with nothing built inside (the Inticancha round its House of the Sun). */
  readonly empty?: boolean;
  readonly w?: number;
  readonly d?: number;
  readonly until?: string;
}
export function kanchaLayout(
  centre: { x: number; z: number },
  rotY: number,
  options: KanchaOptions = {},
): ArchPlacement[] {
  const w = options.w ?? KANCHA_W;
  const d = options.d ?? KANCHA_D;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const place = (asset: string, lx: number, lz: number, yaw: number, scale: [number, number, number] = ONE) => ({
    asset,
    x: centre.x + lx * cos + lz * sin,
    z: centre.z - lx * sin + lz * cos,
    rotY: rotY + yaw,
    scale,
    ...(options.until ? { until: options.until } : {}),
  });
  const out: ArchPlacement[] = [];
  // The long sides: whole runs, centred.
  const longRuns = Math.round(w / WALL_RUN);
  const longScale = w / longRuns / WALL_RUN;
  for (const side of [-1, 1]) {
    for (let k = 0; k < longRuns; k++) {
      const lx = -w / 2 + (k + 0.5) * (w / longRuns);
      out.push(place('kancha_wall', lx, (side * d) / 2, 0, [longScale, 1, 1]));
    }
  }
  // The short sides: the back closed, the front split by the gateway.
  const backRuns = Math.max(1, Math.round(d / WALL_RUN));
  for (let k = 0; k < backRuns; k++) {
    const lz = -d / 2 + (k + 0.5) * (d / backRuns);
    out.push(place('kancha_wall', w / 2, lz, HALF_PI, [d / backRuns / WALL_RUN, 1, 1]));
  }
  const jamb = (d - KANCHA_GATE) / 2;
  for (const side of [-1, 1]) {
    out.push(place('kancha_wall', -w / 2, side * (KANCHA_GATE / 2 + jamb / 2), HALF_PI, [jamb / WALL_RUN, 1, 1]));
  }
  if (options.empty) return out;
  const row = d / 2 - 3.35;
  out.push(place('house', -4, -row, 0), place('house_earth', 4, -row, 0));
  const [houseX, qollqaX] = options.flip ? [-4, 4.5] : [4, -4.5];
  out.push(place(options.flip ? 'house_earth' : 'house', houseX, row, Math.PI));
  out.push(place('qollqa', qollqaX, row - 0.1, Math.PI));
  return out;
}

/**
 * The Killke town: the Cusco Cusi Yupanqui defends was already the capital of the Incas, a town of kanchas
 * round the plaza (Huacaypata) between the Saphy and Tullumayu, with the Inticancha below it to the east
 * (Sarmiento, chs. XXX–XXXI, and Betanzos, Suma y narración, on the city Pachacútec found and rebuilt; Bauer,
 * Ancient Cuzco, 2004, on the Killke-period settlement under the Inca one). The stone city of fine masonry
 * comes after the war, with Pachacútec's rebuilding, so
 * these are fieldstone-and-mud compounds with thatched dwellings. The player's base stands on the pampa where
 * the plaza opens; the compounds ring it — two in the upper town to the north, two by the Inticancha on the
 * terrace, one south of it, two on the southern edge, two on Carmenca's spur — and the storehouses climb the
 * slope to the east. The relief under them (Sacsayhuamán, Carmenca, the platforms) is `yahuarRelief.ts`.
 * The plaza between the base and the Inticancha's gateway stays open ground.
 */
const GATE_SOUTH = HALF_PI;
const GATE_NORTH = -HALF_PI;
const GATE_EAST = Math.PI;
export const YAHUAR_KANCHAS: readonly { centre: { x: number; z: number }; rotY: number; flip?: boolean }[] = [
  // Carmenca, on the spur north-west of the plaza, gateways east towards the city; the Chanca columns come
  // down past them (Cieza, Señorío, ch. XLV).
  { centre: yahuarPoint({ x: 128, z: 120 }), rotY: GATE_EAST },
  { centre: yahuarPoint({ x: 148, z: 100 }), rotY: GATE_EAST, flip: true },
  // The upper town (Hanan Cusco), on the slope up to Sacsayhuamán, gateways down onto the plaza.
  { centre: yahuarPoint({ x: 180.8, z: 128 }), rotY: GATE_SOUTH },
  { centre: yahuarPoint({ x: 164.8, z: 128 }), rotY: GATE_SOUTH, flip: true },
  // North of the Inticancha on the terrace, gateways onto the lane along its wall.
  { centre: yahuarPoint({ x: 199.2, z: 124 }), rotY: GATE_SOUTH, flip: true },
  { centre: yahuarPoint({ x: 213.6, z: 124 }), rotY: GATE_SOUTH },
  // South of it, facing the same lane from the other side.
  { centre: yahuarPoint({ x: 199.2, z: 172 }), rotY: GATE_NORTH },
  // The southern edge of the pampa, gateways north onto it.
  { centre: yahuarPoint({ x: 180.8, z: 196.8 }), rotY: GATE_NORTH, flip: true },
  { centre: yahuarPoint({ x: 164.8, z: 196.8 }), rotY: GATE_NORTH },
];
/** The middle of a kancha's gateway (the gap in its local -X side). */
export function kanchaGate(centre: { x: number; z: number }, rotY: number, w = KANCHA_W) {
  return { x: centre.x - (w / 2) * Math.cos(rotY), z: centre.z + (w / 2) * Math.sin(rotY) };
}
const KANCHAS: readonly ArchPlacement[] = YAHUAR_KANCHAS.flatMap((k) =>
  kanchaLayout(k.centre, k.rotY, { flip: k.flip }),
);

/** The old Inticancha (the first House of the Sun, walled round), the town's kanchas and the storehouses up the slope. */
export const YAHUAR_KILLKE_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'sun_house', ...YAHUAR_INTICANCHA, rotY: FACE_WEST, scale: ONE, until: 'desmonte' },
  // The enclosure of the Sun round it, its gateway west on the plaza; it goes with the old house.
  ...kanchaLayout(YAHUAR_INTICANCHA, 0, { empty: true, w: 20, d: 18, until: 'desmonte' }),
  ...KANCHAS,
  ...[0, 1, 2, 3].map((k): ArchPlacement => ({
    asset: 'qollqa',
    ...yahuarPoint({ x: 235.2, z: 159 + k * 5 }),
    rotY: -HALF_PI,
    scale: ONE,
  })),
];

/**
 * The House of the Sun through the rebuild: the plan and the rubble once the old house is down, the masons'
 * yard while the stone is dressed, the enclosure, the halls, and the finished temple. Each piece stands in its
 * own phase window, so the old building is gone before the new one appears.
 */
export const YAHUAR_CUSCO_LAYOUT: readonly ArchPlacement[] = [
  // The replanning of the old ground: stakes, cord lines and the rubble of the old house.
  { asset: 'coricancha_plan', ...YAHUAR_INTICANCHA, rotY: FACE_WEST, scale: ONE, since: 'desmonte', until: 'muros' },
  // The yard beside the works while the blocks are dressed and stacked.
  { asset: 'stone_yard', ...YAHUAR_STONE_YARD, rotY: Math.PI, scale: ONE, since: 'acopio', until: 'recintos' },
  // The enclosure at different courses, the gateway open.
  { asset: 'coricancha_works', ...YAHUAR_INTICANCHA, rotY: FACE_WEST, scale: ONE, since: 'muros', until: 'recintos' },
  // The halls rising inside the finished enclosure.
  {
    asset: 'coricancha_halls',
    ...YAHUAR_INTICANCHA,
    rotY: FACE_WEST,
    scale: ONE,
    since: 'recintos',
    until: 'coricancha',
  },
  { asset: 'coricancha', ...YAHUAR_INTICANCHA, rotY: FACE_WEST, scale: ONE, since: 'coricancha' },
  // The court before the gateway, laid when the new House of the Sun is in use.
  {
    asset: 'plaza',
    x: YAHUAR_COURT.x,
    z: YAHUAR_COURT.z,
    rotY: 0,
    scale: [YAHUAR_COURT.w / 38, 1, YAHUAR_COURT.d / 30],
    // The floor is 0.14 m thick: sunk into its levelled ground, so people walk on it and not in it.
    lift: -0.11,
    since: 'recintos',
  },
];

/**
 * The Carmenca works in the highland kit (drawn with the Chanca camp): a heap of fieldstone marks the spot until
 * the pircas stand. The pircas themselves are the player's: the workers raise them segment by segment (Act I).
 */
export const YAHUAR_CARMENCA_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'stone_yard', ...at(YAHUAR_CARMENCA, 14.25, -5.5), rotY: CARMENCA_YAW, scale: ONE, until: 'defences' },
];

/** The House of the Sun blocks as one compound; the works block on the same plan. */
const CORICANCHA_FOOTPRINT: ArchFootprint = { minX: -14, maxX: 14, minZ: -14.9, maxZ: 11 };
export const YAHUAR_CUSCO_FOOTPRINTS: Partial<Record<string, ArchFootprint>> = {
  ...CUSCO_KIT_FOOTPRINTS,
  coricancha_plan: CORICANCHA_FOOTPRINT,
  coricancha_works: CORICANCHA_FOOTPRINT,
  coricancha_halls: CORICANCHA_FOOTPRINT,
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
 * The presentation-only crews (rigs, never units): Killke townspeople between the plaza and the old House of the Sun,
 * the masons hauling dressed blocks from the yard to the rising walls, and the
 * people of the new Cusco walking to the finished House of the Sun.
 */
export const YAHUAR_CREWS = {
  townspeople: {
    route: [yahuarPoint({ x: 170, z: 150 }), yahuarPoint({ x: 186, z: 146 }), at(YAHUAR_INTICANCHA_GATE, -1, 0)],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: {
      killke: 5,
      defences: 5,
      desmonte: 3,
      acopio: 4,
      muros: 5,
      recintos: 7,
      coricancha: 9,
    } as Record<string, number>,
  },
  masons: {
    // Along the lane between the works and the kancha south of them.
    route: [at(YAHUAR_STONE_YARD, -5, -1), yahuarPoint({ x: 195.2, z: 162.4 }), at(YAHUAR_INTICANCHA_GATE, 0, 5)],
    stations: [
      yahuarPoint({ x: 194.5, z: 140, yaw: HALF_PI }),
      yahuarPoint({ x: 196, z: 160.5, yaw: Math.PI }),
      yahuarPoint({ x: 214, z: 160.5, yaw: Math.PI }),
    ],
    phases: { acopio: 4, muros: 8, recintos: 8 } as Record<string, number>,
  },
} as const;
