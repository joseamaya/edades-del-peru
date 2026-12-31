import * as THREE from 'three';
import { CivId } from '../core/types';

/** Crops drawn plant by plant in the natural-light missions. Sources: `docs/historia/paisaje-preinca.md`. */
export type CropId = 'maize' | 'cotton' | 'squash' | 'bean' | 'potato' | 'quinoa' | 'alfalfa';

/** One part of a plant: shared geometry, and the colour the model builder bakes into it. */
export interface CropPart {
  key: string;
  geometry: () => THREE.BufferGeometry;
  color: string;
}

/**
 * What each people sows, ridge by ridge. The share follows the finds: cotton leads in Caral, tubers and quinoa in
 * Chavín (maize is a couple of plants, see `CHAVIN_MAIZE`), maize in the Moche valley. Peoples left out keep the
 * plain field.
 */
export const PREINCA_FIELD: Partial<Record<CivId, readonly CropId[]>> = {
  [CivId.CARAL]: ['cotton', 'squash', 'cotton', 'bean', 'cotton', 'squash'],
  [CivId.CHAVIN]: ['potato', 'quinoa', 'potato', 'quinoa', 'potato'],
  [CivId.MOCHE]: ['maize', 'bean', 'maize', 'cotton', 'maize', 'squash'],
  [CivId.WARI]: ['maize', 'maize'],
  [CivId.INCA_KILLKE]: ['maize', 'bean', 'maize', 'maize', 'bean', 'maize'],
  [CivId.INCA]: ['maize', 'bean', 'maize', 'maize', 'bean', 'maize'],
};

/** Plants of maize at the end of Chavín's last quinoa ridge: it is rare in the excavated remains. */
export const CHAVIN_MAIZE = 2;

/** Plants on a ridge: tall ones close together, spreading ones apart. */
export const CROP_STEP: Record<CropId, number> = {
  maize: 0.3,
  cotton: 0.42,
  squash: 0.52,
  bean: 0.32,
  potato: 0.36,
  quinoa: 0.3,
  alfalfa: 0.3,
};

type V3 = readonly [number, number, number];

/** Collects triangles seen from both sides, all lit from above: a leaf has no dark back at the game camera. */
export class Leaves {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];

  tri(a: V3, b: V3, c: V3): this {
    for (const p of [a, b, c, a, c, b]) {
      this.position.push(...p);
      const l = Math.hypot(p[0], 0.45, p[2]);
      this.normal.push(p[0] / l, 0.45 / l, p[2] / l);
    }
    return this;
  }

  /** A blade that rises from `y` over `at`, bends at `reach / 2` and droops to its tip. */
  blade(
    angle: number,
    y: number,
    reach: number,
    rise: number,
    width: number,
    tip: number,
    [ax, az]: readonly [number, number] = [0, 0],
  ): this {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const [sx, sz] = [-dz * width, dx * width];
    const [mx, mz] = [ax + dx * reach * 0.5, az + dz * reach * 0.5];
    const left: V3 = [mx + sx, y + rise, mz + sz];
    const right: V3 = [mx - sx, y + rise, mz - sz];
    return this.tri([ax, y, az], left, right).tri(left, [ax + dx * reach, y + tip, az + dz * reach], right);
  }

  /** A lozenge around the axis: a boll, a seed head, a fruit. */
  bud(x: number, y: number, z: number, r: number, h: number): this {
    const ring: V3[] = [0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
    for (let i = 0; i < 4; i++) {
      const [a, b] = [ring[i]!, ring[(i + 1) % 4]!];
      this.tri(a, [x, y + h / 2, z], b).tri(a, b, [x, y - h / 2, z]);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.position.length / 3) * 2), 2));
    return geometry;
  }
}

/** A rounded bush of `n` leaves in two storeys. */
function bush(n: number, reach: number, height: number, width: number): THREE.BufferGeometry {
  const leaves = new Leaves();
  for (let i = 0; i < n; i++) {
    const upper = i % 3 === 2;
    leaves.blade(
      i * 2.4,
      upper ? height * 0.45 : 0.03,
      upper ? reach * 0.7 : reach,
      height * (upper ? 0.5 : 0.62),
      width,
      height * (upper ? 0.3 : 0.28),
    );
  }
  return leaves.build();
}

const PLANTS: Record<CropId, readonly CropPart[]> = {
  maize: [
    {
      key: 'leaf',
      color: '#71803c',
      geometry: () => {
        const leaves = new Leaves();
        leaves.tri([-0.025, 0, 0], [0.025, 0, 0], [0, 1.05, 0]).tri([0, 0, -0.025], [0, 0, 0.025], [0, 1.05, 0]);
        for (let i = 0; i < 6; i++) leaves.blade(i * 2.5, 0.16 + i * 0.13, 0.4 - i * 0.025, 0.2, 0.045, 0.02);
        return leaves.build();
      },
    },
    { key: 'cob', color: '#b79a4c', geometry: () => new Leaves().bud(0.06, 0.58, 0.03, 0.045, 0.2).build() },
    {
      key: 'tassel',
      color: '#c2ab6c',
      geometry: () => {
        const leaves = new Leaves();
        for (let i = 0; i < 3; i++) leaves.blade(i * 2.1, 1.0, 0.16, 0.16, 0.018, 0.15);
        return leaves.build();
      },
    },
  ],
  cotton: [
    { key: 'leaf', color: '#5d6d3d', geometry: () => bush(9, 0.27, 0.42, 0.085) },
    {
      key: 'boll',
      color: '#cfc3a8',
      geometry: () =>
        new Leaves()
          .bud(0.12, 0.38, 0.06, 0.045, 0.09)
          .bud(-0.1, 0.42, 0.09, 0.045, 0.09)
          .bud(0.01, 0.34, -0.15, 0.045, 0.09)
          .build(),
    },
  ],
  squash: [
    { key: 'leaf', color: '#66763f', geometry: () => bush(7, 0.36, 0.15, 0.14) },
    { key: 'fruit', color: '#b0843f', geometry: () => new Leaves().bud(0.2, 0.09, 0.16, 0.1, 0.16).build() },
  ],
  bean: [{ key: 'leaf', color: '#77854a', geometry: () => bush(8, 0.2, 0.28, 0.075) }],
  potato: [
    { key: 'leaf', color: '#5f6c38', geometry: () => bush(10, 0.24, 0.27, 0.08) },
    {
      key: 'flower',
      color: '#b9a9bd',
      geometry: () => new Leaves().bud(0.06, 0.32, -0.04, 0.03, 0.04).bud(-0.07, 0.3, 0.05, 0.03, 0.04).build(),
    },
  ],
  // Forage brought by the Spaniards: the republican missions only.
  alfalfa: [{ key: 'leaf', color: '#5f7a3c', geometry: () => bush(6, 0.26, 0.26, 0.1) }],
  quinoa: [
    {
      key: 'leaf',
      color: '#7a8045',
      geometry: () => {
        const leaves = new Leaves();
        leaves.tri([-0.02, 0, 0], [0.02, 0, 0], [0, 0.6, 0]).tri([0, 0, -0.02], [0, 0, 0.02], [0, 0.6, 0]);
        for (let i = 0; i < 5; i++) leaves.blade(i * 2.4, 0.12 + i * 0.08, 0.17, 0.09, 0.05, 0.03);
        return leaves.build();
      },
    },
    {
      key: 'head',
      color: '#a2683f',
      geometry: () => new Leaves().bud(0, 0.7, 0, 0.075, 0.38).bud(0.05, 0.56, 0.03, 0.05, 0.2).build(),
    },
  ],
};

export function cropParts(crop: CropId): readonly CropPart[] {
  return PLANTS[crop];
}

/** A whole plant in one geometry, its colours in the vertices. */
export function plantGeometry(crop: CropId): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  for (const part of cropParts(crop)) {
    const geometry = part.geometry();
    const tone = new THREE.Color(part.color);
    position.push(...geometry.getAttribute('position').array);
    normal.push(...geometry.getAttribute('normal').array);
    for (let i = 0; i < geometry.getAttribute('position').count; i++) color.push(tone.r, tone.g, tone.b);
    geometry.dispose();
  }
  const plant = new THREE.BufferGeometry();
  plant.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  plant.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  plant.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return plant;
}

/** Metres between two rows on a painted terrace: every second furrow of `plantEarth`. */
const TERRACE_ROW = 1.6;
const TERRACE_STEP = 0.95;

/** Standing maize over a terrace's bed (a box in world space), as one geometry with its colours baked in. */
export function terraceMaize(bed: THREE.Box3): THREE.BufferGeometry | null {
  const leaf = PLANTS.maize[0]!;
  const tassel = PLANTS.maize[2]!;
  const parts = [leaf, tassel].map((part) => {
    const geometry = part.geometry();
    return {
      position: geometry.getAttribute('position'),
      normal: geometry.getAttribute('normal'),
      color: new THREE.Color(part.color),
    };
  });
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  let i = 0;
  for (let z = bed.min.z + 0.8; z < bed.max.z - 0.5; z += TERRACE_ROW)
    for (let x = bed.min.x + 0.7; x < bed.max.x - 0.6; x += TERRACE_STEP) {
      const v = Math.sin(++i * 91.7) * 43758.5453;
      const t = v - Math.floor(v);
      // A few places stay empty, as in any field.
      if (t < 0.08) continue;
      const size = 1 + 0.45 * t;
      const [c, s] = [Math.cos(t * 40), Math.sin(t * 40)];
      const shade = 0.85 + 0.3 * ((t * 7) % 1);
      for (const part of parts)
        for (let k = 0; k < part.position.count; k++) {
          const [px, py, pz] = [part.position.getX(k), part.position.getY(k), part.position.getZ(k)];
          const [nx, ny, nz] = [part.normal.getX(k), part.normal.getY(k), part.normal.getZ(k)];
          position.push(x + (px * c + pz * s) * size, bed.max.y + py * size, z + (pz * c - px * s) * size);
          normal.push(nx * c + nz * s, ny, nz * c - nx * s);
          // Darker at the foot, where the plant shades itself.
          const lit = shade * Math.min(1, 0.6 + py * 0.5);
          color.push(part.color.r * lit, part.color.g * lit, part.color.b * lit);
        }
    }
  if (!position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}
