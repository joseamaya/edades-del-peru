import * as THREE from 'three';

type Pieces = [THREE.BufferGeometry, THREE.Color][];

const HIDE = 0x8a6a45;
const CORD = 0x2c211b;
/** Thickness of the sole, and how far it lies under the foot. */
const SOLE = 0.016;

type Point = readonly [number, number];

/** Convex hull, counter-clockwise. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]): Point[] => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

function grown(outline: Point[], by: number): Point[] {
  const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
  const cy = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
  return outline.map(([x, y]) => {
    const r = Math.hypot(x - cx, y - cy) || 1;
    return [x + ((x - cx) / r) * by, y + ((y - cy) / r) * by];
  });
}

/** The skin of one foot as it was modelled, before any pose turns it: triangles, three corners each. */
function footTriangles(body: THREE.SkinnedMesh, side: 'l' | 'r'): THREE.Vector3[] {
  const { position, skinIndex, skinWeight } = body.geometry.attributes as Record<string, THREE.BufferAttribute>;
  const own = new Set(
    ['calf', 'foot', 'ball', 'ball_leaf'].map((name) =>
      body.skeleton.bones.findIndex((bone) => bone.name === `${name}_${side}`),
    ),
  );
  const ofFoot = (i: number): boolean => {
    let weight = 0;
    for (let k = 0; k < 4; k++) if (own.has(skinIndex!.getComponent(i, k))) weight += skinWeight!.getComponent(i, k);
    return weight > 0.5;
  };
  const index = body.geometry.index;
  const count = index ? index.count : position!.count;
  const out: THREE.Vector3[] = [];
  for (let t = 0; t < count; t += 3) {
    const corners = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k));
    if (!corners.every(ofFoot)) continue;
    for (const i of corners)
      out.push(new THREE.Vector3().fromBufferAttribute(position!, i).applyMatrix4(body.bindMatrix));
  }
  return out;
}

/** A cord drawn tight round the foot in one plane: the outline of the skin there, a cord's half width out. */
function tightCord(skin: THREE.Vector3[], through: THREE.Vector3, normal: THREE.Vector3, thick: number, top: number) {
  const n = normal.clone().normalize();
  const u = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
  const v = new THREE.Vector3().crossVectors(n, u);
  const cut: Point[] = [];
  const at = new THREE.Vector3();
  for (let t = 0; t < skin.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [skin[t + k]!, skin[t + ((k + 1) % 3)]!];
      const [da, db] = [a, b].map((p) => at.copy(p).sub(through).dot(n)) as [number, number];
      if (da * db >= 0) continue;
      at.lerpVectors(a, b, da / (da - db));
      // Above the ankle the leg would lift the cord off the foot.
      if (at.y > top) continue;
      at.sub(through);
      cut.push([at.dot(u), at.dot(v)]);
    }
  }
  if (cut.length < 3) return null;
  const loop = grown(hull(cut), thick * 0.55).map(([x, y]) =>
    through.clone().addScaledVector(u, x).addScaledVector(v, y),
  );
  const path = new THREE.CurvePath<THREE.Vector3>();
  loop.forEach((p, i) => path.add(new THREE.LineCurve3(p, loop[(i + 1) % loop.length]!)));
  return new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 20, thick, 4, true);
}

/**
 * One usuta in the local space of its foot bone, as the pair in the Brooklyn Museum is made (47.16.3a-b, Inca,
 * 1400-1532): a hide sole that stops at the ball of the foot, so the toes stand free, and a braided wool cord over
 * the instep and round the heel. It is cut to the foot as modelled: built on the pose of the moment, a foot turned
 * outwards kept its sole askew for good.
 */
export function usutaPieces(root: THREE.Object3D, side: 'l' | 'r', cord = CORD): Pieces | null {
  const body = ['Body_m', 'Body_f']
    .map((name) => root.getObjectByName(name) as THREE.SkinnedMesh | undefined)
    .filter((mesh): mesh is THREE.SkinnedMesh => !!mesh?.isSkinnedMesh)
    .sort((a, b) => Number(b.visible) - Number(a.visible))[0];
  if (!body) return null;
  const boneAt = (name: string): [THREE.Matrix4, THREE.Vector3] | null => {
    const i = body.skeleton.bones.findIndex((bone) => bone.name === name);
    if (i < 0) return null;
    const inverse = body.skeleton.boneInverses[i]!;
    return [inverse, new THREE.Vector3().setFromMatrixPosition(inverse.clone().invert())];
  };
  const foot = boneAt(`foot_${side}`);
  const ball = boneAt(`ball_${side}`);
  if (!foot || !ball) return null;
  const [toBone, ankle] = foot;
  const front = ball[1].z + 0.018;
  const skin = footTriangles(body, side);
  const low = skin.filter((p) => p.y < ankle.y - 0.02);
  if (low.length < 3) return null;
  const ground = low.reduce((least, p) => Math.min(least, p.y), Infinity);
  const outline = grown(hull(low.filter((p) => p.z < front).map((p): Point => [p.x, -p.z])), 0.007);
  const sole = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth: SOLE,
    bevelEnabled: false,
  })
    .rotateX(-Math.PI / 2)
    .translate(0, ground - SOLE + 0.006, 0);
  const pieces: Pieces = [[sole, new THREE.Color(HIDE)]];
  const wool = new THREE.Color(cord);
  const middle = (z: number, y: number): THREE.Vector3 => new THREE.Vector3(ankle.x + (ball[1].x - ankle.x) / 2, y, z);
  for (const [through, normal, thick] of [
    // Behind the toes, the two turns that cross on the instep, and the one that holds the heel.
    [middle(ball[1].z - 0.025, ground + 0.03), new THREE.Vector3(0, 0.3, 1), 0.0065],
    [middle(ankle.z + 0.075, ground + 0.055), new THREE.Vector3(0.6, 0.9, 1), 0.0055],
    [middle(ankle.z + 0.075, ground + 0.055), new THREE.Vector3(-0.6, 0.9, 1), 0.0055],
    [middle(ankle.z, ankle.y), new THREE.Vector3(0, 1, 0.3), 0.0065],
  ] as const) {
    const turn = tightCord(skin, through, normal, thick, ankle.y + 0.035);
    if (turn) pieces.push([turn, wool]);
  }
  for (const [geometry] of pieces) geometry.applyMatrix4(toBone);
  return pieces;
}
