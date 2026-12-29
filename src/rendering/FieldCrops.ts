import * as THREE from 'three';
import type { FieldPatch } from '../model/defs/hazards';
import { cropParts, type CropId } from '../model/preincaCrops';
import { applyFow, type FowUniforms } from './FowMaterial';

/** Metres between two rows. */
const ROW = 1.15;
/** Metres between two plants of a row, and how much larger than on a building's plot each one stands. */
const SOWN: Partial<Record<CropId, { step: number; size: number }>> = {
  maize: { step: 0.7, size: 1.45 },
  cotton: { step: 0.9, size: 1.7 },
  bean: { step: 0.8, size: 1.6 },
  squash: { step: 1.15, size: 1.6 },
};
/** Six rows of a crop, then another: the valley's plots, maize first (`docs/historia/campanas/chimu_inca.md`). */
const BANDS: readonly CropId[] = ['maize', 'cotton', 'maize', 'bean', 'maize', 'squash'];
const BAND_ROWS = 6;
/** Beyond this the painted plot alone reads as a sown field. */
const VISIBLE_DISTANCE = 130;

interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
}

/**
 * Rows of crops on the painted plots of a valley, in bands. One draw call a crop; far from the camera a field is
 * not drawn.
 */
export class FieldCrops {
  private readonly beds: { mesh: THREE.InstancedMesh; spots: Spot[] }[] = [];
  private readonly material: THREE.MeshStandardMaterial;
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
    const spots = new Map<CropId, Spot[]>();
    let i = 0;
    for (let row = 0; row * ROW <= rz * 2; row++) {
      // The bands of two fields do not line up.
      const crop = BANDS[(Math.floor(row / BAND_ROWS) + Math.round(cx + cz)) % BANDS.length]!;
      const { step, size: grown } = SOWN[crop]!;
      const z = cz - rz + row * ROW;
      for (let x = cx - rx; x <= cx + rx; x += step) {
        i++;
        const px = x + (noise(i, 1) - 0.5) * 0.3;
        const pz = z + (noise(i, 2) - 0.5) * 0.2;
        // A plot's edge is trodden: the plant stands only if the ground around it is sown too.
        if (noise(i, 5) < 0.08 || !sownAt(px, pz) || !sownAt(px, pz + 0.9) || !sownAt(px, pz - 0.9)) continue;
        if (!spots.has(crop)) spots.set(crop, []);
        spots.get(crop)!.push({
          x: px,
          y: heightAt(px, pz),
          z: pz,
          yaw: noise(i, 3) * 6.28,
          size: grown * (0.85 + noise(i, 4) * 0.35),
        });
      }
    }
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    applyFow(this.material, fow);
    for (const [crop, sown] of spots) {
      const mesh = new THREE.InstancedMesh(plantGeometry(crop), this.material, sown.length);
      mesh.name = 'field_crop';
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.beds.push({ mesh, spots: sown });
    }
  }

  /** `level` is how grown the crop is (0..1). */
  set(level: number, focus: { x: number; z: number }): void {
    const away = Math.hypot(focus.x - this.centre.x, focus.z - this.centre.z);
    const visible = level > 0.02 && away < VISIBLE_DISTANCE + this.reach;
    for (const { mesh } of this.beds) mesh.visible = visible;
    if (Math.abs(level - this.shown) < 0.015) return;
    this.shown = level;
    const at = new THREE.Object3D();
    for (const { mesh, spots } of this.beds) {
      spots.forEach((s, i) => {
        at.position.set(s.x, s.y, s.z);
        at.rotation.y = s.yaw;
        at.scale.setScalar(Math.max(0.001, level * s.size));
        at.updateMatrix();
        mesh.setMatrixAt(i, at.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const { mesh } of this.beds) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }
}

/** A whole plant in one geometry, its colours in the vertices. */
function plantGeometry(crop: CropId): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  for (const part of cropParts(crop)) {
    const geometry = part.geometry();
    const tone = new THREE.Color(part.color);
    position.push(...geometry.getAttribute('position').array);
    normal.push(...geometry.getAttribute('normal').array);
    for (let i = 0; i < geometry.getAttribute('position').count; i++) color.push(tone.r, tone.g, tone.b);
    geometry.dispose();
  }
  const plant = new THREE.BufferGeometry();
  plant.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  plant.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  plant.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return plant;
}
