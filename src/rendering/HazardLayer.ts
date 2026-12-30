import * as THREE from 'three';
import { rainLevel } from '../core/environment';
import {
  BURN_BAND,
  DUNE_FRONT,
  duneLevel,
  siltState,
  stoneLevel,
  type BurnPatch,
  type DunePatch,
  type FieldPatch,
  type FloodPatch,
  type HazardPatch,
  type StonePatch,
} from '../model/defs/hazards';
import { FieldCrops } from './FieldCrops';
import { FallenStones } from './FallenStones';
import { applyFow, type FowUniforms } from './FowMaterial';

/** Squares along each side of a patch's sheet; the sheet follows the relief under it. */
const SEGMENTS = 48;
/** Seconds the water takes to cover a field, and to drain off it. */
const FLOOD_RISE = 70;
const FLOOD_DRAIN = 14;
/** Metres of sand at a dune's crest: it buries a furrow and an acequia, not a house. */
const DUNE_HEIGHT = 0.72;
const CROPS = 420;

const NOISE = /* glsl */ `
  float hzHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float hzNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hzHash(i), hzHash(i + vec2(1, 0)), f.x), mix(hzHash(i + vec2(0, 1)), hzHash(i + vec2(1, 1)), f.x), f.y);
  }
  float hzFbm(vec2 p) { return hzNoise(p) * 0.6 + hzNoise(p * 2.3 + 7.0) * 0.28 + hzNoise(p * 5.1) * 0.12; }
  // How far inside the patch a point is (1 well in .. 0 out), with a shore that wanders: no water stops on an oval.
  float hzShore(vec2 uv, vec2 world) {
    return 1.0 - smoothstep(0.86, 1.0, length(uv) + hzFbm(world * 0.075 + 3.1) * 0.62 - 0.12);
  }
  // Distance to the nearest edge between two cells: the cracks of drying mud.
  float hzCrack(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float a = 8.0, b = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hzHash(i + g), hzHash(i + g + 19.7));
      float d = length(g + o - f);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return b - a;
  }`;

/** Same front as `duneCover`, with a ragged lip and shore. */
const DUNE_COVER = /* glsl */ `
  float hzCover(vec2 uv, vec2 world) {
    float along = (dot(uv, hzWind) + 1.0) * 0.5 + (hzFbm(world * 0.16) - 0.5) * 0.16;
    float front = smoothstep(0.0, ${DUNE_FRONT.toFixed(2)}, hzLevel * ${(1 + DUNE_FRONT).toFixed(2)} - along);
    return front * hzShore(uv, world);
  }`;

type Uniforms = Record<string, { value: number | THREE.Vector2 }>;
type Kind = 'water' | 'canal' | 'silt' | 'dunes' | 'burn';

const LOOK: Record<Kind, { color: number; roughness: number }> = {
  // The river in spate carries the valley's earth, not the clear water of the acequias.
  water: { color: 0x8a7350, roughness: 0.2 },
  // What the sluices of a terrace let go: canal water, clouded by the field it covers.
  canal: { color: 0x3f564f, roughness: 0.12 },
  silt: { color: 0xffffff, roughness: 0.9 },
  dunes: { color: 0xd8bc8b, roughness: 1 },
  burn: { color: 0x1d1813, roughness: 1 },
};

const FRAGMENT: Record<Kind, string> = {
  water: /* glsl */ `
    float r = length(vHz);
    float edge = hzLevel * 1.35 - r * 0.95 - (hzFbm(vHzWorld * 0.11) - 0.5) * 0.7;
    // It runs: long streaks of silt drift one way and the grey sky breaks on the ripples.
    vec2 run = vec2(vHzWorld.x * 0.22 + vHzWorld.y * 0.3, vHzWorld.x * 0.95 - vHzWorld.y * 0.7);
    float silted = hzFbm(run * 0.8 + vec2(hzTime * 0.55, 0.0));
    float ripple = hzNoise(run * vec2(3.2, 3.0) + vec2(hzTime * 1.5, hzTime * 0.4));
    float glint = smoothstep(0.4, 1.05, ripple * 0.7 + silted * 0.45);
    diffuseColor.rgb *= 0.72 + 0.6 * silted;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.5, 0.5), 0.12 + 0.42 * glint);
    diffuseColor.a = smoothstep(0.0, 0.14, edge) * hzShore(vHz, vHzWorld) * 0.86;`,
  canal: /* glsl */ `
    float r = length(vHz);
    float edge = hzLevel * 1.35 - r * 0.95 - (hzFbm(vHzWorld * 0.11) - 0.5) * 0.7;
    // Shallow and nearly still: earth shows at the rim, and small rings of light cross it.
    float deep = smoothstep(0.0, 0.45, edge);
    float a = hzNoise(vHzWorld * 1.1 + vec2(hzTime * 0.5, hzTime * 0.2));
    float b = hzNoise(vHzWorld * 1.7 - vec2(hzTime * 0.3, hzTime * 0.55));
    float glint = smoothstep(0.62, 0.95, 1.0 - abs(a - b) * 2.2) * smoothstep(0.35, 0.7, hzFbm(vHzWorld * 0.3));
    diffuseColor.rgb = mix(vec3(0.2, 0.155, 0.095), diffuseColor.rgb, deep) * (0.85 + 0.3 * hzFbm(vHzWorld * 0.16));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.58, 0.6), 0.1 + 0.16 * glint);
    diffuseColor.a = smoothstep(0.0, 0.12, edge) * hzShore(vHz, vHzWorld) * (0.7 + 0.2 * deep);`,
  silt: /* glsl */ `
    float r = length(vHz);
    float edge = hzLevel * 1.35 - r * 0.95 - (hzFbm(vHzWorld * 0.11) - 0.5) * 0.7;
    vec3 wet = vec3(0.075, 0.056, 0.042), dried = vec3(0.45, 0.33, 0.2);
    diffuseColor.rgb = mix(wet, dried, hzDry) * (0.8 + 0.4 * hzFbm(vHzWorld * 0.7));
    float crack = 1.0 - smoothstep(0.02, 0.09, hzCrack(vHzWorld * 0.95));
    diffuseColor.rgb *= 1.0 - 0.6 * crack * smoothstep(0.35, 0.9, hzDry);
    diffuseColor.a = smoothstep(0.0, 0.2, edge) * hzShore(vHz, vHzWorld) * mix(0.94, 0.7, hzDry);`,
  dunes: /* glsl */ `
    float cover = hzCover(vHz, vHzWorld);
    float ripple = sin(dot(vHzWorld, hzWind) * 5.2 + hzFbm(vHzWorld * 0.5) * 7.0);
    diffuseColor.rgb *= 0.95 + 0.05 * ripple + 0.12 * (hzFbm(vHzWorld * 0.2) - 0.5);
    diffuseColor.a = smoothstep(0.03, 0.3, cover);`,
  // Same front as `burnAt`: embers in the band alight, then black stubble with ash blown over it.
  burn: /* glsl */ `
    float along = (dot(vHz, hzWind) + 1.0) * 0.5 + (hzFbm(vHzWorld * 0.18) - 0.5) * 0.05;
    float since = (hzLevel * ${(1 + BURN_BAND).toFixed(2)} - along) / ${BURN_BAND.toFixed(2)};
    float ash = hzFbm(vHzWorld * 0.9);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.185, 0.17), smoothstep(0.45, 0.8, ash) * 0.7);
    float ember = smoothstep(0.0, 0.25, since) * (1.0 - smoothstep(0.7, 1.4, since));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.34, 0.06), ember * smoothstep(0.4, 0.75, hzFbm(vHzWorld * 1.7 + hzTime * 0.4)));
    diffuseColor.a = smoothstep(0.0, 0.5, since) * (0.62 + 0.3 * ash) * hzShore(vHz, vHzWorld);`,
};

function hazardMaterial(kind: Kind, uniforms: Uniforms, fow: FowUniforms): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    ...LOOK[kind],
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const declare = `uniform float hzLevel, hzDry, hzTime;\nuniform vec2 hzWind;\nvarying vec2 vHz;\nvarying vec2 vHzWorld;\n${NOISE}\n${DUNE_COVER}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aPatch;\nattribute float aCrest;\n${declare}`)
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\n  vHz = aPatch; vHzWorld = position.xz;',
      )
      .replace(
        '#include <begin_vertex>',
        kind === 'dunes'
          ? '#include <begin_vertex>\n  transformed.y += hzCover(aPatch, position.xz) * aCrest;'
          : kind === 'water' || kind === 'canal'
            ? '#include <begin_vertex>\n  transformed.y += 0.05 + 0.16 * hzLevel;'
            : '#include <begin_vertex>\n  transformed.y += 0.04;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${declare}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${FRAGMENT[kind]}}`);
    if (kind === 'silt')
      // Wet mud shines; it dulls as it dries.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.32, 1.0, hzDry);',
      );
  };
  material.customProgramCacheKey = () => `hazard-${kind}`;
  applyFow(material, fow);
  return material;
}

class Sheet {
  readonly mesh: THREE.Mesh;
  private readonly uniforms: Uniforms;

  constructor(
    scene: THREE.Scene,
    kind: Kind,
    patch: FloodPatch | DunePatch | BurnPatch,
    size: number,
    heightAt: (x: number, z: number) => number,
    fow: FowUniforms,
  ) {
    const wind =
      patch.kind !== 'flood' ? new THREE.Vector2(patch.wind.x, patch.wind.z).normalize() : new THREE.Vector2();
    this.uniforms = { hzLevel: { value: 0 }, hzDry: { value: 0 }, hzTime: { value: 0 }, hzWind: { value: wind } };
    const side = SEGMENTS + 1;
    const position = new Float32Array(side * side * 3);
    const local = new Float32Array(side * side * 2);
    const crest = new Float32Array(side * side);
    const index: number[] = [];
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        const n = j * side + i;
        const u = (i / SEGMENTS) * 2 - 1;
        const v = (j / SEGMENTS) * 2 - 1;
        const x = (patch.x + u * patch.rx) * size;
        const z = (patch.z + v * patch.rz) * size;
        // Crests lie across the wind, a gentle back and a shorter lee.
        const along = x * wind.x + z * wind.y + Math.sin((x * wind.y - z * wind.x) * 0.22) * 1.6;
        const wave = (((along / 7.5) % 1) + 1) % 1;
        const ridge = wave < 0.7 ? wave / 0.7 : (1 - wave) / 0.3;
        crest[n] = DUNE_HEIGHT * (0.55 + 0.45 * ridge * ridge * (3 - 2 * ridge));
        position.set([x, heightAt(x, z), z], n * 3);
        local.set([u, v], n * 2);
        if (i < SEGMENTS && j < SEGMENTS) index.push(n, n + side, n + 1, n + 1, n + side, n + side + 1);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('aPatch', new THREE.BufferAttribute(local, 2));
    geometry.setAttribute('aCrest', new THREE.BufferAttribute(crest, 1));
    geometry.setIndex(index);
    // The dune is lit by its own slopes, the flat sheets by the ground's.
    if (kind === 'dunes') {
      const raised = geometry.clone();
      const at = raised.getAttribute('position') as THREE.BufferAttribute;
      for (let n = 0; n < at.count; n++) at.setY(n, at.getY(n) + crest[n]!);
      raised.computeVertexNormals();
      geometry.setAttribute('normal', raised.getAttribute('normal').clone());
      raised.dispose();
    } else geometry.computeVertexNormals();
    this.mesh = new THREE.Mesh(geometry, hazardMaterial(kind, this.uniforms, fow));
    this.mesh.name = `hazard_${kind}`;
    this.mesh.receiveShadow = true;
    // Over the acequia's own water, which it hides.
    this.mesh.renderOrder = kind === 'silt' ? 3 : 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  set(level: number, time: number, dry = 0): void {
    this.mesh.visible = level > 0.01;
    this.uniforms.hzLevel!.value = level;
    this.uniforms.hzTime!.value = time;
    this.uniforms.hzDry!.value = dry;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** The crop sown in the silt, in rough rows: it grows from nothing and is gone with the harvest. */
class SiltCrop {
  readonly mesh: THREE.InstancedMesh;
  private shown = 0;
  private readonly spots: { x: number; y: number; z: number; yaw: number; size: number }[] = [];

  constructor(
    scene: THREE.Scene,
    patch: FloodPatch,
    size: number,
    heightAt: (x: number, z: number) => number,
    fow: FowUniforms,
  ) {
    const geometry = new THREE.IcosahedronGeometry(0.34, 0);
    geometry.scale(1, 0.75, 1).translate(0, 0.2, 0);
    const material = new THREE.MeshStandardMaterial({ color: 0x5c8434, roughness: 0.9, flatShading: true });
    applyFow(material, fow);
    const scatter = (i: number, k: number): number => {
      const v = Math.sin(i * 91.7 + k * 217.3) * 43758.5453;
      return v - Math.floor(v);
    };
    const rows = Math.ceil(Math.sqrt(CROPS * 3.4));
    for (let i = 0; i < rows * rows && this.spots.length < CROPS; i++) {
      const u = (((i % rows) + 0.5) / rows) * 2 - 1 + (scatter(i, 1) - 0.5) * 0.05;
      const v = ((Math.floor(i / rows) + 0.5) / rows) * 2 - 1 + (scatter(i, 2) - 0.5) * 0.05;
      if (Math.hypot(u, v) > 0.62) continue;
      const x = (patch.x + u * patch.rx) * size;
      const z = (patch.z + v * patch.rz) * size;
      this.spots.push({ x, y: heightAt(x, z), z, yaw: scatter(i, 3) * 6.28, size: 0.75 + scatter(i, 4) * 0.5 });
    }
    this.mesh = new THREE.InstancedMesh(geometry, material, this.spots.length);
    this.mesh.name = 'hazard_crop';
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  set(level: number): void {
    this.mesh.visible = level > 0.02;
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

/** What the layer reads of the match each frame. */
export interface HazardView {
  environment: Readonly<Record<string, number>>;
  /** Whether the canal carries water into a branch. */
  flowing(branch: number): boolean;
  /** Camera target, for the blown sand. */
  focus: { x: number; z: number };
  dust(x: number, y: number, z: number): void;
}

/**
 * Disasters drawn where they happen: brown water that spreads over the fields while the gate stands open under
 * the rain, the silt it leaves (wet, sown, cracked), dunes that walk over chacras and acequia, and the stones a
 * tremor brings down. Presentation
 * only: losses and yields are the simulation's, from the same patches (`model/defs/hazards.ts`).
 */
export class HazardLayer {
  private readonly sheets = new Map<string, Sheet>();
  private readonly stones = new Map<HazardPatch, FallenStones>();
  private readonly crops = new Map<HazardPatch, SiltCrop>();
  private readonly fields = new Map<HazardPatch, FieldCrops>();
  /** Water standing on each flood patch now; null until the first frame, which takes a loaded match as it is. */
  private readonly water = new Map<HazardPatch, number>();
  private dustTimer = 0;
  private dustTurn = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly patches: readonly HazardPatch[],
    private readonly size: number,
    private readonly heightAt: (x: number, z: number) => number,
    private readonly fow: FowUniforms,
    /** Whether a point is a sown plot of the painted ground. */
    private readonly sownAt: (x: number, z: number) => boolean = () => true,
  ) {}

  update(dt: number, time: number, view: HazardView): void {
    this.patches.forEach((patch, i) => {
      if (patch.kind === 'dunes') this.updateDunes(patch, i, dt, time, view);
      else if (patch.kind === 'stones') this.updateStones(patch, dt, view);
      else if (patch.kind === 'field') this.updateField(patch, view);
      else if (patch.kind === 'burn') {
        const level = Math.min(1, view.environment[patch.event] ?? 0);
        this.sheet('burn', patch, i, level)?.set(level, time);
      } else this.updateFlood(patch, i, dt, time, view);
    });
  }

  /** Water standing on a patch (0..1), for tests and captures. */
  floodOn(index: number): number {
    return this.water.get(this.patches[index]!) ?? 0;
  }

  private updateField(patch: FieldPatch, view: HazardView): void {
    const level = patch.grows ? Math.min(1, view.environment[patch.grows] ?? 0) : 1;
    let crops = this.fields.get(patch);
    if (!crops && level > 0)
      this.fields.set(
        patch,
        (crops = new FieldCrops(this.scene, patch, this.size, this.heightAt, this.sownAt, this.fow)),
      );
    crops?.set(level, view.focus);
  }

  private updateStones(patch: StonePatch, dt: number, view: HazardView): void {
    const { level, cleared } = stoneLevel(view.environment, patch);
    let stones = this.stones.get(patch);
    if (!stones && level > 0)
      this.stones.set(patch, (stones = new FallenStones(this.scene, patch, this.size, this.heightAt, this.fow)));
    stones?.set(level, cleared);
    // The face smokes while it comes down.
    if (patch.look !== 'rubble' || level <= 0 || level >= 1) return;
    this.dustTimer += dt;
    if (this.dustTimer < 0.06) return;
    this.dustTimer = 0;
    const turn = ++this.dustTurn;
    const x = (patch.x + (((turn * 0.618034) % 1) * 2 - 1) * patch.rx) * this.size;
    const z = (patch.z + (((turn * 0.754877) % 1) * 2 - 1) * patch.rz) * this.size;
    view.dust(x, this.heightAt(x, z) + ((turn * 0.569) % 1) * patch.top * 0.6, z);
  }

  private sheet(kind: Kind, patch: FloodPatch | DunePatch | BurnPatch, i: number, level: number): Sheet | null {
    const key = `${kind}:${i}`;
    let sheet = this.sheets.get(key);
    // Built the first time it is needed: most of a mission has no disaster.
    if (!sheet && level > 0.01)
      this.sheets.set(key, (sheet = new Sheet(this.scene, kind, patch, this.size, this.heightAt, this.fow)));
    return sheet ?? null;
  }

  private updateFlood(patch: FloodPatch, i: number, dt: number, time: number, view: HazardView): void {
    if (patch.event) {
      const level = Math.min(1, view.environment[patch.event] ?? 0);
      this.water.set(patch, level);
      this.sheet('canal', patch, i, level)?.set(level, time);
      return;
    }
    const rain = rainLevel(view.environment);
    const enters = patch.branch === undefined || view.flowing(patch.branch);
    const target = rain > 0.5 && enters ? 1 : 0;
    const held = this.water.get(patch) ?? (rain >= 1 ? target : 0);
    const step = dt / (target > held ? FLOOD_RISE : FLOOD_DRAIN);
    const level = target > held ? Math.min(target, held + step) : Math.max(target, held - step);
    this.water.set(patch, level);
    this.sheet('water', patch, i, level)?.set(level, time);
    if (!patch.silt) return;
    const { mud, dry, crop } = siltState(view.environment);
    this.sheet('silt', patch, i, mud)?.set(mud, time, dry);
    let plants = this.crops.get(patch);
    if (!plants && crop > 0.02)
      this.crops.set(patch, (plants = new SiltCrop(this.scene, patch, this.size, this.heightAt, this.fow)));
    plants?.set(crop);
  }

  private updateDunes(patch: DunePatch, i: number, dt: number, time: number, view: HazardView): void {
    const level = duneLevel(view.environment, patch.event);
    this.sheet('dunes', patch, i, level)?.set(level, time);
    // Sand smokes off the front only while it walks.
    if (level <= 0.01 || level >= 0.99) return;
    const x = patch.x * this.size;
    const z = patch.z * this.size;
    if (Math.hypot(x - view.focus.x, z - view.focus.z) > 90) return;
    this.dustTimer += dt;
    if (this.dustTimer < 0.12) return;
    this.dustTimer = 0;
    const turn = ++this.dustTurn;
    const side = ((turn * 0.618034) % 1) * 1.6 - 0.8;
    const wind = Math.hypot(patch.wind.x, patch.wind.z) || 1;
    const [wx, wz] = [patch.wind.x / wind, patch.wind.z / wind];
    const front = level * 2 - 1;
    const px = x + (wx * front - wz * side) * patch.rx * this.size;
    const pz = z + (wz * front + wx * side) * patch.rz * this.size;
    view.dust(px, this.heightAt(px, pz) + 0.5, pz);
  }

  dispose(): void {
    for (const sheet of this.sheets.values()) sheet.dispose();
    for (const crop of this.crops.values()) crop.dispose();
    for (const stones of this.stones.values()) stones.dispose();
    this.stones.clear();
    this.sheets.clear();
    this.crops.clear();
    for (const field of this.fields.values()) field.dispose();
    this.fields.clear();
    this.water.clear();
  }
}
