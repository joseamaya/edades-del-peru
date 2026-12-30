import * as THREE from 'three';
import { BURNT_REACH } from '../model/defs/dryGrass';
import { BURN_BAND, type BurnPatch } from '../model/defs/hazards';
import { COVER_GAIN, isNaturalLook } from './naturalLook';
import type { HistoricalMapProfile, WildCover } from '../model/defs/profiles';
import {
  GROUND_COVER_INSTANCE_BUDGET,
  GROUND_COVER_SPECIES,
  groundCoverCount,
  planGroundCover,
  type GroundCoverPlacement,
  type GroundCoverQuery,
  type GroundCoverSpecies,
  type GroundCoverWeights,
} from '../model/defs/groundCover';
import { RNG } from '../util/rng';
import grassCardsUrl from '../assets/textures/cover/caral_grass_cards.webp?url';
import { FOW_DIM_GLSL } from './fowGlsl';
import { applyFow, type FowUniforms } from './FowMaterial';
import { KIT_SHRUB_FORMS, loadKitModel, type KitModel } from './vegetationKit';
import { getTerrainNoiseTexture, TERRAIN_NOISE_GLSL } from './terrainNoise';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

const CHUNK_SIZE = 24;
const FADE_START = 0.45;
const FADE_END = 0.75;
/**
 * Camera heights above the ground (m) at which the kit shrubs switch LOD, all at once: LOD0 below the first,
 * back to LOD1 above the second (the gap keeps a zoom on the edge from flickering). Choosing the LOD per chunk
 * by distance swapped chunks of shrubs at the ring every time the camera panned, which read as shrubs
 * popping in and out; a zoom-driven switch happens only while the player zooms.
 */
const KIT_NEAR_HEIGHT = 30;
const KIT_FAR_HEIGHT = 36;
/** Moisture from which a kit shrub is the riverside pájaro bobo instead of the chilca. */
const WET_SHRUB = 0.5;
/** Metres a chunk's box grows by for the culling test: the tallest tuft, its wind sway and its spread. */
const CULL_MARGIN = 1;
/**
 * Extra height of a shrub chunk's box: the kit's pájaro bobo stands ~3.5 m at its largest scale. A box only
 * 1 m tall left the frustum while the crowns were still on screen, and whole chunks of shrubs blinked at the
 * view's edges.
 */
const SHRUB_CULL_HEIGHT = 4;

/** One species' instances in a 24 m chunk: a contiguous range of the chunk-sorted source arrays. */
interface CoverChunk {
  start: number;
  end: number;
  box: THREE.Box3;
  /** Centre of the chunk on the ground plane, for the fade-distance cut. */
  cx: number;
  cz: number;
}

/** A chunk picked by `cull`, and whether it is near enough for the kit's LOD0. */
interface PickedChunk {
  chunk: CoverChunk;
  near: boolean;
}

/** Kit shrubs drawn over a layer's placements: one instanced mesh per form, LOD and material part. */
interface ShrubKit {
  forms: { lods: [THREE.InstancedMesh[], THREE.InstancedMesh[]] }[];
  /** Form index of each placement (chunk-sorted order). */
  formOf: Uint8Array;
  /** Soft dark disc under every shrub in view. */
  contact: THREE.InstancedMesh;
}

/** One species: the full chunk-sorted placement (source) and the instances currently uploaded. */
interface CoverLayer {
  mesh: THREE.InstancedMesh;
  entries: GroundCoverPlacement[];
  matrices: Float32Array;
  colors: Float32Array;
  alive: Uint8Array;
  chunks: CoverChunk[];
  kit?: ShrubKit;
}

const COLORS: Record<GroundCoverSpecies, readonly string[]> = {
  grass: ['#8ea05a', '#9aac64', '#7d9148', '#a6b76d'],
  ichu: ['#d0c184', '#c7b777', '#b9a96a', '#d8ca91'],
  fern: ['#3f6a3a', '#4d7a42', '#365c34'],
  pebble: ['#8a8378', '#9b9488', '#746e64'],
  gravel: ['#9a9488', '#aaa396', '#858076'],
  // Dusty coastal scrub (chilca, pájaro bobo): olive and grey-green, darker than the grass.
  shrub: ['#5d6e3e', '#687a45', '#55653a', '#76804c', '#6a7350'],
};

/** Near-white tints for textured tufts and kit shrubs: the texture and model carry the colour. */
const CARD_TINTS = ['#ffffff', '#f1f3e4', '#e6ead2', '#fff4df', '#dfe3cc'] as const;

/** The same under natural light: the sun-bleached greens of a valley, not a lawn's. */
const WILD_TINTS = ['#ead8c0', '#dacbb0', '#cbc0a4', '#eedcc4', '#beb698'] as const;
const WILD_SHRUB_TINTS = ['#f4ead6', '#e4e0c4', '#d3d1b2', '#f3e2c4', '#c6c8a8'] as const;

/**
 * Height (m, before the instance scale) over which a species shades from its root to its tip: tufts and
 * shrubs are darker at the foot, where they shade themselves and the soil, and lighter at the tips. Stones
 * keep a flat shade.
 */
const SHADE_HEIGHT: Record<GroundCoverSpecies, number> = {
  grass: 0.5,
  ichu: 0.72,
  fern: 0.5,
  pebble: 0,
  gravel: 0,
  shrub: 0.85,
};

/**
 * Instanced low ground cover: ichu/grass tufts, ferns and gravel/pebbles.
 * Deterministic from the terrain splat, moisture and slope; one draw call per
 * species. Instances fade by their own distance in the vertex shader and bend
 * slightly with the wind. Visual only: no entities, no obstacles, no gameplay.
 *
 * `cull(camera)` uploads only the 24 m chunks inside the view frustum and the fade ring: the GPU still
 * ran the vertex shader for every one of the ~16k instances (and the renderer counted their ~220k
 * triangles) when the shader alone hid the off-screen ones. The fade stays per instance, so there is no
 * popping at the ring; chunks enter and leave only outside the frustum.
 */
export class GroundCover {
  readonly group = new THREE.Group();
  readonly instanceBudget: number;
  readonly instanceCount: number;
  readonly chunkCount: number;
  readonly speciesCounts: Record<GroundCoverSpecies, number>;
  enabled = true;

  private readonly layers = new Map<GroundCoverSpecies, CoverLayer>();
  /** Instances uploaded by the last `cull`, across species. */
  visibleCount = 0;
  private cullKey = '';
  private readonly frustum = new THREE.Frustum();
  private readonly projView = new THREE.Matrix4();
  private readonly materials: THREE.Material[] = [];
  private readonly timeUniform = { value: 0 };
  private readonly sunDirUniform = { value: new THREE.Vector3(0, 1, 0) };
  private readonly sunColorUniform = { value: new THREE.Color(1, 1, 1) };
  private readonly skyColorUniform = { value: new THREE.Color(0.8, 0.85, 0.9) };
  private readonly groundColorUniform = { value: new THREE.Color(0.25, 0.22, 0.18) };
  private readonly hemiIntensityUniform = { value: 1 };
  private readonly sunStrengthUniform = { value: 1 };
  private readonly groundGainUniform = { value: isNaturalLook() ? COVER_GAIN : 0 };
  /** A grass fire crossing the cover: centre and radii in metres, the wind, and how far it has come (0..1). */
  private readonly burnUniforms = {
    uBurnArea: { value: new THREE.Vector4(0, 0, 1, 1) },
    uBurnWind: { value: new THREE.Vector2(1, 0) },
    uBurnLevel: { value: 0 },
  };
  private readonly fadeStart: number;
  private readonly fadeEnd: number;
  /** Textured tufts and kit shrubs (`vegetation.coverStyle`). */
  private readonly cards: boolean;
  /** Wild plants in patches (`vegetation.wild`): bleached tints and their share of straw. */
  private readonly wild: WildCover | undefined;
  private readonly grassMap: THREE.Texture | null = null;
  private readonly contactMaterials: THREE.Material[] = [];
  private lastPicks: Map<CoverLayer, PickedChunk[]> | null = null;
  /** Kit shrubs draw their LOD0 (camera low enough), see `KIT_NEAR_HEIGHT`. */
  private kitNear = false;
  /** Low quality keeps the kit shrubs on their far LOD at any height. */
  private lowDetail = false;
  /** The fade ring shared with the kit shrub materials (`applyKitFade`). */
  private readonly kitFade: KitFade;
  private disposed = false;

  constructor(
    private readonly terrain: {
      size: number;
      getHeight(x: number, z: number): number;
      getSlope(x: number, z: number): number;
      getMoisture(x: number, z: number): number;
      isWater(x: number, z: number): boolean;
      isBeach(x: number, z: number): boolean;
      getSplatWeights(x: number, z: number): GroundCoverWeights;
    },
    profile: HistoricalMapProfile,
    seed: number,
    query: Pick<GroundCoverQuery, 'isExcluded'>,
    private readonly fow: FowUniforms,
    /** Loose stones laid by the site's own plan, over the scatter. */
    loose: readonly GroundCoverPlacement[] = [],
  ) {
    this.group.name = 'ground-cover';
    this.instanceBudget = GROUND_COVER_INSTANCE_BUDGET;
    this.fadeStart = terrain.size * FADE_START;
    this.fadeEnd = terrain.size * FADE_END;
    this.kitFade = { start: this.fadeStart, end: this.fadeEnd };
    this.cards = profile.vegetation.coverStyle === 'caral';
    this.wild = profile.vegetation.wild;
    if (this.cards) {
      const map = new THREE.TextureLoader().load(grassCardsUrl);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      this.grassMap = map;
    }
    const chunkSize = CHUNK_SIZE;
    const count = Math.round(
      groundCoverCount(terrain.size, profile.vegetation.density, this.instanceBudget) *
        (profile.vegetation.groundCover ?? 1),
    );
    const placements = planGroundCover(profile, seed, count, {
      size: terrain.size,
      getHeight: (x, z) => terrain.getHeight(x, z),
      getSlope: (x, z) => terrain.getSlope(x, z),
      getMoisture: (x, z) => terrain.getMoisture(x, z),
      isWater: (x, z) => terrain.isWater(x, z),
      isBeach: (x, z) => terrain.isBeach(x, z),
      getSplatWeights: (x, z) => terrain.getSplatWeights(x, z),
      isExcluded: (x, z) => query.isExcluded(x, z),
    }).concat(loose);

    const chunks = new Set<string>();
    const counts = Object.fromEntries(GROUND_COVER_SPECIES.map((id) => [id, 0])) as Record<GroundCoverSpecies, number>;
    const bySpecies = new Map<GroundCoverSpecies, GroundCoverPlacement[]>();
    const chunkOf = (p: GroundCoverPlacement) => `${Math.floor(p.x / chunkSize)}:${Math.floor(p.z / chunkSize)}`;
    for (const p of placements) {
      counts[p.species]++;
      chunks.add(chunkOf(p));
      const list = bySpecies.get(p.species);
      if (list) list.push(p);
      else bySpecies.set(p.species, [p]);
    }
    this.instanceCount = placements.length;
    this.chunkCount = chunks.size;
    this.speciesCounts = counts;

    for (const id of GROUND_COVER_SPECIES) {
      const unsorted = bySpecies.get(id);
      if (!unsorted?.length) continue;
      // Chunk-sorted (stable, so the colour sequence below stays the same per instance order), so each
      // chunk is one contiguous range to copy when it is in view.
      const keyed = unsorted.map((p, i) => ({ p, i, key: chunkOf(p) }));
      keyed.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.i - b.i));
      const list = keyed.map((k) => k.p);
      // In a wild valley the ichu is a tuft of the same atlas, always its straw one.
      const straw = this.cards && this.wild !== undefined && id === 'ichu';
      const card = straw || (this.cards && id === 'grass');
      const material = this.makeMaterial(
        card ? 0 : SHADE_HEIGHT[id],
        card,
        straw ? 1 : (this.wild?.dry ?? 0),
        id !== 'pebble' && id !== 'gravel',
      );
      const mesh = new THREE.InstancedMesh(card ? grassCardGeometry() : coverGeometry(id), material, list.length);
      mesh.name = `cover_${id}`;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      const color = new THREE.Color();
      const textured = card || (this.cards && id === 'shrub');
      const wildTints = id === 'shrub' ? WILD_SHRUB_TINTS : WILD_TINTS;
      const palette = !textured ? COLORS[id] : this.wild ? wildTints : CARD_TINTS;
      const rng = new RNG((seed ^ (id.length * 2654435761) ^ 0x9e3779b9) >>> 0);
      const matrices = new Float32Array(list.length * 16);
      const colors = new Float32Array(list.length * 3);
      // The palette pick follows the original (unsorted) order, so sorting does not recolour the cover.
      const colorOf = new Array<THREE.Color>(list.length);
      for (let i = 0; i < unsorted.length; i++) {
        colorOf[i] = new THREE.Color(palette[Math.floor(rng.float() * palette.length)]);
        // Dead straw is paler than the sand it stands on; at the atlas' own tone it read as dark specks.
        if (card && this.wild) colorOf[i].multiplyScalar(1.25 + 0.6 * (straw ? 1 : this.wild.dry));
      }
      const chunkList: CoverChunk[] = [];
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const y = this.terrain.getHeight(p.x, p.z);
        _pos.set(p.x, y, p.z);
        _e.set(0, p.rotY, 0);
        _q.setFromEuler(_e);
        _scale.setScalar(p.scale);
        _m.compose(_pos, _q, _scale);
        _m.toArray(matrices, i * 16);
        color.copy(colorOf[keyed[i].i]);
        color.toArray(colors, i * 3);
        mesh.setMatrixAt(i, _m);
        mesh.setColorAt(i, color);
        const last = chunkList[chunkList.length - 1];
        if (!last || keyed[i].key !== keyed[last.start].key) {
          const cx = (Math.floor(p.x / chunkSize) + 0.5) * chunkSize;
          const cz = (Math.floor(p.z / chunkSize) + 0.5) * chunkSize;
          chunkList.push({ start: i, end: i + 1, box: new THREE.Box3(_pos.clone(), _pos.clone()), cx, cz });
        } else {
          last.end = i + 1;
          last.box.expandByPoint(_pos);
        }
      }
      for (const c of chunkList) {
        c.box.min.addScalar(-CULL_MARGIN);
        c.box.max.addScalar(CULL_MARGIN);
        if (id === 'shrub') c.box.max.y += SHRUB_CULL_HEIGHT;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.layers.set(id, {
        mesh,
        entries: list,
        matrices,
        colors,
        alive: new Uint8Array(list.length).fill(1),
        chunks: chunkList,
      });
      this.materials.push(material);
      this.group.add(mesh);
    }
    this.visibleCount = this.instanceCount;
    if (this.cards && this.layers.has('shrub')) {
      const wet = this.wild?.highland ? KIT_SHRUB_FORMS.dry : KIT_SHRUB_FORMS.wet;
      Promise.all([...new Set([KIT_SHRUB_FORMS.dry, wet])].map(loadKitModel))
        .then((models) => this.attachShrubKit(models))
        .catch((err) => console.warn('[ground-cover] shrub kit failed to load', err));
    }
  }

  /**
   * Draw the shrub placements with the Blender kit: the chilca on the dry margins, the pájaro bobo on wet
   * ground, each over a soft contact shadow. The procedural bushes keep the placements and hide.
   */
  attachShrubKit(models: readonly KitModel[]): void {
    const layer = this.layers.get('shrub');
    if (this.disposed || !layer || layer.kit) return;
    const capacity = layer.entries.length;
    const make = (part: { geometry: THREE.BufferGeometry; material: THREE.Material }, name: string) => {
      applyFow(part.material, this.fow);
      applyKitFade(part.material, this.kitFade);
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, capacity);
      mesh.name = name;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      this.group.add(mesh);
      return mesh;
    };
    const forms = models.map((model) => ({
      lods: model.lods.map((parts, lod) => parts.map((part) => make(part, `cover_kit_${model.id}_lod${lod}`))) as [
        THREE.InstancedMesh[],
        THREE.InstancedMesh[],
      ],
    }));
    const formOf = new Uint8Array(capacity);
    for (let i = 0; i < capacity; i++) {
      const p = layer.entries[i];
      const flip = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1 < 0.15;
      const wet = this.terrain.getMoisture(p.x, p.z) >= WET_SHRUB;
      formOf[i] = Math.min(forms.length - 1, (wet ? 1 : 0) ^ (flip ? 1 : 0));
    }
    const contactMaterial = contactShadowMaterial(this.fadeStart, this.fadeEnd);
    this.contactMaterials.push(contactMaterial);
    const contact = new THREE.InstancedMesh(contactShadowGeometry(), contactMaterial, capacity);
    contact.name = 'cover_contact_shadow';
    contact.frustumCulled = false;
    contact.renderOrder = 1;
    contact.count = 0;
    this.group.add(contact);
    layer.kit = { forms, formOf, contact };
    layer.mesh.visible = false;
    this.cullKey = '';
    this.upload(this.lastPicks ?? this.allChunks());
  }

  private allChunks(): Map<CoverLayer, PickedChunk[]> {
    return new Map(
      [...this.layers.values()].map((layer) => [layer, layer.chunks.map((chunk) => ({ chunk, near: false }))]),
    );
  }

  /**
   * Upload only the chunks this camera can see, within the fade ring. Cheap when the set of chunks in
   * view is unchanged (the usual frame): it re-tests ~100 boxes and copies nothing.
   */
  cull(camera: THREE.Camera): void {
    if (!this.enabled) return;
    camera.updateMatrixWorld();
    this.projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    const cam = camera.getWorldPosition(_pos);
    // A chunk is kept while any part of it may be inside the fade ring: centre distance minus its half-diagonal.
    const reach = this.fadeEnd + CHUNK_SIZE * Math.SQRT1_2;
    const height = cam.y - this.terrain.getHeight(cam.x, cam.z);
    if (height < KIT_NEAR_HEIGHT) this.kitNear = true;
    else if (height > KIT_FAR_HEIGHT) this.kitNear = false;
    const kitNear = this.kitNear && !this.lowDetail;
    let key = kitNear ? 'near|' : 'far|';
    const picks = new Map<CoverLayer, PickedChunk[]>();
    for (const layer of this.layers.values()) {
      const picked: PickedChunk[] = [];
      for (let c = 0; c < layer.chunks.length; c++) {
        const chunk = layer.chunks[c];
        const dist = Math.hypot(chunk.cx - cam.x, chunk.cz - cam.z);
        if (dist > reach) continue;
        if (!this.frustum.intersectsBox(chunk.box)) continue;
        picked.push({ chunk, near: layer.kit !== undefined && kitNear });
        key += `${c},`;
      }
      key += '|';
      picks.set(layer, picked);
    }
    this.lastPicks = picks;
    if (key === this.cullKey) return;
    this.cullKey = key;
    this.upload(picks);
  }

  private upload(picks: Map<CoverLayer, PickedChunk[]>): void {
    let total = 0;
    for (const [layer, picked] of picks) {
      const dst = layer.mesh.instanceMatrix.array as Float32Array;
      const dstColor = layer.mesh.instanceColor?.array as Float32Array | undefined;
      let n = 0;
      for (const { chunk } of picked) {
        for (let i = chunk.start; i < chunk.end; i++) {
          if (!layer.alive[i]) continue;
          dst.set(layer.matrices.subarray(i * 16, i * 16 + 16), n * 16);
          dstColor?.set(layer.colors.subarray(i * 3, i * 3 + 3), n * 3);
          n++;
        }
      }
      if (layer.kit) uploadKit(layer, layer.kit, picked);
      layer.mesh.count = n;
      layer.mesh.instanceMatrix.clearUpdateRanges();
      layer.mesh.instanceMatrix.addUpdateRange(0, n * 16);
      layer.mesh.instanceMatrix.needsUpdate = true;
      if (layer.mesh.instanceColor) {
        layer.mesh.instanceColor.clearUpdateRanges();
        layer.mesh.instanceColor.addUpdateRange(0, n * 3);
        layer.mesh.instanceColor.needsUpdate = true;
      }
      total += n;
    }
    this.visibleCount = total;
  }

  private makeMaterial(shadeHeight: number, cards = false, dry = 0, burns = false): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uCoverTime: this.timeUniform,
        uCoverShadeHeight: { value: shadeHeight },
        uCoverCards: { value: cards ? 1 : 0 },
        uCoverDry: { value: dry },
        uCoverBurns: { value: burns ? 1 : 0 },
        ...this.burnUniforms,
        terrainNoise: { value: getTerrainNoiseTexture() },
        uCoverMap: { value: cards ? this.grassMap : null },
        uCoverFadeStart: { value: this.fadeStart },
        uCoverFadeEnd: { value: this.fadeEnd },
        uSunDir: this.sunDirUniform,
        uSunColor: this.sunColorUniform,
        uSkyColor: this.skyColorUniform,
        uGroundColor: this.groundColorUniform,
        uHemiIntensity: this.hemiIntensityUniform,
        uSunStrength: this.sunStrengthUniform,
        uGroundGain: this.groundGainUniform,
        uFowMap: this.fow.fowMap,
        uFowEnabled: this.fow.fowEnabled,
        uFowMapSize: this.fow.mapSize,
      },
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uCoverTime;
        uniform float uCoverFadeStart;
        uniform float uCoverFadeEnd;
        uniform float uCoverShadeHeight;
        uniform float uCoverCards;
        uniform float uCoverDry;
        uniform float uCoverBurns;
        uniform vec4 uBurnArea;
        uniform vec2 uBurnWind;
        uniform float uBurnLevel;
        varying float vEmber;
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vCoverFade;
        varying vec2 vCoverUv;

        // The terrain shader's own noise (terrainNoise.ts, sampled the same way as Terrain.ts), so a tuft picks
        // the dry texture on the same dry meadow patches the ground paints.
${TERRAIN_NOISE_GLSL}

        void main() {
          vec3 transformed = position;
          // The same front as burnAt (hazards.ts): a tuft flares as the fire takes it and is left a black stub.
          vec2 burnRoot = (instanceMatrix[3].xz - uBurnArea.xy) / uBurnArea.zw;
          float since = -1.0;
          if (uCoverBurns * uBurnLevel > 0.0 && length(burnRoot) < ${BURNT_REACH.toFixed(2)}) {
            float along = (dot(burnRoot, uBurnWind) + 1.0) * 0.5;
            since = (uBurnLevel * ${(1 + BURN_BAND).toFixed(2)} - along) / ${BURN_BAND.toFixed(2)};
          }
          float burnt = smoothstep(0.1, 1.0, since);
          transformed *= vec3(1.0 - 0.6 * burnt, 1.0 - 0.75 * burnt, 1.0 - 0.6 * burnt);
          vEmber = smoothstep(0.0, 0.2, since) * (1.0 - smoothstep(0.7, 1.3, since));
          float coverPhase = instanceMatrix[3].x * 0.63 + instanceMatrix[3].z * 0.41;
          transformed.x += sin(uCoverTime * 1.7 + coverPhase) * 0.035 * max(0.0, position.y);
          transformed.z += cos(uCoverTime * 1.3 + coverPhase) * 0.02 * max(0.0, position.y);
          vec4 world = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          vWorldPos = world.xyz;
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vColor = instanceColor;
          vCoverUv = uv;
          if (uCoverCards > 0.5) {
            // Atlas of four tufts (2x2): 0 lush, 1 green with dry tips, 2 straw, 3 short grama.
            vec2 root = instanceMatrix[3].xz;
            float pick = fract(sin(dot(root, vec2(12.9898, 78.233))) * 43758.5453);
            float patchDry = fbm(root * 0.035 + 31.0);
            float fineDry = fbm(root * 0.16 + 5.0);
            float dryness = smoothstep(0.42, 0.72, patchDry + (fineDry - 0.5) * 0.35);
            dryness = max(dryness, uCoverDry);
            float tile = pick < 0.18 ? 3.0 : (pick < 0.45 ? 1.0 : 0.0);
            if (dryness > 0.2 + pick * 0.6) tile = pick < 0.3 ? 1.0 : 2.0;
            vec2 offset = vec2(mod(tile, 2.0) * 0.5, tile < 2.0 ? 0.5 : 0.0);
            vCoverUv = offset + clamp(uv, vec2(0.004), vec2(0.996)) * 0.5;
          }
          if (uCoverShadeHeight > 0.0) {
            float coverTip = clamp(position.y / uCoverShadeHeight, 0.0, 1.0);
            vColor *= mix(0.55, 1.12, coverTip);
            // Leafy species speckle per vertex, so a shrub's clumps do not read as one smooth surface.
            float coverSpeck = fract(sin(dot(position, vec3(12.989, 78.233, 37.719))) * 43758.5453);
            vColor *= 0.82 + 0.32 * coverSpeck;
          }
          vColor = mix(vColor, vec3(0.045, 0.038, 0.032), burnt);
          // Fade by each instance's own distance: a per-chunk distance switched whole 24 m patches of
          // pebbles and tufts on and off at once while the camera panned.
          vec2 coverPos = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
          float coverDist = distance(coverPos, cameraPosition.xz);
          vCoverFade = 1.0 - smoothstep(uCoverFadeStart, uCoverFadeEnd, coverDist);
          gl_Position = projectionMatrix * viewMatrix * world;
          if (coverDist > uCoverFadeEnd) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uGroundColor;
        uniform float uHemiIntensity;
        uniform float uSunStrength;
        uniform float uGroundGain;
        uniform sampler2D uFowMap;
        uniform float uFowEnabled;
        uniform float uFowMapSize;
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vCoverFade;
        varying vec2 vCoverUv;
        varying float vEmber;
        uniform float uCoverCards;
        uniform sampler2D uCoverMap;
        ${FOW_DIM_GLSL}

        void main() {
          vec3 n = normalize(vNormalW);
          vec3 albedo = vColor;
          if (uCoverCards > 0.5) {
            // Blade cards: the texture carries the colour; alpha is sharpened by its screen-space slope so
            // thin blades keep their edge in the mip levels instead of dissolving.
            vec4 tex = texture2D(uCoverMap, vCoverUv);
            float coverage = (tex.a - 0.5) / max(fwidth(tex.a), 1e-4) + 0.5;
            if (coverage < 0.5) discard;
            albedo *= tex.rgb;
            // Under a warm natural sun the atlas' straw turned orange: keep its tone, give up part of its hue.
            if (uGroundGain > 0.0) albedo = mix(albedo, dot(albedo, vec3(0.3, 0.59, 0.11)) * vec3(1.1, 1.0, 0.78), 0.45);
          } else if (!gl_FrontFacing) {
            n = -n;
          }
          float ndl = max(dot(n, normalize(uSunDir)), 0.0);
          vec3 hemi = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5) * uHemiIntensity;
          vec3 lit = albedo * (hemi * 0.7 + uSunColor * ndl * 0.4);
          // Natural light: the terrain's own formula (Terrain.ts), so cover and ground share one brightness.
          if (uGroundGain > 0.0) {
            lit = albedo * uGroundGain * 0.3183098862 * (hemi + uSunColor * uSunStrength * ndl);
          }
          lit = mix(lit, vec3(1.0, 0.34, 0.06), vEmber * 0.75);
          if (uFowEnabled > 0.5) {
            float fowValue = texture2D(uFowMap, vWorldPos.xz / uFowMapSize).r;
            lit *= fowDim(fowValue);
          }
          gl_FragColor = vec4(lit, 1.0);
          if (vCoverFade < 0.999) {
            float coverDither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            if (coverDither > vCoverFade) discard;
          }
        }`,
    });
    material.userData.fow = this.fow;
    return material;
  }

  /** Low quality: the kit shrubs stay on their far LOD (a few hundred triangles) however close the camera. */
  setLowDetail(low: boolean): void {
    if (this.lowDetail === low) return;
    this.lowDetail = low;
    // Re-upload on the next cull: the LOD of every picked chunk changes.
    this.cullKey = '';
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.group.visible = on;
    // Re-upload on the next cull: the camera may have moved while the cover was off.
    this.cullKey = '';
  }

  update(time: number): void {
    this.timeUniform.value = time;
  }

  /** How far a grass fire has crossed its patch (0..1): the tufts behind its front stand burnt. */
  setBurn(patch: BurnPatch, level: number): void {
    const { uBurnArea, uBurnWind, uBurnLevel } = this.burnUniforms;
    const size = this.terrain.size;
    uBurnArea.value.set(patch.x * size, patch.z * size, patch.rx * size, patch.rz * size);
    uBurnWind.value.set(patch.wind.x, patch.wind.z).normalize();
    uBurnLevel.value = level;
  }

  /** Match the scene sun and hemisphere light used by the terrain. */
  setLighting(
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    sky: THREE.Color,
    ground: THREE.Color,
    intensity: number,
    sunStrength: number,
  ): void {
    this.sunDirUniform.value.copy(sunDir);
    this.sunColorUniform.value.copy(sunColor);
    this.skyColorUniform.value.copy(sky);
    this.groundColorUniform.value.copy(ground);
    this.hemiIntensityUniform.value = intensity;
    this.sunStrengthUniform.value = sunStrength;
  }

  /** Remove instances under a new building (or any circular keep-out). */
  excludeCircle(x: number, z: number, radius: number): void {
    const r2 = radius * radius;
    this.excludeWhere((px, pz) => {
      const dx = px - x;
      const dz = pz - z;
      return dx * dx + dz * dz < r2;
    });
  }

  /** Remove instances matching a keep-out test (fields, roads, site footprints). */
  excludeWhere(test: (x: number, z: number) => boolean): void {
    let changed = false;
    for (const layer of this.layers.values()) {
      const list = layer.entries;
      for (let i = 0; i < list.length; i++) {
        if (!layer.alive[i]) continue;
        const p = list[i];
        if (!test(p.x, p.z)) continue;
        // Dropped from the source, so the next cull uploads (and the GPU draws) one instance fewer.
        layer.alive[i] = 0;
        changed = true;
      }
    }
    if (!changed) return;
    // Before the first cull (and with the cover off) every live instance stays uploaded.
    this.cullKey = '';
    this.upload(this.allChunks());
  }

  dispose(): void {
    this.disposed = true;
    // `InstancedMesh.dispose` frees the instance buffers only; geometry and materials are released apart.
    for (const { mesh, kit } of this.layers.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
      mesh.removeFromParent();
      if (!kit) continue;
      // Kit geometry and materials are session-cached by the loader; only the meshes are ours.
      for (const form of kit.forms) {
        form.lods.flat().forEach((m) => {
          m.dispose();
          m.removeFromParent();
        });
      }
      kit.contact.geometry.dispose();
      kit.contact.dispose();
      kit.contact.removeFromParent();
    }
    this.contactMaterials.forEach((m) => m.dispose());
    this.grassMap?.dispose();
    this.materials.forEach((m) => m.dispose());
    this.materials.length = 0;
    this.layers.clear();
    this.group.removeFromParent();
  }
}

function coverGeometry(id: GroundCoverSpecies): THREE.BufferGeometry {
  if (id === 'pebble') return pebbleGeometry(0.18, 0.09);
  if (id === 'gravel') return pebbleGeometry(0.09, 0.045);
  if (id === 'ichu') return tuftGeometry(10, 0.72, 0.09, 0.3, true);
  if (id === 'fern') return tuftGeometry(8, 0.5, 0.16, 0.7);
  if (id === 'shrub') return shrubGeometry();
  return tuftGeometry(11, 0.5, 0.13, 0.32);
}

/** A tuft of tapered blades rooted at y=0: two triangles each, or one when they are `pointed` (fine grass). */
function tuftGeometry(
  blades: number,
  height: number,
  width: number,
  spread: number,
  pointed = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 0; i < blades; i++) {
    const angle = (i / blades) * Math.PI * 2 + i * 0.7;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const perpX = -dirZ;
    const perpZ = dirX;
    const bx = dirX * 0.02;
    const bz = dirZ * 0.02;
    const tx = dirX * spread;
    const tz = dirZ * spread;
    const bw = width / 2;
    const tw = bw * 0.15;
    const bl = [bx + perpX * bw, 0, bz + perpZ * bw];
    const br = [bx - perpX * bw, 0, bz - perpZ * bw];
    const tl = [tx + perpX * tw, height, tz + perpZ * tw];
    const tr = [tx - perpX * tw, height, tz - perpZ * tw];
    if (pointed) positions.push(...bl, ...br, tx, height, tz);
    else positions.push(...bl, ...br, ...tr, ...bl, ...tr, ...tl);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * A low bush (~0.85 m before scale): a dome of thirteen small leafy clumps, each a jittered icosahedron. Its
 * normals lean out from the clump's own centre (the lit side reads round) but keep some of the facet, so the
 * surface breaks into leaf-sized planes instead of a smooth stone; the shader speckles it per vertex. Faces
 * that look straight down are dropped, as for the pebbles. Deterministic: every instance shares the one
 * geometry and the instance rotation and scale vary it.
 */
function shrubGeometry(): THREE.BufferGeometry {
  const rng = new RNG(0x5eed5);
  const positions: number[] = [];
  const normals: number[] = [];
  const lobes: Array<[number, number, number, number]> = [
    [0, 0.6, 0, 0.22],
    [0.05, 0.42, -0.08, 0.24],
  ];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const ring = i % 2 === 0 ? rng.range(0.34, 0.46) : rng.range(0.16, 0.28);
    const y = i % 2 === 0 ? rng.range(0.16, 0.3) : rng.range(0.38, 0.52);
    lobes.push([Math.cos(a) * ring, y, Math.sin(a) * ring, rng.range(0.15, 0.22)]);
  }
  const n = new THREE.Vector3();
  const face = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (const [cx, cy, cz, radius] of lobes) {
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const src = ico.getAttribute('position');
    // Jitter each corner once (shared corners move together, so the clump stays closed).
    const jitter = new Map<string, number>();
    const corner = (i: number, out: THREE.Vector3) => {
      out.fromBufferAttribute(src, i);
      const key = `${out.x.toFixed(3)},${out.y.toFixed(3)},${out.z.toFixed(3)}`;
      let k = jitter.get(key);
      if (k === undefined) {
        k = rng.range(0.7, 1.25);
        jitter.set(key, k);
      }
      return out.multiplyScalar(k);
    };
    for (let i = 0; i < src.count; i += 3) {
      corner(i, a);
      corner(i + 1, b);
      corner(i + 2, c);
      if ((a.y + b.y + c.y) / 3 < -0.55) continue;
      face.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
      for (const p of [a, b, c]) {
        n.copy(p).normalize().addScaledVector(face, 0.7).normalize();
        positions.push(cx + p.x * radius, Math.max(0, cy + p.y * radius * 0.85), cz + p.z * radius);
        normals.push(n.x, n.y, n.z);
      }
    }
    ico.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * A squashed icosahedron without its downward faces: the RTS camera always looks down, so they are
 * never seen, and with ~12k pebbles and gravel on a map they were a third of the cover's triangles.
 */
function pebbleGeometry(radius: number, y: number): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(radius, 0);
  ico.scale(1.25, 0.75, 1);
  ico.translate(0, y, 0);
  const source = ico.getAttribute('position');
  const normals = ico.getAttribute('normal');
  const kept: number[] = [];
  const keptNormals: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < source.count; i += 3) {
    a.fromBufferAttribute(source, i);
    b.fromBufferAttribute(source, i + 1);
    c.fromBufferAttribute(source, i + 2);
    const normalY = c.clone().sub(b).cross(a.clone().sub(b)).y;
    if (normalY < 0) continue;
    kept.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = i; k < i + 3; k++) keptNormals.push(normals.getX(k), normals.getY(k), normals.getZ(k));
  }
  ico.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(keptNormals, 3));
  return geo;
}

/** Upload the kit shrubs (and their contact shadows) of the picked chunks: LOD0 near, LOD1 beyond. */
function uploadKit(layer: CoverLayer, kit: ShrubKit, picked: readonly PickedChunk[]): void {
  const counts = kit.forms.map(() => [0, 0]);
  let contacts = 0;
  const contactDst = kit.contact.instanceMatrix.array as Float32Array;
  for (const { chunk, near } of picked) {
    const lod = near ? 0 : 1;
    for (let i = chunk.start; i < chunk.end; i++) {
      if (!layer.alive[i]) continue;
      const matrix = layer.matrices.subarray(i * 16, i * 16 + 16);
      const color = layer.colors.subarray(i * 3, i * 3 + 3);
      const f = kit.formOf[i];
      const n = counts[f][lod]++;
      for (const mesh of kit.forms[f].lods[lod]) {
        (mesh.instanceMatrix.array as Float32Array).set(matrix, n * 16);
        (mesh.instanceColor?.array as Float32Array | undefined)?.set(color, n * 3);
      }
      contactDst.set(matrix, contacts * 16);
      contacts++;
    }
  }
  kit.forms.forEach((form, f) => {
    form.lods.forEach((meshes, lod) => {
      for (const mesh of meshes) {
        mesh.count = counts[f][lod];
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    });
  });
  kit.contact.count = contacts;
  kit.contact.instanceMatrix.needsUpdate = true;
}

/**
 * A grass tuft as a fan of five blade cards (0.9 x 0.7 m) for the blade-atlas texture: each card stands on a
 * short base edge round the root and leans out about 40 degrees, so the steep RTS camera sees the blades
 * splay instead of looking down on edge-on cards. Ten triangles show more blades than the procedural tuft's
 * 22. Normals lean up and out, so the tuft lights as one volume and a card seen from behind does not turn
 * dark.
 */
function grassCardGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const cards = 5;
  for (let k = 0; k < cards; k++) {
    // Uneven cards (golden-ratio steps), so the fan does not read as a regular star from above.
    const step = (k * 0.618034) % 1;
    const w = 0.38 + 0.14 * step;
    const h = 0.6 + 0.2 * ((step * 2.3) % 1);
    const lean = 0.5 + 0.38 * ((step * 3.7) % 1);
    const a = (k / cards) * Math.PI * 2 + 0.4 + (step - 0.5) * 0.7;
    // Out from the root, and along the card's base edge.
    const ox = Math.cos(a);
    const oz = Math.sin(a);
    const tx = -oz;
    const tz = ox;
    const up = h * Math.cos(lean);
    const reach = h * Math.sin(lean);
    const base = positions.length / 3;
    const corners: Array<[number, number, number, number, number]> = [
      [-w, 0, 0.04, 0, 0],
      [w, 0, 0.04, 1, 0],
      [w, up, 0.04 + reach, 1, 1],
      [-w, up, 0.04 + reach, 0, 1],
    ];
    for (const [u, y, out, tu, tv] of corners) {
      const x = tx * u + ox * out;
      const z = tz * u + oz * out;
      positions.push(x, y, z);
      const n = new THREE.Vector3(x * 0.5, 1, z * 0.5).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(tu, tv);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  return geo;
}

/** A flat 1.7 m quad just above the ground, under a kit shrub. */
function contactShadowGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1.7, 1.7);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.05, 0);
  return geo;
}

/** Soft dark disc: grounds a shrub that casts no shadow-map shadow (the cover stays out of that pass). */
function contactShadowMaterial(fadeStart: number, fadeEnd: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uContactFadeStart: { value: fadeStart }, uContactFadeEnd: { value: fadeEnd } },
    vertexShader: `
      uniform float uContactFadeStart;
      uniform float uContactFadeEnd;
      varying vec2 vContactUv;
      varying float vContactFade;
      void main() {
        vContactUv = uv;
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float dist = distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, cameraPosition.xz);
        vContactFade = 1.0 - smoothstep(uContactFadeStart, uContactFadeEnd, dist);
        gl_Position = projectionMatrix * viewMatrix * world;
        if (dist > uContactFadeEnd) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vContactUv;
      varying float vContactFade;
      void main() {
        float r = length(vContactUv * 2.0 - 1.0);
        float a = 0.42 * (1.0 - smoothstep(0.15, 1.0, r)) * vContactFade;
        if (a < 0.004) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a);
      }`,
  });
}

/** The distance band over which the kit shrubs dither out, as the procedural cover does (`FADE_START`..`FADE_END`). */
export interface KitFade {
  start: number;
  end: number;
}

const kitFadePatched = new WeakSet<THREE.Material>();

/**
 * Fade a kit shrub material out by each instance's distance, with the same dither as the procedural cover.
 * Without it the shrubs were uploaded per 24 m chunk and popped in and out a whole patch at a time at the
 * edge of the ring. The kit materials are cached for the session, so the band is read through
 * `userData.kitFade` and a later match rebinds it (as `applyFow` does).
 */
export function applyKitFade(material: THREE.Material, fade: KitFade): void {
  material.userData.kitFade = fade;
  if (kitFadePatched.has(material)) return;
  kitFadePatched.add(material);
  const bound = (): KitFade => material.userData.kitFade as KitFade;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uKitFadeStart = {
      get value() {
        return bound().start;
      },
    };
    shader.uniforms.uKitFadeEnd = {
      get value() {
        return bound().end;
      },
    };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uKitFadeStart;\nuniform float uKitFadeEnd;\nvarying float vKitFade;',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  #ifdef USE_INSTANCING
    float kitDist = distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, cameraPosition.xz);
  #else
    float kitDist = distance((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, cameraPosition.xz);
  #endif
  vKitFade = 1.0 - smoothstep(uKitFadeStart, uKitFadeEnd, kitDist);
  if (kitDist > uKitFadeEnd) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vKitFade;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
  if (vKitFade < 0.999) {
    float kitDither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    if (kitDither > vKitFade) discard;
  }`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|kit-fade`;
  material.needsUpdate = true;
}
