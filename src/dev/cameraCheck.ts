import * as THREE from 'three';

/**
 * Collision check for a hand-placed cinematic camera (trailer shots and the director camera): is the lens
 * inside a mesh or under the ground, and does a surface right against the lens cover much of the frame.
 *
 * "Inside" is decided by rays: from inside a closed solid most rays first meet the back of a face, from
 * outside they meet its front. Materials are made double-sided for the test so back faces register.
 */
export interface CameraProblem {
  kind: 'underground' | 'inside' | 'foreground';
  /** The mesh (or its first named ancestor) involved. */
  what?: string;
  /** For `foreground`: share of the frame covered by something right against the lens, 0..1. */
  share?: number;
}

/** Closer than this to the lens, a surface is a wall in the shot rather than its subject. */
const NEAR = 6;
/** A foreground surface covering more of the frame than this is reported. */
const NEAR_SHARE = 0.3;

const PROBES = [
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(1, 0.15, 0).normalize(),
  new THREE.Vector3(-1, 0.15, 0).normalize(),
  new THREE.Vector3(0, 0.15, 1).normalize(),
  new THREE.Vector3(0, 0.15, -1).normalize(),
];

/** Meshes smaller than this (units, props, birds) never count as an obstacle: they cross shots on purpose. */
const MIN_RADIUS = 1.5;
/** Larger than this is the sky dome or a backdrop. */
const MAX_RADIUS = 1500;

function labelOf(obj: THREE.Object3D): string {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
    const kind = (o.userData as { kind?: unknown })?.kind;
    if (typeof kind === 'string') return kind;
    if (o.name) return o.name;
  }
  return obj.type;
}

function solids(scene: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const sphere = new THREE.Sphere();
  scene.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const mat = mesh.material as THREE.Material | THREE.Material[];
    const mats = Array.isArray(mat) ? mat : [mat];
    // Click volumes (invisible material), glows, water sheets and decals: the lens may pass them.
    if (mats.every((m) => !m.visible || !m.colorWrite || (m.transparent && m.opacity < 0.95))) return;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
    // An instanced mesh's bounding sphere covers one instance, so only plain meshes can be the sky.
    if (!(mesh as THREE.InstancedMesh).isInstancedMesh && sphere.radius > MAX_RADIUS) return;
    out.push(mesh);
  });
  return out;
}

function worldNormal(hit: THREE.Intersection): THREE.Vector3 | null {
  if (!hit.face) return null;
  const n = hit.face.normal.clone();
  const mesh = hit.object as THREE.InstancedMesh;
  if (mesh.isInstancedMesh && hit.instanceId !== undefined) {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(hit.instanceId, m);
    n.transformDirection(m);
  }
  return n.transformDirection(hit.object.matrixWorld);
}

/** Radius of what was hit: the whole mesh, or for an instanced mesh the one instance. */
function hitRadius(hit: THREE.Intersection): number {
  const mesh = hit.object as THREE.Mesh;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const s = mesh.geometry.boundingSphere!.clone();
  const inst = mesh as THREE.InstancedMesh;
  if (inst.isInstancedMesh && hit.instanceId !== undefined) {
    const m = new THREE.Matrix4();
    inst.getMatrixAt(hit.instanceId, m);
    s.applyMatrix4(m);
  }
  return s.applyMatrix4(mesh.matrixWorld).radius;
}

export function checkCamera(
  scene: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  ground: (x: number, z: number) => number,
): CameraProblem[] {
  const problems: CameraProblem[] = [];
  const eye = camera.getWorldPosition(new THREE.Vector3());
  if (eye.y < ground(eye.x, eye.z) + 0.4) problems.push({ kind: 'underground' });

  scene.updateMatrixWorld();
  camera.updateMatrixWorld();
  const meshes = solids(scene);
  const sides = new Map<THREE.Material, THREE.Side>();
  for (const mesh of meshes) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) if (!sides.has(m)) sides.set(m, m.side);
  }
  for (const m of sides.keys()) m.side = THREE.DoubleSide;
  try {
    const ray = new THREE.Raycaster();
    // Hidden phases sink their meshes under the terrain: a hit below the ground is not in the picture.
    const solid = (hits: THREE.Intersection[]) =>
      hits.find((h) => h.point.y > ground(h.point.x, h.point.z) - 0.05 && hitRadius(h) >= MIN_RADIUS);

    let backs = 0;
    let backLabel = '';
    for (const dir of PROBES) {
      ray.set(eye, dir);
      ray.far = 200;
      const hit = solid(ray.intersectObjects(meshes, false));
      const n = hit && worldNormal(hit);
      if (hit && n && n.dot(dir) > 0) {
        backs++;
        backLabel ||= labelOf(hit.object);
      }
    }
    if (backs >= 3) problems.push({ kind: 'inside', what: backLabel });
    else {
      // A grid of view rays: how much of the frame a surface right against the lens covers.
      const counts = new Map<string, number>();
      let near = 0;
      let total = 0;
      for (let ix = 0; ix < 9; ix++) {
        for (let iy = 0; iy < 7; iy++) {
          total++;
          ray.setFromCamera(new THREE.Vector2(-0.9 + ix * 0.225, -0.9 + iy * 0.3), camera);
          ray.far = NEAR;
          const hit = solid(ray.intersectObjects(meshes, false));
          if (!hit) continue;
          near++;
          const label = labelOf(hit.object);
          counts.set(label, (counts.get(label) ?? 0) + 1);
        }
      }
      if (near / total > NEAR_SHARE) {
        const what = [...counts].sort((a, b) => b[1] - a[1])[0][0];
        problems.push({ kind: 'foreground', what, share: +(near / total).toFixed(2) });
      }
    }
  } finally {
    for (const [m, side] of sides) m.side = side;
  }
  return problems;
}

/** One line per problem, in Spanish, for the capture log and the director overlay. */
export function describeProblems(problems: CameraProblem[]): string[] {
  return problems.map((p) =>
    p.kind === 'underground'
      ? 'cámara bajo el suelo'
      : p.kind === 'inside'
        ? `cámara dentro de ${p.what}`
        : `${p.what} pegado a la lente tapa el ${Math.round((p.share ?? 0) * 100)} % del cuadro`,
  );
}
