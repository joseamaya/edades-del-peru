import * as THREE from 'three';
import { TERRAIN_RENDER_ORDER } from './UnitSilhouettes';
import { GROUND_GAIN, isNaturalLook, naturalGround } from './naturalLook';
import { pathStroke, TroddenGround } from './TroddenGround';
import { TERRAIN_LOD_BLOCK, TERRAIN_LOD_DISTANCE, buildTerrainLodIndex, terrainIndexCapacity } from './terrainLod';
import { getGroundTextures, GroundTextures } from './Textures';
import { layerDensity, TERRAIN_BASE_SLOTS, TERRAIN_VARIANT_SLOTS, TerrainLayerBank } from './terrainLayers';
import { TerrainRocks } from './terrainRocks';
import { buildReliefAttribute } from './terrainRelief';
import { decodeAuthoredRocks } from '../model/defs/authoredTerrain';
import { buildTerrainSplat, TERRAIN_SPLAT_SIZE, type TerrainSplat } from './terrainSplat';
import { BORDER_REACH, SKIRT_RINGS, buildBorderGrid, skirtLift, skirtSea, skirtWave } from './terrainSkirt';
import { TerrainData } from '../sim/TerrainData';
import type { GroundCoverWeights } from '../model/defs/groundCover';
import { smoothstep, type Polyline } from '../util/math';
import { fbm2 } from '../util/noise';
import { FOW_DIM_GLSL } from './fowGlsl';
import { applyFow } from './FowMaterial';
import { getTerrainNoiseTexture, TERRAIN_NOISE_GLSL } from './terrainNoise';
import type { GroundPbrSlot, HistoricalMapProfile } from '../model/defs/profiles';
import {
  TERRAIN_PALETTES,
  terrainBandWeights,
  type TerrainPalette,
  type TerrainPaletteId,
} from '../model/defs/terrainPalettes';
import type { TerrainLayout } from '../model/defs/terrainLayout';
import type { AuthoredSiteDef, SiteTerrainStyle } from '../model/defs/sites';

// Palette hex values are authored as display-space colours; keep their numeric
// components so the terrain keeps the same brightness as the old HSL palette.
function paletteColor(hex: string): THREE.Color {
  const value = parseInt(hex.replace('#', ''), 16);
  return new THREE.Color(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

// Scratch colors reused in biome generation (avoids ~200k allocations).
const _cBase = new THREE.Color();
const _cTerraced = new THREE.Color();
const _cCanalBed = new THREE.Color();
const _cBeach = new THREE.Color();
/** Metres round a marsh pool that keep the valley's ground instead of the beach's sand colour. */
const MARSH_RIM = 7;

/**
 * Procedural terrain: FBM heightmap + mountains + rivers + beaches.
 * Biome vertex colors (grass/soil/sand/rock/snow) and a shader
 * that adds fractal detail, slope-based AO and texture splatting.
 */
/** Segments of the far apron along each side of the map. */
const SKIRT_SEGMENTS = 32;

export class Terrain {
  readonly size: number;
  readonly resolution: number; // vertices per side
  readonly data: TerrainData;
  heightMap: Float32Array;
  moistureMap: Float32Array;
  /** Agricultural terracing strength per vertex (0 none .. ~0.55 shelf), for farm yield. */
  terraceMap: Float32Array;
  /** Irrigation canal strength per vertex (0 none .. 1 centre), for the water ribbon. */
  canalMap: Float32Array;
  /** Irrigation canal centre-lines in world units (the carved ditches), for the canal ribbon. */
  canalPaths: { x: number; z: number }[][];
  /** World width of the carved canal ditch, for the water ribbon (derived from the carve). */
  readonly canalWidth: number;
  waterLevel = 2.2;
  mesh: THREE.Mesh;
  group = new THREE.Group();
  /** Per LOD block: 1 = full detail, 0 = coarse fan (see terrainLod.ts). */
  private lodFine!: Uint8Array;
  private readonly lodCamera = new THREE.Vector3(Infinity, Infinity, Infinity);
  private lodEnabled = true;
  /** LOD block size in cells; 1 (no LOD) when the resolution is not a multiple of TERRAIN_LOD_BLOCK. */
  private lodBlock = TERRAIN_LOD_BLOCK;
  private skirt: THREE.Mesh | null = null;
  /** The ground past the border, in the terrain's own material. */
  private border!: THREE.Mesh;

  private textures: GroundTextures;
  /** Ground materials as texture arrays: five base layers and four per-site variants (terrainLayers.ts). */
  private layers!: TerrainLayerBank;
  /** Outcrops, boulders and stones of an authored relief (terrainRocks.ts), or null. */
  rocks: TerrainRocks | null = null;
  /** The authored river channel, for the wet banks of the relief shading. */
  private readonly river?: { path: Polyline; halfWidth: number };
  private profile: HistoricalMapProfile;
  private readonly siteTerrain?: SiteTerrainStyle;
  private readonly site?: AuthoredSiteDef;
  private readonly palette: TerrainPalette;
  private readonly bandColors: {
    valley: THREE.Color;
    slope: THREE.Color;
    loma: THREE.Color;
    summit: THREE.Color;
  };
  private readonly suppressSnow: boolean;
  private readonly valleyHaze: boolean;
  /** CPU-authored per-match material weights (grass/dirt/sand/rock). */
  private readonly splat: TerrainSplat;
  /** GPU copy of `splat`, sampled by the terrain shader. */
  private readonly splatTexture: THREE.DataTexture;
  /** GPU copy of `splat.variant`: the share of each material drawn with the site's variant. */
  private readonly variantTexture: THREE.DataTexture;
  /** What people do to the ground (natural light only). */
  readonly trodden: TroddenGround | null;
  private paths = 0;
  /** Untouched weights, used as the base for wear/path painting. */
  private readonly splatBase: Uint8Array;

  /** The ground grade: the site's own override, else its palette's. */
  private get grade(): TerrainPalette['grade'] {
    return this.siteTerrain?.grade ?? this.palette.grade;
  }

  /** The map's canopy tint (palette `foliage`), handed to the tree instancer. */
  get foliageTint(): [number, number, number] {
    return this.siteTerrain?.foliage ?? this.palette.foliage ?? [1, 1, 1];
  }

  constructor(
    size: number,
    resolution: number,
    seed: number,
    profile: HistoricalMapProfile,
    layout?: TerrainLayout,
    site?: AuthoredSiteDef,
  ) {
    this.size = size;
    this.resolution = resolution;
    this.profile = profile;
    const style = site?.terrain;
    this.siteTerrain = style;
    this.site = site;
    this.river = style ? site?.heightField?.river : undefined;
    const paletteId = style?.palette ?? (profile.region as TerrainPaletteId);
    this.palette = TERRAIN_PALETTES[paletteId] ?? TERRAIN_PALETTES.central_coast;
    this.bandColors = {
      valley: paletteColor(this.palette.bands.valley),
      slope: paletteColor(this.palette.bands.slope),
      loma: paletteColor(this.palette.bands.loma),
      summit: paletteColor(this.palette.bands.summit),
    };
    this.suppressSnow = site?.terrain.suppressSnow ?? false;
    this.valleyHaze = site?.terrain.valleyHaze ?? false;
    this.textures = getGroundTextures();
    this.data = new TerrainData(size, resolution, seed, profile, layout, site);
    this.heightMap = this.data.heightMap;
    this.moistureMap = this.data.moistureMap;
    this.terraceMap = this.data.terraceMap;
    this.canalMap = this.data.canalMap;
    this.canalPaths = this.data.canalPaths;
    this.canalWidth = this.data.canalWidth;
    this.waterLevel = this.data.waterLevel;
    this.splat = buildTerrainSplat(this.data, profile, {
      size: TERRAIN_SPLAT_SIZE,
      seed,
      dryGround: style?.dryGround,
    });
    this.splatBase = new Uint8Array(this.splat.data);
    const splatTexture = new THREE.DataTexture(this.splat.data, this.splat.size, this.splat.size, THREE.RGBAFormat);
    splatTexture.minFilter = THREE.LinearFilter;
    splatTexture.magFilter = THREE.LinearFilter;
    splatTexture.wrapS = THREE.ClampToEdgeWrapping;
    splatTexture.wrapT = THREE.ClampToEdgeWrapping;
    splatTexture.colorSpace = THREE.NoColorSpace;
    splatTexture.needsUpdate = true;
    this.splatTexture = splatTexture;
    const variantTexture = new THREE.DataTexture(
      this.splat.variant,
      this.splat.size,
      this.splat.size,
      THREE.RGBAFormat,
    );
    variantTexture.minFilter = THREE.LinearFilter;
    variantTexture.magFilter = THREE.LinearFilter;
    variantTexture.wrapS = THREE.ClampToEdgeWrapping;
    variantTexture.wrapT = THREE.ClampToEdgeWrapping;
    variantTexture.colorSpace = THREE.NoColorSpace;
    variantTexture.needsUpdate = true;
    this.variantTexture = variantTexture;
    this.trodden = naturalGround()
      ? new TroddenGround(size, (x, z) => this.data.getHeight(x, z) < this.waterLevel + 0.15)
      : null;
    this.mesh = this.buildMesh();
    this.group.add(this.mesh);
    this.buildBorder();
    this.buildSkirt();
    const rocks = style && site?.heightField ? decodeAuthoredRocks(site.heightField) : [];
    if (rocks.length > 0) {
      // The rocks read the terrain's own fog uniforms, so `setFow` reaches them too.
      const u = (this.mesh.material as THREE.ShaderMaterial).uniforms;
      this.rocks = new TerrainRocks(
        rocks,
        (x, z) => this.getHeight(x, z),
        { fowMap: u.fowMap!, fowEnabled: u.fowEnabled!, mapSize: u.mapSize! },
        style?.variants?.rock?.slot,
        style?.rockTint,
      );
      this.group.add(this.rocks.group);
    }
  }

  /**
   * The ground past the border: the relief and the paint just inside go on, mirrored, under the terrain's own shader, so
   * whoever looks at the map's edge sees the same land and not a flat plane beside it.
   */
  private buildBorder(): void {
    const { geometry, material } = this.mesh;
    const grid = buildBorderGrid(this.size, this.resolution, (i) => this.heightMap[i]! < this.waterLevel);
    const count = grid.source.length;
    const from = (name: string) => geometry.getAttribute(name) as THREE.BufferAttribute;
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const relief = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const src = grid.source[i]!;
      const x = grid.ground[i * 2]!;
      const z = grid.ground[i * 2 + 1]!;
      position.set([x, from('position').getY(src), z], i * 3);
      normal.set(
        [
          from('normal').getX(src) * grid.flip[i * 2]!,
          from('normal').getY(src),
          from('normal').getZ(src) * grid.flip[i * 2 + 1]!,
        ],
        i * 3,
      );
      color.set([from('color').getX(src), from('color').getY(src), from('color').getZ(src)], i * 3);
      uv.set([x * 0.1, z * 0.1], i * 2);
      relief.set([from('relief').getX(src), from('relief').getY(src)], i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('relief', new THREE.BufferAttribute(relief, 2));
    geo.setIndex(new THREE.BufferAttribute(grid.index, 1));
    this.border = new THREE.Mesh(geo, material);
    this.border.receiveShadow = true;
    this.border.renderOrder = TERRAIN_RENDER_ORDER;
    this.group.add(this.border);
  }

  /**
   * Low-detail terrain apron round the map, from where the bordering ground has melted into the haze out to the horizon.
   * The camera may look slightly past the edge (0 A.D.-style focus clamp); this keeps the sky from showing there without
   * adding any gameplay surface.
   */
  private buildSkirt(): void {
    const width = this.size * 4;
    const uniforms = (this.mesh.material as THREE.ShaderMaterial).uniforms;
    const fog = uniforms.fogColor!.value as THREE.Color;
    const haze = fog.clone().multiplyScalar(0.66).lerp(new THREE.Color(0x5a5248), 0.45);
    (uniforms.borderHaze!.value as THREE.Color).copy(haze);
    const coastal = !this.profile.water.inland;
    const along = Array.from({ length: SKIRT_SEGMENTS + 1 }, (_, i) => (i / SKIRT_SEGMENTS) * this.size);
    // It starts a little inside the bordering ground's last ring and below it: the overlap hides the seam.
    const rings = [0, ...SKIRT_RINGS].map((t) => BORDER_REACH - 2 + t * width);
    const axis = [...rings.map((m) => -m).reverse(), ...along, ...rings.map((m) => this.size + m)];
    const inMap = (v: number): number => Math.min(this.size, Math.max(0, v));
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    for (const z of axis) {
      for (const x of axis) {
        const past = Math.max(-x, x - this.size, -z, z - this.size);
        const t = Math.max(0, (past - BORDER_REACH + 2) / width);
        const sea = skirtSea(inMap(x), coastal);
        const wave = skirtWave(inMap(x), inMap(z));
        const edge = this.data.getHeight(inMap(x), inMap(z));
        const reach = BORDER_REACH - 2;
        const inward = (v: number): number =>
          v < 0 ? Math.min(-v, reach) : v > this.size ? this.size - Math.min(v - this.size, reach) : v;
        const base = edge < this.waterLevel ? edge : this.data.getHeight(inward(x), inward(z));
        positions.push(x, base - 0.5 + skirtLift(t, wave, sea), z);
        const shade = 1 - 0.06 * (0.5 - wave * 0.5) * Math.min(1, t * 20);
        colors.push(haze.r * shade, haze.g * shade, haze.b * shade);
      }
    }
    const n = axis.length;
    const first = rings.length - 1;
    const last = n - rings.length;
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        // The map and its bordering ground fill the middle.
        if (i >= first && i < last && j >= first && j < last) continue;
        const a = j * n + i;
        indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    // Unlit apron: a dark atmospheric frame rather than a cream plane. The rings still raise a low
    // silhouette and the vertex colours add a little haze variation towards the horizon.
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    // Past the border the fog goes on as it is on the border: a pale apron beside black ground gave the map's end away.
    // Beside explored ground it goes dark within a few metres, so the border reads as the edge of the known world.
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if (fowEnabled > 0.5) {
          vec2 past = max(-vFowWorld.xz, vFowWorld.xz - fowMapSize);
          gl_FragColor.rgb *= 1.0 - smoothstep(0.0, 14.0, max(past.x, past.y));
        }`,
      );
    };
    applyFow(mat, { fowMap: uniforms.fowMap!, fowEnabled: uniforms.fowEnabled!, mapSize: uniforms.mapSize! });
    this.skirt = new THREE.Mesh(geo, mat);
    this.skirt.receiveShadow = false;
    this.skirt.castShadow = false;
    this.group.add(this.skirt);
  }

  private idx(x: number, z: number): number {
    return z * (this.resolution + 1) + x;
  }

  /** Interpolate terrain height in world coordinates. */
  getHeight(wx: number, wz: number): number {
    return this.data.getHeight(wx, wz);
  }

  /** Is the point navigable water? */
  isWater(wx: number, wz: number): boolean {
    return this.data.isWater(wx, wz);
  }

  isBeach(wx: number, wz: number): boolean {
    return this.data.isBeach(wx, wz);
  }

  isRiver(wx: number, wz: number): boolean {
    return this.data.isRiver(wx, wz);
  }

  isSea(wx: number, wz: number): boolean {
    return this.data.isSea(wx, wz);
  }

  isBuildable(wx: number, wz: number): boolean {
    return this.data.isBuildable(wx, wz);
  }

  /** Interpolated moisture (0 dry .. 1 humid) at world coordinates. */
  getMoisture(wx: number, wz: number): number {
    return this.data.getMoisture(wx, wz);
  }

  /** Interpolated agricultural terracing strength (0 none .. ~0.55 shelf). */
  getTerrace(wx: number, wz: number): number {
    return this.data.getTerrace(wx, wz);
  }

  /** Interpolated irrigation canal strength (0 none .. 1 centre). */
  getCanal(wx: number, wz: number): number {
    return this.data.getCanal(wx, wz);
  }

  /** Carved irrigation canal centre-lines in world units, for the canal ribbon. */
  getCanalPaths(): { x: number; z: number }[][] {
    return this.data.getCanalPaths();
  }

  /** Approximate slope magnitude (0 flat .. 1 steep) from the heightfield. */
  getSlope(wx: number, wz: number): number {
    return this.data.getSlope(wx, wz);
  }

  /** Current splat weights at a world point (grass, dirt, sand, rock; 0..1). */
  getSplatWeights(wx: number, wz: number): GroundCoverWeights {
    const size = this.splat.size;
    const tx = Math.max(0, Math.min(size - 1, Math.floor((wx / this.size) * size)));
    const tz = Math.max(0, Math.min(size - 1, Math.floor((wz / this.size) * size)));
    const i = (tz * size + tx) * 4;
    const d = this.splat.data;
    return { grass: d[i] / 255, dirt: d[i + 1] / 255, sand: d[i + 2] / 255, rock: d[i + 3] / 255 };
  }

  /**
   * 1 within a few metres of still inland water (a marsh pool east of the authored coastline, not the sea
   * and not the river), fading to 0 at MARSH_RIM metres; per mesh vertex. Null-free: all zeros without a coast.
   */
  private marshRimMap(n: number): Float32Array {
    const rim = new Float32Array(n * n);
    const coast = this.site?.heightField?.coast;
    if (!coast) return rim;
    const step = this.size / this.resolution;
    const pools: [number, number][] = [];
    for (let z = 0; z < n; z++) {
      for (let x = 0; x < n; x++) {
        const wx = x * step;
        const wz = z * step;
        const cx = coast.x[Math.min(coast.x.length - 1, Math.max(0, Math.round(wz / coast.step)))] ?? 0;
        if (wx > cx + 3 && this.data.isWater(wx, wz) && !this.data.isRiver(wx, wz)) pools.push([x, z]);
      }
    }
    const r = Math.ceil(MARSH_RIM / step);
    for (const [px, pz] of pools) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = px + dx;
          const z = pz + dz;
          if (x < 0 || z < 0 || x >= n || z >= n) continue;
          const w = 1 - smoothstep(MARSH_RIM * 0.5, MARSH_RIM, Math.hypot(dx, dz) * step);
          const i = z * n + x;
          if (w > rim[i]) rim[i] = w;
        }
      }
    }
    return rim;
  }

  private buildMesh(): THREE.Mesh {
    const n = this.resolution + 1;
    const positions = new Float32Array(n * n * 3);
    const colors = new Float32Array(n * n * 3);
    const uvs = new Float32Array(n * n * 2);
    const waterLevel = this.waterLevel;
    const marsh = this.siteTerrain?.beach ? this.marshRimMap(n) : null;
    for (let z = 0; z < n; z++) {
      for (let x = 0; x < n; x++) {
        const i = z * n + x;
        const h = this.heightMap[i];
        const wx = (x / this.resolution) * this.size;
        const wz = (z / this.resolution) * this.size;
        positions[i * 3] = wx;
        positions[i * 3 + 1] = h;
        positions[i * 3 + 2] = wz;
        uvs[i * 2] = wx * 0.1;
        uvs[i * 2 + 1] = wz * 0.1;

        // Slope
        const hx = this.heightMap[this.idx(Math.min(x + 1, this.resolution), z)];
        const hz = this.heightMap[this.idx(x, Math.min(z + 1, this.resolution))];
        const slope = Math.abs(h - hx) + Math.abs(h - hz);

        const col = this.biomeColor(h, slope, waterLevel);
        const beach = this.siteTerrain?.beach;
        if (beach) {
          const sand = this.data.getAuthoredGround(wx, wz)?.[2] ?? 0;
          const low = 1 - smoothstep(waterLevel + beach.height * 0.6, waterLevel + beach.height, h);
          // Not around the marsh pools behind the beach: their rim is wet valley ground, not the pale strand
          // (it read as a frozen edge round each pool).
          const seaward = 1 - (marsh?.[i] ?? 0);
          if (sand > 0 && low > 0 && seaward > 0) col.lerp(_cBeach.set(beach.color), sand * low * seaward);
        }
        const terrace = this.terraceMap[i];
        if (terrace > 0) {
          _cTerraced.setHSL(0.11, 0.42, 0.46);
          col.lerp(_cTerraced, terrace * 0.5);
        }
        const canal = this.canalMap[i];
        if (canal > 0) {
          _cCanalBed.setHSL(0.09, 0.35, 0.28);
          col.lerp(_cCanalBed, canal * 0.55);
        }
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
    }

    // Start fully detailed (normals are computed on the full grid and kept); update() then swaps in
    // the distance LOD index.
    if (this.resolution % TERRAIN_LOD_BLOCK !== 0) {
      this.lodBlock = 1;
      this.lodEnabled = false;
    }
    this.lodFine = new Uint8Array((this.resolution / this.lodBlock) ** 2).fill(1);
    const lodIndex = new Uint32Array(terrainIndexCapacity(this.resolution));
    const count = buildTerrainLodIndex(this.resolution, this.lodFine, lodIndex, this.lodBlock);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    // Cavity and wet banks (terrainRelief.ts); zero where the site does not ask for relief shading.
    geo.setAttribute(
      'relief',
      new THREE.BufferAttribute(
        this.siteTerrain?.shading
          ? buildReliefAttribute(this.heightMap, this.resolution, this.size, this.waterLevel, this.river)
          : new Float32Array(n * n * 2),
        2,
      ),
    );
    const indexAttr = new THREE.BufferAttribute(lodIndex, 1);
    indexAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setIndex(indexAttr);
    geo.setDrawRange(0, count);
    geo.computeVertexNormals();

    const tex = this.textures;
    const style = this.siteTerrain;
    const pbrSlot = (key: GroundPbrSlot): string => style?.pbr[key] ?? this.profile.groundPbr?.[key] ?? key;
    const baseTint = (key: GroundPbrSlot) => paletteColor(this.palette.materials[key]);
    // Layers 0-4: grass, dirt, sand, rock, snow. Layers 5-8: the site's variant of the first four, or the
    // base material again (its share is then zero anyway, but the layer must hold a texture).
    const slots: string[] = TERRAIN_BASE_SLOTS.map((key) => pbrSlot(key));
    const fallbacks: HTMLCanvasElement[] = TERRAIN_BASE_SLOTS.map((key) => tex[key].image as HTMLCanvasElement);
    const tints: THREE.Color[] = TERRAIN_BASE_SLOTS.map((key) => baseTint(key));
    for (const key of TERRAIN_VARIANT_SLOTS) {
      const variant = style?.variants?.[key];
      slots.push(variant?.slot ?? pbrSlot(key));
      fallbacks.push(tex[key].image as HTMLCanvasElement);
      tints.push(variant?.tint ? new THREE.Color(...variant.tint) : baseTint(key));
    }
    this.layers = new TerrainLayerBank(slots, fallbacks);
    const earths = naturalGround();
    // `lights: true` makes three wire the scene's light and shadow state into this material, so its
    // uniform object must contain the lights placeholders. The custom textures keep their references
    // (only the empty lights block is cloned).
    const uniforms = {
      ...THREE.UniformsUtils.merge([THREE.UniformsLib.lights]),
      groundAlbedo: { value: this.layers.albedo },
      groundSurface: { value: this.layers.surface },
      layersReady: this.layers.ready,
      layerTint: { value: tints },
      splatMap: { value: this.splatTexture },
      variantMap: { value: this.variantTexture },
      troddenMap: { value: this.trodden?.texture ?? null },
      troddenColor: { value: new THREE.Color(earths?.trodden) },
      tilledColor: { value: new THREE.Color(earths?.tilled) },
      stonyColor: { value: new THREE.Color(earths?.stony ?? earths?.trodden) },
      paleColor: { value: new THREE.Color(earths?.pale ?? earths?.trodden) },
      flatNormals: { value: style?.flatNormals ? 1 : 0 },
      cavityStrength: { value: style?.shading?.cavity ?? 0 },
      rockSlope: { value: style?.shading?.rockSlope ?? 0 },
      wetBank: { value: style?.shading?.wetBank ?? 0 },
      meadow: { value: style?.shading?.meadow ?? 0 },
      broadTone: { value: style?.shading?.broadTone ?? 0 },
      terrainDetail: { value: 1 },
      macroBlend: { value: this.palette.macro?.blend ?? 0.65 },
      macroAo: { value: this.palette.macro?.ao ?? 0.7 },
      groundContrast: { value: this.palette.macro?.contrast ?? 1.12 },
      waterLevel: { value: waterLevel },
      shoreHeight: { value: this.siteTerrain?.beach?.wetHeight ?? 1.4 },
      time: { value: 0 },
      sunDir: { value: new THREE.Vector3(0.5, 0.8, 0.4).normalize() },
      sunColor: { value: new THREE.Color(1, 0.96, 0.88) },
      ambientColor: { value: new THREE.Color(0.08, 0.09, 0.1) },
      skyColor: { value: new THREE.Color(0xcdd6e6) },
      groundColor: { value: new THREE.Color(0x55664a) },
      hemiIntensity: { value: 0.4 },
      /** Natural light: the ground takes the buildings' light, times this gain; 0 keeps its own formula. */
      groundGain: { value: isNaturalLook() ? GROUND_GAIN : 0 },
      sunStrength: { value: 1 },
      fogColor: { value: new THREE.Color(0.78, 0.85, 0.92) },
      fogDensity: { value: 0.0 },
      cloudShadow: { value: 1.0 },
      cameraPos: { value: new THREE.Vector3() },
      mapSize: { value: this.size },
      borderHaze: { value: new THREE.Color() },
      fowMap: { value: null as THREE.Texture | null },
      fowEnabled: { value: 0 },
      terrainNoise: { value: getTerrainNoiseTexture() },
      snowLine: { value: this.profile.elevation.snowLine },
      textureMix: { value: this.palette.textureMix },
      groundSaturation: { value: this.grade?.saturation ?? 1 },
      groundBalance: { value: new THREE.Vector3(...(this.grade?.balance ?? [1, 1, 1])) },
      groundTint: { value: paletteColor(this.profile.groundTint ?? '#ffffff') },
      fogCapBoost: { value: this.palette.fogCapBoost ?? 0 },
      suppressSnow: { value: this.suppressSnow ? 1 : 0 },
      snowCover: { value: 0 },
      valleyHaze: { value: this.valleyHaze ? 1 : 0 },
      seasonDry: { value: 0 },
      seasonWet: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      defines: this.trodden ? { NATURAL_GROUND: '' } : {},
      lights: true,
      vertexShader: /* glsl */ `
        #include <common>
        #include <shadowmap_pars_vertex>
        attribute vec3 color;
        attribute vec2 relief;
        varying vec3 vColor;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying float vHeight;
        varying vec3 vNormal;
        varying vec2 vRelief;
        void main() {
          vColor = color;
          vRelief = relief;
          vUv = uv;
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vHeight = worldPosition.y;
          vec3 transformedNormal = normalMatrix * normal;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          #include <shadowmap_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <shadowmap_pars_fragment>
        uniform sampler2DArray groundAlbedo;
        uniform sampler2DArray groundSurface;
        uniform float layersReady;
        uniform vec3 layerTint[9];
        uniform sampler2D splatMap;
        uniform sampler2D variantMap;
        #ifdef NATURAL_GROUND
        const float LAYER_DENSITY[9] = float[](${slots.map((slot) => layerDensity(slot).toFixed(4)).join(', ')});
        uniform sampler2D troddenMap;
        uniform vec3 troddenColor;
        uniform vec3 tilledColor;
        uniform vec3 stonyColor;
        uniform vec3 paleColor;
        #endif
        uniform float flatNormals;
        uniform float cavityStrength;
        uniform float rockSlope;
        uniform float wetBank;
        uniform float meadow;
        uniform float broadTone;
        varying vec2 vRelief;
        uniform float terrainDetail;
        uniform float macroBlend;
        uniform float macroAo;
        uniform float groundContrast;
        uniform float waterLevel;
        uniform float shoreHeight;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform vec3 ambientColor;
        uniform vec3 skyColor;
        uniform vec3 groundColor;
        uniform float hemiIntensity;
        uniform float groundGain;
        uniform float sunStrength;
        uniform vec3 fogColor;
        uniform float fogDensity;
        uniform float cloudShadow;
        uniform vec3 cameraPos;
        uniform float mapSize;
        uniform vec3 borderHaze;
        uniform sampler2D fowMap;
        uniform float fowEnabled;
        uniform float snowLine;
        uniform float textureMix;
        uniform float groundSaturation;
        uniform vec3 groundBalance;
        uniform vec3 groundTint;
        uniform float fogCapBoost;
        uniform float suppressSnow;
        uniform float snowCover;
        uniform float valleyHaze;
        uniform float seasonDry;
        uniform float seasonWet;
        varying vec3 vColor;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying float vHeight;
        varying vec3 vNormal;

${TERRAIN_NOISE_GLSL}
${FOW_DIM_GLSL}
        // Per-layer tiling: non-integer scales and offsets so no two materials share a tile grid.
        const float LAYER_SCALE[9] = float[9](1.0, 1.13, 0.91, 1.07, 1.21, 0.97, 1.09, 0.95, 1.03);
        const float LAYER_OFFSET[9] = float[9](0.0, 3.0, 7.0, 13.0, 19.0, 23.0, 29.0, 37.0, 43.0);
        const float LAYER_FAR_SCALE[9] = float[9](1.0, 0.87, 1.19, 0.93, 1.11, 1.05, 0.9, 1.15, 0.96);
        const float LAYER_FAR_OFFSET[9] = float[9](0.0, 11.0, 23.0, 31.0, 41.0, 47.0, 53.0, 59.0, 61.0);

        // Natural light gives each material its own size. The far scale turns the photo as well as widening it, so
        // the two grids never line up; its stones stay under twice their size.
        #ifdef NATURAL_GROUND
        vec2 nearUv(int i, vec2 p) { return p * LAYER_DENSITY[i] + LAYER_OFFSET[i]; }
        const mat2 FAR_TURN = 0.57 * mat2(0.788, 0.616, -0.616, 0.788);
        vec2 farUv(int i, vec2 p) { return FAR_TURN * p * LAYER_DENSITY[i] + LAYER_FAR_OFFSET[i]; }
        // Below this share a material cannot be told in the blend, and its finer tile costs more to read.
        const float FAINT_LAYER = 0.02;
        #else
        const float FAINT_LAYER = 0.003;
        vec2 nearUv(int i, vec2 p) { return p * 0.075 * LAYER_SCALE[i] + LAYER_OFFSET[i]; }
        vec2 farUv(int i, vec2 p) { return (p * 0.029 + 17.0) * LAYER_FAR_SCALE[i] + LAYER_FAR_OFFSET[i]; }
        #endif

        vec3 sampleNormalMap(float layer, vec2 uv) {
          vec2 s = texture(groundSurface, vec3(uv, layer)).rg * 2.0 - 1.0;
          return vec3(s, sqrt(max(0.0, 1.0 - dot(s, s))));
        }

        vec3 triplanarAlbedo(float layer, vec3 p, vec3 n, float scale) {
          vec3 w = pow(abs(n), vec3(4.0));
          w /= max(1e-4, w.x + w.y + w.z);
          vec3 x = texture(groundAlbedo, vec3(p.zy * scale, layer)).rgb;
          vec3 y = texture(groundAlbedo, vec3(p.xz * scale, layer)).rgb;
          vec3 z = texture(groundAlbedo, vec3(p.xy * scale, layer)).rgb;
          return x * w.x + y * w.y + z * w.z;
        }

        vec3 triplanarNormal(float layer, vec3 p, vec3 n, float scale) {
          vec3 w = pow(abs(n), vec3(4.0));
          w /= max(1e-4, w.x + w.y + w.z);
          vec3 nx = sampleNormalMap(layer, p.zy * scale);
          vec3 ny = sampleNormalMap(layer, p.xz * scale);
          vec3 nz = sampleNormalMap(layer, p.xy * scale);
          nx = vec3(nx.xy + n.zy, abs(nx.z) * n.x);
          ny = vec3(ny.xy + n.xz, abs(ny.z) * n.y);
          nz = vec3(nz.xy + n.xy, abs(nz.z) * n.z);
          return normalize(nx.zyx * w.x + ny.xzy * w.y + nz.xyz * w.z);
        }

        void main() {
          // Fog of war glued to the relief: unexplored black, explored dimmed, visible clear. It comes first
          // because unexplored ground is black whatever lies there, and early in a battle it fills half the screen.
          float fogDim = fowEnabled > 0.5 ? fowDim(texture(fowMap, vWorldPos.xz / mapSize).r) : 1.0;
          // Past the border the known world ends: beside explored ground it goes dark within a few metres.
          vec2 beyond = max(-vWorldPos.xz, vWorldPos.xz - mapSize);
          float past = max(0.0, max(beyond.x, beyond.y));
          if (fowEnabled > 0.5) fogDim *= 1.0 - smoothstep(0.0, 14.0, past);
          if (fogDim <= 0.0) {
            gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
            return;
          }

          // local fractal detail (two octaves to break repetition)
          float detail = fbm(vUv * 6.0 + vWorldPos.xz * 0.02);
          float detail2 = fbm(vUv * 15.0 - vWorldPos.xz * 0.04);
          vec3 col = vColor;

          // real slope (normal pointing up)
          float slope = 1.0 - clamp(vNormal.y, 0.0, 1.0);

          // CPU splatmap: grass, dirt, sand and rock, each split into its base material and the site's
          // variant (variantMap). Snow stays procedural so it follows the heightfield.
          // Past the border the paint goes on mirrored, like the relief.
          vec2 splatUv = clamp(1.0 - abs(1.0 - abs(vWorldPos.xz / mapSize)), vec2(0.001), vec2(0.999));
          vec4 splat = texture2D(splatMap, splatUv);
          vec4 variant = texture2D(variantMap, splatUv);
          float snowAmt = (1.0 - suppressSnow) * smoothstep(snowLine - 4.0, snowLine + 0.5, vHeight);
          // Fresh snow lies thin on the flats and leaves bare earth between, steep ground and water apart.
          float drift = smoothstep(0.2, 0.75, detail * 0.6 + detail2 * 0.55 + snowCover * 0.35);
          snowAmt = max(snowAmt, snowCover * drift * (1.0 - smoothstep(0.12, 0.4, slope)) * step(waterLevel + 0.2, vHeight));
          float shore = (1.0 - smoothstep(0.0, shoreHeight, abs(vHeight - waterLevel))) * (1.0 - smoothstep(0.35, 0.7, slope));
          float w[9];
          w[0] = splat.r * (1.0 - variant.r);
          w[1] = splat.g * (1.0 - variant.g);
          w[2] = splat.b * (1.0 - variant.b);
          w[3] = splat.a * (1.0 - variant.a);
          w[4] = snowAmt;
          w[5] = splat.r * variant.r;
          w[6] = splat.g * variant.g;
          w[7] = splat.b * variant.b;
          w[8] = splat.a * variant.a;
          // Relief shading: rock shows from gentler slopes than the painted weights give it (about 20
          // degrees up), taking from the earth and sand first, so the hills read as stone under a high sun.
          float reveal = rockSlope * smoothstep(0.05, 0.2, slope) * (1.0 - shore);
          if (reveal > 0.0) {
            float moved = 0.0;
            for (int i = 0; i < 8; i++) {
              if (i == 3 || i == 4) continue;
              float take = w[i] * reveal * ((i == 0 || i == 5) ? 0.5 : 0.85);
              w[i] -= take;
              moved += take;
            }
            w[3] += moved * (1.0 - variant.a);
            w[8] += moved * variant.a;
          }

          // Two non-integer scales plus a low-frequency macro mask hide the
          // tile grid without stochastic sampling.
          vec2 worldXZ = vWorldPos.xz;
          float macro = 1.0;
          if (terrainDetail > 0.5) macro = smoothstep(0.15, 0.85, fbm(worldXZ * 0.012 + 7.0));

          // Height blend: a weightless material cannot appear, while taller materials keep a crisper edge.
          // Packed surface: R/G normal.xy, B roughness, A height.
          const float HEIGHT_STRENGTH = 0.9;
          vec4 surf[9];
          float heightSum = 0.0;
          for (int i = 0; i < 9; i++) {
            surf[i] = vec4(0.5, 0.5, 0.8, 0.5);
            // Low quality drops the faint layers of a transition (often four or five blend there): each costs a
            // surface and an albedo fetch over a fill-bound screen.
            if (w[i] < (terrainDetail > 0.5 ? FAINT_LAYER : 0.06)) {
              w[i] = 0.0;
              continue;
            }
            surf[i] = texture(groundSurface, vec3(nearUv(i, worldXZ), float(i)));
            w[i] *= 1.0 + surf[i].a * HEIGHT_STRENGTH;
            heightSum += w[i];
          }
          heightSum = max(1e-4, heightSum);

          vec3 geometricNormal = normalize(vNormal);
          // \`rockSlope\` widens the triplanar band to most hillsides (rock shows from about 20 degrees). Low
          // quality keeps it to the cliffs, where the planar projection visibly stretches, and no further.
          float triplanarReach = rockSlope * terrainDetail;
          float rockTriplanarWeight = smoothstep(mix(0.40, 0.12, triplanarReach), mix(0.52, 0.3, triplanarReach), slope);
          vec3 groundNear = vec3(0.0);
          vec3 groundFar = vec3(0.0);
          float aoNear = 0.0;
          float aoFar = 0.0;
          vec2 normalBump = vec2(0.0);
          float rough = 0.0;
          for (int i = 0; i < 9; i++) {
            if (w[i] <= 0.0) continue;
            float wi = w[i] / heightSum;
            w[i] = wi;
            float layer = float(i);
            bool rockLayer = i == 3 || i == 8;
            vec4 nearTex = texture(groundAlbedo, vec3(nearUv(i, worldXZ), layer));
            if (rockLayer && rockTriplanarWeight > 0.0) {
              nearTex.rgb = mix(nearTex.rgb, triplanarAlbedo(layer, vWorldPos, geometricNormal, 0.075), rockTriplanarWeight);
            }
            groundNear += nearTex.rgb * layerTint[i] * wi;
            aoNear += nearTex.a * wi;
            if (terrainDetail > 0.5) {
              vec4 farTex = texture(groundAlbedo, vec3(farUv(i, worldXZ), layer));
              if (rockLayer && rockTriplanarWeight > 0.0) {
                farTex.rgb = mix(farTex.rgb, triplanarAlbedo(layer, vWorldPos, geometricNormal, 0.029), rockTriplanarWeight);
              }
              groundFar += farTex.rgb * layerTint[i] * wi;
              aoFar += farTex.a * wi;
            }
            normalBump += (surf[i].rg * 2.0 - 1.0) * wi;
            rough += surf[i].b * wi;
          }
          if (terrainDetail <= 0.5) {
            groundFar = groundNear;
            aoFar = aoNear;
          }
          // Keep the macro mask for tiling breakup, but soften its large light/dark blotches: at
          // 1920x1080 the high-contrast near/far AO blend read as turf patches on the hamlet slope.
          vec3 ground = mix(groundNear, groundFar, macro * macroBlend * terrainDetail);
          ground *= mix(1.0, mix(aoNear, aoFar, macro * macroBlend * terrainDetail), macroAo);
          ground = (ground - 0.5) * groundContrast + 0.5;
          // Until the layer arrays are filled (a frame or two at load) the biome colours stand in.
          col = mix(col, ground, textureMix * layersReady);
          col *= groundTint;
          // Per-palette grade of the final albedo, after the mission tint: the shared photo textures carry a
          // warm cast that the tints compound, so a palette pulls saturation and white balance back towards
          // its own landscape (the palette grade in terrainPalettes.ts).
          col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, groundSaturation) * groundBalance;
          // Meadow: the grass is not one green. Large patches turn straw-dry or lusher, and small worn spots
          // show the earth; the low river banks stay green.
          float grassShare = w[0] + w[5];
          if (meadow > 0.0 && grassShare > 0.01) {
            float meadowPatch = fbm(worldXZ * 0.035 + 31.0);
            float meadowFine = fbm(worldXZ * 0.16 + 5.0);
            float dryness = smoothstep(0.42, 0.72, meadowPatch + (meadowFine - 0.5) * 0.35) * (1.0 - vRelief.y);
            float lush = 1.0 - smoothstep(0.22, 0.48, meadowPatch - vRelief.y * 0.3);
            float bare = smoothstep(0.64, 0.8, meadowFine) * smoothstep(0.4, 0.68, meadowPatch);
            float lum = dot(col, vec3(0.299, 0.587, 0.114));
            vec3 meadowCol = mix(col, vec3(lum) * vec3(1.3, 1.13, 0.74), dryness * 0.75);
            meadowCol = mix(meadowCol, col * vec3(0.8, 1.02, 0.76), lush * 0.6);
            meadowCol = mix(meadowCol, vec3(lum) * vec3(0.98, 0.83, 0.64), bare * 0.7);
            col = mix(col, meadowCol, grassShare * meadow);
          }
          // Broad tone: a slow swell of light and dark, warm and cool, over the whole ground (one coarse fetch at
          // ~40 m, a third of the game camera's view), so a valley floor of one material does not read as one flat colour from the game camera.
          if (broadTone > 0.0) {
            float broad = texture2D(terrainNoise, worldXZ * 0.0004 + vec2(0.21, 0.73)).r;
            float swell = smoothstep(0.2, 0.8, broad) * 2.0 - 1.0;
            vec3 toned = col * (1.0 + swell * 0.22);
            toned *= mix(vec3(0.95, 0.99, 1.05), vec3(1.05, 1.0, 0.92), smoothstep(-0.6, 0.6, swell));
            col = mix(col, toned, broadTone * (1.0 - shore));
          }
          #ifdef NATURAL_GROUND
          // Trodden and tilled earth keep the grain of the ground below, in the valley's own earth colour: the
          // mission's tint is for its turf and would turn bare soil green.
          vec4 worked = texture2D(troddenMap, splatUv);
          // Open ground: stones and pale drifts lie in patches a few metres wide, never as one even coat.
          if (worked.b + worked.a > 0.01) {
            float shade = dot(ground, vec3(0.333));
            float broken = fbm(worldXZ * 0.11 + 13.0);
            float stony = worked.b * smoothstep(0.3, 0.62, broken + (detail2 - 0.5) * 0.3);
            float pale = worked.a * smoothstep(0.25, 0.85, 1.0 - broken + (detail2 - 0.5) * 0.5);
            col = mix(col, paleColor * clamp(0.5 + 1.9 * shade, 0.6, 1.3), pale * 0.6);
            // Two turned scales: one alone repeats in rows on a wide stretch.
            vec2 turned = mat2(0.8, 0.6, -0.6, 0.8) * worldXZ;
            vec3 chips = mix(
              texture(groundAlbedo, vec3(worldXZ * 0.21, 6.0)).rgb,
              texture(groundAlbedo, vec3(turned * 0.127, 6.0)).rgb,
              smoothstep(0.35, 0.65, detail));
            col = mix(col, stonyColor * clamp(0.1 + 3.2 * dot(chips, vec3(0.333)), 0.4, 1.6), stony * 0.9);
          }
          if (worked.r + worked.g > 0.01) {
            float grain = clamp(0.72 + 1.5 * dot(ground, vec3(0.333)), 0.72, 1.25);
            float patchy = (detail - 0.5) * 0.35;
            float tilled = smoothstep(0.05, 0.9, worked.g + patchy * step(0.02, worked.g));
            float trod = smoothstep(0.02, 0.95, worked.r + patchy * step(0.02, worked.r));
            col = mix(col, tilledColor * grain, tilled * 0.9);
            col = mix(col, troddenColor * grain, trod * 0.8);
            // Feet press the relief flat.
            normalBump *= 1.0 - 0.6 * trod;
          }
          #endif
          col = mix(col, col * vec3(0.55, 0.52, 0.45), shore * 0.6);
          // Relief shading: gullies, channels and slope feet darken, crests and spurs lift a little.
          float cavity = vRelief.x;
          col *= 1.0 - cavityStrength * 0.38 * smoothstep(0.05, 0.7, -cavity);
          col *= 1.0 + cavityStrength * 0.12 * smoothstep(0.05, 0.6, cavity);
          // Wet river banks, with a ragged edge up the bank.
          float wet = wetBank * smoothstep(0.1, 0.55, vRelief.y + (detail - 0.5) * 0.4);
          col = mix(col, col * vec3(0.56, 0.54, 0.5), wet * 0.75);
          col = mix(col, col * (0.9 + 0.2 * detail2), 0.25);

          // slope-based AO
          float slopeAO = 0.82 + 0.18 * (1.0 - smoothstep(0.0, 0.55, slope));
          col *= slopeAO;
          // micro-variation
          col *= 0.92 + 0.16 * detail;

          // micro-relief: analytic normal + packed surface normal
          vec3 N = normalize(vNormal);
          vec2 nu = vWorldPos.xz * 0.45;
          float nC = fbm(nu);
          float nX = fbm(nu + vec2(0.06, 0.0));
          float nZ = fbm(nu + vec2(0.0, 0.06));
          float bumpAmt = (1.0 - smoothstep(0.0, 0.5, slope)) * 0.6;
          vec2 bump = vec2((nC - nX) * bumpAmt, (nC - nZ) * bumpAmt);

          normalBump *= (1.0 - flatNormals) * layersReady;
          bump += normalBump * 0.8;
          rough = mix(0.9, rough, layersReady);
          rough = mix(rough, 0.22, shore * 0.75);
          rough = mix(rough, 0.3, wet * 0.8);

          // Steep rock takes a triplanar normal from whichever rock layer (base or variant) dominates.
          vec3 rockTriplanarNormal = vec3(0.0);
          float rockTriplanarBlend = 0.0;
          float rockWeight = w[3] + w[8];
          if (terrainDetail > 0.5 && flatNormals < 0.5 && layersReady > 0.5 && rockTriplanarWeight > 0.001 && rockWeight > 0.001) {
            rockTriplanarNormal = triplanarNormal(w[8] > w[3] ? 8.0 : 3.0, vWorldPos, geometricNormal, 0.075);
            rockTriplanarBlend = rockTriplanarWeight * rockWeight;
          }

          // directional sun lighting + ambient (terrain relief)
          N = normalize(N + vec3(bump.x, 0.0, bump.y));
          if (rockTriplanarBlend > 0.001) N = normalize(mix(N, rockTriplanarNormal, rockTriplanarBlend));
          float ndl = max(dot(N, sunDir), 0.0);
          vec3 hemi = mix(groundColor, skyColor, 0.5 + 0.5 * N.y) * hemiIntensity;
          // The shadow map is bound because the material declares lights: true; outside the fitted
          // frustum getShadow returns 1.0, so the far terrain keeps its lighting.
          float shadow = 1.0;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
            shadow = getShadow(
              directionalShadowMap[0],
              directionalLightShadows[0].shadowMapSize,
              directionalLightShadows[0].shadowIntensity,
              directionalLightShadows[0].shadowBias,
              directionalLightShadows[0].shadowRadius,
              vDirectionalShadowCoord[0]
            );
          #endif
          vec3 lit = col * (ambientColor + hemi + sunColor * ndl * cloudShadow * 1.15 * shadow);
          // Natural light: the same irradiance over pi the standard materials use, so a wall and the ground at
          // its foot fall into the same shade.
          if (groundGain > 0.0) {
            lit = col * groundGain * RECIPROCAL_PI * (hemi + sunColor * sunStrength * ndl * cloudShadow * shadow);
          }
          // weak specular highlight modulated by roughness
          vec3 V = normalize(cameraPos - vWorldPos);
          vec3 Hv = normalize(sunDir + V);
          float shin = mix(12.0, 90.0, 1.0 - clamp(rough, 0.0, 1.0));
          float spec = pow(max(dot(N, Hv), 0.0), shin) * (1.0 - clamp(rough, 0.0, 1.0)) * 0.22;
          lit += sunColor * spec * cloudShadow * shadow;
          if (groundGain <= 0.0) lit *= 0.7 + 0.35 * ndl * cloudShadow * shadow;

          // atmospheric fog (aerial perspective)
          float dist = distance(cameraPos, vWorldPos);
          float fogAmt = 1.0 - exp(-fogDensity * fogDensity * dist * dist * 2.2);

          float lomaMask = smoothstep(10.0, 20.0, vHeight);
          float fogCap = 0.30 + fogCapBoost * lomaMask;
          vec3 outCol = mix(lit, fogColor, clamp(fogAmt, 0.0, fogCap));
          // Season grade: the drought bleaches the ground warm and flat, the flood cools it.
          outCol = mix(outCol, outCol * vec3(1.07, 0.99, 0.84), seasonDry);
          outCol = mix(outCol, outCol * vec3(0.97, 1.03, 0.97), seasonWet);
          // Low morning haze pools over the Supe floodplain and separates it
          // from the dry terrace without washing out the fields.
          float valleyMask = (1.0 - smoothstep(waterLevel + 1.0, waterLevel + 6.0, vHeight)) * (1.0 - smoothstep(0.08, 0.42, slope));
          float valleyHazeAmt = valleyHaze * valleyMask;
          outCol = mix(outCol, fogColor, valleyHazeAmt * 0.09);

          // The land past the border melts into the apron's haze.
          outCol = mix(outCol, borderHaze, smoothstep(8.0, ${(BORDER_REACH - 4).toFixed(1)}, past));

          outCol *= fogDim;

          gl_FragColor = vec4(outCol, 1.0);
        }
      `,
    });

    // B11: the terrain now declares `lights: true` and samples the directional shadow map with the same
    // PCF settings as the rest of the scene. The custom sun/ambient terms are unchanged, so the terrain
    // keeps its authored response while casters (huts, trees, people) land on the ground.
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = TERRAIN_RENDER_ORDER;
    // The layer arrays fill on the GPU as their textures decode; the renderer is only at hand here.
    mesh.onBeforeRender = (renderer) => this.layers.flush(renderer);
    return mesh;
  }

  private biomeColor(h: number, slope: number, waterLevel: number): THREE.Color {
    const w = terrainBandWeights(h, slope, waterLevel, this.profile.elevation.snowLine, this.suppressSnow);
    const c = this.bandColors;
    _cBase.setRGB(
      c.valley.r * w.valley + c.slope.r * w.slope + c.loma.r * w.loma + c.summit.r * w.summit,
      c.valley.g * w.valley + c.slope.g * w.slope + c.loma.g * w.loma + c.summit.g * w.summit,
      c.valley.b * w.valley + c.slope.b * w.slope + c.loma.b * w.loma + c.summit.b * w.summit,
    );
    return _cBase;
  }

  /** Place a seed of trees/props after generating. */
  getTexture(): GroundTextures {
    return this.textures;
  }

  update(time: number): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.time.value = time;
    if (this.camera) {
      mat.uniforms.cameraPos.value.copy(this.camera.position);
    }
  }

  /**
   * Re-index the mesh so blocks far from the camera are drawn coarse (see terrainLod.ts); the frame
   * loop calls it after the camera moved. Only runs when the camera has moved a couple of units, and
   * only uploads the indices in use.
   */
  updateLod(cam: THREE.Vector3, force = false): void {
    if (this.lodBlock === 1) return;
    if (!force && this.lodCamera.distanceToSquared(cam) < 4) return;
    this.lodCamera.copy(cam);
    const blocks = this.resolution / TERRAIN_LOD_BLOCK;
    const cell = this.size / this.resolution;
    const d2 = TERRAIN_LOD_DISTANCE * TERRAIN_LOD_DISTANCE;
    const n = this.resolution + 1;
    let changed = false;
    for (let bz = 0; bz < blocks; bz++) {
      for (let bx = 0; bx < blocks; bx++) {
        const vx = bx * TERRAIN_LOD_BLOCK + TERRAIN_LOD_BLOCK / 2;
        const vz = bz * TERRAIN_LOD_BLOCK + TERRAIN_LOD_BLOCK / 2;
        const dx = vx * cell - cam.x;
        const dy = this.heightMap[vz * n + vx] - cam.y;
        const dz = vz * cell - cam.z;
        const fine = !this.lodEnabled || dx * dx + dy * dy + dz * dz < d2 ? 1 : 0;
        if (this.lodFine[bz * blocks + bx] !== fine) {
          this.lodFine[bz * blocks + bx] = fine;
          changed = true;
        }
      }
    }
    if (!changed && !force) return;
    const geo = this.mesh.geometry;
    const index = geo.getIndex() as THREE.BufferAttribute;
    const count = buildTerrainLodIndex(this.resolution, this.lodFine, index.array as Uint32Array);
    geo.setDrawRange(0, count);
    index.clearUpdateRanges();
    index.addUpdateRange(0, count);
    index.needsUpdate = true;
  }

  /** Draw the whole terrain at full detail (e.g. for captures that need exact geometry). */
  setLodEnabled(on: boolean): void {
    this.lodEnabled = on && this.lodBlock > 1;
    if (this.camera) this.updateLod(this.camera.position, true);
  }

  setCloudShadow(factor: number): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.cloudShadow.value = factor;
  }

  setFogColor(color: THREE.Color): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.fogColor.value.copy(color);
    // The apron bakes the haze colour into its vertices; rebuild it so the mission atmosphere is not
    // frozen to the default fog used at construction.
    if (this.skirt) {
      this.skirt.geometry.dispose();
      (this.skirt.material as THREE.Material).dispose();
      this.skirt.removeFromParent();
      this.skirt = null;
      this.buildSkirt();
    }
  }

  /** Aerial-perspective density (0 = off; region atmosphere). */
  setFogDensity(density: number): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.fogDensity.value = density;
  }

  setSunLight(sunDir: THREE.Vector3, color: THREE.Color, strength: number): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.sunDir.value.copy(sunDir);
    mat.uniforms.sunColor.value.copy(color);
    mat.uniforms.sunStrength.value = strength;
  }

  /** Share the scene hemisphere light with the terrain shader. */
  setHemisphere(sky: THREE.Color, ground: THREE.Color, intensity: number): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.skyColor.value.copy(sky);
    mat.uniforms.groundColor.value.copy(ground);
    mat.uniforms.hemiIntensity.value = intensity;
  }

  /** Connect the fog-of-war map to the terrain shader. */
  setFow(texture: THREE.Texture, enabled: boolean): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.fowMap.value = texture;
    mat.uniforms.fowEnabled.value = enabled ? 1 : 0;
  }

  camera: THREE.Camera | null = null;

  /** Paint a soft, noisy dirt footprint around a building. */
  paintWear(x: number, z: number, radius: number, strength = 0.9): void {
    const pad = radius * 1.35;
    this.paintSplatRegion(
      { minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad },
      (wx, wz) => Math.hypot(wx - x, wz - z),
      radius,
      strength,
    );
  }

  /** Restore the original splat under a removed building. */
  clearWear(x: number, z: number, radius: number, strength = 1): void {
    const pad = radius * 1.35;
    this.paintSplatRegion(
      { minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad },
      (wx, wz) => Math.hypot(wx - x, wz - z),
      radius,
      strength,
      'clear',
    );
  }

  /** Paint a lighter compacted-gravel trail, readable on both the green valley and the ochre terrace. */
  paintTrail(points: { x: number; z: number }[], width: number, strength = 0.8): void {
    this.paintStroke(points, width, strength, 'trail');
  }

  /** Paint a stony footpath (earth and stone) that reads on dry ground, where «wear» dirt does not. */
  paintStonePath(points: { x: number; z: number }[], width: number, strength = 0.9): void {
    this.paintStroke(points, width, strength, 'stone');
  }

  /** Paint a dirt/gravel path under a polyline (settlement and mission roads). */
  paintPath(points: { x: number; z: number }[], width: number, strength = 0.8): void {
    this.paintStroke(points, width, strength, 'wear');
  }

  private paintStroke(
    points: { x: number; z: number }[],
    width: number,
    strength: number,
    mode: 'wear' | 'trail' | 'stone',
  ): void {
    if (points.length < 2) return;
    // A stony path keeps its stones in view.
    this.trodden?.set(`path${this.paths++}`, [
      pathStroke(points, width, mode === 'stone' ? 0.35 : Math.min(0.85, strength)),
    ]);
    const radius = Math.max(0.35, width / 2);
    const pad = radius * 1.35;
    for (let i = 0; i < points.length - 1; i++) {
      const from = points[i];
      const to = points[i + 1];
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.max(1, Math.ceil(length / 2));
      for (let step = 0; step < steps; step++) {
        const t0 = step / steps;
        const t1 = (step + 1) / steps;
        const a = { x: from.x + (to.x - from.x) * t0, z: from.z + (to.z - from.z) * t0 };
        const b = { x: from.x + (to.x - from.x) * t1, z: from.z + (to.z - from.z) * t1 };
        const vx = b.x - a.x;
        const vz = b.z - a.z;
        const len2 = Math.max(1e-4, vx * vx + vz * vz);
        this.paintSplatRegion(
          {
            minX: Math.min(a.x, b.x) - pad,
            maxX: Math.max(a.x, b.x) + pad,
            minZ: Math.min(a.z, b.z) - pad,
            maxZ: Math.max(a.z, b.z) + pad,
          },
          (wx, wz) => {
            const t = Math.max(0, Math.min(1, ((wx - a.x) * vx + (wz - a.z) * vz) / len2));
            return Math.hypot(wx - (a.x + vx * t), wz - (a.z + vz * t));
          },
          radius,
          strength,
          mode,
        );
      }
    }
  }

  /** Splat before any drought, so the drying is computed from it (not accumulated frame after frame). */
  private preDrought: Uint8Array | null = null;
  /** Paint before the summer flood (sierra rains), restored when the season ends or the drought takes over. */
  private preWet: Uint8Array | null = null;
  private wetApplied = false;
  /** Current drought strength; a running drought owns the paint and blocks the flood. */
  private droughtLevel = 0;
  /** Last wet-season grade, restored if a drought ever recedes. */
  private wetLevel = 0;

  /**
   * Dry the valley (0 = as painted, 1 = full drought): green ground turns to sand and dry earth in
   * irregular patches, the wettest ground last. Purely visual; the farms' yield is handled by the game.
   */
  setDrought(level: number): void {
    const f = Math.max(0, Math.min(1, level));
    this.droughtLevel = f;
    const uniforms = (this.mesh.material as THREE.ShaderMaterial).uniforms;
    uniforms.seasonDry.value = f;
    uniforms.seasonWet.value = f > 0 ? 0 : this.wetLevel;
    const out = this.splat.data;
    if (!this.preDrought) {
      if (f === 0) return;
      // The flood paint is a season, not a new baseline: undo it before the drought reads the ground.
      if (this.wetApplied) this.restoreWetPaint();
      this.preDrought = new Uint8Array(out);
    }
    const src = this.preDrought;
    const size = this.splat.size;
    const cell = this.size / size;
    for (let tz = 0; tz < size; tz++) {
      const wz = (tz + 0.5) * cell;
      for (let tx = 0; tx < size; tx++) {
        const wx = (tx + 0.5) * cell;
        const i = (tz * size + tx) * 4;
        // Patches dry at different moments; the moist floodplain holds out longest.
        const patch = fbm2(wx * 0.06 + 3, wz * 0.06 - 5, 3);
        const moist = this.data.getMoisture(wx, wz);
        const dry = Math.max(0, Math.min(1, f * 1.6 - patch * 0.5 - moist * 0.35));
        const grass = src[i]! / 255;
        const lost = grass * dry * 0.95;
        const g = grass - lost;
        const d = src[i + 1]! / 255 + lost * 0.35;
        const sd = src[i + 2]! / 255 + lost * 0.65;
        const r = src[i + 3]! / 255;
        writeSplat(out, i, g, d, sd, r);
      }
    }
    this.splatTexture.needsUpdate = true;
  }

  /** How much of the ground a snowfall covers now (0..1). Purely visual. */
  setSnowCover(level: number): void {
    (this.mesh.material as THREE.ShaderMaterial).uniforms.snowCover.value = Math.max(0, Math.min(1, level));
  }

  /**
   * Summer flood (0 = as painted, 1 = full wet season): the floodplain and the riverbanks green up.
   * The lomas also take the fog-fed green of the wet months because the event tints both; that verdor is
   * a winter-fog cue, not part of the summer flood. Purely visual; the drought wins.
   */
  setWetSeason(level: number): void {
    if (this.droughtLevel > 0) return;
    const f = Math.max(0, Math.min(1, level));
    this.wetLevel = f;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.seasonWet.value = f;
    const out = this.splat.data;
    if (f === 0) {
      if (this.wetApplied) this.restoreWetPaint();
      return;
    }
    if (!this.wetApplied) this.preWet = new Uint8Array(out);
    this.wetApplied = true;
    const src = this.preWet;
    if (!src) return;
    const size = this.splat.size;
    const cell = this.size / size;
    for (let tz = 0; tz < size; tz++) {
      const wz = (tz + 0.5) * cell;
      for (let tx = 0; tx < size; tx++) {
        const wx = (tx + 0.5) * cell;
        const i = (tz * size + tx) * 4;
        const patch = fbm2(wx * 0.05 + 11, wz * 0.05 + 7, 3);
        const moist = this.data.getMoisture(wx, wz);
        const grass = src[i]! / 255;
        const dirt = src[i + 1]! / 255;
        const sand = src[i + 2]! / 255;
        const rock = src[i + 3]! / 255;
        const wet = f * (0.25 + moist * 0.75);
        // The lomas answer to the winter fog, not only to the river: green the rock patches.
        const loma = Math.max(0, patch - 0.08) * 2;
        const g = Math.min(1, grass + sand * 0.8 * wet + dirt * 0.6 * wet + rock * 0.5 * wet * loma);
        const d = dirt * (1 - 0.2 * wet);
        const sd = sand * (1 - 0.35 * wet);
        const r = rock * (1 - Math.min(1, 0.5 * wet * loma));
        writeSplat(out, i, g, d, sd, r);
      }
    }
    this.splatTexture.needsUpdate = true;
  }

  private restoreWetPaint(): void {
    if (this.preWet) {
      this.splat.data.set(this.preWet);
      this.splatTexture.needsUpdate = true;
    }
    this.wetApplied = false;
  }

  /** Pale compacted gravel that reads over green valley and dry terrace alike. */
  private blendTrail(out: Uint8Array, i: number, mix: number, stone = false): void {
    // A pale gravel trail, or a stony footpath (mostly stone) that reads on dry earth.
    const target = stone ? [0, 0.16, 0, 0.84] : [0.01, 0.14, 0.83, 0.02];
    const grass = (out[i]! / 255) * (1 - mix) + target[0]! * mix;
    const dirt = (out[i + 1]! / 255) * (1 - mix) + target[1]! * mix;
    const sand = (out[i + 2]! / 255) * (1 - mix) + target[2]! * mix;
    const rock = (out[i + 3]! / 255) * (1 - mix) + target[3]! * mix;
    const sum = grass + dirt + sand + rock;
    const inv = sum > 0 ? 1 / sum : 1;
    out[i] = Math.round(grass * inv * 255);
    out[i + 1] = Math.round(dirt * inv * 255);
    out[i + 2] = Math.round(sand * inv * 255);
    out[i + 3] = Math.round(rock * inv * 255);
  }

  private paintSplatRegion(
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    distance: (wx: number, wz: number) => number,
    radius: number,
    strength: number,
    mode: 'wear' | 'clear' | 'trail' | 'stone' = 'wear',
  ): void {
    const size = this.splat.size;
    const worldSize = this.size;
    const cell = worldSize / size;
    const x0 = Math.max(0, Math.floor(bounds.minX / cell));
    const x1 = Math.min(size - 1, Math.ceil(bounds.maxX / cell));
    const z0 = Math.max(0, Math.floor(bounds.minZ / cell));
    const z1 = Math.min(size - 1, Math.ceil(bounds.maxZ / cell));
    const base = this.splatBase;
    const out = this.splat.data;
    const variant = this.splat.variant;
    let changed = false;
    let variantChanged = false;
    for (let tz = z0; tz <= z1; tz++) {
      const wz = (tz + 0.5) * cell;
      for (let tx = x0; tx <= x1; tx++) {
        const wx = (tx + 0.5) * cell;
        const jitter = (fbm2(wx * 0.45 + 11, wz * 0.45 - 7, 2) - 0.5) * radius * 0.45;
        const edge = 1 - smoothstep(radius * 0.55, radius, distance(wx, wz) + jitter);
        const weight = Math.max(0, Math.min(1, strength * edge));
        if (weight <= 0.001) continue;
        const i = (tz * size + tx) * 4;
        if (mode === 'clear') {
          const keep = 1 - weight;
          out[i] = Math.round(base[i] + (out[i] - base[i]) * keep);
          out[i + 1] = Math.round(base[i + 1] + (out[i + 1] - base[i + 1]) * keep);
          out[i + 2] = Math.round(base[i + 2] + (out[i + 2] - base[i + 2]) * keep);
          out[i + 3] = Math.round(base[i + 3] + (out[i + 3] - base[i + 3]) * keep);
          changed = true;
          continue;
        }
        if (mode === 'trail' || mode === 'stone') {
          const stone = mode === 'stone';
          this.blendTrail(out, i, Math.min(1, weight), stone);
          // A trodden path is the base gravel or stone, not the site's variant (cobbles, layered rock).
          const keepVariant = 1 - Math.min(1, weight);
          for (let c = 0; c < 4; c++) {
            if (variant[i + c]! > 0) {
              variant[i + c] = Math.round(variant[i + c]! * keepVariant);
              variantChanged = true;
            }
          }
          // A trail painted after a restored drought/flood must also live in that season's baseline;
          // otherwise the next setDrought/setWetSeason call would erase it.
          if (this.preDrought) this.blendTrail(this.preDrought, i, Math.min(1, weight), stone);
          if (this.preWet) this.blendTrail(this.preWet, i, Math.min(1, weight), stone);
          changed = true;
          continue;
        }
        const grass = (out[i] / 255) * (1 - weight);
        const dirt = Math.min(1, out[i + 1] / 255 + weight);
        const sand = (out[i + 2] / 255) * (1 - weight * 0.65);
        const rock = (out[i + 3] / 255) * (1 - weight * 0.5);
        const sum = grass + dirt + sand + rock;
        const inv = sum > 0 ? 1 / sum : 1;
        out[i] = Math.round(grass * inv * 255);
        out[i + 1] = Math.round(dirt * inv * 255);
        out[i + 2] = Math.round(sand * inv * 255);
        out[i + 3] = Math.round(rock * inv * 255);
        changed = true;
      }
    }
    if (changed) this.splatTexture.needsUpdate = true;
    if (variantChanged) this.variantTexture.needsUpdate = true;
    // A building or a road laid over rocks hides them; clearing the wear leaves them gone.
    if (mode !== 'clear') this.rocks?.hideWithin(bounds, distance, radius);
  }

  /**
   * Low quality samples one texture scale, keeps the triplanar rock albedo to the cliffs (not the hillsides a
   * site's `rockSlope` widens it to) and skips the triplanar rock normal.
   */
  setLowDetail(low: boolean): void {
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.terrainDetail.value = low ? 0 : 1;
    this.rocks?.setLowDetail(low);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.border.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    if (this.skirt) {
      this.skirt.geometry.dispose();
      (this.skirt.material as THREE.Material).dispose();
      this.skirt = null;
    }
    this.layers.dispose();
    this.rocks?.dispose();
    this.splatTexture.dispose();
    this.variantTexture.dispose();
    this.trodden?.dispose();
    this.group.removeFromParent();
  }
}

/** Normalise and store one splat texel (grass, dirt, sand, rock). */
function writeSplat(out: Uint8Array, i: number, g: number, d: number, sd: number, r: number): void {
  const sum = Math.max(1e-6, g + d + sd + r);
  out[i] = Math.round((g / sum) * 255);
  out[i + 1] = Math.round((d / sum) * 255);
  out[i + 2] = Math.round((sd / sum) * 255);
  out[i + 3] = Math.round((r / sum) * 255);
}
