import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { facingRotation } from '../util/math';
import { rigLodReady } from './rigLod';

/**
 * Extras: unsimulated figures marching behind each formed wave (plan step 6 of `docs/design/batallas-de-epoca.md`),
 * so a column reads as the host it was rather than the few dozen men the simulation can afford. They are drawn,
 * never simulated: no orders, no combat, no collision, nothing saved. Each wave gets one instanced mesh (one draw
 * call and one shadow call for all its extras) of a static figure cast from one of its own men, so the extras wear
 * the wave's uniform.
 *
 * The extras stand in ranks behind the wave's rearmost man, as wide as its front; they march with it, fall in
 * proportion to its losses, and melt away when it breaks or dies. They follow the wave's men into fog: none shows
 * where none of the men does.
 */

/** Extras per man of the wave when it formed. */
export const EXTRAS_PER_MAN = 1.5;
/** Most extras behind one wave. */
export const EXTRAS_MAX = 60;
/** Gap between the wave's rearmost man and the first rank of extras, in metres. */
const REAR_GAP = 2.5;
/** Interval between extras in a rank and between ranks, in metres. */
const SPACING = 1.6;
/** Share of the interval each extra strays from his place: a crowd, not a drilled rank. */
const JITTER = 0.3;
/** Widest rank of extras, in files. */
const MAX_FILES = 14;
/** Extras that appear or melt away per second. */
const FADE_RATE = 12;
/** How fast the extras' anchor follows the wave (per second), so a man's death does not jerk the crowd. */
const FOLLOW = 3;
/** Above this speed (m/s) the extras bob as they march. */
const MARCH_SPEED = 0.3;
/** Steps per second of the march (rad/s of the stride): two steps a stride, about two steps a second. */
const STRIDE_RATE = 6.5;
/**
 * The march's lift (metres) and side-to-side sway (radians). A rigid figure has no legs to carry the step, so the
 * lift stays at a few centimetres and eases in and out: a sharp bounce reads as the crowd hopping.
 */
const MARCH_LIFT = 0.025;
const MARCH_SWAY = 0.035;
/** Triangles the cast figure keeps: a silhouette at the battle zoom. */
const FIGURE_TRIANGLES = 400;

/** A man of the wave, as the extras see him. */
export interface ExtrasMan {
  dead: boolean;
  kind: string;
  /** The man's rigged figure, once loaded; the extras are cast from a rigged man. */
  rig: unknown;
  pos: { x: number; y: number; z: number };
  yaw: number;
  view: { group: THREE.Object3D } | null;
}

/** A tracked wave, as `BattleGroups.waveBodies` gives it. */
export interface ExtrasBody {
  ids: readonly number[];
  start: number;
  routedFor: number | null;
}

export interface ExtrasHost {
  units: ReadonlyMap<number, ExtrasMan>;
  heightAt(x: number, z: number): number;
  walkable(x: number, z: number): boolean;
}

interface Crowd {
  mesh: THREE.InstancedMesh | null;
  shown: number;
  anchor: { x: number; z: number } | null;
  fwd: { x: number; z: number };
  speed: number;
}

/** Deterministic noise in [-1, 1] for slot `k` and channel `c`: each extra keeps his place in the crowd. */
function noise(k: number, c: number): number {
  const s = Math.sin(k * 12.9898 + c * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/** The `q` quantile of `values` (sorts a copy). */
function quantile(values: readonly number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))] ?? 0;
}

/** Number of extras a wave shows: its share of men, in proportion to the men still standing; none once broken. */
export function extrasFor(body: ExtrasBody, alive: number): number {
  if (body.routedFor !== null || alive === 0) return 0;
  const full = Math.min(EXTRAS_MAX, Math.round(body.start * EXTRAS_PER_MAN));
  return Math.round((full * alive) / body.start);
}

/**
 * Place `count` extras behind men standing around `anchor`, facing `fwd`. `rear` is how far behind the anchor
 * the rearmost man stands and `width` the front's width. Returns the slots in world coordinates (x, z), skipping
 * ground no one can stand on.
 */
export function extrasSlots(
  count: number,
  anchor: { x: number; z: number },
  fwd: { x: number; z: number },
  rear: number,
  width: number,
  walkable: (x: number, z: number) => boolean,
): { x: number; z: number; k: number }[] {
  // As wide as the wave's front, within a block's bounds: at least four files, and never a single long rank.
  const files = Math.min(MAX_FILES, Math.max(4, Math.round(width / SPACING) + 1));
  const right = { x: -fwd.z, z: fwd.x };
  const out: { x: number; z: number; k: number }[] = [];
  // A few spare places, so water or a wall behind the wave only thins the crowd.
  for (let k = 0; out.length < count && k < count * 2; k++) {
    const row = Math.floor(k / files);
    const col = k % files;
    const lateral = (col - (files - 1) / 2) * SPACING + noise(k, 1) * SPACING * JITTER;
    const depth = rear + REAR_GAP + row * SPACING + noise(k, 2) * SPACING * JITTER;
    const x = anchor.x - fwd.x * depth + right.x * lateral;
    const z = anchor.z - fwd.z * depth + right.z * lateral;
    if (walkable(x, z)) out.push({ x, z, k });
  }
  return out;
}

const textureTone = new WeakMap<THREE.Texture, THREE.Color>();

/** The average colour of a texture (linear), or white when it cannot be read. */
function averageTone(texture: THREE.Texture): THREE.Color {
  const cached = textureTone.get(texture);
  if (cached) return cached;
  const tone = new THREE.Color(1, 1, 1);
  try {
    const image = texture.image as CanvasImageSource | undefined;
    if (image && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 8;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0, 8, 8);
      const px = ctx.getImageData(0, 0, 8, 8).data;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = 0; i < px.length; i += 4) {
        r += px[i]!;
        g += px[i + 1]!;
        b += px[i + 2]!;
      }
      const n = (px.length / 4) * 255;
      tone.setRGB(r / n, g / n, b / n, THREE.SRGBColorSpace);
    }
  } catch {
    // An unreadable image keeps the material colour alone.
  }
  textureTone.set(texture, tone);
  return tone;
}

function shown(object: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (!o.visible) return false;
  return true;
}

/**
 * Cast a static figure from a man's model as it stands: every visible lit part, skinned in its current pose,
 * coloured with its material's tone (the texture's average colour), in the model's own frame, simplified to a
 * silhouette. Returns null when the model has nothing to cast.
 */
export function castFigure(group: THREE.Object3D): THREE.BufferGeometry | null {
  // `updateMatrixWorld` (not `updateWorldMatrix`) also refreshes each skinned part's bind inverse, which
  // `getVertexPosition` reads: without it a figure cast between two renders lands at the wrong place.
  group.updateWorldMatrix(true, false);
  group.updateMatrixWorld(true);
  const toLocal = group.matrixWorld.clone().invert();
  const positions: number[] = [];
  const colors: number[] = [];
  const v = new THREE.Vector3();
  const tone = new THREE.Color();
  const vc = new THREE.Color();
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.layers.isEnabled(0) || !shown(mesh, group)) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    if (Array.isArray(material) || !material.isMeshStandardMaterial || material.transparent) return;
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    if (!position) return;
    const color = material.vertexColors ? geometry.getAttribute('color') : undefined;
    tone.copy(material.color);
    if (material.map) tone.multiply(averageTone(material.map));
    const index = geometry.index;
    const count = index ? index.count : position.count;
    const toGroup = new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld);
    const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh;
    for (let i = 0; i < count; i++) {
      const vi = index ? index.getX(i) : i;
      if (skinned) (mesh as THREE.SkinnedMesh).getVertexPosition(vi, v);
      else v.fromBufferAttribute(position, vi);
      v.applyMatrix4(toGroup);
      positions.push(v.x, v.y, v.z);
      vc.copy(tone);
      if (color) vc.multiply(new THREE.Color(color.getX(vi), color.getY(vi), color.getZ(vi)));
      colors.push(vc.r, vc.g, vc.b);
    }
  });
  if (positions.length === 0) return null;
  let figure = new THREE.BufferGeometry();
  figure.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  figure.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  figure = mergeVertices(figure, 1e-4);
  figure = simplifyFigure(figure);
  figure.computeVertexNormals();
  figure.computeBoundingSphere();
  return figure;
}

function simplifyFigure(figure: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = figure.index;
  if (!index || index.count / 3 <= FIGURE_TRIANGLES) return figure;
  try {
    const positions = figure.getAttribute('position').array as Float32Array;
    const indices = new Uint32Array(index.array);
    const target = FIGURE_TRIANGLES * 3;
    const [result] = MeshoptSimplifier.simplify(indices, positions, 3, target, 0.05, []);
    if (result.length >= indices.length) return figure;
    figure.setIndex(new THREE.BufferAttribute(result, 1));
  } catch {
    // The simplifier is not ready: the figure keeps its triangles.
  }
  return figure;
}

const _matrix = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
/** The cast figure's own forward axis (a +Z-facing model): the march sways about it. */
const _fwdAxis = new THREE.Vector3(0, 0, 1);
const _sway = new THREE.Quaternion();

/** The bits of a rigged man the cast needs to stand him at rest (`RigInstance`). */
interface CastRig {
  play(state: 'idle', fade?: number): void;
  update(dt: number): void;
}

/**
 * Stand a rigged man in his idle pose at its first frame, so the extras are cast from a man at rest. His own
 * view crossfades back to whatever he is doing on its next frame.
 */
export function standForCast(rig: unknown): void {
  const r = rig as Partial<CastRig> | null;
  if (!r || typeof r.play !== 'function' || typeof r.update !== 'function') return;
  r.play('idle', 0);
  r.update(0);
}

/** The crowds of extras behind the formed waves of a mission, one instanced mesh per wave. */
export class WaveExtras {
  private readonly crowds = new Map<ExtrasBody, Crowd>();
  private readonly material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  private time = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly host: ExtrasHost,
  ) {
    void rigLodReady();
  }

  /** Draw calls the extras cost this frame (bench attribution). */
  get calls(): number {
    let n = 0;
    for (const c of this.crowds.values()) if (c.mesh && c.mesh.count > 0) n++;
    return n;
  }

  /** Extras standing this frame. */
  get standing(): number {
    let n = 0;
    for (const c of this.crowds.values()) n += c.mesh?.count ?? 0;
    return n;
  }

  sync(bodies: readonly ExtrasBody[], dt: number): void {
    this.time += dt;
    const live = new Set(bodies);
    for (const [body, crowd] of this.crowds) {
      if (live.has(body)) continue;
      this.drop(crowd);
      this.crowds.delete(body);
    }
    for (const body of bodies) {
      let crowd = this.crowds.get(body);
      if (!crowd) {
        crowd = { mesh: null, shown: 0, anchor: null, fwd: { x: 0, z: 1 }, speed: 0 };
        this.crowds.set(body, crowd);
      }
      this.syncCrowd(body, crowd, dt);
    }
  }

  dispose(): void {
    for (const crowd of this.crowds.values()) this.drop(crowd);
    this.crowds.clear();
    this.material.dispose();
  }

  private drop(crowd: Crowd): void {
    if (!crowd.mesh) return;
    this.scene.remove(crowd.mesh);
    crowd.mesh.geometry.dispose();
    crowd.mesh.dispose();
    crowd.mesh = null;
  }

  private syncCrowd(body: ExtrasBody, crowd: Crowd, dt: number): void {
    const men = body.ids.map((id) => this.host.units.get(id)).filter((u): u is ExtrasMan => !!u && !u.dead && !!u.view);
    const target = extrasFor(body, men.length);
    // They melt away or fall in a few at a time.
    const step = FADE_RATE * dt;
    crowd.shown = target > crowd.shown ? Math.min(target, crowd.shown + step) : Math.max(target, crowd.shown - step);
    const count = Math.round(crowd.shown);
    const seen = men.some((u) => u.view!.group.visible);
    if (count === 0 || men.length === 0 || !seen) {
      if (crowd.mesh) crowd.mesh.count = 0;
      return;
    }
    if (!crowd.mesh) {
      // Cast from a man of the wave's commonest kind (the foot of a host, not its few riders).
      const tally = new Map<string, number>();
      for (const u of men) tally.set(u.kind, (tally.get(u.kind) ?? 0) + 1);
      const kind = [...tally].sort((a, b) => b[1] - a[1])[0]![0];
      const model = men.find((u) => u.kind === kind && u.rig);
      if (!model) return;
      // Cast him standing, not caught mid-stride: a frozen stride gliding over the ground reads as a leap.
      standForCast(model.rig);
      const figure = castFigure(model.view!.group);
      if (!figure) return;
      const capacity = Math.min(EXTRAS_MAX, Math.round(body.start * EXTRAS_PER_MAN));
      crowd.mesh = new THREE.InstancedMesh(figure, this.material, capacity);
      crowd.mesh.name = 'wave-extras';
      crowd.mesh.castShadow = true;
      crowd.mesh.receiveShadow = true;
      crowd.mesh.frustumCulled = false;
      crowd.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(crowd.mesh);
    }
    // The wave's centre and facing, followed smoothly.
    let cx = 0;
    let cz = 0;
    let fx = 0;
    let fz = 0;
    for (const u of men) {
      cx += u.pos.x;
      cz += u.pos.z;
      fx += Math.cos(u.yaw);
      fz += Math.sin(u.yaw);
    }
    cx /= men.length;
    cz /= men.length;
    const len = Math.hypot(fx, fz);
    const follow = Math.min(1, FOLLOW * dt);
    if (!crowd.anchor) {
      crowd.anchor = { x: cx, z: cz };
      if (len > 1e-3) crowd.fwd = { x: fx / len, z: fz / len };
    } else {
      const ox = crowd.anchor.x;
      const oz = crowd.anchor.z;
      crowd.anchor.x += (cx - ox) * follow;
      crowd.anchor.z += (cz - oz) * follow;
      const moved = dt > 0 ? Math.hypot(crowd.anchor.x - ox, crowd.anchor.z - oz) / dt : 0;
      crowd.speed += (moved - crowd.speed) * follow;
      if (len > 1e-3) {
        const nx = crowd.fwd.x + (fx / len - crowd.fwd.x) * follow;
        const nz = crowd.fwd.z + (fz / len - crowd.fwd.z) * follow;
        const nl = Math.hypot(nx, nz) || 1;
        crowd.fwd = { x: nx / nl, z: nz / nl };
      }
    }
    const { anchor, fwd } = crowd;
    // The body's depth and front, not a straggler's: a rider out on the wing or a man left behind would
    // otherwise string the crowd out into one long file.
    const depths: number[] = [];
    const laterals: number[] = [];
    for (const u of men) {
      const dx = u.pos.x - anchor.x;
      const dz = u.pos.z - anchor.z;
      depths.push(-(dx * fwd.x + dz * fwd.z));
      laterals.push(-dx * fwd.z + dz * fwd.x);
    }
    const rear = Math.max(0, quantile(depths, 0.85));
    const width = quantile(laterals, 0.9) - quantile(laterals, 0.1);
    const slots = extrasSlots(count, anchor, fwd, rear, width, this.host.walkable);
    const marching = crowd.speed > MARCH_SPEED;
    const yaw = Math.atan2(fwd.z, fwd.x);
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      const stride = this.time * STRIDE_RATE + s.k * 1.7;
      // Each step lifts once (twice a stride) and the weight shifts from foot to foot once a stride.
      const lift = marching ? (0.5 - 0.5 * Math.cos(2 * stride)) * MARCH_LIFT : 0;
      const sway = marching ? Math.sin(stride) * MARCH_SWAY : 0;
      _pos.set(s.x, this.host.heightAt(s.x, s.z) + lift, s.z);
      _quat.setFromAxisAngle(_up, facingRotation(yaw + noise(s.k, 3) * 0.12));
      if (sway !== 0) _quat.multiply(_sway.setFromAxisAngle(_fwdAxis, sway));
      crowd.mesh.setMatrixAt(i, _matrix.compose(_pos, _quat, _scale));
    }
    crowd.mesh.count = slots.length;
    crowd.mesh.instanceMatrix.needsUpdate = true;
  }
}
