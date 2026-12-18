import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DressingPlacement } from '../model/defs/settlementDressing';
import type { DressingKit } from './propsKit';
import { kitLodFor, showKitLod } from './kitLod';

const STONE = '#8f8678';
const DARK_STONE = '#6f665a';
const WOOD = '#6f5538';
const REED = '#b39a5c';
const STRAW = '#c2a05c';
const FISH = '#93a0a8';
const CHAVIN_STONE = '#5f5a52';
const CHAVIN_LIGHT = '#c8c0ae';
const SPONDYLUS = '#c86f78';
const OBSIDIAN = '#26221f';

/** Terrain-conforming household props, merged per material, with the Blender kit on top. */
export class SettlementDressing {
  readonly group = new THREE.Group();
  private material: THREE.MeshStandardMaterial | null = null;
  private procedural: THREE.Mesh | null = null;
  private readonly kitMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private readonly lodMeshes: [THREE.Mesh[], THREE.Mesh[]] = [[], []];
  private lod: 0 | 1 = 0;
  private readonly center = { x: 0, z: 0 };
  private attached = false;
  private disposed = false;

  constructor(
    private readonly placements: DressingPlacement[],
    private readonly heightAt: (x: number, z: number) => number,
    /** Culture tint, multiplied over the props' own colours (see `DRESSING_SETS`). */
    private readonly tint: number,
  ) {
    this.group.name = 'settlement-dressing';
    let sx = 0;
    let sz = 0;
    for (const p of placements) {
      sx += p.x;
      sz += p.z;
    }
    this.center.x = sx / Math.max(1, placements.length);
    this.center.z = sz / Math.max(1, placements.length);
    const parts: THREE.BufferGeometry[] = [];
    for (const p of placements) parts.push(...buildProp(p, heightAt(p.x, p.z)));
    if (!parts.length) return;
    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    if (!merged) return;
    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0,
    });
    this.material.color.setHex(this.tint);
    const mesh = new THREE.Mesh(merged, this.material);
    mesh.name = 'dressing';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.procedural = mesh;
    this.group.add(mesh);
  }

  /**
   * Replace the procedural props with the Blender household kit. One merged mesh per material and
   * LOD; the tiny pieces skip the shadow pass, which the buildings and units already anchor. The swap
   * is all-or-nothing: a missing piece or a failed merge keeps the procedural set.
   */
  attachKit(kit: DressingKit): boolean {
    if (this.disposed || this.attached) return false;
    const sources = new Map<string, THREE.MeshStandardMaterial>();
    for (const model of kit.values()) {
      for (const part of model.lods[0]) sources.set(part.material.name, part.material);
    }
    const near = this.bake(kit, 0, sources);
    const far = near ? this.bake(kit, 1, sources) : null;
    if (!near || !far) {
      for (const mesh of near ?? []) mesh.geometry.dispose();
      for (const material of this.kitMaterials.values()) material.dispose();
      this.kitMaterials.clear();
      return false;
    }
    this.lodMeshes[0] = near;
    this.lodMeshes[1] = far;
    for (const mesh of near) this.group.add(mesh);
    for (const mesh of far) this.group.add(mesh);
    showKitLod(this.lodMeshes, 0);
    this.attached = true;
    this.procedural?.removeFromParent();
    this.procedural?.geometry.dispose();
    this.procedural = null;
    this.material?.dispose();
    this.material = null;
    return true;
  }

  /** Swap the near and far kit meshes as the camera focus moves. */
  update(focus: { x: number; z: number }): void {
    if (this.disposed || !this.attached) return;
    const lod = kitLodFor(this.center.x, this.center.z, focus);
    if (lod === this.lod) return;
    this.lod = lod;
    showKitLod(this.lodMeshes, lod);
  }

  /**
   * Bake the placements of one LOD into one merged geometry per material. Returns null (and disposes
   * its partial work) when a placement has no kit piece or a merge fails.
   */
  private bake(kit: DressingKit, lod: 0 | 1, sources: Map<string, THREE.MeshStandardMaterial>): THREE.Mesh[] | null {
    const byMaterial = new Map<string, THREE.BufferGeometry[]>();
    for (const p of this.placements) {
      const model = kit.get(p.kind);
      if (!model) {
        for (const parts of byMaterial.values()) parts.forEach((g) => g.dispose());
        return null;
      }
      const place = placementMatrix(p, this.heightAt(p.x, p.z));
      for (const part of model.lods[lod]) {
        const list = byMaterial.get(part.material.name) ?? [];
        // The kit geometry is session-cached: clone before baking the placement into it.
        list.push(part.geometry.clone().applyMatrix4(place));
        byMaterial.set(part.material.name, list);
      }
    }
    const merged: { name: string; geometry: THREE.BufferGeometry }[] = [];
    for (const [name, parts] of byMaterial) {
      const geometry = mergeGeometries(parts, false);
      parts.forEach((g) => g.dispose());
      if (!geometry) {
        for (const entry of merged) entry.geometry.dispose();
        return null;
      }
      merged.push({ name, geometry });
    }
    const meshes: THREE.Mesh[] = [];
    for (const { name, geometry } of merged) {
      let material = this.kitMaterials.get(name);
      if (!material) {
        const source = sources.get(name);
        if (!source) {
          geometry.dispose();
          for (const entry of merged) entry.geometry.dispose();
          for (const created of meshes) created.geometry.dispose();
          return null;
        }
        // Clone per base: fog-of-war patches the material shader, and the kit materials are shared.
        material = source.clone();
        material.color.multiply(new THREE.Color(this.tint));
        this.kitMaterials.set(name, material);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `props_kit_dressing_${name.replace(/^MAT-Arch_/, '').toLowerCase()}_lod${lod}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      meshes.push(mesh);
    }
    return meshes;
  }

  dispose(): void {
    this.disposed = true;
    this.attached = false;
    for (const mesh of [...this.lodMeshes[0], ...this.lodMeshes[1]]) {
      mesh.geometry.dispose();
      mesh.removeFromParent();
    }
    this.lodMeshes[0] = [];
    this.lodMeshes[1] = [];
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
    this.material?.dispose();
    this.material = null;
    for (const material of this.kitMaterials.values()) material.dispose();
    this.kitMaterials.clear();
    this.procedural = null;
    this.group.removeFromParent();
  }
}

function placementMatrix(p: DressingPlacement, y: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(p.x, y, p.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.yaw, 0)),
    new THREE.Vector3(p.scale, p.scale, p.scale),
  );
}

function buildProp(p: DressingPlacement, y: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const b = new PartBatch(parts, placementMatrix(p, y));
  switch (p.kind) {
    case 'hearth':
      hearth(b);
      break;
    case 'drying_rack':
      dryingRack(b);
      break;
    case 'basket':
      basket(b);
      break;
    case 'gourd':
      gourd(b);
      break;
    case 'cotton':
      cotton(b);
      break;
    case 'bench':
      bench(b);
      break;
    case 'windbreak':
      windbreak(b);
      break;
    case 'loom':
      loom(b);
      break;
    case 'crate':
      crate(b);
      break;
    case 'barrel':
      barrel(b);
      break;
    case 'fishing_net':
      fishingNet(b);
      break;
    case 'shell_pile':
      shellPile(b);
      break;
    case 'stela':
      stela(b);
      break;
    case 'offering':
      offering(b);
      break;
    case 'stone_head':
      stoneHead(b);
      break;
    case 'megalith':
      megalith(b);
      break;
  }
  return parts;
}

class PartBatch {
  constructor(
    private readonly parts: THREE.BufferGeometry[],
    private readonly place: THREE.Matrix4,
  ) {}

  add(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1),
    );
    geo.applyMatrix4(m);
    geo.applyMatrix4(this.place);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    const n = flat.getAttribute('position').count;
    const c = new THREE.Color(color);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(flat);
  }

  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }

  cyl(
    rt: number,
    rb: number,
    h: number,
    seg: number,
    color: string,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz);
  }

  sphere(r: number, color: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): void {
    const geo = new THREE.SphereGeometry(r, 10, 8);
    geo.scale(sx, sy, sz);
    this.add(geo, color, x, y, z);
  }
}

function hearth(b: PartBatch): void {
  b.cyl(0.42, 0.46, 0.06, 12, '#2e2822', 0, 0.03, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add(new THREE.DodecahedronGeometry(0.11, 0), STONE, Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5);
  }
  for (let i = 0; i < 3; i++) {
    b.cyl(0.05, 0.06, 0.55, 6, '#4a3a28', 0, 0.13, 0, 0, (i / 3) * Math.PI, Math.PI / 2);
  }
}

function dryingRack(b: PartBatch): void {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.cyl(0.045, 0.055, 1.15, 6, WOOD, sx * 0.55, 0.58, sz * 0.26);
    }
  }
  for (const sz of [-1, 1]) b.box(1.2, 0.06, 0.06, WOOD, 0, 1.0, sz * 0.26);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.34;
    b.cyl(0.012, 0.012, 0.22, 4, '#d8cfba', x, 0.89, 0);
    b.sphere(0.1, FISH, x, 0.76, 0, 1.7, 0.5, 0.55);
  }
}

/** Fallback for the kit's drying net: two posts, the net as a pale panel, mate floats on the line. */
function fishingNet(b: PartBatch): void {
  for (const sx of [-1, 1]) b.cyl(0.04, 0.05, 1.15, 5, WOOD, sx * 1.26, 0.55, 0);
  b.box(2.4, 0.8, 0.02, '#a89c80', 0, 0.6, 0);
  for (let i = 0; i < 4; i++) b.sphere(0.08, '#c9a560', -0.9 + i * 0.6, 1.02, 0);
  b.sphere(0.4, '#a89c80', 0.3, 0.03, 0.6, 1.3, 0.2, 0.75);
}

/** Fallback for the kit's shell heap: a low grey mound flecked with pale shells. */
function shellPile(b: PartBatch): void {
  b.sphere(0.5, '#7a7066', 0, 0.02, 0, 1, 0.38, 0.85);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.sphere(0.08, i % 2 ? '#3e3c44' : '#ece6da', Math.cos(a) * 0.25, 0.14, Math.sin(a) * 0.2, 1, 0.3, 0.8);
  }
}

function basket(b: PartBatch): void {
  b.cyl(0.28, 0.22, 0.34, 10, STRAW, 0, 0.18, 0);
  b.add(new THREE.TorusGeometry(0.28, 0.03, 4, 10), '#8a6a34', 0, 0.35, 0, Math.PI / 2, 0, 0);
  b.add(new THREE.DodecahedronGeometry(0.09, 0), DARK_STONE, -0.08, 0.39, 0.03);
  b.add(new THREE.DodecahedronGeometry(0.08, 0), STONE, 0.1, 0.38, -0.06);
}

function gourd(b: PartBatch): void {
  b.sphere(0.19, '#d4c070', 0, 0.2, 0, 1, 1.25, 1);
  b.sphere(0.12, '#b8b060', 0.22, 0.13, 0.05, 1, 1.15, 1);
  b.cyl(0.035, 0.05, 0.12, 6, '#a8904a', 0, 0.42, 0);
}

function cotton(b: PartBatch): void {
  b.box(0.72, 0.03, 0.46, WOOD, 0, 0.015, 0);
  for (const [x, z] of [
    [-0.2, -0.1],
    [0.05, 0.08],
    [0.24, -0.06],
    [-0.05, -0.02],
  ] as const) {
    b.sphere(0.12, '#efe6d2', x, 0.14, z);
  }
  b.cyl(0.02, 0.02, 0.52, 5, '#5a4630', 0.3, 0.1, 0.16, 0, 0, 1.1);
}

function bench(b: PartBatch): void {
  b.box(1.0, 0.12, 0.36, STONE, 0, 0.3, 0);
  for (const x of [-0.34, 0.34]) b.box(0.2, 0.24, 0.3, DARK_STONE, x, 0.12, 0);
}

function loom(b: PartBatch): void {
  for (const x of [-0.42, 0.42]) for (const z of [-0.3, 0.3]) b.cyl(0.035, 0.045, 1.15, 6, WOOD, x, 0.575, z);
  b.box(0.96, 0.08, 0.08, WOOD, 0, 1.08, 0);
  b.box(0.96, 0.06, 0.06, WOOD, 0, 0.42, 0);
  b.box(0.72, 0.42, 0.03, '#b06a4a', 0, 0.63, 0.03);
  b.box(0.72, 0.055, 0.012, STRAW, 0, 0.55, 0.0);
  b.box(0.72, 0.055, 0.012, STRAW, 0, 0.72, 0.0);
  for (let i = 0; i < 6; i++) b.cyl(0.008, 0.008, 0.22, 4, STRAW, -0.3 + i * 0.12, 0.96, 0.02);
  b.box(0.76, 0.03, 0.03, WOOD, 0, 0.9, 0.05);
  b.box(0.36, 0.04, 0.04, WOOD, 0, 0.5, -0.12);
}

/** Camp supply crate: corner posts, plank sides and a nailed lid. */
function crate(b: PartBatch): void {
  const w = 0.62;
  const d = 0.52;
  const h = 0.5;
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
    for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) b.box(0.06, h, 0.06, WOOD, x, h / 2, z);
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.13 + i * 0.12;
    b.box(w - 0.06, 0.115, 0.024, '#8a6a44', 0, y, -d / 2);
    b.box(w - 0.06, 0.115, 0.024, '#8a6a44', 0, y, d / 2);
    b.box(0.024, 0.115, d - 0.06, '#8a6a44', -w / 2, y, 0);
    b.box(0.024, 0.115, d - 0.06, '#8a6a44', w / 2, y, 0);
  }
  b.box(w + 0.04, 0.045, d + 0.04, '#9a7850', 0, h + 0.02, 0);
}

/** Camp supply barrel: two bulging stave courses, two hoops and the lid. */
function barrel(b: PartBatch): void {
  b.cyl(0.235, 0.19, 0.331, 10, '#8a6238', 0, 0.166, 0);
  b.cyl(0.185, 0.235, 0.389, 10, '#8a6238', 0, 0.526, 0);
  b.cyl(0.242, 0.242, 0.055, 10, '#4a4642', 0, 0.13, 0);
  b.cyl(0.242, 0.242, 0.055, 10, '#4a4642', 0, 0.53, 0);
  b.cyl(0.18, 0.18, 0.02, 10, '#6a4a2c', 0, 0.71, 0);
}

function windbreak(b: PartBatch): void {
  for (const x of [-0.5, 0, 0.5]) b.cyl(0.05, 0.06, 1.1, 6, WOOD, x, 0.55, 0);
  b.box(1.2, 0.8, 0.05, REED, 0, 0.62, 0);
  b.box(1.26, 0.06, 0.08, WOOD, 0, 1.02, 0);
}

/** Chavín: carved stela with a feline face (abstract tenon-head/iconography cue). */
function stela(b: PartBatch): void {
  b.box(0.82, 0.16, 0.62, DARK_STONE, 0, 0.08, 0);
  b.box(0.6, 1.8, 0.2, CHAVIN_STONE, 0, 1.0, 0);
  b.box(0.68, 0.14, 0.28, CHAVIN_LIGHT, 0, 1.92, 0);
  b.box(0.09, 0.09, 0.03, OBSIDIAN, -0.13, 1.34, 0.112);
  b.box(0.09, 0.09, 0.03, OBSIDIAN, 0.13, 1.34, 0.112);
  b.box(0.26, 0.06, 0.03, OBSIDIAN, 0, 1.16, 0.112);
  for (const sx of [-1, 1]) b.box(0.05, 0.18, 0.03, CHAVIN_LIGHT, sx * 0.09, 1.04, 0.112);
}

/** Chavín: offering altar with spondylus shells, obsidian and a basket. */
function offering(b: PartBatch): void {
  b.box(1.1, 0.3, 0.8, DARK_STONE, 0, 0.15, 0);
  b.box(0.92, 0.08, 0.64, CHAVIN_LIGHT, 0, 0.34, 0);
  for (const [x, z] of [
    [-0.28, -0.14],
    [-0.02, 0.12],
    [0.26, -0.08],
    [0.1, -0.2],
    [-0.16, 0.18],
  ] as const) {
    b.sphere(0.1, SPONDYLUS, x, 0.42, z, 1, 0.8, 1);
  }
  b.add(new THREE.ConeGeometry(0.08, 0.38, 5), OBSIDIAN, 0.32, 0.48, -0.04);
  b.cyl(0.18, 0.13, 0.24, 8, STRAW, -0.3, 0.42, 0.14);
}

/** Chavín: carved tenon head (cabeza clava) on a low base. */
function stoneHead(b: PartBatch): void {
  b.box(0.76, 0.16, 0.62, DARK_STONE, 0, 0.08, 0);
  b.box(0.58, 0.7, 0.5, CHAVIN_STONE, 0, 0.51, 0);
  b.box(0.64, 0.14, 0.56, CHAVIN_LIGHT, 0, 0.9, 0);
  b.box(0.09, 0.09, 0.03, OBSIDIAN, -0.13, 0.62, 0.262);
  b.box(0.09, 0.09, 0.03, OBSIDIAN, 0.13, 0.62, 0.262);
  b.box(0.24, 0.07, 0.03, OBSIDIAN, 0, 0.46, 0.262);
  for (const sx of [-1, 1]) b.box(0.06, 0.16, 0.03, CHAVIN_LIGHT, sx * 0.08, 0.36, 0.262);
}

/** Chavín: cluster of dressed megalithic blocks. */
function megalith(b: PartBatch): void {
  b.box(1.1, 0.1, 0.9, DARK_STONE, 0, 0.05, 0);
  b.box(0.62, 1.1, 0.44, CHAVIN_STONE, -0.24, 0.6, 0.02, 0, 0.2, 0);
  b.box(0.46, 0.74, 0.38, CHAVIN_LIGHT, 0.26, 0.42, -0.1, 0, -0.35, 0);
  b.box(0.36, 0.46, 0.3, CHAVIN_STONE, 0.16, 0.28, 0.3, 0, 0.55, 0);
}
