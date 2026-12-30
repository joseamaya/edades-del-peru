import { CHANCA_GROUND_SIZE, CHANCA_HEIGHTMAP_SIZE } from './chancaHeightmap';
import { CHANCA_SITE_GROUND, CHANCA_SITE_HEIGHTMAP, YAHUAR_MAP_SIZE } from './chancaSite';
import { KANCHA_PAD, YAHUAR_COURT, YAHUAR_INTICANCHA, YAHUAR_KANCHAS } from './yahuarCusco';

/**
 * Yahuar Pampa's Cusco relief, sculpted over the shared Chanca field (`CHANCA_SITE_HEIGHTMAP`), which was
 * authored as one high pampa. Vilcabamba keeps that field; only `chanca_site` samples this one.
 *
 * Cusco is not flat. The city lies on the slope of the Huatanay valley: Sacsayhuamán's hill rises over it to the
 * north, Carmenca (Santa Ana) climbs to the north-west, where the road from Chinchaysuyo and Vilcaconga comes
 * down and where the Chancas entered (Cieza, Señorío, ch. XLV), and the Inticancha sits below the plaza towards
 * the valley floor (Bauer, Ancient Cuzco, 2004). The game keeps the true order of heights at a scale an RTS
 * can play: a few metres for what are tens of metres in Cusco.
 *
 * - the plaza (the opening base) stays one level platform, and the pampa west of it, where the columns fight,
 *   stays open ground;
 * - Sacsayhuamán: a hill north of the city, its southern flank cut in andenes;
 * - the upper town (Hanan Cusco) climbs from the plaza towards it, the lower (Hurin) stays on the pampa's edge;
 * - Carmenca: a spur north-west of the plaza, between the Chanca camp and the city;
 * - every kancha stands on its own levelled platform (`KANCHA_PAD`), as the compounds did on the slope.
 *
 * Heights are game metres over the field; distances are world metres on the 320 m map.
 */

const N = CHANCA_HEIGHTMAP_SIZE;
const CELL = YAHUAR_MAP_SIZE / (N - 1);

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 inside [a1, b0], easing to 0 at a0 and b1. */
const band = (x: number, a0: number, a1: number, b0: number, b1: number) =>
  smoothstep(a0, a1, x) * (1 - smoothstep(b0, b1, x));
/** A smooth hill of height 1 at the centre falling to 0 at the elliptical radius. */
const hill = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  smoothstep(1, 0, Math.hypot((x - cx) / rx, (z - cz) / rz));

/** A level rectangle: 1 inside, easing to 0 over `margin` metres. */
interface Pad {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly margin: number;
  /** Height of the platform; omitted keeps the field's height (the pad only shields it from the hills). */
  readonly height?: number;
}
const padWeight = (p: Pad, x: number, z: number) =>
  band(x, p.minX - p.margin, p.minX, p.maxX, p.maxX + p.margin) *
  band(z, p.minZ - p.margin, p.minZ, p.maxZ, p.maxZ + p.margin);

/** Sacsayhuamán's summit, north of the city. */
export const YAHUAR_SACSAYHUAMAN = { x: 226, z: 96 } as const;
/** Carmenca's spur, north-west of the plaza. */
export const YAHUAR_CARMENCA_HILL = { x: 160, z: 140 } as const;

/** The relief added over the field, before the platforms level it. */
function relief(x: number, z: number): number {
  let r = 0;
  // Sacsayhuamán: the hill over the city, and the upper town climbing from the plaza towards it.
  r += 13 * hill(x, z, YAHUAR_SACSAYHUAMAN.x, YAHUAR_SACSAYHUAMAN.z, 78, 66);
  r += 7 * smoothstep(180, 128, z) * band(x, 178, 196, 282, 300);
  // The field's hollow north of the plaza is filled: the upper town climbs from the plaza, it does not dip.
  r += 3 * band(x, 180, 192, 240, 252) * band(z, 136, 146, 172, 182);
  // Carmenca: the spur the Chanca columns come down from.
  r += 8 * hill(x, z, YAHUAR_CARMENCA_HILL.x, YAHUAR_CARMENCA_HILL.z, 52, 46);
  return r;
}

/**
 * Andenes: the hill's flanks stepped into 2 m terraces. The riser takes the last 40% of each step's run, so on
 * a ~0.3 grade flank it climbs at ~0.75, under the walkable limit (`MAX_WALKABLE_SLOPE`).
 */
const ANDEN_STEP = 2;
function andenes(h: number): number {
  const level = h / ANDEN_STEP;
  const floor = Math.floor(level);
  return (floor + smoothstep(0.6, 1, level - floor)) * ANDEN_STEP;
}
/** Where the flanks are cut in andenes: Sacsayhuamán's southern flank and Carmenca's eastern one. */
function andenWeight(x: number, z: number): number {
  const sacsay = band(x, 186, 200, 276, 292) * band(z, 104, 116, 150, 164);
  const carmenca = band(x, 150, 160, 184, 192) * band(z, 118, 128, 156, 166);
  return Math.max(sacsay, carmenca);
}

/**
 * The west of the pampa. The Chanca field raises it on two rectangular terraces, with a dip below the valley floor
 * in the corner between them, which reads as a square pit. Here the high ground comes down to the valley on one long bank with a
 * wandering edge. The levels at both ends stay the field's.
 */
const WEST_FLOOR = 3.1;
export function yahuarWestWeight(x: number, z: number): number {
  return band(x, 50, 60, 104, 118) * band(z, 146, 158, 192, 208);
}
/** Where the field is read for (x, z), so its straight borders wander. */
function wander(x: number, z: number): { x: number; z: number } {
  return {
    x: x + 7 + 6 * Math.sin(z * 0.1 + 0.7) + 2.5 * Math.sin(z * 0.23 + x * 0.07),
    z: z + 6 * Math.sin(x * 0.085 + 2) + 2.5 * Math.sin(x * 0.21 + z * 0.05),
  };
}
/** The bell-weighted mean of `read` round (x, z), about 8 m wide. */
function eased(read: (x: number, z: number) => number, x: number, z: number): number {
  let sum = 0;
  let total = 0;
  for (let dz = -16; dz <= 16; dz += 4) {
    for (let dx = -16; dx <= 16; dx += 4) {
      const w = Math.exp(-(dx * dx + dz * dz) / 128);
      sum += w * read(x + dx, z + dz);
      total += w;
    }
  }
  return sum / total;
}
/** The Chanca field with its western terraces eased into a bank. */
function settled(field: (x: number, z: number) => number) {
  return (x: number, z: number): number => {
    const h = field(x, z);
    const w = yahuarWestWeight(x, z);
    if (w <= 0) return h;
    const p = wander(x, z);
    const bank = eased((ax, az) => Math.max(WEST_FLOOR, field(ax, az)), p.x, p.z);
    const swell = 0.12 * Math.sin(x * 0.19 + z * 0.11) * Math.sin(z * 0.16 - x * 0.06 + 1);
    return h + (bank + swell - h) * w;
  };
}

/** Areas the relief leaves as they are: the Chanca camp, the plaza and the Inticancha. */
const SHIELDS: readonly Pad[] = [
  // The pucará, its hamlet and the approach from the camp.
  { minX: 30, maxX: 140, minZ: 50, maxZ: 130, margin: 16 },
  // The plaza (the opening base) and the pampa south and west of it, where the columns fight.
  { minX: 186, maxX: 236, minZ: 180, maxZ: 232, margin: 8 },
  { minX: 100, maxX: 186, minZ: 186, maxZ: 236, margin: 10 },
];
/** The Inticancha's terrace below the plaza. */
const INTICANCHA_PAD: Pad = {
  minX: YAHUAR_INTICANCHA.x - 14,
  maxX: YAHUAR_INTICANCHA.x + 24,
  minZ: YAHUAR_INTICANCHA.z - 18,
  maxZ: YAHUAR_INTICANCHA.z + 18,
  margin: 4,
};
/** The court of the House of the Sun: a level step cut in the bank between the plaza (5 m) and its terrace (3 m). */
const COURT_PAD: Pad = {
  minX: YAHUAR_COURT.x - YAHUAR_COURT.w / 2 - 0.6,
  maxX: YAHUAR_COURT.x + YAHUAR_COURT.w / 2 + 0.6,
  minZ: YAHUAR_COURT.z - YAHUAR_COURT.d / 2 - 0.6,
  maxZ: YAHUAR_COURT.z + YAHUAR_COURT.d / 2 + 0.6,
  margin: 4,
  height: 4.75,
};

/**
 * The dip between Carmenca's spur and the upper town. The andenes of both hills met there in a notch shaped like an
 * arrowhead: the ground is one gentle vale instead, open to the plaza.
 */
export function yahuarValeWeight(x: number, z: number): number {
  return band(x, 166, 176, 186, 196) * band(z, 134, 144, 172, 182);
}

function sculpted(field: (x: number, z: number) => number, x: number, z: number): number {
  const shield = Math.max(...SHIELDS.map((p) => padWeight(p, x, z)), padWeight(INTICANCHA_PAD, x, z));
  let h = field(x, z) + relief(x, z) * (1 - shield);
  const vale = yahuarValeWeight(x, z);
  const steps = andenWeight(x, z) * (1 - shield) * (1 - vale);
  if (steps > 0) h += (andenes(h) - h) * steps;
  if (vale > 0) h += (eased((ax, az) => field(ax, az) + relief(ax, az), x, z) - h) * vale * (1 - shield);
  return h;
}

/** Each kancha's platform, levelled at the sculpted ground under its centre. */
function kanchaPads(field: (x: number, z: number) => number): Pad[] {
  return YAHUAR_KANCHAS.map((k) => {
    const quarter = Math.abs(Math.sin(k.rotY)) > 0.5;
    const hw = (quarter ? KANCHA_PAD.d : KANCHA_PAD.w) / 2;
    const hd = (quarter ? KANCHA_PAD.w : KANCHA_PAD.d) / 2;
    return {
      minX: k.centre.x - hw,
      maxX: k.centre.x + hw,
      minZ: k.centre.z - hd,
      maxZ: k.centre.z + hd,
      margin: 8,
      height: Math.round(sculpted(field, k.centre.x, k.centre.z) * 4) / 4,
    };
  });
}

function bilinear(grid: Float32Array, n: number, worldSize: number) {
  return (x: number, z: number) => {
    const fx = Math.min(n - 1, Math.max(0, (x / worldSize) * (n - 1)));
    const fz = Math.min(n - 1, Math.max(0, (z / worldSize) * (n - 1)));
    const x0 = Math.min(n - 2, Math.floor(fx));
    const z0 = Math.min(n - 2, Math.floor(fz));
    const tx = fx - x0;
    const tz = fz - z0;
    const at = (ix: number, iz: number) => grid[iz * n + ix]!;
    const a = at(x0, z0) + (at(x0 + 1, z0) - at(x0, z0)) * tx;
    const b = at(x0, z0 + 1) + (at(x0 + 1, z0 + 1) - at(x0, z0 + 1)) * tx;
    return a + (b - a) * tz;
  };
}

function buildHeightmap(): Float32Array {
  const field = settled(bilinear(CHANCA_SITE_HEIGHTMAP, N, YAHUAR_MAP_SIZE));
  const pads = kanchaPads(field);
  const out = new Float32Array(N * N);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x = ix * CELL;
      const z = iz * CELL;
      let h = sculpted(field, x, z);
      // The nearest platform wins, so a neighbour's margin never tilts another's level floor.
      let best: Pad | null = null;
      let weight = 0;
      for (const pad of pads) {
        const w = padWeight(pad, x, z);
        if (w > weight) {
          weight = w;
          best = pad;
        }
      }
      if (best) h += (best.height! - h) * weight;
      h += (COURT_PAD.height! - h) * padWeight(COURT_PAD, x, z);
      out[iz * N + ix] = h;
    }
  }
  return out;
}

/**
 * The Yahuar Pampa base heightfield: the Chanca field with Cusco's relief. `scripts/build_yahuar_heightmap.py`
 * reads it (through `scripts/dump_yahuar_base.ts`) and adds eroded relief, rocks and regional paint on the open
 * hills; the mission samples that result (`yahuarHeightmap.ts`). Regenerate it after changing this file.
 */
export const YAHUAR_SITE_HEIGHTMAP = buildHeightmap();

/**
 * How much the authored shape must be kept at (x, z), 0..1: the shields (the pucará, the plaza and the
 * battle pampa), the Inticancha's terrace, every kancha platform with its margin and the andenes. The
 * generator adds relief only where this is 0.
 */
export function yahuarProtection(x: number, z: number): number {
  const pads = protectionPads();
  return Math.max(
    ...SHIELDS.map((p) => padWeight(p, x, z)),
    padWeight(INTICANCHA_PAD, x, z),
    padWeight(COURT_PAD, x, z),
    ...pads.map((p) => padWeight(p, x, z)),
    andenWeight(x, z),
  );
}
let cachedPads: Pad[] | null = null;
function protectionPads(): Pad[] {
  cachedPads ??= kanchaPads(bilinear(CHANCA_SITE_HEIGHTMAP, N, YAHUAR_MAP_SIZE));
  return cachedPads;
}

/**
 * The painted ground over the new relief: the hills and the andenes take grass, their steepest flanks rock,
 * and the kancha platforms packed earth. Elsewhere the field's paint stays.
 */
function buildGround(): Uint8Array {
  const out = CHANCA_SITE_GROUND.slice();
  const height = bilinear(YAHUAR_SITE_HEIGHTMAP, N, YAHUAR_MAP_SIZE);
  const field = settled(bilinear(CHANCA_SITE_HEIGHTMAP, N, YAHUAR_MAP_SIZE));
  const pads = kanchaPads(field);
  const g = CHANCA_GROUND_SIZE;
  const texel = YAHUAR_MAP_SIZE / g;
  const cellOf = (v: number) => Math.min(g - 1, Math.max(0, Math.floor(v / texel)));
  const paintAt = (x: number, z: number, k: number) => CHANCA_SITE_GROUND[(cellOf(z) * g + cellOf(x)) * 4 + k]!;
  for (let iz = 0; iz < g; iz++) {
    for (let ix = 0; ix < g; ix++) {
      const x = (ix + 0.5) * texel;
      const z = (iz + 0.5) * texel;
      const west = yahuarWestWeight(x, z);
      if (west > 0) {
        // The terraces' paint has the same straight borders: it takes the bank's.
        const p = wander(x, z);
        const i = (iz * g + ix) * 4;
        for (let k = 0; k < 4; k++) {
          const own = CHANCA_SITE_GROUND[i + k]!;
          out[i + k] = Math.round(own + (eased((ax, az) => paintAt(ax, az, k), p.x, p.z) - own) * west);
        }
      }
      const raised = Math.abs(height(x, z) - field(x, z));
      const change = clamp01(raised / 1.5);
      const platform = Math.max(0, ...pads.map((p) => padWeight({ ...p, margin: 1.5 }, x, z)));
      if (change <= 0 && platform <= 0) continue;
      const d = 2;
      const grade = Math.hypot(height(x + d, z) - height(x - d, z), height(x, z + d) - height(x, z - d)) / (2 * d);
      const andes = andenWeight(x, z) * (1 - yahuarValeWeight(x, z));
      // Only the steep natural hillsides show rock; the andenes' risers are bare earth between grassed treads.
      const rock = smoothstep(0.6, 0.95, grade) * (1 - andes);
      const riser = smoothstep(0.3, 0.55, grade) * andes;
      // grass, dirt, sand, rock
      const target = [(1 - rock) * (1 - riser) * 0.85, (1 - rock) * (0.12 + riser * 0.8), 0.03, rock * 0.9 + 0.02];
      const dirtPad = [0.12, 0.82, 0.04, 0.02];
      const i = (iz * g + ix) * 4;
      let total = 0;
      const mixed: number[] = [];
      for (let k = 0; k < 4; k++) {
        const hillValue = out[i + k]! / 255 + (target[k]! - out[i + k]! / 255) * change;
        const value = hillValue + (dirtPad[k]! - hillValue) * platform;
        mixed.push(value);
        total += value;
      }
      for (let k = 0; k < 4; k++) out[i + k] = Math.round((mixed[k]! / total) * 255);
    }
  }
  return out;
}

/** The painted ground weights over Yahuar Pampa's relief. */
export const YAHUAR_SITE_GROUND = buildGround();
