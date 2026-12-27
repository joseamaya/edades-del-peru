import * as THREE from 'three';
import { applyFow, type FowUniforms } from './FowMaterial';

/** A patch of ground in world metres: centre and half sizes. */
export interface GroundPatch {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

/** Metres a texel covers: a footpath is three or four of them wide. */
const TEXEL = 0.35;
/** Metres between the sheet's vertices, as fine as the relief it lies on. */
const CELL = 1.4;
/** Metres over the relief, so that its folds between two vertices do not show through. */
const LIFT = 0.07;
/** Half width (m) of the ground a passer-by treads. */
const TREAD = 0.62;
const SAND = 0xc9b48f;
/** Seconds between two uploads of the texture. */
const UPLOAD_EVERY = 0.8;

/** The ground worn by those who walk over it: one sheet over the relief, bare where nobody passes. */
export class WornGround {
  readonly mesh: THREE.Mesh;
  private readonly data: Uint8Array;
  private readonly cols: number;
  private readonly rows: number;
  private readonly texture: THREE.DataTexture;
  private dirty = false;
  private timer = 0;

  constructor(
    scene: THREE.Scene,
    private readonly patch: GroundPatch,
    heightAt: (x: number, z: number) => number,
    fow: FowUniforms,
    soil = SAND,
    /** Where no foot leaves a mark: the water and the banks of a canal. */
    private readonly bare: (x: number, z: number) => boolean = () => false,
  ) {
    this.cols = Math.ceil((patch.rx * 2) / TEXEL);
    this.rows = Math.ceil((patch.rz * 2) / TEXEL);
    this.data = new Uint8Array(this.cols * this.rows);
    this.texture = new THREE.DataTexture(this.data, this.cols, this.rows, THREE.RedFormat);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
    this.texture.unpackAlignment = 1;
    this.texture.needsUpdate = true;
    this.mesh = new THREE.Mesh(this.sheet(heightAt), wornMaterial(this.texture, fow, soil));
    this.mesh.name = 'worn_ground';
    this.mesh.receiveShadow = true;
    // Under the water of the acequias and whatever a disaster lays over the ground.
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** How worn a point is (0..1). */
  at(x: number, z: number): number {
    const col = Math.floor((x - this.patch.x + this.patch.rx) / TEXEL);
    const row = Math.floor((z - this.patch.z + this.patch.rz) / TEXEL);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return 0;
    return this.data[row * this.cols + col]! / 255;
  }

  /** Somebody treads here; `amount` (0..1) is what one passage wears. */
  tread(x: number, z: number, amount: number): void {
    const cx = (x - this.patch.x + this.patch.rx) / TEXEL - 0.5;
    const cz = (z - this.patch.z + this.patch.rz) / TEXEL - 0.5;
    const reach = TREAD / TEXEL;
    for (let row = Math.max(0, Math.ceil(cz - reach)); row <= Math.min(this.rows - 1, cz + reach); row++)
      for (let col = Math.max(0, Math.ceil(cx - reach)); col <= Math.min(this.cols - 1, cx + reach); col++) {
        const share = 1 - Math.hypot(col - cx, row - cz) / reach;
        if (share <= 0) continue;
        const { x: px, z: pz, rx, rz } = this.patch;
        if (this.bare((col + 0.5) * TEXEL + px - rx, (row + 0.5) * TEXEL + pz - rz)) continue;
        const n = row * this.cols + col;
        this.data[n] = Math.min(255, this.data[n]! + Math.ceil(255 * amount * share));
        this.dirty = true;
      }
  }

  update(dt: number): void {
    this.timer += dt;
    if (!this.dirty || this.timer < UPLOAD_EVERY) return;
    this.timer = 0;
    this.dirty = false;
    this.mesh.visible = true;
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.texture.dispose();
  }

  private sheet(heightAt: (x: number, z: number) => number): THREE.BufferGeometry {
    const { x, z, rx, rz } = this.patch;
    const geometry = new THREE.PlaneGeometry(
      rx * 2,
      rz * 2,
      Math.ceil((rx * 2) / CELL),
      Math.ceil((rz * 2) / CELL),
    ).rotateX(-Math.PI / 2);
    const at = geometry.getAttribute('position') as THREE.BufferAttribute;
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const [px, pz] = [at.getX(i), at.getZ(i)];
      uv.setXY(i, (px + rx) / (rx * 2), (pz + rz) / (rz * 2));
      at.setXYZ(i, px + x, heightAt(px + x, pz + z) + LIFT, pz + z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }
}

function wornMaterial(texture: THREE.Texture, fow: FowUniforms, soil: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: soil,
    roughness: 1,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wornMap = { value: texture };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWorn;\nvarying vec2 vWornAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWorn = uv; vWornAt = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D wornMap;
        varying vec2 vWorn;
        varying vec2 vWornAt;
        float wgHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wgNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wgHash(i), wgHash(i + vec2(1, 0)), f.x), mix(wgHash(i + vec2(0, 1)), wgHash(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          float ragged = wgNoise(vWornAt * 1.7) * 0.6 + wgNoise(vWornAt * 5.3) * 0.4;
          float worn = texture2D(wornMap, vWorn).r;
          diffuseColor.rgb *= 0.88 + 0.2 * ragged;
          diffuseColor.a = smoothstep(0.05, 1.0, worn - (ragged - 0.5) * 0.5) * 0.55;
        }`,
      );
  };
  material.customProgramCacheKey = () => 'worn-ground';
  applyFow(material, fow);
  return material;
}
