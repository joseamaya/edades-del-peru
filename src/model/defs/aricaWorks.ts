import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { aricaPoint } from './aricaSite';
import { INDEPENDENCE_KIT_FOOTPRINTS } from './independenceCity';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import type { SitePhasePlan } from './sitePhases';

/**
 * La Defensa de Arica (`m9_guerra_pacifico`): the port terrace drawn by the Republican kit (`republicCity.ts`)
 * plus the garrison's own works, following the mission's acts:
 * - `fuertes_obras`: on the high ground east of the town, the parapets of the eastern forts are being raised
 *   (Act I).
 * - `fuertes`: the eastern line stands, a parapet between two earthworks facing Azapa (Act I's work turn).
 * - `morro_obras`: on the Morro summit, the last line is being raised the night before the assault (Act III).
 * - `morro`: the Morro's parapet and gun platform stand (Act III's work turn).
 *
 * The Ciudadela and the fuerte Este on the eastern hills, and the Morro's batteries where Bolognesi and More
 * fell, are documented (`docs/historia/campanas/guerra_del_pacifico.md`); the plan of these parapets is
 * inferred. Positions are world metres on the 256 m map; the Cusco kit draws the works going up, the
 * Republican kit the parapets and the gun platform and the Independence kit the earthworks.
 */
export const ARICA_PHASE_PLAN: SitePhasePlan = {
  phases: ['fuertes_obras', 'fuertes', 'morro_obras', 'morro'],
  initial: 'fuertes_obras',
};

const ONE: [number, number, number] = [1, 1, 1];

/** The eastern line (the Ciudadela and the fuerte Este), in front of the hold of Act II. */
export const ARICA_EAST_WORKS = aricaPoint({ x: 111, z: 112 });
/** The Morro summit, in front of the hold of Act IV. */
export const ARICA_MORRO_WORKS = aricaPoint({ x: 50, z: 160 });

interface Line {
  at: { x: number; z: number };
  /** Every line faces east, towards Azapa: a kit piece's front (+Z) turns to +X. */
  yaw: number;
  /** World offset `lateral` metres along the line (north is negative) and `depth` metres towards the enemy. */
  place: (lateral: number, depth: number) => { x: number; z: number };
}

function line(at: { x: number; z: number }): Line {
  return { at, yaw: Math.PI / 2, place: (lateral, depth) => ({ x: at.x + depth, z: at.z - lateral }) };
}

const EAST = line(ARICA_EAST_WORKS);
const MORRO = line(ARICA_MORRO_WORKS);

/** Behind each line, towards the town: the stone is delivered here and the crew works. */
export const ARICA_EAST_REAR = EAST.place(0, -7);
export const ARICA_MORRO_REAR = MORRO.place(0, -7);

const works = (l: Line, laterals: number[], width: number, until: string, since?: string): ArchPlacement[] =>
  laterals.map((lateral) => ({
    asset: 'pirca_works',
    ...l.place(lateral, 0),
    rotY: l.yaw,
    scale: [width, 1, 1] as [number, number, number],
    ...(since ? { since } : {}),
    until,
    // The Morro summit is a dome: seated by its centre, a piece cuts into the crown instead of sinking to the
    // lowest ground under its ends.
    ...(l === MORRO ? { seat: 'centre' as const } : {}),
  }));

/** The parapets going up, drawn with the Cusco kit's works. */
export const ARICA_CUSCO_WORKS_LAYOUT: readonly ArchPlacement[] = [
  ...works(EAST, [-11.5, 0, 11.5], 0.9, 'fuertes'),
  ...works(MORRO, [-3.5, 3.5], 0.6, 'morro', 'morro_obras'),
];

/** The parapets and the Morro's gun platform (Republican kit). */
export const ARICA_REPUBLIC_WORKS_LAYOUT: readonly ArchPlacement[] = [
  { asset: 'parapet', ...EAST.at, rotY: EAST.yaw, scale: ONE, since: 'fuertes' },
  {
    asset: 'parapet',
    ...MORRO.place(-3.5, 0),
    rotY: MORRO.yaw,
    scale: [0.6, 1, 1],
    seat: 'centre',
    since: 'morro',
  },
  { asset: 'battery', ...MORRO.place(7, -2), rotY: MORRO.yaw, scale: ONE, seat: 'centre', since: 'morro' },
];

/** The earthworks either side of the eastern parapet (Independence kit). */
export const ARICA_INDEPENDENCE_WORKS_LAYOUT: readonly ArchPlacement[] = [-14, 14].map((lateral) => ({
  asset: 'earthwork',
  ...EAST.place(lateral, -1),
  rotY: EAST.yaw,
  scale: ONE,
  since: 'fuertes',
}));

const WORKS_FOOTPRINT: ArchFootprint = { minX: -5, maxX: 5, minZ: -0.7, maxZ: 0.7 };

/** The garrison's works block in the phases they stand (the terrace's own come from `republicCity.ts`). */
export function aricaWorksBlockers() {
  return [
    ...layoutBlockers(ARICA_CUSCO_WORKS_LAYOUT, { pirca_works: WORKS_FOOTPRINT }),
    ...layoutBlockers(ARICA_REPUBLIC_WORKS_LAYOUT, REPUBLIC_KIT_FOOTPRINTS),
    ...layoutBlockers(ARICA_INDEPENDENCE_WORKS_LAYOUT, INDEPENDENCE_KIT_FOOTPRINTS),
  ];
}

const behind = (l: Line, lateral: number, back: number) => ({ ...l.place(lateral, -back), yaw: l.yaw });
const strip = ({ x, z }: { x: number; z: number }) => ({ x, z });

/**
 * The presentation-only crews (rigs, never units): the garrison's soldiers raising each line and the watch
 * behind the finished parapets.
 */
export const ARICA_CREWS = {
  diggersEast: {
    route: [strip(ARICA_EAST_REAR), { x: ARICA_EAST_REAR.x - 14, z: ARICA_EAST_REAR.z + 2 }],
    stations: [behind(EAST, 10, 1.8), behind(EAST, 3, 1.8), behind(EAST, -3, 1.8), behind(EAST, -10, 1.8)],
    phases: { fuertes_obras: 8 } as Record<string, number>,
  },
  diggersMorro: {
    route: [strip(ARICA_MORRO_REAR), { x: ARICA_MORRO_REAR.x - 6, z: ARICA_MORRO_REAR.z - 8 }],
    stations: [behind(MORRO, 3.5, 1.8), behind(MORRO, 0, 1.8), behind(MORRO, -3.5, 1.8)],
    phases: { morro_obras: 6 } as Record<string, number>,
  },
  watch: {
    route: [
      strip(behind(EAST, 12, 4)),
      strip(behind(EAST, -12, 4)),
      strip(behind(MORRO, -8, 4)),
      strip(behind(MORRO, 8, 4)),
    ],
    stations: [] as { x: number; z: number; yaw: number }[],
    phases: { fuertes: 3, morro_obras: 3, morro: 6 } as Record<string, number>,
  },
} as const;
