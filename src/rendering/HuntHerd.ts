import * as THREE from 'three';
import { huntModelChoice, type HuntSpecies } from '../model/defs/wildlife';
import { faunaTemplate, type FaunaTemplate } from './faunaModels';
import { acquireRig } from './ModelAssets';
import type { RigInstance } from './RigInstance';

const GAIT_OFFSETS = [0, Math.PI, Math.PI, 0];
const ANIMALS = 3;
const LEGS = 4;
/** Past this camera distance the herd draws its two instanced meshes instead of three skinned rigs. */
export const HUNT_RIG_RANGE = 60;
/** Extra metres before a detailed herd drops back, so a camera hovering at the edge does not flicker. */
export const HUNT_RIG_HYSTERESIS = 12;
/** Seconds the herd stays wary after its hunter was last seen, and seconds it takes to move off. */
const ALARM_SECONDS = 1.5;
const FLIGHT_SECONDS = 1.2;

interface HerdAnimal {
  angle: number;
  speed: number;
  radius: number;
  phase: number;
  /** Orbits covered since spawn; grazing pauses the walk without teleporting the animal. */
  travelled: number;
}

interface CarcassSpot {
  x: number;
  z: number;
  yaw: number;
}

/**
 * Presentation-only herd for a hunt resource node. Three stylised animals walk
 * small deterministic orbits; harvesting converts them to low carcasses without
 * changing the node's simulation or resource amount. The species follows the
 * map biome (vicuña in the highlands, deer on the coast/jungle).
 */
export class HuntHerd {
  readonly group = new THREE.Group();
  private readonly template: FaunaTemplate;
  private readonly body: THREE.InstancedMesh;
  private readonly legs: THREE.InstancedMesh;
  private readonly carcasses: THREE.InstancedMesh;
  private readonly liveMaterial: THREE.MeshStandardMaterial;
  private readonly carcassMaterial: THREE.MeshStandardMaterial;
  private readonly animals: HerdAnimal[] = [];
  /** Rigged animals when the species has a project model; the instanced path is the fallback. */
  private readonly rigs: RigInstance[] = [];
  private readonly carcassSpots: CarcassSpot[] = [];
  private readonly bodyDummy = new THREE.Object3D();
  private readonly legDummy = new THREE.Object3D();
  private readonly matrix = new THREE.Matrix4();
  private liveCount = ANIMALS;
  private time = 0;
  private lastTime = 0;
  private detailed = false;
  /** Direction of the hunter (node space), when the alarm ends, and how far the herd has moved off (0–1). */
  private hunter = 0;
  private alarm = -1;
  private fear = 0;
  private fadeStart = -1;
  private fadeSeconds = 0;

  constructor(seed: number, species: HuntSpecies) {
    this.template = faunaTemplate(species);
    this.liveMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0,
    });
    this.carcassMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0x9a7a5a,
      roughness: 1,
      metalness: 0,
    });
    this.body = new THREE.InstancedMesh(this.template.body, this.liveMaterial, ANIMALS);
    this.legs = new THREE.InstancedMesh(this.template.leg ?? this.template.body, this.liveMaterial, ANIMALS * LEGS);
    this.carcasses = new THREE.InstancedMesh(this.template.body, this.carcassMaterial, ANIMALS);
    this.body.name = 'hunt_bodies';
    this.legs.name = 'hunt_legs';
    this.carcasses.name = 'hunt_carcasses';
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.legs.castShadow = true;
    this.legs.receiveShadow = true;
    this.carcasses.castShadow = true;
    this.carcasses.receiveShadow = true;
    this.carcasses.count = 0;
    this.group.name = 'hunt_herd';
    this.group.add(this.body, this.legs, this.carcasses);

    for (let i = 0; i < ANIMALS; i++) {
      this.animals.push({
        angle: (seed * 0.73 + i * 2.1) % (Math.PI * 2),
        speed: 0.22 + ((seed + i * 7) % 5) * 0.012,
        radius: 0.85 + (i % 2) * 0.18,
        phase: seed * 1.37 + i * 1.9,
        travelled: 0,
      });
    }
    const choice = huntModelChoice(species);
    if (choice) {
      for (let i = 0; i < ANIMALS; i++) {
        const rig = acquireRig(choice.asset);
        if (rig) {
          rig.root.name = `hunt_animal_${i}`;
          this.rigs.push(rig);
        }
      }
      // A partial herd would mix two art styles; keep the instanced fallback instead.
      if (this.rigs.length < ANIMALS) {
        for (const rig of this.rigs) rig.dispose();
        this.rigs.length = 0;
      }
      for (const rig of this.rigs) {
        this.group.add(rig.root);
        // A map can carry a dozen hunt nodes; their shadow pass would add ~50k triangles to the m_lima frame
        // (800k cap). The small, often-distant animals keep their lit look, the carcasses keep their shadows.
        rig.root.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (mesh.isMesh) mesh.castShadow = false;
        });
      }
    }
    this.update(0);
  }

  get live(): number {
    return this.liveCount;
  }

  get carcassCount(): number {
    return ANIMALS - this.liveCount;
  }

  /** Someone hunts from here (node space): the animals bunch on the other side until he leaves. */
  shyFrom(x: number, z: number): void {
    this.hunter = Math.atan2(z, x);
    this.alarm = this.time + ALARM_SECONDS;
  }

  /** `cameraDistance` lets the herd drop to the instanced meshes when it is far from the camera. */
  update(time: number, cameraDistance?: number): void {
    const dt = Math.min(0.1, Math.max(0, time - this.lastTime));
    this.time = time;
    this.lastTime = time;
    const near = cameraDistance === undefined || cameraDistance <= HUNT_RIG_RANGE;
    const stillNear = cameraDistance === undefined || cameraDistance <= HUNT_RIG_RANGE + HUNT_RIG_HYSTERESIS;
    this.detailed = this.rigs.length > 0 && (near || (this.detailed && stillNear));
    this.fear = THREE.MathUtils.clamp(this.fear + (time < this.alarm ? dt : -dt) / FLIGHT_SECONDS, 0, 1);
    const fear = this.fear * this.fear * (3 - 2 * this.fear);
    const t = this.template;
    for (let i = 0; i < this.liveCount; i++) {
      const a = this.animals[i];
      const grazing = Math.sin(time * 0.23 + a.phase) > 0.72;
      if (!grazing) a.travelled += a.speed * dt;
      const { x, z, angle } = this.spot(a, i, fear);

      if (this.detailed) {
        const rig = this.rigs[i];
        rig.root.visible = true;
        rig.root.position.set(x, 0, z);
        rig.root.rotation.y = -angle;
        rig.play(grazing ? 'eat' : 'walk', 0.25);
        rig.update(dt);
        continue;
      }

      const bob = grazing ? 0 : Math.abs(Math.sin(time * 4.2 + a.phase)) * 0.025;
      this.bodyDummy.position.set(x, bob, z);
      this.bodyDummy.rotation.set(0, -angle, 0);
      this.bodyDummy.updateMatrix();
      this.body.setMatrixAt(i, this.bodyDummy.matrix);

      const swing = grazing ? 0 : Math.sin(time * 5.4 + a.phase) * 0.42;
      for (let leg = 0; leg < LEGS; leg++) {
        const side = leg < 2 ? -1 : 1;
        const front = leg % 2 === 0;
        this.legDummy.position.set(side * t.legX, t.hipY, front ? t.legZFront : t.legZBack);
        this.legDummy.rotation.set(swing * Math.sin(GAIT_OFFSETS[leg] + this.time * 5.4 + a.phase), 0, 0);
        this.legDummy.updateMatrix();
        this.matrix.multiplyMatrices(this.bodyDummy.matrix, this.legDummy.matrix);
        this.legs.setMatrixAt(i * LEGS + leg, this.matrix);
      }
    }
    this.syncCounts();
  }

  /** Where an animal is: on its round, or off beyond the node with the others, its back to the hunter. */
  private spot(a: HerdAnimal, index: number, fear: number): { x: number; z: number; angle: number } {
    const round = a.angle + a.travelled;
    const x = Math.cos(round) * a.radius;
    const z = Math.sin(round) * a.radius;
    if (fear === 0) return { x, z, angle: round };
    const away = this.hunter + Math.PI + (index - (ANIMALS - 1) / 2) * 0.75;
    const reach = 1.5 + (index % 2) * 0.35;
    // `angle` is the round's: an animal faces along it, a quarter turn from the way it looks when it flees.
    const heading = away - Math.PI / 2 + Math.sin(this.time * 0.6 + a.phase) * 0.35;
    const turn = Math.atan2(Math.sin(heading - round), Math.cos(heading - round));
    return {
      x: x + (Math.cos(away) * reach - x) * fear,
      z: z + (Math.sin(away) * reach - z) * fear,
      angle: round + turn * fear,
    };
  }

  /** Map the remaining resource fraction to live animals and carcasses. */
  setRemaining(ratio: number): void {
    const wantedCarcasses = ratio > 2 / 3 ? 0 : ratio > 1 / 3 ? 1 : ratio > 0 ? 2 : ANIMALS;
    while (this.carcassCount < wantedCarcasses && this.liveCount > 0) {
      const a = this.animals[this.liveCount - 1];
      const { x, z, angle } = this.spot(a, this.liveCount - 1, this.fear);
      this.carcassSpots.push({ x, z, yaw: -angle });
      const rig = this.rigs[this.liveCount - 1];
      if (rig) rig.root.visible = false;
      this.liveCount--;
    }
    this.syncCounts();
  }

  /** Fade the remaining herd out before its node is removed. */
  fadeOut(seconds: number): void {
    this.fadeStart = this.time;
    this.fadeSeconds = Math.max(0.01, seconds);
    this.liveMaterial.transparent = true;
    this.carcassMaterial.transparent = true;
    this.liveMaterial.needsUpdate = true;
    this.carcassMaterial.needsUpdate = true;
  }

  dispose(): void {
    for (const rig of this.rigs) rig.dispose();
    this.rigs.length = 0;
    this.body.dispose();
    this.legs.dispose();
    this.carcasses.dispose();
    this.liveMaterial.dispose();
    this.carcassMaterial.dispose();
  }

  private syncCounts(): void {
    this.body.count = this.detailed ? 0 : this.liveCount;
    this.legs.count = this.detailed ? 0 : this.liveCount * LEGS;
    if (!this.detailed) for (const rig of this.rigs) rig.root.visible = false;
    this.carcasses.count = this.carcassCount;
    this.body.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    this.updateCarcasses();
  }

  private updateCarcasses(): void {
    if (this.fadeStart >= 0) {
      const opacity = Math.max(0, 1 - (this.time - this.fadeStart) / this.fadeSeconds);
      this.liveMaterial.opacity = opacity;
      this.carcassMaterial.opacity = opacity;
      // Rigs share their materials with the asset cache, so they fade by shrinking instead of by opacity.
      for (const rig of this.rigs) rig.root.scale.setScalar(Math.max(0.001, opacity));
    }
    for (let i = 0; i < this.carcassCount; i++) {
      const spot = this.carcassSpots[i];
      this.bodyDummy.position.set(spot.x, 0.28, spot.z);
      this.bodyDummy.rotation.set(0, spot.yaw, Math.PI / 2);
      this.bodyDummy.updateMatrix();
      this.carcasses.setMatrixAt(i, this.bodyDummy.matrix);
    }
    this.carcasses.instanceMatrix.needsUpdate = true;
  }
}
