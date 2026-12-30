import * as THREE from 'three';

/**
 * Draw order for the x-ray pass. The silhouettes are drawn after the world (order 0) and before the units
 * themselves (order 2): with `GreaterDepth` they colour only the pixels where something already in the depth
 * buffer (a tree crown, a wall) stands in front of the unit, and the unit drawn afterwards covers whatever
 * part of its silhouette is in plain view. Drawing them before the units also keeps a unit's own limbs from
 * x-raying through its body.
 */
export const UNIT_RENDER_ORDER = 2;
export const SILHOUETTE_RENDER_ORDER = 1;
/**
 * The ground draws after the buildings, trees and props standing on it (order 0), so the pixels they hide skip
 * its shader, the dearest in the scene; and before the silhouettes, which must find a hill in the depth buffer.
 */
export const TERRAIN_RENDER_ORDER = 0.5;

/** One flat material per team colour, lifted a little towards white so a dark civ colour still reads behind a crown. */
const materials = new Map<number, THREE.MeshBasicMaterial>();

function silhouetteMaterial(color: THREE.Color): THREE.MeshBasicMaterial {
  const key = color.getHex();
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshBasicMaterial({
      color: color.clone().lerp(new THREE.Color(0xffffff), 0.12),
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
      fog: false,
    });
    material.name = 'unit_silhouette';
    materials.set(key, material);
  }
  return material;
}

/** The face and what is handled or put away are no part of the outline. */
const NOT_OUTLINE = /^(Eyes|Eyebrows)_|^attire_(tool|axe|maul|carry|net)/;
/** Pieces copied for a dressed outline: the body and what dresses it; each is one extra draw while hidden. */
const DRESSED_OUTLINE_PIECES = 3;

/** Whether a mesh is part of the dressed figure: not its rings, bars, pick proxy nor a source folded into another. */
function dresses(mesh: THREE.Mesh, root: THREE.Object3D): boolean {
  if (!mesh.layers.isEnabled(0) || Array.isArray(mesh.material)) return false;
  if ((mesh.material as THREE.Material).type === 'MeshBasicMaterial') return false;
  for (let o: THREE.Object3D | null = mesh; o && o !== root; o = o.parent)
    if (!o.visible || NOT_OUTLINE.test(o.name)) return false;
  return true;
}

function noRaycast(): void {}

function triangles(mesh: THREE.Mesh): number {
  const g = mesh.geometry;
  return (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
}

/**
 * The x-ray copy of one unit's outline. A figure drawn as one piece (`onePiece.ts`) is copied whole, clothes and all.
 * One drawn in pieces copies its largest shadow caster, the body, for one extra draw per hidden unit; `dressed` adds
 * the largest pieces that clothe it, for those whose body alone reads as a naked figure. Each copy is a child of its
 * source with an identity transform, so it follows the pose, the far LOD's visibility and the fog's hiding for free;
 * skinned copies share the source's skeleton. Copies start hidden and draw nothing until `setShown(true)`.
 */
export class UnitSilhouette {
  private readonly pairs: { source: THREE.Mesh; copy: THREE.Mesh }[] = [];
  private shown = false;

  constructor(root: THREE.Object3D, color: THREE.Color, dressed = false) {
    const sources: THREE.Mesh[] = [];
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.silhouette) return;
      // Every model mesh draws after the silhouettes; the selection ring and bars keep their own order.
      if (mesh.renderOrder === 0) mesh.renderOrder = UNIT_RENDER_ORDER;
      if (dressed ? dresses(mesh, root) : mesh.castShadow) sources.push(mesh);
    });
    sources.sort((a, b) => triangles(b) - triangles(a));
    const whole = sources.find((mesh) => mesh.userData.onePiece);
    if (whole) sources.splice(0, sources.length, whole);
    sources.length = Math.min(sources.length, dressed ? DRESSED_OUTLINE_PIECES : 1);
    const material = silhouetteMaterial(color);
    for (const source of sources) {
      let copy: THREE.Mesh;
      const skinned = source as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh) {
        const s = new THREE.SkinnedMesh(skinned.geometry, material);
        s.bindMode = skinned.bindMode;
        s.bind(skinned.skeleton, skinned.bindMatrix);
        copy = s;
      } else {
        copy = new THREE.Mesh(source.geometry, material);
      }
      copy.name = 'silhouette';
      copy.userData.silhouette = true;
      copy.renderOrder = SILHOUETTE_RENDER_ORDER;
      copy.castShadow = false;
      copy.receiveShadow = false;
      copy.frustumCulled = source.frustumCulled;
      copy.raycast = noRaycast;
      copy.visible = false;
      source.add(copy);
      this.pairs.push({ source, copy });
    }
  }

  get meshCount(): number {
    return this.pairs.length;
  }

  get isShown(): boolean {
    return this.shown;
  }

  setShown(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    for (const { copy } of this.pairs) copy.visible = on;
  }

  /** Follow a geometry swap on the source (the far-LOD rig geometry). */
  sync(): void {
    if (!this.shown) return;
    for (const { source, copy } of this.pairs) if (copy.geometry !== source.geometry) copy.geometry = source.geometry;
  }

  dispose(): void {
    for (const { copy } of this.pairs) copy.removeFromParent();
    this.pairs.length = 0;
  }
}

export interface SilhouetteOccluder {
  x: number;
  z: number;
  /** Horizontal reach of the crown or wall that can hide a unit. */
  radius: number;
}

/**
 * Whether an occluder stands close to a unit on the camera's side: a tree crown or a building between the
 * unit and the eye. `towardEye` is the unit vector, on the ground plane, from the scene towards the camera.
 * Deliberately generous: a false positive costs one hidden draw, a false negative loses a man in the trees.
 */
export function mayBeOccluded(
  ux: number,
  uz: number,
  towardEye: { x: number; z: number },
  nearby: Iterable<SilhouetteOccluder>,
  margin = 2,
): boolean {
  for (const o of nearby) {
    const dx = o.x - ux;
    const dz = o.z - uz;
    const reach = o.radius + margin;
    if (dx * dx + dz * dz > reach * reach * 4) continue;
    // Along the view: the occluder must not be clearly behind the unit.
    const along = dx * towardEye.x + dz * towardEye.z;
    if (along < -o.radius) continue;
    // Across the view: within the crown's reach of the line from the unit to the eye.
    const across = Math.abs(dx * towardEye.z - dz * towardEye.x);
    if (across <= reach) return true;
  }
  return false;
}

/** A coarse bucket grid over the occluders, so each unit only tests its neighbourhood. */
export class OccluderGrid {
  private readonly cells = new Map<number, SilhouetteOccluder[]>();
  private maxRadius = 0;

  constructor(private readonly cell = 8) {}

  clear(): void {
    this.cells.clear();
    this.maxRadius = 0;
  }

  add(o: SilhouetteOccluder): void {
    const key = this.key(Math.floor(o.x / this.cell), Math.floor(o.z / this.cell));
    let list = this.cells.get(key);
    if (!list) this.cells.set(key, (list = []));
    list.push(o);
    if (o.radius > this.maxRadius) this.maxRadius = o.radius;
  }

  /** Occluders whose cell lies within `reach` (plus the largest radius) of a point. */
  *near(x: number, z: number, reach: number): Generator<SilhouetteOccluder> {
    const r = reach + this.maxRadius;
    const x0 = Math.floor((x - r) / this.cell);
    const x1 = Math.floor((x + r) / this.cell);
    const z0 = Math.floor((z - r) / this.cell);
    const z1 = Math.floor((z + r) / this.cell);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.cells.get(this.key(cx, cz));
        if (list) yield* list;
      }
    }
  }

  private key(cx: number, cz: number): number {
    return (cx + 4096) * 8192 + (cz + 4096);
  }
}
