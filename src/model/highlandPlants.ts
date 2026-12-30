import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Leaves } from './preincaCrops';

/**
 * Wild plants of the Inca missions, each a single geometry with its colours in the vertices.
 * Sources and licences: `docs/historia/paisaje-inca.md`.
 */

/** Which cactus a map grows; without one it keeps the generic prop. */
export type CactusId = 'cusco' | 'giganton';

function painted(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const tone = new THREE.Color(color);
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) tone.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

/**
 * Aguaymanto (Physalis peruviana): a spreading shrub about 1.3 m tall, wide soft leaves, and the fruit hanging in
 * its papery beige husk, some of them open on the orange berry. A food node is a stand of four.
 */
export function aguaymantoGeometry(): THREE.BufferGeometry {
  const leaf = new Leaves();
  const young = new Leaves();
  const husk = new Leaves();
  const fruit = new Leaves();
  const plants = [
    [0, 0, 1],
    [0.85, 0.3, 0.85],
    [-0.6, 0.7, 0.9],
    [-0.2, -0.85, 0.8],
  ] as const;
  plants.forEach(([px, pz, size], p) => {
    for (let i = 0; i < 20; i++) {
      const storey = i % 4;
      const a = i * 2.4 + p;
      const out = (0.1 + (i % 7) * 0.05) * size;
      const at = [px + Math.cos(a) * out, pz + Math.sin(a) * out] as const;
      const y = (0.12 + storey * 0.24) * size;
      const reach = (0.5 - storey * 0.06) * size;
      (storey === 3 ? young : leaf).blade(a, y, reach, 0.2 * size, 0.12 * size, 0.06 * size, at);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + p * 0.7;
      const r = (0.46 + (i % 3) * 0.08) * size;
      const y = (0.42 + (i % 4) * 0.16) * size;
      (i % 2 === 0 ? fruit : husk).bud(px + Math.cos(a) * r, y, pz + Math.sin(a) * r, 0.085, 0.21);
    }
  });
  return joined([
    painted(leaf.build(), '#6e7c46'),
    painted(young.build(), '#869356'),
    painted(husk.build(), '#b89a62'),
    painted(fruit.build(), '#c8741c'),
  ]);
}

interface Stem {
  /** Foot, the elbow it bends at, and the tip, in metres. */
  readonly path: readonly (readonly [number, number, number])[];
  readonly radius: number;
}

/** A ribbed stem along a path, its grooves darker than its ribs, closed by a rounded tip. */
function ribbedStem({ path, radius }: Stem, ribs: number, rib: THREE.Color, groove: THREE.Color): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const around = ribs * 2;
  const rings = [0, 0.5, 0.95];
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const side = new THREE.Vector3();
  const across = new THREE.Vector3();
  for (const t of rings) {
    const p = curve.getPoint(t);
    const along = curve.getTangent(t);
    side.set(0, 0, 1).cross(along).normalize();
    across.copy(along).cross(side);
    const wide = radius * (t === 0 ? 0.85 : 1);
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const r = wide * (i % 2 === 0 ? 1 : 0.74);
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      position.push(p.x + side.x * c + across.x * s, p.y + side.y * c + across.y * s, p.z + side.z * c + across.z * s);
      (i % 2 === 0 ? rib : groove).toArray(color, color.length);
    }
  }
  const tip = curve.getPoint(1);
  position.push(tip.x, tip.y + radius * 0.3, tip.z);
  rib.toArray(color, color.length);
  const top = rings.length * around;
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < around; i++) {
      const [a, b] = [j * around + i, j * around + ((i + 1) % around)];
      index.push(a, a + around, b, b, a + around, b + around);
    }
  for (let i = 0; i < around; i++) index.push(top - around + i, top, top - around + ((i + 1) % around));
  const stem = new THREE.BufferGeometry();
  stem.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  stem.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  stem.setIndex(index);
  stem.computeVertexNormals();
  return stem;
}

/** Branches that leave a short trunk and turn upright. */
function candelabra(count: number, spread: number, height: number, radius: number, from: number): Stem[] {
  return Array.from({ length: count }, (_, i) => {
    const a = i * 2.4 + 0.5;
    const reach = spread * (0.7 + 0.3 * ((i * 0.37) % 1));
    const [x, z] = [Math.cos(a) * reach, Math.sin(a) * reach];
    const y = from + (i % 3) * 0.16;
    return {
      path: [
        [x * 0.12, y, z * 0.12],
        [x * 0.75, y + 0.3, z * 0.75],
        [x * 1.05, height * (0.74 + 0.26 * ((i * 0.61) % 1)), z * 1.05],
      ],
      radius,
    };
  });
}

/**
 * The map's own cactus. `cusco`: Echinopsis cuzcoensis, tree-shaped, many ribbed branches and white flowers; it
 * reaches 5-6 m and is drawn about half as tall so it never hides troops. `giganton`: Neoraimondia arequipensis, a
 * clump of thick, few-ribbed grey columns from the ground.
 */
export function cactusGeometry(id: CactusId): THREE.BufferGeometry {
  if (id === 'giganton') {
    const [rib, groove] = [new THREE.Color('#9a9a86'), new THREE.Color('#6a6a59')];
    const stems = [
      {
        path: [
          [0, -0.2, 0],
          [0.02, 1.2, 0],
          [0, 2.7, 0.03],
        ],
        radius: 0.19,
      } as const,
      ...candelabra(5, 0.55, 2.3, 0.17, -0.15),
    ];
    return joined(stems.map((s) => ribbedStem(s, 5, rib, groove)));
  }
  const [rib, groove] = [new THREE.Color('#939468'), new THREE.Color('#626242')];
  const trunk = {
    path: [
      [0, -0.2, 0],
      [0, 0.9, 0.02],
      [0.03, 2.7, 0],
    ],
    radius: 0.17,
  } as const;
  const branches = candelabra(6, 0.8, 2.5, 0.125, 0.3);
  const parts = [trunk, ...branches].map((s) => ribbedStem(s, 6, rib, groove).toNonIndexed());
  const petals = new Leaves();
  for (const { path } of branches.filter((_, i) => i % 2 === 0)) {
    const [x, y, z] = path[2]!;
    const a = Math.atan2(z, x);
    petals.bud(x + Math.cos(a) * 0.2, y - 0.22, z + Math.sin(a) * 0.2, 0.1, 0.16);
  }
  const flowers = painted(petals.build(), '#d2ccbd');
  flowers.deleteAttribute('uv');
  return joined([...parts, flowers]);
}
