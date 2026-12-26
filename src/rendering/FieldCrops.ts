import * as THREE from 'three';
import type { FieldPatch } from '../model/defs/hazards';
import { applyFow, type FowUniforms } from './FowMaterial';

/** Metres between two rows, and between two plants of a row. */
const ROW = 1.3;
const STEP = 0.95;
/** Beyond this the painted plot alone reads as a sown field. */
const VISIBLE_DISTANCE = 130;

/**
 * Rows of maize on the painted plots of a valley. One draw call a field; far from the camera it is not drawn.
 */
export class FieldCrops {
  readonly mesh: THREE.InstancedMesh;
  private readonly spots: { x: number; y: number; z: number; yaw: number; size: number }[] = [];
  private readonly centre: { x: number; z: number };
  private readonly reach: number;
  private shown = -1;

  constructor(
    scene: THREE.Scene,
    patch: FieldPatch,
    size: number,
    heightAt: (x: number, z: number) => number,
    sownAt: (x: number, z: number) => boolean,
    fow: FowUniforms,
  ) {
    const noise = (i: number, k: number): number => {
      const v = Math.sin(i * 91.7 + k * 217.3) * 43758.5453;
      return v - Math.floor(v);
    };
    const [cx, cz, rx, rz] = [patch.x, patch.z, patch.rx, patch.rz].map((v) => v * size) as [
      number,
      number,
      number,
      number,
    ];
    this.centre = { x: cx, z: cz };
    this.reach = Math.max(rx, rz);
    let i = 0;
    for (let z = cz - rz; z <= cz + rz; z += ROW)
      for (let x = cx - rx; x <= cx + rx; x += STEP) {
        i++;
        const px = x + (noise(i, 1) - 0.5) * 0.4;
        const pz = z + (noise(i, 2) - 0.5) * 0.25;
        // A plot's edge is trodden: the plant stands only if the ground around it is sown too.
        if (noise(i, 5) < 0.12 || !sownAt(px, pz) || !sownAt(px, pz + 0.9) || !sownAt(px, pz - 0.9)) continue;
        this.spots.push({ x: px, y: heightAt(px, pz), z: pz, yaw: noise(i, 3) * 6.28, size: 1.05 + noise(i, 4) * 0.6 });
      }
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    applyFow(material, fow);
    this.mesh = new THREE.InstancedMesh(maizeGeometry(), material, Math.max(1, this.spots.length));
    this.mesh.count = this.spots.length;
    this.mesh.name = 'field_crop';
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** `level` is how grown the crop is (0..1). */
  set(level: number, focus: { x: number; z: number }): void {
    const away = Math.hypot(focus.x - this.centre.x, focus.z - this.centre.z);
    this.mesh.visible = level > 0.02 && away < VISIBLE_DISTANCE + this.reach;
    if (Math.abs(level - this.shown) < 0.015) return;
    this.shown = level;
    const at = new THREE.Object3D();
    this.spots.forEach((s, i) => {
      at.position.set(s.x, s.y, s.z);
      at.rotation.y = s.yaw;
      at.scale.setScalar(Math.max(0.001, level * s.size));
      at.updateMatrix();
      this.mesh.setMatrixAt(i, at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/** A stalk and four drooping leaves: ten triangles. */
function maizeGeometry(): THREE.BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const triangle = (points: number[], tone: number[]): void => {
    position.push(...points);
    for (let i = 0; i < 3; i++) color.push(...tone);
  };
  const stalk = [0.34, 0.44, 0.12];
  triangle([-0.03, 0, 0, 0.03, 0, 0, 0, 1.15, 0], stalk);
  triangle([0, 0, -0.03, 0, 0, 0.03, 0, 1.15, 0], stalk);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const y = 0.25 + i * 0.2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const tone = i % 2 ? [0.16, 0.38, 0.06] : [0.24, 0.48, 0.08];
    const [mx, mz] = [dx * 0.26, dz * 0.26];
    const [sx, sz] = [-dz * 0.06, dx * 0.06];
    triangle([0, y, 0, mx + sx, y + 0.2, mz + sz, mx - sx, y + 0.2, mz - sz], tone);
    triangle([mx + sx, y + 0.2, mz + sz, dx * 0.5, y + 0.02, dz * 0.5, mx - sx, y + 0.2, mz - sz], tone);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}
