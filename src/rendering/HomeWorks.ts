import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Building } from '../entities/Building';
import { HUMAN_BASE_ASSET_ID, type RigVariant } from '../model/defs/modelAssets';
import { CHARACTER_SCALE } from './characterScale';
import { applyFow, type FowUniforms } from './FowMaterial';
import { acquireRig, loadModelAsset } from './ModelAssets';
import type { RigInstance } from './RigInstance';
import { RIG_FAR_DISTANCE, rigLodReady, setRigFar } from './rigLod';
import { CREW_PICK_PX, type CrewLabel } from './SiteCrew';

/** Seconds a dwelling takes to be rebuilt before the player's eyes; its new level counts from the start. */
export const HOME_WORKS_SECONDS = 18;
/** Share of the works in which the old rooms come down and are filled in. */
const BURY = 0.38;
/** Share at which the last course is laid; the hands leave after it. */
const RAISED = 0.94;
/** Height of the fill over the old floor, against the old walls. */
const FILL = 0.36;
/** Dwellings with people at work at once: each figure is a skinned rig, and several houses may improve together. */
const CREWS = 2;
/** Dwellings rebuilt before the eyes at once; the rest of a whole quarter improving together just change. */
const WORKS = 3;
const STONES = 34;
const DUST_EVERY = 0.5;

const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

/** What stands at a moment of the works, in shares: of the old rooms, of the fill over them, of the new house. */
export function homeWorksAt(t: number): { old: number; fill: number; raised: number } {
  if (t < BURY) return { old: 1 - (1 - FILL) * smooth(t / BURY), fill: smooth(t / BURY), raised: 0 };
  const up = (t - BURY) / (RAISED - BURY);
  // The new floor is trodden over the levelled fill while the walls go up round it.
  return { old: 0, fill: 1 - smooth(up / 0.7), raised: smooth(up) };
}

/** The colour of the cut: solid clay and fill, not a hollow box (linear RGB). */
const CUT = 'vec3(0.42, 0.31, 0.17)';

interface Clipped {
  material: THREE.Material;
  side: THREE.Side;
  compile: THREE.Material['onBeforeCompile'];
  key: THREE.Material['customProgramCacheKey'];
}

interface Works {
  home: Building;
  time: number;
  /** Puts the new house in place of the old one; null once done. */
  raise: (() => void) | null;
  /** The view whose materials are cut now. */
  cut: THREE.Group | null;
  clipped: Clipped[];
  plane: THREE.Plane;
  bottom: number;
  height: number;
  fill: THREE.Group;
  /** People work at it: booked before their figures load, so two houses at once do not each take the last place. */
  manned: boolean;
  crew: RigInstance[];
  far: boolean;
  dust: number;
}

export interface HomeWorksWorld {
  scene: THREE.Scene;
  fow: FowUniforms;
  heightAt(x: number, z: number): number;
  seen(x: number, z: number): boolean;
  walkable(x: number, z: number): boolean;
  dust(x: number, y: number, z: number): void;
}

/**
 * A dwelling rebuilt on its own spot, over the rooms its families lived in: the old walls come down into a fill of
 * stone and earth, and the new house rises over it. Presentation only: a match loaded meanwhile finds it finished.
 */
export class HomeWorks {
  readonly label: CrewLabel = {
    title: 'Familia que rehace su casa',
    detalle: 'Entierra los cuartos viejos y levanta encima',
  };
  private works = new Map<number, Works>();
  private disposed = false;

  constructor(private readonly world: HomeWorksWorld) {}

  get count(): number {
    return this.works.size;
  }

  /** Begin the works on a dwelling that still shows its old rooms; `raise` swaps its model. */
  start(home: Building, people: readonly RigVariant[], raise: () => void): void {
    this.finish(home.id);
    const old = home.view?.group;
    if (!old || this.works.size >= WORKS) return raise();
    const box = boundsOf(old);
    const works: Works = {
      home,
      time: 0,
      raise,
      cut: null,
      clipped: [],
      plane: new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
      bottom: box.min.y,
      height: box.max.y - box.min.y,
      fill: this.layFill(box),
      manned: people.length > 0 && [...this.works.values()].filter((w) => w.manned).length < CREWS,
      crew: [],
      far: false,
      dust: 0,
    };
    this.works.set(home.id, works);
    this.show(works);
    if (works.manned) void this.gather(works, box, people);
  }

  /** End the works at once with the new house standing (it is dressed again, emptied or lost). */
  finish(id: number): void {
    const works = this.works.get(id);
    if (!works) return;
    this.works.delete(id);
    this.uncut(works);
    if (!works.home.dead) works.raise?.();
    works.fill.removeFromParent();
    works.fill.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    for (const rig of works.crew) rig.dispose();
    works.crew = [];
  }

  update(dt: number, eye?: THREE.Vector3): void {
    for (const [id, works] of this.works) {
      works.time += dt;
      if (works.home.dead || !works.home.view || works.time >= HOME_WORKS_SECONDS) this.finish(id);
      else {
        if (works.raise && works.time >= HOME_WORKS_SECONDS * BURY) this.swap(works);
        this.show(works);
        this.work(works, dt, eye);
      }
    }
  }

  private swap(works: Works): void {
    this.uncut(works);
    works.raise?.();
    works.raise = null;
    const now = works.home.view?.group;
    if (!now) return;
    const box = boundsOf(now);
    works.bottom = box.min.y;
    works.height = box.max.y - box.min.y;
  }

  private show(works: Works): void {
    const { old, fill, raised } = homeWorksAt(works.time / HOME_WORKS_SECONDS);
    // Another change of model (a new age) leaves the old cut behind.
    const view = works.home.view!.group;
    if (works.cut !== view) {
      this.uncut(works);
      this.cut(works, view);
    }
    works.plane.constant = works.bottom + works.height * (works.raise ? old : raised) + 0.02;
    works.fill.scale.y = Math.max(0.001, fill);
    works.fill.visible = fill > 0.01 && this.world.seen(works.home.pos.x, works.home.pos.z);
  }

  private work(works: Works, dt: number, eye?: THREE.Vector3): void {
    const { x, z } = works.home.pos;
    const seen = this.world.seen(x, z);
    const done = works.time / HOME_WORKS_SECONDS >= RAISED;
    const far = !!eye && !!works.crew[0] && eye.distanceTo(works.crew[0].root.position) > RIG_FAR_DISTANCE;
    if (far !== works.far) {
      works.far = far;
      for (const rig of works.crew) setRigFar(rig.root, far);
    }
    for (const rig of works.crew) {
      rig.root.visible = seen;
      rig.play(done ? 'idle' : 'build');
      rig.update(dt);
    }
    works.dust -= dt;
    if (works.dust > 0 || !seen || done) return;
    works.dust = DUST_EVERY;
    const turn = works.time * 7.3;
    const reach = works.home.radius * 0.5;
    this.world.dust(x + Math.cos(turn) * reach, works.plane.constant, z + Math.sin(turn) * reach);
  }

  /** Two of the household at the front corners, facing the walls. */
  private async gather(works: Works, box: THREE.Box3, people: readonly RigVariant[]): Promise<void> {
    const [asset] = await Promise.all([loadModelAsset(HUMAN_BASE_ASSET_ID), rigLodReady()]);
    if (!asset || this.disposed || this.works.get(works.home.id) !== works) return;
    const { x, z } = works.home.pos;
    const [rx, rz] = [(box.max.x - box.min.x) / 2 + 0.55, (box.max.z - box.min.z) / 2 + 0.55];
    const spots = [
      [-0.75, 1],
      [1, 0.35],
      [-1, -0.2],
      [0.6, -1],
    ].map(([sx, sz]) => ({ x: x + sx! * rx, z: z + sz! * rz }));
    const free = spots.filter((p) => this.world.walkable(p.x, p.z)).slice(0, 2);
    free.forEach((p, i) => {
      const rig = acquireRig(HUMAN_BASE_ASSET_ID, people[i % people.length]!);
      if (!rig) return;
      rig.root.scale.setScalar(CHARACTER_SCALE);
      rig.root.position.set(p.x, this.world.heightAt(p.x, p.z), p.z);
      rig.root.rotation.y = Math.atan2(x - p.x, z - p.z);
      rig.root.visible = false;
      rig.play('build', 0);
      rig.update(i * 0.45);
      this.world.scene.add(rig.root);
      works.crew.push(rig);
    });
  }

  /** The old walls' stone and earth, levelled over the old floor. */
  private layFill(box: THREE.Box3): THREE.Group {
    const size = box.getSize(new THREE.Vector3());
    const at = box.getCenter(new THREE.Vector3());
    const [w, h, d] = [size.x * 0.84, size.y * FILL, size.z * 0.8];
    const group = new THREE.Group();
    group.name = 'home_fill';
    group.position.set(at.x, box.min.y, at.z);
    // Four sloping sides under a level top.
    const bank = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.88, Math.SQRT1_2, 1, 4).toNonIndexed();
    bank.rotateY(Math.PI / 4);
    bank.scale(w, h, d);
    bank.translate(0, h / 2, 0);
    const parts = [tinted(bank, 0xb79f76)];
    const one = new THREE.Object3D();
    for (let i = 0; i < STONES; i++) {
      const [a, b, c] = [0.618034, 0.754878, 0.569841].map((k) => (i * k + 0.31) % 1) as [number, number, number];
      const edge = i % 3 === 0;
      // One in three on the slope, the rest bedded in the top.
      one.position.set((a - 0.5) * w * 0.94, edge ? h * (0.25 + 0.5 * c) : h * 0.97, (b - 0.5) * d * 0.94);
      if (edge) one.position.z = (b < 0.5 ? -0.5 : 0.5) * d * 0.96;
      const s = 0.26 + 0.3 * c;
      one.scale.set(s * 1.3, s * 0.7, s);
      one.rotation.set(a * 0.6, b * 6.28, c * 0.6);
      one.updateMatrix();
      parts.push(tinted(new THREE.DodecahedronGeometry(0.5, 0).applyMatrix4(one.matrix), 0xa3967f));
    }
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    applyFow(material, this.world.fow);
    // One mesh, and no shadow of its own: it lies between walls that cast theirs.
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const part of parts) part.dispose();
    this.world.scene.add(group);
    return group;
  }

  private cut(works: Works, view: THREE.Group): void {
    works.cut = view;
    view.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        // The house's own materials; the rings, bars and pick proxy share theirs with every entity.
        if (!(material instanceof THREE.MeshStandardMaterial) || works.clipped.some((c) => c.material === material))
          continue;
        const { side, onBeforeCompile: compile, customProgramCacheKey: key } = material;
        works.clipped.push({ material, side, compile, key });
        material.clippingPlanes = [works.plane];
        material.clipShadows = true;
        material.side = THREE.DoubleSide;
        material.shadowSide = THREE.FrontSide;
        material.onBeforeCompile = (shader, renderer) => {
          compile.call(material, shader, renderer);
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb = ${CUT};`,
          );
        };
        material.customProgramCacheKey = () => `${key.call(material)}|home-works`;
        material.needsUpdate = true;
      }
    });
  }

  private uncut(works: Works): void {
    for (const { material, side, compile, key } of works.clipped) {
      material.clippingPlanes = null;
      material.side = side;
      material.shadowSide = null;
      material.onBeforeCompile = compile;
      material.customProgramCacheKey = key;
      material.needsUpdate = true;
    }
    works.clipped = [];
    works.cut = null;
  }

  /** As `SiteCrew.figureNear`, for the hover tooltip. */
  figureNear(
    sx: number,
    sy: number,
    project: (x: number, y: number, z: number) => { x: number; y: number },
    px = CREW_PICK_PX,
  ): number | null {
    let best = px;
    for (const { crew } of this.works.values())
      for (const { root } of crew) {
        if (!root.visible) continue;
        const s = project(root.position.x, root.position.y + 1, root.position.z);
        best = Math.min(best, Math.hypot(s.x - sx, s.y - sy));
      }
    return best < px ? best : null;
  }

  dispose(): void {
    this.disposed = true;
    for (const [id, works] of [...this.works]) {
      works.raise = null;
      this.finish(id);
    }
  }
}

/** World bounds of the drawn house, without its rings and bars. */
function boundsOf(view: THREE.Group): THREE.Box3 {
  view.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  view.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const material = mesh.isMesh && (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
    if (material instanceof THREE.MeshStandardMaterial) box.expandByObject(mesh);
  });
  return box.isEmpty() ? new THREE.Box3().setFromObject(view) : box;
}

function tinted(geometry: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
