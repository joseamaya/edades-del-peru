import { RNG } from '../../util/rng';
import { distanceToPath } from '../../util/math';
import type { GroundCoverPlacement } from './groundCover';
import type { AuthoredSiteId } from './sites';
import { CUSCO_1780_PLAZA, CUSCO_1814_PLAZA, cuscoStreets } from './cuscoColonialCity';
import { ARICA_PLACES } from './aricaPlaza';
import { BRENA_PLACES } from './brenaValley';
import { INDEPENDENCE_PLACES } from './independenceValley';
import { MIRAFLORES_VILLAGE } from './mirafloresValley';
import { TARAPACA_STREAM, TARAPACA_VILLAGE } from './tarapacaValley';
import { LIMA_1535_PLACES } from './lima1535Valley';
import { VILCABAMBA_1572_PLACES } from './vilcabamba1572Valley';
import { YAHUAR_COURT, YAHUAR_INTICANCHA_GATE } from './yahuarCusco';

/** A polyline on the map (m) and the breadth of ground it takes. */
export interface GroundReach {
  points: readonly (readonly [number, number])[];
  width: number;
  /** 0..1, how plainly it shows (default 0.8). */
  strength?: number;
}

/**
 * The open ground round a site's monuments, under natural light. Only drawing: nothing here blocks or is gathered.
 * No published description of these outdoor grounds was found, so all of it is inferred from what people, wind and
 * drought leave (docs/historia/campanas, each mission's licences).
 */
export interface Esplanade {
  /** Where people walk between two pieces of the city; a track shows once both its ends stand. */
  tracks: readonly GroundReach[];
  /** Roads that run through the map whatever stands on it. */
  roads?: readonly GroundReach[];
  /** Bare ground strewn with small stones. */
  stony: readonly GroundReach[];
  /** Blown sand on the coast, sun-dried grass in the sierra. */
  pale: readonly GroundReach[];
}

/**
 * The coast road of La Guerra del Norte, from the camp to the fields of Chimu: the line the ground is levelled
 * along (`road_x` in scripts/build_chimu_heightmap.py).
 */
export const CHIMU_COAST_ROAD: readonly (readonly [number, number])[] = Array.from({ length: 28 }, (_, i) => {
  const z = 96 + i * 10;
  return [130 + 5 * Math.sin(z * 0.045), z] as const;
});

/** Points given in metres from a town's centre. */
const line = (at: { x: number; z: number }, ...points: readonly (readonly [number, number])[]) =>
  points.map(([dx, dz]) => [at.x + dx, at.z + dz] as const);

export const ESPLANADES: Partial<Record<AuthoredSiteId, Esplanade>> = {
  // The court before the House of the Sun: the level ground between the plaza and its gateway, trodden by those who come.
  chanca_site: {
    tracks: [
      {
        points: [
          [YAHUAR_INTICANCHA_GATE.x, YAHUAR_COURT.z - 4],
          [YAHUAR_COURT.x, YAHUAR_COURT.z],
          [YAHUAR_INTICANCHA_GATE.x, YAHUAR_COURT.z + 4],
        ],
        width: 9,
        strength: 0.8,
      },
    ],
    stony: [],
    pale: [],
  },
  // The square of Vilcabamba, bare earth between the great houses and the quarters.
  vilcabamba_site: {
    tracks: [],
    roads: [
      {
        points: [
          [VILCABAMBA_1572_PLACES.plaza.x - 7, VILCABAMBA_1572_PLACES.plaza.z],
          [VILCABAMBA_1572_PLACES.plaza.x + 7, VILCABAMBA_1572_PLACES.plaza.z],
        ],
        width: 20,
        strength: 1,
      },
    ],
    stony: [],
    pale: [],
  },
  // The bare square of the founding, from Pizarro's lot to the church: worn once its lines are staked out.
  lima_site: {
    tracks: [
      {
        points: [
          [LIMA_1535_PLACES.curaca.x, LIMA_1535_PLACES.puertaCuraca.z + 2],
          [LIMA_1535_PLACES.plaza.x - 10, LIMA_1535_PLACES.plaza.z],
          [LIMA_1535_PLACES.iglesia.x - 14, LIMA_1535_PLACES.iglesia.z],
        ],
        width: 24,
        strength: 0.9,
      },
    ],
    stony: [],
    pale: [],
  },
  // The square of Quinua, bare earth, and the ground at Rancas where the army drills.
  independence_site: {
    tracks: [],
    roads: [
      {
        points: [
          [INDEPENDENCE_PLACES.quinua.x - 6, INDEPENDENCE_PLACES.quinua.z + 1],
          [INDEPENDENCE_PLACES.quinua.x + 7, INDEPENDENCE_PLACES.quinua.z + 1],
        ],
        width: 17,
        strength: 0.9,
      },
      {
        points: [
          [INDEPENDENCE_PLACES.rancas.x - 9, INDEPENDENCE_PLACES.rancas.z],
          [INDEPENDENCE_PLACES.rancas.x + 9, INDEPENDENCE_PLACES.rancas.z],
        ],
        width: 16,
        strength: 0.6,
      },
    ],
    stony: [],
    pale: [],
  },
  // The squares and streets of the republican towns: bare earth, with no paving in any source read.
  tarapaca_site: {
    tracks: [],
    roads: [
      { points: line(TARAPACA_VILLAGE, [-9, -1], [11, -1]), width: 15, strength: 1 },
      { points: line(TARAPACA_VILLAGE, [-17, 5], [20, 5]), width: 6, strength: 0.9 },
    ],
    // The gravel bed the brook moves about in.
    stony: [{ points: TARAPACA_STREAM.map((p) => [p.x, Math.max(1, p.z)] as const), width: 9, strength: 0.7 }],
    pale: [],
  },
  arica_site: {
    tracks: [],
    roads: [
      { points: line(ARICA_PLACES.pueblo, [-30, 8.5], [32, 8.5]), width: 9, strength: 1 },
      { points: line(ARICA_PLACES.pueblo, [11, -20], [11, 22]), width: 7, strength: 0.9 },
      { points: line(ARICA_PLACES.pueblo, [-34, -3], [11, -3]), width: 7, strength: 0.8 },
    ],
    stony: [],
    pale: [],
  },
  miraflores_site: {
    tracks: [],
    roads: [
      { points: line(MIRAFLORES_VILLAGE, [-11, 0], [14, 0]), width: 19, strength: 1 },
      // The lanes between the rows of `citySkirts.ts`.
      { points: line({ x: 82, z: 29 }, [-28, 0], [28, 0]), width: 7, strength: 0.9 },
      { points: line({ x: 208, z: 62 }, [-28, 0], [28, 0]), width: 7, strength: 0.9 },
      { points: line({ x: 104, z: 290 }, [-14, 2], [18, 2]), width: 13, strength: 0.9 },
    ],
    stony: [],
    pale: [],
  },
  // The towns of the Mantaro, their squares and the long street of Huancayo.
  brena_site: {
    tracks: [],
    roads: [
      { points: line(BRENA_PLACES.concepcion, [-6, 0], [6, 0]), width: 20, strength: 1 },
      { points: line(BRENA_PLACES.huancayo, [0, -14], [0, 17]), width: 13, strength: 1 },
      { points: line(BRENA_PLACES.chupaca, [-4, 0], [4, 0]), width: 17, strength: 0.9 },
      { points: line(BRENA_PLACES.tarma, [-3, 0], [4, 0]), width: 17, strength: 0.9 },
      { points: line(BRENA_PLACES.sicaya, [-3, 0], [3, 0]), width: 12, strength: 0.8 },
      { points: line(BRENA_PLACES.comas, [-3, 0], [3, 0]), width: 11, strength: 0.8 },
      { points: line(BRENA_PLACES.huaripampa, [-3, 0], [3, 0]), width: 11, strength: 0.8 },
      { points: line(BRENA_PLACES.chongos, [-3, 0], [3, 0]), width: 11, strength: 0.8 },
      { points: line(BRENA_PLACES.pucara, [-3, 0], [3, 0]), width: 10, strength: 0.7 },
    ],
    stony: [],
    pale: [],
  },
  // The streets of the Cusco.
  colonial_site: { tracks: [], roads: cuscoStreets(CUSCO_1780_PLAZA), stony: [], pale: [] },
  cusco_junta_site: { tracks: [], roads: cuscoStreets(CUSCO_1814_PLAZA), stony: [], pale: [] },
  chimu_site: { tracks: [], roads: [{ points: CHIMU_COAST_ROAD, width: 5.5, strength: 0.65 }], stony: [], pale: [] },
  // The dry terrace: the axis between the two great circular plazas through the fair, and ways to the lesser buildings.
  caral_site: {
    tracks: [
      {
        points: [
          [205, 80],
          [204, 104],
          [206, 130],
          [205, 168],
        ],
        width: 8,
        strength: 0.7,
      },
      {
        points: [
          [196, 176],
          [182, 186],
          [171, 189],
        ],
        width: 4,
        strength: 0.7,
      },
      {
        points: [
          [170, 188],
          [156, 184],
        ],
        width: 3.5,
        strength: 0.7,
      },
      {
        points: [
          [214, 78],
          [230, 76],
          [243, 73],
        ],
        width: 3.5,
        strength: 0.65,
      },
      {
        points: [
          [216, 186],
          [236, 190],
          [252, 191],
        ],
        width: 3.5,
        strength: 0.65,
      },
      {
        points: [
          [197, 78],
          [182, 100],
          [168, 150],
          [168, 174],
        ],
        width: 4,
        strength: 0.55,
      },
    ],
    stony: [
      {
        points: [
          [236, 100],
          [244, 140],
        ],
        width: 30,
      },
      {
        points: [
          [172, 108],
          [182, 136],
        ],
        width: 24,
      },
      {
        points: [
          [228, 152],
          [222, 170],
        ],
        width: 20,
        strength: 0.7,
      },
      {
        points: [
          [170, 52],
          [166, 84],
        ],
        width: 24,
      },
      {
        points: [
          [246, 30],
          [252, 56],
        ],
        width: 22,
      },
    ],
    pale: [
      {
        points: [
          [190, 92],
          [178, 84],
        ],
        width: 18,
      },
      {
        points: [
          [224, 116],
          [222, 142],
        ],
        width: 18,
      },
      {
        points: [
          [186, 152],
          [190, 166],
        ],
        width: 16,
      },
      {
        points: [
          [236, 58],
          [232, 84],
        ],
        width: 16,
      },
    ],
  },
  // The temple terrace is turf: ways between the temple, its two plazas and the houses, and grass dried by the sun.
  chavin_site: {
    tracks: [
      {
        points: [
          [182, 146],
          [190, 150],
          [194, 158],
        ],
        width: 3.5,
        strength: 0.75,
      },
      {
        points: [
          [166, 141],
          [158, 146],
          [166, 158],
          [174, 164],
        ],
        width: 3,
        strength: 0.7,
      },
      {
        points: [
          [182, 136],
          [194, 133],
          [204, 141],
          [208, 153],
        ],
        width: 3,
        strength: 0.65,
      },
      {
        points: [
          [202, 162],
          [206, 174],
          [206, 184],
        ],
        width: 3,
        strength: 0.65,
      },
      {
        points: [
          [162, 114],
          [176, 115],
          [189, 117],
          [199, 122],
        ],
        width: 3,
        strength: 0.65,
      },
      {
        points: [
          [176, 115],
          [178, 124],
          [176, 131],
        ],
        width: 3,
        strength: 0.65,
      },
      {
        points: [
          [147, 115],
          [160, 115],
        ],
        width: 2.8,
        strength: 0.6,
      },
      {
        points: [
          [122, 143],
          [134, 141],
          [147, 141],
        ],
        width: 3,
        strength: 0.6,
      },
    ],
    stony: [],
    pale: [
      {
        points: [
          [218, 130],
          [226, 160],
        ],
        width: 26,
      },
      {
        points: [
          [152, 96],
          [192, 98],
        ],
        width: 20,
      },
      {
        points: [
          [186, 120],
          [188, 128],
        ],
        width: 16,
      },
      {
        points: [
          [182, 196],
          [216, 200],
        ],
        width: 22,
      },
      {
        points: [
          [132, 112],
          [134, 130],
        ],
        width: 18,
      },
    ],
  },
  // The plain between the two huacas: the lanes of the urban sector and the sand the wind leaves on the open ground.
  moche_site: {
    tracks: [
      {
        points: [
          [167, 121],
          [167, 163],
        ],
        width: 3.5,
        strength: 0.8,
      },
      {
        points: [
          [152, 136],
          [184, 136],
          [197, 128],
        ],
        width: 3.5,
        strength: 0.8,
      },
      {
        points: [
          [151, 151],
          [188, 151],
        ],
        width: 3.5,
        strength: 0.8,
      },
      {
        points: [
          [231, 147],
          [232, 180],
        ],
        width: 3.5,
        strength: 0.8,
      },
      {
        points: [
          [217, 162],
          [262, 162],
        ],
        width: 3.5,
        strength: 0.8,
      },
      {
        points: [
          [186, 151],
          [202, 154],
          [217, 161],
        ],
        width: 3.5,
        strength: 0.7,
      },
      {
        points: [
          [208, 129],
          [216, 138],
          [221, 142],
        ],
        width: 3.5,
        strength: 0.7,
      },
      {
        points: [
          [205, 102],
          [205, 81],
        ],
        width: 3.5,
        strength: 0.75,
      },
      {
        points: [
          [184, 96],
          [194, 99],
          [204, 103],
        ],
        width: 4,
        strength: 0.7,
      },
    ],
    stony: [],
    pale: [
      {
        points: [
          [142, 112],
          [146, 164],
        ],
        width: 20,
      },
      {
        points: [
          [188, 164],
          [208, 182],
        ],
        width: 24,
      },
      {
        points: [
          [240, 134],
          [264, 138],
        ],
        width: 14,
      },
      {
        points: [
          [184, 112],
          [188, 128],
        ],
        width: 12,
        strength: 0.7,
      },
      {
        points: [
          [186, 66],
          [230, 70],
        ],
        width: 18,
      },
      {
        points: [
          [204, 140],
          [206, 148],
        ],
        width: 14,
        strength: 0.7,
      },
    ],
  },
  // The capital's plateau: ground worn round the D-shaped temple and between the precincts, stony where nobody walks.
  wari_site: {
    tracks: [
      {
        points: [
          [166, 132],
          [179, 133],
          [193, 132],
        ],
        width: 6,
        strength: 0.8,
      },
      {
        points: [
          [167, 130],
          [165, 118],
          [174, 113],
        ],
        width: 3.5,
        strength: 0.65,
      },
      {
        points: [
          [192, 130],
          [194, 119],
          [186, 113],
        ],
        width: 3.5,
        strength: 0.65,
      },
      {
        points: [
          [194, 134],
          [197, 124],
        ],
        width: 4,
        strength: 0.7,
      },
      {
        points: [
          [150, 107],
          [158, 118],
          [167, 131],
        ],
        width: 3.5,
        strength: 0.7,
      },
      {
        points: [
          [148, 148],
          [158, 144],
          [167, 142],
        ],
        width: 3.5,
        strength: 0.7,
      },
      {
        points: [
          [140, 82.5],
          [220, 82.5],
        ],
        width: 4,
        strength: 0.7,
      },
      {
        points: [
          [168, 59.5],
          [190, 59.5],
        ],
        width: 4,
        strength: 0.7,
      },
      {
        points: [
          [164, 70],
          [164, 92],
          [158, 104],
        ],
        width: 3.5,
        strength: 0.65,
      },
    ],
    stony: [
      {
        points: [
          [128, 114],
          [134, 140],
        ],
        width: 22,
      },
      {
        points: [
          [166, 98],
          [194, 100],
        ],
        width: 14,
      },
      {
        points: [
          [206, 160],
          [228, 176],
        ],
        width: 24,
      },
      {
        points: [
          [154, 170],
          [180, 176],
        ],
        width: 22,
      },
      {
        points: [
          [234, 86],
          [238, 116],
        ],
        width: 22,
      },
    ],
    pale: [],
  },
};

const flat = ({ points }: GroundReach) => points.map(([x, z]) => ({ x, z }));

/** Small stones per square metre at the heart of a stony stretch. */
const STONES_PER_M2 = 0.14;

/** The loose stones of the stony stretches: denser at their heart, none of them big enough to pass for a quarry. */
export function planLooseStones(
  stony: readonly GroundReach[],
  seed: number,
  blocked: (x: number, z: number) => boolean,
): GroundCoverPlacement[] {
  const rng = new RNG((seed * 2654435761 + 0x51f15e) >>> 0);
  const out: GroundCoverPlacement[] = [];
  for (const reach of stony) {
    const path = flat(reach);
    const half = reach.width * 0.6;
    const xs = path.map((p) => p.x);
    const zs = path.map((p) => p.z);
    const [minX, maxX] = [Math.min(...xs) - half, Math.max(...xs) + half];
    const [minZ, maxZ] = [Math.min(...zs) - half, Math.max(...zs) + half];
    const tries = Math.round((maxX - minX) * (maxZ - minZ) * STONES_PER_M2 * (reach.strength ?? 0.8));
    for (let i = 0; i < tries; i++) {
      const x = rng.range(minX, maxX);
      const z = rng.range(minZ, maxZ);
      const big = rng.float() < 0.35;
      const keep = rng.float();
      const rotY = rng.range(0, Math.PI * 2);
      const scale = big ? rng.range(0.7, 1.7) : rng.range(0.9, 2);
      if (keep > 1 - distanceToPath(x, z, path) / half || blocked(x, z)) continue;
      out.push({ species: big ? 'pebble' : 'gravel', x, z, rotY, scale });
    }
  }
  return out;
}
