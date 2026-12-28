import * as THREE from 'three';
import { getGroundPbrUrls } from './Biomes';

/**
 * The terrain's ground materials as two texture arrays (albedo, packed surface), one layer per material.
 *
 * Nine materials as separate samplers would need 18 texture units, past the 16 many GPUs offer once the
 * splat, fog-of-war and shadow maps are bound; two arrays use two. Layers 0-4 are the base materials
 * (grass, dirt, sand, rock, snow), 5-8 the per-site variants of the first four (a desert gravel for dirt,
 * river cobbles for sand...), chosen by the variant splat.
 *
 * The packed WebP files carry data in their alpha channel (AO, height), so they are decoded with
 * `createImageBitmap` without premultiplication and copied straight into the array on the GPU: a 2D canvas
 * would premultiply and lose the normal and roughness where the height is low.
 */
export const TERRAIN_LAYER_SIZE = 384;
export const TERRAIN_LAYER_COUNT = 9;
export const TERRAIN_BASE_SLOTS = ['grass', 'dirt', 'sand', 'rock', 'snow'] as const;
export type TerrainBaseSlot = (typeof TERRAIN_BASE_SLOTS)[number];
export type TerrainVariantSlot = Exclude<TerrainBaseSlot, 'snow'>;
export const TERRAIN_VARIANT_SLOTS: readonly TerrainVariantSlot[] = ['grass', 'dirt', 'sand', 'rock'];

/**
 * Metres of ground a photo covers under natural light. Each is near what the photographer framed (mud 1.3 m,
 * pebbles 2 m, turf 2.5 m, dry earth 4 m), widened where its tile would show from the game camera: a cobble is
 * then smaller than a person. The rest of the game keeps one 13 m tile for all.
 */
const SLOT_METRES: Readonly<Record<string, number>> = {
  grass: 5.2,
  caral_grass: 5.2,
  dirt: 4.6,
  desert_gravel: 5.4,
  river_cobbles: 4.4,
  layered_rock: 7.5,
  puna_grass: 11,
};

/** Tiles per metre of a slot under natural light. */
export function layerDensity(slot: string): number {
  return 1 / (SLOT_METRES[slot] ?? 12);
}

/** Neutral packed surface: flat normal, rough, mid height. */
const FLAT_SURFACE = [128, 128, 204, 128] as const;

interface PendingCopy {
  layer: number;
  albedo?: ImageBitmap;
  surface?: ImageBitmap;
}

const BITMAP_OPTIONS: ImageBitmapOptions = {
  premultiplyAlpha: 'none',
  colorSpaceConversion: 'none',
  // Image textures are uploaded flipped (three's default); keep the same orientation in the array.
  imageOrientation: 'flipY',
  resizeWidth: TERRAIN_LAYER_SIZE,
  resizeHeight: TERRAIN_LAYER_SIZE,
  resizeQuality: 'high',
};

function arrayTexture(color: boolean): THREE.DataArrayTexture {
  const size = TERRAIN_LAYER_SIZE;
  // Storage only: the layers arrive through copyTextureToTexture.
  const tex = new THREE.DataArrayTexture(null, size, size, TERRAIN_LAYER_COUNT);
  tex.source.dataReady = false;
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  // A first version makes three allocate the storage (texStorage3D); with `dataReady` false it uploads nothing.
  tex.needsUpdate = true;
  return tex;
}

async function fetchBitmap(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`terrain layer ${url}: ${res.status}`);
  return createImageBitmap(await res.blob(), BITMAP_OPTIONS);
}

/**
 * Loads each layer (packed PBR set, or the procedural canvas when the set is missing) and copies it into
 * the arrays from the mesh's `onBeforeRender`, where the renderer is at hand. `ready` turns true once every
 * layer holds a texture; the shader shows the biome colours until then.
 */
export class TerrainLayerBank {
  readonly albedo = arrayTexture(true);
  readonly surface = arrayTexture(false);
  readonly ready = { value: 0 };
  private readonly pending: PendingCopy[] = [];
  private readonly filled = new Uint8Array(TERRAIN_LAYER_COUNT);
  /** Decoded images, shared by layers that use the same slot; closed once every layer is filled. */
  private readonly bitmaps = new Set<ImageBitmap>();
  private readonly flatSurface: THREE.DataTexture;
  private initialised = false;
  private disposed = false;

  /**
   * @param slots the packed slot name per layer (TERRAIN_LAYER_COUNT entries)
   * @param fallbacks the procedural albedo per layer, used when its packed set is missing or fails
   */
  constructor(slots: readonly string[], fallbacks: readonly HTMLCanvasElement[]) {
    const size = TERRAIN_LAYER_SIZE;
    const flat = new Uint8Array(size * size * 4);
    for (let i = 0; i < flat.length; i += 4) flat.set(FLAT_SURFACE, i);
    this.flatSurface = new THREE.DataTexture(flat, size, size, THREE.RGBAFormat);
    const byUrl = new Map<string, Promise<ImageBitmap>>();
    const bitmap = (url: string) => {
      let p = byUrl.get(url);
      if (!p) byUrl.set(url, (p = fetchBitmap(url)));
      return p;
    };
    slots.forEach((slot, layer) => {
      const urls = getGroundPbrUrls(slot);
      const fallback = () =>
        createImageBitmap(fallbacks[layer]!, BITMAP_OPTIONS).then((albedo) => this.queue({ layer, albedo }));
      if (!urls) {
        void fallback();
        return;
      }
      Promise.all([bitmap(urls.albedo), bitmap(urls.surface)])
        .then(([albedo, surface]) => this.queue({ layer, albedo, surface }))
        .catch(() => fallback());
    });
  }

  private queue(copy: PendingCopy): void {
    if (copy.albedo) this.bitmaps.add(copy.albedo);
    if (copy.surface) this.bitmaps.add(copy.surface);
    if (this.disposed) {
      this.closeBitmaps();
      return;
    }
    this.pending.push(copy);
  }

  private closeBitmaps(): void {
    for (const bitmap of this.bitmaps) bitmap.close();
    this.bitmaps.clear();
  }

  /** Copy the layers that finished loading; call with the renderer before the terrain draws. */
  flush(renderer: THREE.WebGLRenderer): void {
    if (!this.pending.length || this.disposed) return;
    if (!this.initialised) {
      renderer.initTexture(this.albedo);
      renderer.initTexture(this.surface);
      this.initialised = true;
    }
    for (const copy of this.pending.splice(0)) {
      const dst = new THREE.Vector3(0, 0, copy.layer);
      if (copy.albedo) {
        renderer.copyTextureToTexture(new THREE.Texture(copy.albedo), this.albedo, null, dst);
      }
      if (copy.surface) {
        renderer.copyTextureToTexture(new THREE.Texture(copy.surface), this.surface, null, dst);
      } else {
        renderer.copyTextureToTexture(this.flatSurface, this.surface, null, dst);
      }
      this.filled[copy.layer] = 1;
    }
    if (this.filled.every((f) => f === 1)) {
      this.ready.value = 1;
      this.closeBitmaps();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.pending.length = 0;
    this.closeBitmaps();
    this.albedo.dispose();
    this.surface.dispose();
    this.flatSurface.dispose();
  }
}
