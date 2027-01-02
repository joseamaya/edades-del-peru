import * as THREE from 'three';
import type { MissionLayout } from '../campaign/types';
import type { Unit } from '../entities/Unit';
import { HUMAN_BASE_ASSET_ID } from '../model/defs/modelAssets';
import { applyFow, type FowUniforms } from './FowMaterial';
import { mergeColoredGeometry } from './rigAttire';
import { acquireRig } from './ModelAssets';
import { CHARACTER_SCALE } from './characterScale';
import type { RigInstance } from './RigInstance';
import { closeHands } from './handGrip';
import { createRigPose, type RigPose } from './rigPose';
import { facingRotation } from '../util/math';

/** How far the image follows the man who walks before it, in metres. */
const IMAGE_TRAIL = 3.4;

/** Heights in the bearers' own metres: the poles on their shoulders, and the bed resting on its feet. */
const SHOULDER = 1.43;
const RESTING = 0.3;
const SEAT = 0.42;
const BEARERS = [
  [-0.62, 1.55],
  [0.62, 1.55],
  [-0.62, -1.55],
  [0.62, -1.55],
] as const;

/**
 * The litter of a north-coast lord and its four bearers. The unit walks and the litter goes with it; when
 * `litter_down` runs the bearers lower it, and from then on it stands where it was left. The chronicles give
 * the litter (Cieza on the lords of the valleys); its drawing is an abstraction.
 */
export class RoyalLitter {
  private readonly group = new THREE.Group();
  private readonly bed: THREE.Mesh;
  private readonly curtain: THREE.Mesh | null = null;
  /** Where it was last carried; a loaded match takes the layout's `halt`. */
  private left: { x: number; z: number } | null = null;
  private readonly bearers: { rig: RigInstance; pose: RigPose }[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly def: NonNullable<MissionLayout['litter']>,
    private readonly heightAt: (x: number, z: number) => number,
    fow: FowUniforms,
  ) {
    this.group.name = 'royal_litter';
    this.group.scale.setScalar(CHARACTER_SCALE);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    applyFow(material, fow);
    this.bed = new THREE.Mesh(def.image ? imageGeometry() : litterGeometry(), material);
    this.bed.castShadow = true;
    this.bed.receiveShadow = true;
    this.group.add(this.bed);
    if (def.canopy) {
      this.curtain = new THREE.Mesh(curtainGeometry(), material);
      this.curtain.position.y = CANOPY;
      this.bed.add(new THREE.Mesh(canopyGeometry(), material), this.curtain);
    }
    for (const [x, z] of BEARERS) {
      const rig = acquireRig(HUMAN_BASE_ASSET_ID, def.bearers ?? 'chimu_villager_m');
      if (!rig) continue;
      rig.root.position.set(x, 0, z);
      closeHands(rig.root, [x < 0 ? 'l' : 'r']);
      this.group.add(rig.root);
      this.bearers.push({ rig, pose: createRigPose(rig, ['upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r']) });
    }
    scene.add(this.group);
  }

  update(
    dt: number,
    lord: Unit | undefined,
    environment: Readonly<Record<string, number>>,
    heir?: Unit,
    gone = false,
  ): void {
    if (gone) {
      this.group.visible = false;
      return;
    }
    // Taken: the bearers lower it where the lord is, he is pulled out, and it goes up again with the one who took it.
    const taken = Math.min(1, environment.litter_taken ?? 0);
    const swapped = taken > 0.5 && !!heir;
    if (swapped) lord?.unitView?.setCourtPose({ seated: 0, seatHeight: 0, prostrate: 0 });
    const unit = swapped ? heir : lord;
    const down = Math.max(Math.min(1, environment.litter_down ?? 0), taken < 1 ? Math.sin(taken * Math.PI) * 0.99 : 0);
    if (this.curtain) this.curtain.scale.y = THREE.MathUtils.lerp(0.1, 1, environment.curtain_falls ?? 0);
    const view = unit && !unit.dead ? unit.unitView : null;
    // Set down, it stays where it was left; the lord walks on from it. One whose lord fell lies there with nobody.
    const fallen = !!this.def.falls && !view && !!this.left;
    if (fallen) for (const { rig } of this.bearers) rig.root.visible = false;
    const landed = down >= 1 || fallen;
    if (landed || !unit || !view) {
      this.group.visible = landed;
      const left = this.left ?? this.def.halt;
      this.place(left.x, left.z);
    } else {
      const trail = this.def.image ? IMAGE_TRAIL : 0;
      this.left = { x: unit.pos.x - Math.cos(unit.yaw) * trail, z: unit.pos.z - Math.sin(unit.yaw) * trail };
      this.group.visible = view.view.group.visible;
      this.place(this.left.x, this.left.z);
      this.group.rotation.y = facingRotation(unit.yaw);
    }
    // Lowered in the first three quarters; then the lord gets up from it.
    const lowered = THREE.MathUtils.smoothstep(fallen ? 1 : down, 0, 0.7);
    const bedY = THREE.MathUtils.lerp(SHOULDER, RESTING, lowered);
    this.bed.position.y = bedY;
    if (view && !this.def.image) {
      const homage = environment.homage ?? 0;
      view.setCourtPose({
        seated: 1 - THREE.MathUtils.smoothstep(down, 0.75, 1),
        seatHeight: (bedY + SEAT) * CHARACTER_SCALE,
        // Down, a long moment, and two captains raise him (Garcilaso, VI, 33).
        prostrate: THREE.MathUtils.smoothstep(homage, 0, 0.18) * (1 - THREE.MathUtils.smoothstep(homage, 0.82, 1)),
      });
    }
    if (!this.group.visible) return;
    const speed = landed || !unit ? 0 : Math.hypot(unit.vel.x, unit.vel.z);
    this.bearers.forEach(({ rig, pose }, i) => {
      pose.reset();
      rig.play(speed > 0.15 ? 'walk' : 'idle');
      const reference = rig.referenceSpeed('walk') ?? 1;
      rig.setPlaybackRate(speed > 0.15 ? THREE.MathUtils.clamp(speed / reference, 0.6, 1.4) : 1);
      rig.update(dt);
      // The hand on the pole's side goes up to it while they carry.
      const inner = BEARERS[i]![0] < 0 ? 'l' : 'r';
      pose.turn(`upperarm_${inner}`, 'x', -24 * (1 - lowered));
      pose.turn(`lowerarm_${inner}`, 'x', -66 * (1 - lowered));
    });
  }

  private place(x: number, z: number): void {
    this.group.position.set(x, this.heightAt(x, z), z);
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const { rig } of this.bearers) rig.dispose();
    this.bed.geometry.dispose();
    (this.bed.material as THREE.Material).dispose();
  }
}

/** Poles, bed, a low seat with its stepped backrest, and a fringe of feathers; the origin is the poles' height. */
function litterGeometry(): THREE.BufferGeometry {
  const wood = new THREE.Color(0x5e3f26);
  const gold = new THREE.Color(0xc99a3c);
  const red = new THREE.Color(0x9c3a26);
  const cream = new THREE.Color(0xe6d6b0);
  const teal = new THREE.Color(0x3c7a78);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
  for (const x of [-0.44, 0.44]) {
    pieces.push([new THREE.CylinderGeometry(0.045, 0.045, 4.1, 7).rotateX(Math.PI / 2).translate(x, 0, 0), wood]);
    for (const z of [-2.05, 2.05]) pieces.push([box(0.11, 0.11, 0.1, x, 0, z), gold]);
    // Short feet, so it stands level on the ground.
    for (const z of [-0.6, 0.6]) pieces.push([box(0.08, 0.3, 0.08, x, -0.15, z), wood]);
  }
  pieces.push([box(1.0, 0.08, 1.5, 0, 0.07, 0), wood]);
  pieces.push([box(1.06, 0.05, 1.56, 0, 0.12, 0), red]);
  pieces.push([box(0.56, 0.28, 0.5, 0, 0.28, -0.1), cream]);
  // The backrest, stepped like the painted ones of the coast.
  for (const [w, y] of [
    [0.98, 0.3],
    [0.74, 0.56],
    [0.44, 0.8],
  ] as const) {
    pieces.push([box(w, 0.27, 0.07, 0, y, -0.56), gold]);
    pieces.push([box(w - 0.14, 0.13, 0.09, 0, y, -0.56), red]);
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.07;
    pieces.push([
      new THREE.ConeGeometry(0.035, 0.34 - Math.abs(i - 3) * 0.03, 5).translate(x, 1.08, -0.56),
      i % 2 ? cream : teal,
    ]);
  }
  // The feather fringe along both sides.
  for (let i = 0; i < 12; i++)
    for (const x of [-0.53, 0.53])
      pieces.push([box(0.03, 0.17, 0.1, x, 0.02, -0.68 + i * 0.124), [teal, cream, red][i % 3]!]);
  return mergeColoredGeometry(pieces)!;
}

/** The founder's image on its poles: a stiff carved figure in a feather crown and a long shirt. An abstraction. */
function imageGeometry(): THREE.BufferGeometry {
  const wood = new THREE.Color(0x5e3f26);
  const stone = new THREE.Color(0x8d7a63);
  const cloth = new THREE.Color(0x7d2f26);
  const cream = new THREE.Color(0xe0cfa4);
  const dark = new THREE.Color(0x2c211a);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
  for (const x of [-0.44, 0.44]) {
    pieces.push([new THREE.CylinderGeometry(0.045, 0.045, 4.1, 7).rotateX(Math.PI / 2).translate(x, 0, 0), wood]);
    for (const z of [-0.6, 0.6]) pieces.push([box(0.08, 0.3, 0.08, x, -0.15, z), wood]);
  }
  pieces.push([box(1.0, 0.08, 1.3, 0, 0.07, 0), wood]);
  pieces.push([box(0.72, 0.16, 0.72, 0, 0.18, 0), stone]);
  // The shirt, flared, with a stepped band; arms folded on the chest; the face and its crown.
  pieces.push([new THREE.CylinderGeometry(0.24, 0.33, 0.86, 8).translate(0, 0.69, 0), cloth]);
  pieces.push([new THREE.CylinderGeometry(0.315, 0.325, 0.1, 8).translate(0, 0.42, 0), cream]);
  pieces.push([box(0.5, 0.1, 0.14, 0, 0.92, 0.2), stone]);
  pieces.push([box(0.34, 0.38, 0.32, 0, 1.31, 0), stone]);
  for (const x of [-0.08, 0.08]) pieces.push([box(0.06, 0.05, 0.02, x, 1.36, 0.165), dark]);
  pieces.push([box(0.16, 0.035, 0.02, 0, 1.22, 0.165), dark]);
  pieces.push([box(0.4, 0.08, 0.38, 0, 1.52, 0), cloth]);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 0.7;
    const feather = new THREE.ConeGeometry(0.045, 0.42, 5).translate(0, 0.2, 0).rotateZ(-a);
    pieces.push([feather.translate(Math.sin(a) * 0.14, 1.56, 0), i % 2 ? cream : cloth]);
  }
  return mergeColoredGeometry(pieces)!;
}

/** Height of the canopy over the poles. */
const CANOPY = 2;

/** Four posts and a feathered roof over the seat; Guaman Poma draws the Inca's litter with one. */
function canopyGeometry(): THREE.BufferGeometry {
  const wood = new THREE.Color(0x5e3f26);
  const gold = new THREE.Color(0xc99a3c);
  const red = new THREE.Color(0xa8321f);
  const cream = new THREE.Color(0xe6d6b0);
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
  for (const x of [-0.5, 0.5])
    for (const z of [-0.74, 0.74])
      pieces.push([new THREE.CylinderGeometry(0.028, 0.028, CANOPY, 6).translate(x, CANOPY / 2, z), wood]);
  pieces.push([new THREE.BoxGeometry(1.2, 0.07, 1.68).translate(0, CANOPY + 0.03, 0), gold]);
  pieces.push([new THREE.BoxGeometry(1.06, 0.12, 1.52).translate(0, CANOPY + 0.12, 0), red]);
  pieces.push([new THREE.BoxGeometry(0.8, 0.1, 1.2).translate(0, CANOPY + 0.22, 0), cream]);
  return mergeColoredGeometry(pieces)!;
}

/** The curtain, hanging from the roof: rolled up it is a tenth of its fall. */
function curtainGeometry(): THREE.BufferGeometry {
  const red = new THREE.Color(0x8e2b1c);
  const gold = new THREE.Color(0xc99a3c);
  const fall = CANOPY - 0.1;
  const pieces: [THREE.BufferGeometry, THREE.Color][] = [];
  const panel = (w: number, d: number, x: number, z: number): void => {
    pieces.push([new THREE.BoxGeometry(w, fall * 0.9, d).translate(x, -fall * 0.45, z), red]);
    pieces.push([new THREE.BoxGeometry(w * 1.01, fall * 0.1, d * 1.01).translate(x, -fall * 0.95, z), gold]);
  };
  for (const x of [-0.55, 0.55]) panel(0.03, 1.52, x, 0);
  for (const z of [-0.79, 0.79]) panel(1.1, 0.03, 0, z);
  return mergeColoredGeometry(pieces)!;
}
