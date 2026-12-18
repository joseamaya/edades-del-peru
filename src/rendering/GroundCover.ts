import * as THREE from 'three';
import type { HistoricalMapProfile } from '../model/defs/profiles';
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
import { FOW_DIM_GLSL } from './fowGlsl';
import type { FowUniforms } from './FowMaterial';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

const CHUNK_SIZE = 24;
const FADE_START = 0.45;
const FADE_END = 0.75;
/** Metres a chunk's box grows by for the culling test: the tallest tuft, its wind sway and its spread. */
const CULL_MARGIN = 1;

/** One species' instances in a 24 m chunk: a contiguous range of the chunk-sorted source arrays. */
interface CoverChunk {
  start: number;
  end: number;
  box: THREE.Box3;
  /** Centre of the chunk on the ground plane, for the fade-distance cut. */
  cx: number;
  cz: number;
}

/** One species: the full chunk-sorted placement (source) and the instances currently uploaded. */
interface CoverLayer {
  mesh: THREE.InstancedMesh;
  entries: GroundCoverPlacement[];
  matrices: Float32Array;
  colors: Float32Array;
  alive: Uint8Array;
  chunks: CoverChunk[];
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
  private readonly fadeStart: number;
  private readonly fadeEnd: number;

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
  ) {
    this.group.name = 'ground-cover';
    this.instanceBudget = GROUND_COVER_INSTANCE_BUDGET;
    this.fadeStart = terrain.size * FADE_START;
    this.fadeEnd = terrain.size * FADE_END;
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
    });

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
      const material = this.makeMaterial(SHADE_HEIGHT[id]);
      const mesh = new THREE.InstancedMesh(coverGeometry(id), material, list.length);
      mesh.name = `cover_${id}`;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      const color = new THREE.Color();
      const palette = COLORS[id];
      const rng = new RNG((seed ^ (id.length * 2654435761) ^ 0x9e3779b9) >>> 0);
      const matrices = new Float32Array(list.length * 16);
      const colors = new Float32Array(list.length * 3);
      // The palette pick follows the original (unsorted) order, so sorting does not recolour the cover.
      const colorOf = new Array<THREE.Color>(list.length);
      for (let i = 0; i < unsorted.length; i++) {
        colorOf[i] = new THREE.Color(palette[Math.floor(rng.float() * palette.length)]);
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
    let key = '';
    const picks = new Map<CoverLayer, CoverChunk[]>();
    for (const layer of this.layers.values()) {
      const picked: CoverChunk[] = [];
      for (let c = 0; c < layer.chunks.length; c++) {
        const chunk = layer.chunks[c];
        if (Math.hypot(chunk.cx - cam.x, chunk.cz - cam.z) > reach) continue;
        if (!this.frustum.intersectsBox(chunk.box)) continue;
        picked.push(chunk);
        key += `${c},`;
      }
      key += '|';
      picks.set(layer, picked);
    }
    if (key === this.cullKey) return;
    this.cullKey = key;
    this.upload(picks);
  }

  private upload(picks: Map<CoverLayer, CoverChunk[]>): void {
    let total = 0;
    for (const [layer, picked] of picks) {
      const dst = layer.mesh.instanceMatrix.array as Float32Array;
      const dstColor = layer.mesh.instanceColor?.array as Float32Array | undefined;
      let n = 0;
      for (const chunk of picked) {
        for (let i = chunk.start; i < chunk.end; i++) {
          if (!layer.alive[i]) continue;
          dst.set(layer.matrices.subarray(i * 16, i * 16 + 16), n * 16);
          dstColor?.set(layer.colors.subarray(i * 3, i * 3 + 3), n * 3);
          n++;
        }
      }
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

  private makeMaterial(shadeHeight: number): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uCoverTime: this.timeUniform,
        uCoverShadeHeight: { value: shadeHeight },
        uCoverFadeStart: { value: this.fadeStart },
        uCoverFadeEnd: { value: this.fadeEnd },
        uSunDir: this.sunDirUniform,
        uSunColor: this.sunColorUniform,
        uSkyColor: this.skyColorUniform,
        uGroundColor: this.groundColorUniform,
        uHemiIntensity: this.hemiIntensityUniform,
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
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vCoverFade;

        void main() {
          vec3 transformed = position;
          float coverPhase = instanceMatrix[3].x * 0.63 + instanceMatrix[3].z * 0.41;
          transformed.x += sin(uCoverTime * 1.7 + coverPhase) * 0.035 * max(0.0, position.y);
          transformed.z += cos(uCoverTime * 1.3 + coverPhase) * 0.02 * max(0.0, position.y);
          vec4 world = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          vWorldPos = world.xyz;
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vColor = instanceColor;
          if (uCoverShadeHeight > 0.0) {
            float coverTip = clamp(position.y / uCoverShadeHeight, 0.0, 1.0);
            vColor *= mix(0.55, 1.12, coverTip);
            // Leafy species speckle per vertex, so a shrub's clumps do not read as one smooth surface.
            float coverSpeck = fract(sin(dot(position, vec3(12.989, 78.233, 37.719))) * 43758.5453);
            vColor *= 0.82 + 0.32 * coverSpeck;
          }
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
        uniform sampler2D uFowMap;
        uniform float uFowEnabled;
        uniform float uFowMapSize;
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vCoverFade;
        ${FOW_DIM_GLSL}

        void main() {
          vec3 n = normalize(vNormalW);
          if (!gl_FrontFacing) n = -n;
          float ndl = max(dot(n, normalize(uSunDir)), 0.0);
          vec3 hemi = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5) * uHemiIntensity;
          vec3 lit = vColor * (hemi * 0.7 + uSunColor * ndl * 0.4);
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

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.group.visible = on;
    // Re-upload on the next cull: the camera may have moved while the cover was off.
    this.cullKey = '';
  }

  update(time: number): void {
    this.timeUniform.value = time;
  }

  /** Match the scene sun and hemisphere light used by the terrain. */
  setLighting(
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    sky: THREE.Color,
    ground: THREE.Color,
    intensity: number,
  ): void {
    this.sunDirUniform.value.copy(sunDir);
    this.sunColorUniform.value.copy(sunColor);
    this.skyColorUniform.value.copy(sky);
    this.groundColorUniform.value.copy(ground);
    this.hemiIntensityUniform.value = intensity;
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
    this.upload(new Map([...this.layers.values()].map((layer) => [layer, layer.chunks])));
  }

  dispose(): void {
    for (const { mesh } of this.layers.values()) {
      mesh.geometry.dispose();
      mesh.removeFromParent();
    }
    this.materials.forEach((m) => m.dispose());
    this.materials.length = 0;
    this.layers.clear();
    this.group.removeFromParent();
  }
}

function coverGeometry(id: GroundCoverSpecies): THREE.BufferGeometry {
  if (id === 'pebble') return pebbleGeometry(0.18, 0.09);
  if (id === 'gravel') return pebbleGeometry(0.09, 0.045);
  if (id === 'ichu') return tuftGeometry(10, 0.72, 0.09, 0.3);
  if (id === 'fern') return tuftGeometry(8, 0.5, 0.16, 0.7);
  if (id === 'shrub') return shrubGeometry();
  return tuftGeometry(11, 0.5, 0.13, 0.32);
}

/** A tuft of tapered blades (two triangles each), rooted at y=0. */
function tuftGeometry(blades: number, height: number, width: number, spread: number): THREE.BufferGeometry {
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
    positions.push(...bl, ...br, ...tr, ...bl, ...tr, ...tl);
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
