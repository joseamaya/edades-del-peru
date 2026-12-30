import * as THREE from 'three';
import { applyFow, type FowUniforms } from './FowMaterial';

/** Seconds a load of stones takes from the brow of the slope to the ground below. */
const ROCKS_ROLL = 1.7;
/** How long they lie there before the ground is clear for the next ones. */
const REST = 7;
const PER_LOAD = 9;
const LOADS = 4;

interface Load {
  from: { x: number; z: number };
  to: { x: number; z: number };
  radius: number;
  age: number;
  landed: boolean;
}

/** Stones let go from a slope (`strike.rocks`): they bounce down it, throw up dust and stay where they stop. */
export class RollingRocks {
  private readonly mesh: THREE.InstancedMesh;
  private readonly loads: Load[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly heightAt: (x: number, z: number) => number,
    fow: FowUniforms,
    private readonly dust: (x: number, y: number, z: number, count: number) => void,
  ) {
    const geometry = new THREE.DodecahedronGeometry(0.62, 0).scale(1.15, 0.85, 1);
    const material = new THREE.MeshStandardMaterial({ color: 0x8b7a63, roughness: 0.95, flatShading: true });
    applyFow(material, fow);
    this.mesh = new THREE.InstancedMesh(geometry, material, PER_LOAD * LOADS);
    this.mesh.name = 'rolling_rocks';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  roll(from: { x: number; z: number }, to: { x: number; z: number }, radius: number): void {
    if (this.loads.length >= LOADS) this.loads.shift();
    this.loads.push({ from, to, radius, age: 0, landed: false });
  }

  update(dt: number): void {
    if (!this.loads.length && !this.mesh.count) return;
    let n = 0;
    for (const load of this.loads) {
      load.age += dt;
      for (let i = 0; i < PER_LOAD; i++) this.place(load, i, n++);
      if (!load.landed && load.age >= ROCKS_ROLL) {
        load.landed = true;
        this.dust(load.to.x, this.heightAt(load.to.x, load.to.z) + 0.4, load.to.z, 22);
      }
    }
    while (this.loads[0] && this.loads[0].age > ROCKS_ROLL + REST) this.loads.shift();
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private place(load: Load, i: number, slot: number): void {
    // A golden-angle spread: the stones cover the circle that is struck.
    const angle = i * 2.4;
    const reach = Math.sqrt((i + 0.5) / PER_LOAD) * load.radius * 0.8;
    const t = Math.min(1, Math.max(0, load.age - (i % 4) * 0.09) / (ROCKS_ROLL - 0.27));
    const run = t * t * (2 - t);
    const x = load.from.x + (load.to.x + Math.cos(angle) * reach - load.from.x) * run;
    const z = load.from.z + (load.to.z + Math.sin(angle) * reach - load.from.z) * run;
    const size = 0.65 + ((i * 7) % 5) * 0.16;
    const bounce = Math.abs(Math.sin(t * Math.PI * (3 + (i % 3)))) * (1 - t) * 1.6;
    // At rest they sink away, so the pass never fills up with stones no one can walk through.
    const sunk = Math.max(0, load.age - ROCKS_ROLL - REST + 1) * 1.2;
    this.dummy.position.set(x, this.heightAt(x, z) + size * 0.4 + bounce - sunk, z);
    this.dummy.rotation.set(run * 14 + i, i * 1.3, run * 9);
    this.dummy.scale.setScalar(size);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(slot, this.dummy.matrix);
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
