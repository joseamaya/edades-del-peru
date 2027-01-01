import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadStaticGltf } from './StaticModel';
import { getGeneratedMaterial } from './Biomes';
import { applyArchTone, isNaturalLook, naturalGround } from './naturalLook';
import { dequantize } from './mergeStatic';
import { applyFow, type FowUniforms } from './FowMaterial';
import { CARAL_MAYOR_PHASE_ASSET, type CaralArchPlacement } from '../model/defs/caralCity';
import { CARAL_PHASE_PLAN, type CaralMayorPhase } from '../model/defs/caralPhases';
import { terraceMaize } from '../model/preincaCrops';
import { standsIn, type SitePhasePlan } from '../model/defs/sitePhases';

/**
 * Blender architecture kits (scripts/blender/build_*_architecture_kit.py,
 * docs/design/art-direction.md §9). Every piece ships a LOD0 and a LOD1 GLB with flat Principled
 * materials and a COLOR_0 tint.
 */
import type { ArchAssetId, ArchPlacement, ArchitectureKitId } from '../model/defs/architectureKit';

export type { ArchAssetId, ArchPlacement, ArchitectureKitId } from '../model/defs/architectureKit';

const caralUrls = import.meta.glob('../assets/architecture/caral/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const chavinUrls = import.meta.glob('../assets/architecture/chavin/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const cuscoUrls = import.meta.glob('../assets/architecture/cusco/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const colonialUrls = import.meta.glob('../assets/architecture/colonial/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const republicUrls = import.meta.glob('../assets/architecture/republic/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const independenceUrls = import.meta.glob('../assets/architecture/independence/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const mocheUrls = import.meta.glob('../assets/architecture/moche/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const wariUrls = import.meta.glob('../assets/architecture/wari/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const killkeUrls = import.meta.glob('../assets/architecture/killke/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const KIT_URLS: Record<ArchitectureKitId, Record<string, string>> = {
  caral: caralUrls,
  chavin: chavinUrls,
  cusco: cuscoUrls,
  colonial: colonialUrls,
  republic: republicUrls,
  independence: independenceUrls,
  moche: mocheUrls,
  wari: wariUrls,
  killke: killkeUrls,
};

export function archKitUrl(kit: ArchitectureKitId, id: ArchAssetId, lod: 0 | 1): string | undefined {
  return KIT_URLS[kit][`../assets/architecture/${kit}/${kit}_${id}_lod${lod}.glb`];
}

/** One merged geometry per material name (all kit GLBs share the same material names). */
export type ArchParts = Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material }>;

export interface ArchModel {
  id: ArchAssetId;
  lods: [ArchParts, ArchParts];
}

export function archPartsFromScene(root: THREE.Object3D): ArchParts {
  root.updateMatrixWorld(true);
  const byName = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const geometry = dequantize(mesh.geometry).applyMatrix4(mesh.matrixWorld);
    const entry = byName.get(mesh.material.name) ?? { material: mesh.material, geometries: [] };
    entry.geometries.push(geometry);
    byName.set(mesh.material.name, entry);
  });
  const parts: ArchParts = new Map();
  for (const [name, { material, geometries }] of byName) {
    const geometry = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries, false);
    if (geometries.length > 1) geometries.forEach((g) => g.dispose());
    if (geometry) parts.set(name, { geometry, material });
  }
  return parts;
}

/** Prepared models are kept for the session, like the vegetation kit; a failed load is retried. */
const modelCache = new Map<string, Promise<ArchModel>>();

function loadArchModel(kit: ArchitectureKitId, id: ArchAssetId): Promise<ArchModel> {
  const key = `${kit}:${id}`;
  let model = modelCache.get(key);
  if (!model) {
    const lod0 = archKitUrl(kit, id, 0);
    const lod1 = archKitUrl(kit, id, 1);
    if (!lod0 || !lod1) return Promise.reject(new Error(`architecture kit ${kit} has no GLB for ${id}`));
    model = Promise.all([loadStaticGltf(lod0), loadStaticGltf(lod1)]).then(([a, b]): ArchModel => ({
      id,
      lods: [archPartsFromScene(a), archPartsFromScene(b)],
    }));
    model.catch(() => modelCache.delete(key));
    modelCache.set(key, model);
  }
  return model;
}

/** A baked piece with its placed bounds. */
export interface StandingPiece {
  asset: ArchAssetId;
  x: number;
  z: number;
  /** +Y rotation; the model faces +Z before it. */
  yaw: number;
  /** Bounds of the model in its own space. */
  box: THREE.Box3;
  matrix: THREE.Matrix4;
  inverse: THREE.Matrix4;
}

const footprints = new WeakMap<ArchModel, THREE.Box3>();

/** Local bounds of a model's LOD0 (cached). */
function footprint(model: ArchModel): THREE.Box3 {
  let box = footprints.get(model);
  if (!box) {
    box = new THREE.Box3();
    for (const part of model.lods[0].values()) {
      part.geometry.computeBoundingBox();
      box.union(part.geometry.boundingBox!);
    }
    footprints.set(model, box);
  }
  return box;
}

/** Fired-clay roofs shared by the colonial and independence kits: the same photographed tile map. */
const TILE_SURFACE = { set: 'tile', tint: 0xf2d3a6, normal: 0.7, saturation: 0.5, hue: 12, lift: 1.15 };
/** Sun-bleached clay, browner than red, for the towns under natural light. */
const OLD_TILE_SURFACE = { ...TILE_SURFACE, natural: { saturation: 0.42, tint: 0xecd694, lift: 1.0 } };
/** Hand-laid mud plaster worn to the adobe below, under natural light. */
const EARTH_WALL = {
  set: 'plaster_detail',
  normal: 0.9,
  keepColor: true,
  natural: { set: 'plaster_hand', tint: 0xb09a78, saturation: 0.72, worn: { under: 0x927a58, amount: 0.25 } },
};
/** Whitewash losing hold of the adobe, under natural light. */
const LIME_WALL = {
  set: 'plaster_detail',
  normal: 0.6,
  keepColor: true,
  natural: { set: 'plaster_hand', saturation: 0.8, worn: { under: 0xa88f6a, amount: 0.18 } },
};
/** Field stone laid with lime: under natural light, pale joints and no two stones alike. */
const LIMED_STONE = {
  set: 'wall_fieldstone',
  tint: 0xd8d2c2,
  normal: 0.8,
  lift: 1.4,
  natural: { set: 'wall_pirca', tint: 0xe2dac8, saturation: 0.35, lift: 2.6 },
};
/** Weathered timber under natural light, not the red of varnished wood. */
const OLD_WOOD = { set: 'wood', tint: 0x7a5c46, normal: 0.7, natural: { saturation: 0.45, tint: 0x8a7c6c } };

/** Paint worn through to the coat below: `amount` 0 is nearly whole, 1 mostly gone. */
interface WornPaint {
  under: number;
  amount: number;
  /** The coat below is laid adobe: draw its joints. */
  bricks?: boolean;
}

/** Joints of the adobes (0.62 by 0.17 on the kit's 2.8 tile) where the clay has come off. */
const ADOBE_JOINTS = `
  vec2 adobeAt = vMapUv * vec2(4.5, 16.5);
  adobeAt.x += 0.5 * mod(floor(adobeAt.y), 2.0);
  vec2 adobeEdge = min(fract(adobeAt), 1.0 - fract(adobeAt)) * vec2(3.6, 1.0);
  diffuseColor.rgb *= 1.0 - 0.38 * bare * (1.0 - smoothstep(0.05, 0.16, min(adobeEdge.x, adobeEdge.y)));`;

/**
 * Surface detail per kit material from shared, tileable PBR sets in src/assets/textures/materials (the
 * GLBs carry no textures; the only set added for the kit is the 9 KB `plaster_detail`). The kit's UVs
 * are box-projected at world scale (TILE in the Blender script). `keepColor` keeps the material's
 * documented paint colour under a near-white detail map; otherwise `tint` (times `lift`) colours the set.
 */
export const ARCH_SURFACES: Record<
  string,
  {
    set: string;
    tint?: number;
    normal: number;
    keepColor?: boolean;
    /** In place of the set's roughness map: still water. */
    roughness?: number;
    lift?: number;
    saturation?: number;
    /** Hue rotation in degrees around the grey axis, before the saturation mix. */
    hue?: number;
    /** What changes under natural light (the pre-Inca missions); every other mission keeps the entry as it is. */
    natural?: {
      set?: string;
      /** Tint of the set, or of the paint when the entry keeps its colour. */
      tint?: number;
      lift?: number;
      normal?: number;
      saturation?: number;
      worn?: WornPaint;
    };
  }
> = {
  // Set stone: the light, coursed dry-stone tile, warmed towards the local granodiorite.
  'MAT-Arch_Stone': {
    set: 'wall_drystone',
    tint: 0xf2e4cf,
    normal: 0.8,
    lift: 1.5,
    natural: { set: 'wall_caral', tint: 0xf6ead6, normal: 0.9, lift: 1.4 },
  },
  // Plaster, floors and earth keep their documented colour, multiplied by the near-white, tileable
  // plaster detail set (scripts/art/make_plaster_detail.py): trowel swirls, grit and hairline cracks.
  'MAT-Arch_PlasterWhite': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xbfa57d, amount: 0.3 } },
  },
  'MAT-Arch_PlasterOchre': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', tint: 0xdcc292, worn: { under: 0xece4d6, amount: 0.4 } },
  },
  'MAT-Arch_PlasterRed': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xd9b87c, amount: 0.4 } },
  },
  'MAT-Arch_Earth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_Shicra': { set: 'roof_thatch', tint: 0xa8957a, normal: 0.9, natural: { tint: 0xc9bda6 } },
  'MAT-Arch_Wood': { set: 'wood', tint: 0x7a5c46, normal: 0.7 },
  'MAT-Arch_CaneMat': { set: 'roof_thatch', tint: 0xcdbd9e, normal: 0.8, natural: { tint: 0xe6dcc6 } },
  // Chavín: the dressed facing of quartzite and sandstone, the thin courses, cornice and heads of white granite,
  // the black limestone of the Portada's north half, the houses' fieldstone, the plaza paving (the yellow floor
  // of the Circular Plaza is the same paving under its vertex tint), earth, thatch and timber.
  'MAT-Arch_ChavinStone': { set: 'wall_ashlar', tint: 0xf0dfc6, normal: 0.9, lift: 1.35 },
  'MAT-Arch_ChavinGranite': { set: 'wall_ashlar', tint: 0xfff2dc, normal: 0.6, lift: 1.9 },
  'MAT-Arch_ChavinBlack': { set: 'wall_ashlar', tint: 0x605f5e, normal: 0.6, lift: 1.2 },
  'MAT-Arch_ChavinFieldstone': { set: 'wall_pirca', tint: 0xf2e2cc, normal: 0.9, lift: 1.4 },
  'MAT-Arch_ChavinPlaster': { set: 'floor_pavers', tint: 0xf4e4ca, normal: 0.7, lift: 1.05 },
  'MAT-Arch_ChavinEarth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_ChavinThatch': { set: 'roof_thatch', tint: 0xd9bf86, normal: 0.9, natural: { tint: 0xd6ccb6 } },
  'MAT-Arch_ChavinWood': { set: 'wood', tint: 0x7a5c46, normal: 0.7 },
  // Cusco: each cut stone is modelled, so the stones keep their colour under the fine grit of the plaster
  // set (a coursed-stone texture would draw a second set of joints across them).
  'MAT-Arch_IncaAshlar': { set: 'plaster_detail', normal: 0.8, keepColor: true },
  'MAT-Arch_IncaMegalith': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_IncaJoint': { set: 'plaster_detail', normal: 0.5, keepColor: true },
  'MAT-Arch_IncaAdobe': {
    set: 'plaster_detail',
    normal: 0.7,
    keepColor: true,
    natural: { set: 'plaster_hand', saturation: 0.72, worn: { under: 0x9c7c56, amount: 0.25 } },
  },
  'MAT-Arch_IncaThatch': {
    set: 'roof_thatch',
    tint: 0xd9bf86,
    normal: 0.9,
    natural: { tint: 0xdcd6c8, saturation: 0.78 },
  },
  'MAT-Arch_IncaEarth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  // What the fire of 1536 leaves: soot on the adobe, charred beams and ash.
  'MAT-Arch_IncaChar': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  // Vilcabamba: the tiles, the painted plaster and the cedar of the Inca's house.
  'MAT-Arch_IncaTile': TILE_SURFACE,
  'MAT-Arch_IncaPaint': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xb79a72, amount: 0.3 } },
  },
  'MAT-Arch_IncaCedar': { set: 'wood', tint: 0x8a5c40, normal: 0.7 },
  // The Haukaypata sand faces the sky: at Cusco's low sun the documented tan read as grey-blue ground, so it
  // is lifted like the colonial paving.
  'MAT-Arch_IncaSand': {
    set: 'plaster_detail',
    normal: 0.4,
    keepColor: true,
    lift: 1.25,
    natural: { lift: 0.72 },
  },
  // Colonial: lime plaster and adobe keep their documented paint. The photographed tile is a saturated
  // red (#b24541); a warm multiply cannot raise its green enough, so the runtime also rotates the hue 12°
  // towards orange, then pulls it halfway to luma. The roofs read as fired terracotta instead of pink
  // under the cool sky. The plaza floor has its own light paving set; the stone is lifted so the kerb and
  // the fountain do not read black.
  'MAT-Arch_ColonialPlaster': LIME_WALL,
  'MAT-Arch_ColonialAdobe': EARTH_WALL,
  'MAT-Arch_ColonialTile': OLD_TILE_SURFACE,
  'MAT-Arch_ColonialWood': OLD_WOOD,
  'MAT-Arch_ColonialStone': {
    set: 'wall_cutstone',
    tint: 0xd8d2c2,
    normal: 0.8,
    lift: 1.25,
    natural: { saturation: 0.5, tint: 0xdcd2bc },
  },
  'MAT-Arch_ColonialPaving': {
    set: 'ground_plaza',
    tint: 0xf0e6d6,
    normal: 0.5,
    lift: 1.25,
    natural: { saturation: 0.5, tint: 0xf0dfbe, lift: 1.05 },
  },
  // The squares of the Cusco: small cobbles set in earth, with no joints to read from the camera.
  'MAT-Arch_ColonialCobble': {
    set: 'wall_pirca',
    tint: 0xead6b2,
    normal: 0.35,
    lift: 1.75,
    natural: { saturation: 0.75 },
  },
  // Andesite and pink basalt in regular courses: the great churches of the Cusco. The hue comes with the piece.
  'MAT-Arch_ColonialAshlar': {
    set: 'wall_ashlar',
    tint: 0xf2e2ce,
    normal: 0.7,
    lift: 1.5,
    natural: { saturation: 0.6 },
  },
  // The mats of cane of the first roofs, bleached by the sun.
  'MAT-Arch_ColonialMat': {
    set: 'roof_thatch',
    tint: 0xd6c39c,
    normal: 0.8,
    natural: { tint: 0xdcd6bc, saturation: 0.7 },
  },
  'MAT-Arch_ColonialDark': { set: 'plaster_detail', normal: 0.6, keepColor: true },
  // Republican: the fort's brick and stone, the quebrada's adobe and earth roofs, the timber of the
  // pier and the paved aprons. The photographed brick is dark, so the runtime lifts and warms it; the
  // adobe and earth keep their documented paint under the plaster detail set.
  'MAT-Arch_RepublicBrick': {
    set: 'wall_brick',
    tint: 0xd8b7a8,
    normal: 0.7,
    lift: 1.35,
    natural: { set: 'plaster_hand', tint: 0xb8a488, saturation: 0.5, lift: 1.35 },
  },
  'MAT-Arch_RepublicStone': LIMED_STONE,
  'MAT-Arch_RepublicAdobe': EARTH_WALL,
  'MAT-Arch_RepublicEarth': {
    set: 'plaster_detail',
    normal: 0.9,
    keepColor: true,
    natural: { set: 'plaster_hand', tint: 0xa38c68, saturation: 0.6 },
  },
  'MAT-Arch_RepublicWood': OLD_WOOD,
  'MAT-Arch_RepublicPaving': { set: 'plaster_detail', normal: 0.6, keepColor: true },
  // The fort courtyard is the one Republican floor seen at dusk (Real Felipe); the grey slab set read navy
  // under the cool dusk sky, so it is warmed and lifted like the colonial paving, with flatter joints.
  'MAT-Arch_RepublicPlaza': {
    set: 'ground_plaza',
    tint: 0xf2e2c4,
    normal: 0.35,
    lift: 1.7,
    natural: { saturation: 0.4, tint: 0xecd6aa, lift: 1.35 },
  },
  'MAT-Arch_RepublicSmooth': { set: 'plaster_detail', normal: 0.3, keepColor: true },
  // Coarse jute, sun-bleached and stained by the earth inside.
  'MAT-Arch_RepublicSack': { set: 'plaster_detail', normal: 1, keepColor: true },
  'MAT-Arch_RepublicDark': { set: 'plaster_detail', normal: 0.6, keepColor: true },
  // Independence: lime plaster, adobe, canvas and earth keep their paint under the plaster detail set, the
  // tile is weathered like the colonial one, and the stone is lifted.
  'MAT-Arch_IndependencePlaster': LIME_WALL,
  'MAT-Arch_IndependenceAdobe': EARTH_WALL,
  'MAT-Arch_IndependenceTile': OLD_TILE_SURFACE,
  'MAT-Arch_IndependenceStone': LIMED_STONE,
  'MAT-Arch_IndependenceWood': OLD_WOOD,
  'MAT-Arch_IndependenceCanvas': { set: 'plaster_detail', normal: 0.5, keepColor: true },
  'MAT-Arch_IndependenceEarth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_IndependenceDark': { set: 'plaster_detail', normal: 0.6, keepColor: true },
  // North coast (Moche and Chimú): packed adobe, its shadowed face, lime plaster and the painted friezes
  // keep their documented paint under the plaster detail set; the packed plaza is the same set, and the
  // timber is mapped like the other kits' wood.
  'MAT-Arch_MocheAdobe': {
    set: 'plaster_detail',
    normal: 0.9,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xa07a50, amount: 0.25, bricks: true } },
  },
  'MAT-Arch_MocheAdobeDark': {
    set: 'plaster_detail',
    normal: 0.8,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0x8a6846, amount: 0.5, bricks: true } },
  },
  'MAT-Arch_MochePlaster': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xc09c6c, amount: 0.3 } },
  },
  'MAT-Arch_MocheFriezeCream': {
    set: 'plaster_detail',
    normal: 0.5,
    keepColor: true,
    natural: { set: 'plaster_hand', tint: 0xe6dcc8, worn: { under: 0xc9a878, amount: 0.3 } },
  },
  'MAT-Arch_MocheFriezeRed': {
    set: 'plaster_detail',
    normal: 0.5,
    keepColor: true,
    natural: { set: 'plaster_hand', tint: 0x9a3a26, worn: { under: 0xb88a62, amount: 0.3 } },
  },
  'MAT-Arch_MocheEarth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_MocheWood': { set: 'wood', tint: 0x7a5c46, normal: 0.7 },
  'MAT-Arch_MocheDark': { set: 'plaster_detail', normal: 0.6, keepColor: true },
  'MAT-Arch_MocheOchre': {
    set: 'plaster_detail',
    normal: 0.5,
    keepColor: true,
    natural: { set: 'plaster_hand', tint: 0xcf9d3c, worn: { under: 0xc9a878, amount: 0.3 } },
  },
  'MAT-Arch_MocheCane': { set: 'plaster_detail', normal: 0.7, keepColor: true },
  'MAT-Arch_MocheWater': { set: 'plaster_detail', normal: 0.12, keepColor: true, roughness: 0.18 },
  // Highlands (Wari and the Chanca camp): the field and cut stone are lifted out of the dark photographed
  // dry-stone tile; the plaster, earth, thatch and openings keep their paint under the detail sets.
  'MAT-Arch_WariStone': {
    set: 'wall_fieldstone',
    tint: 0xd9c9ae,
    normal: 0.85,
    lift: 1.5,
    natural: { set: 'wall_pirca', tint: 0xf4e4cc, normal: 0.9, lift: 1.6 },
  },
  'MAT-Arch_WariCutstone': {
    set: 'wall_cutstone',
    tint: 0xe8dbca,
    normal: 0.75,
    lift: 1.15,
    natural: { set: 'wall_ashlar', tint: 0xf4e6d2, normal: 0.7, lift: 1.4 },
  },
  'MAT-Arch_WariPlasterWhite': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xa89272, amount: 0.25 } },
  },
  'MAT-Arch_WariPlasterRed': {
    set: 'plaster_detail',
    normal: 0.5,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0xcfc4ae, amount: 0.25 } },
  },
  'MAT-Arch_WariEarth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_WariThatch': { set: 'roof_thatch', tint: 0xd9bf86, normal: 0.9, natural: { tint: 0xdccfb8 } },
  'MAT-Arch_WariWood': { set: 'wood', tint: 0x7a5c46, normal: 0.7 },
  'MAT-Arch_WariDark': { set: 'plaster_detail', normal: 0.6, keepColor: true },
  // The Chanca host's tents: undyed cloth, with only a faint weave.
  'MAT-Arch_WariCloth': { set: 'plaster_detail', normal: 0.25, keepColor: true },
  // Killke (Tambotoco): the same warm highland fieldstone and straw thatch as the procedural ayllu kit
  // it replaces, so the domestic vocabulary survives the move to modelled pieces. The stone and the cut
  // thresholds are lifted out of the dark photographed sets; plaster, earth and openings keep their paint.
  'MAT-Arch_KillkeStone': {
    set: 'wall_fieldstone',
    tint: 0xd9c9ae,
    normal: 0.85,
    lift: 1.45,
    natural: { set: 'wall_pirca', tint: 0xf4e4cc, normal: 0.9, lift: 1.55 },
  },
  // No Killke wall is dressed ashlar: the thresholds are laid fieldstone too.
  'MAT-Arch_KillkeCutstone': {
    set: 'wall_cutstone',
    tint: 0xe8dbca,
    normal: 0.75,
    lift: 1.15,
    natural: { set: 'wall_drystone', tint: 0xf2e4cf, normal: 0.8, lift: 1.45 },
  },
  'MAT-Arch_KillkePlaster': {
    set: 'plaster_detail',
    normal: 0.6,
    keepColor: true,
    natural: { set: 'plaster_hand', worn: { under: 0x957650, amount: 0.3 } },
  },
  'MAT-Arch_KillkeEarth': { set: 'plaster_detail', normal: 0.9, keepColor: true },
  'MAT-Arch_KillkeThatch': {
    set: 'roof_thatch',
    tint: 0xd9bf86,
    normal: 0.9,
    natural: { tint: 0xdcd6c8, saturation: 0.78 },
  },
  'MAT-Arch_KillkeWood': { set: 'wood', tint: 0x7a5c46, normal: 0.7 },
  'MAT-Arch_KillkeDark': { set: 'plaster_detail', normal: 0.6, keepColor: true },
};

/** The floor of an andén is soil turned for planting, not a packed court (natural light). */
const TERRACE_EARTH = 'MAT-Arch_WariEarth';
/** The maize standing on it: one draw call for every terrace. */
const TERRACE_CROP = 'terrace-crop';

/**
 * Draw the pieces marked `planted` as tilled soil: the valley's own colour, in furrows along the terrace. They stay
 * in the packed floor's material, so they cost no draw call.
 */
function plantEarth(material: THREE.MeshStandardMaterial): void {
  const ground = naturalGround();
  if (!ground) return;
  const soil = new THREE.Color(ground.tilled).multiplyScalar(1.5);
  const { r, g, b } = material.color;
  const plantedTint = { value: new THREE.Vector3(soil.r / r, soil.g / g, soil.b / b) };
  const previousHook = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousHook.call(material, shader, renderer);
    shader.uniforms.plantedTint = plantedTint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float planted;\nvarying vec3 vFurrow;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vFurrow = vec3((modelMatrix * vec4(position, 1.0)).xz, planted);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 plantedTint;\nvarying vec3 vFurrow;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float furrowLine = vFurrow.y + 0.12 * sin(vFurrow.x * 0.7) + 0.05 * sin(vFurrow.x * 2.3);
  diffuseColor.rgb *= mix(vec3(1.0), plantedTint * (0.9 + 0.22 * sin(furrowLine * 7.85)), vFurrow.z);`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|planted`;
}

/** Packed-earth floors wide enough for the mirrored tile to show as a pattern. */
const EARTH_FLOORS = new Set([
  'MAT-Arch_Earth',
  'MAT-Arch_ChavinEarth',
  'MAT-Arch_MocheEarth',
  'MAT-Arch_WariEarth',
  'MAT-Arch_KillkeEarth',
  'MAT-Arch_IncaEarth',
  'MAT-Arch_IncaSand',
]);

/** The coast kit's earth walls and floors, which a mission may mute (`NaturalGround.adobe`). */
const EARTH_WALLS = new Set([
  'MAT-Arch_MocheAdobe',
  'MAT-Arch_MocheAdobeDark',
  'MAT-Arch_MochePlaster',
  'MAT-Arch_MocheOchre',
  'MAT-Arch_MocheEarth',
]);

/**
 * Natural light: a second, turned and wider reading of the same photo takes over in soft patches, so neither the
 * mirrored tile nor its blemishes line up across a plaza. The floor's colour stays its own.
 */
export function breakTiles(material: THREE.MeshStandardMaterial): void {
  const previousHook = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousHook.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
  vec2 floorAt = vMapUv;
  vec2 floorTurned = mat2(0.819, 0.574, -0.574, 0.819) * floorAt * 0.63 + vec2(0.37, 0.71);
  float floorSwell = 0.5 + 0.25 * sin(floorAt.x * 2.3 + 1.7 * sin(floorAt.y * 1.1)) + 0.25 * sin(floorAt.y * 2.9 + 1.3 * sin(floorAt.x * 0.9 + 2.0));
  vec4 floorTexel = mix(texture2D(map, floorAt), texture2D(map, floorTurned), smoothstep(0.3, 0.7, floorSwell));
  diffuseColor *= floorTexel;
  diffuseColor.rgb *= 0.93 + 0.14 * floorSwell;
#endif`,
    );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|earth-floor`;
}

/**
 * Paint worn through to the coat below it: at the foot of the walls, where the kit's vertex tint already darkens
 * them, and in irregular patches higher up. It reads the wall's own UVs (world scale), so it follows the building.
 */
function wearPaint(material: THREE.MeshStandardMaterial, worn: WornPaint): void {
  const { under, amount, bricks = false } = worn;
  const below = new THREE.Color(under);
  const { r, g, b } = material.color;
  const ratio = [below.r / r, below.g / g, below.b / b].map((v) => v.toFixed(3)).join(', ');
  const previousHook = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousHook.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
#if defined( USE_MAP ) && defined( USE_COLOR )
  vec2 wearAt = vMapUv * 2.1;
  float wear = texture2D(map, wearAt * 0.31 + 0.17).g + texture2D(map, wearAt.yx * 0.13 + 0.61).g + 0.5 * texture2D(map, wearAt * 1.7).g;
  float foot = 1.0 - smoothstep(0.52, 0.8, vColor.g);
  float bare = smoothstep(0.0, 0.06, ${(1.7 + 0.12 * amount).toFixed(3)} + 0.12 * foot - wear);${bricks ? ADOBE_JOINTS : ''}
  diffuseColor.rgb *= mix(vec3(1.0), vec3(${ratio}), bare * 0.85);
#endif`,
    );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|worn-${ratio}-${amount}-${bricks}`;
}

export function applyArchSurface(material: THREE.MeshStandardMaterial, name: string): void {
  const entry = ARCH_SURFACES[name];
  const natural = isNaturalLook() ? entry?.natural : undefined;
  const surface = entry && { ...entry, ...natural };
  const set = surface && getGeneratedMaterial(surface.set);
  if (!surface || !set) return;
  material.map = set.diffuse;
  if (!surface.keepColor || natural?.tint !== undefined) material.color.set(surface.tint ?? 0xffffff);
  // The dry-stone tile is dark (mean ~0.42); lift it towards the light local stone.
  if (surface.lift) material.color.multiplyScalar(surface.lift);
  if (set.normal) {
    material.normalMap = set.normal;
    material.normalScale = new THREE.Vector2(surface.normal, surface.normal);
  }
  if (surface.roughness !== undefined) {
    material.roughness = surface.roughness;
  } else if (set.roughness) {
    material.roughnessMap = set.roughness;
    material.roughness = 1;
  }
  const saturation = surface.saturation ?? (EARTH_WALLS.has(name) ? naturalGround()?.adobe : undefined);
  if (saturation !== undefined || surface.hue !== undefined) {
    applyArchTone(material, saturation ?? 1, surface.hue ?? 0);
  }
  if (natural?.worn) wearPaint(material, natural.worn);
  if (isNaturalLook() && EARTH_FLOORS.has(name)) breakTiles(material);
  material.needsUpdate = true;
}

/** Share of a work turn spent taking down the piece it replaces (`ArchPlacement.falls`). */
const FALL_SHARE = 0.65;
/** Share of the rise already standing when a work turn starts, so its first course reads at once. */
const RISING_START = 0.04;
/** Inner faces of a rising monument: the earth-and-stone fill of the shicra bags (linear RGB). */
const RISING_FILL = [0.34, 0.27, 0.19] as const;

/** Height of a kit model's footprint box (its local top above the seat). */
function footprintHeight(model: ArchModel): number {
  const box = footprint(model);
  return box.max.y - Math.max(0, box.min.y);
}

/** The camera is this far from the city centre before the far (LOD1) city is drawn. */
const CITY_LOD1_DISTANCE = 150;

const _m = new THREE.Matrix4();
const _inverse = new THREE.Matrix4();
const _ray = new THREE.Ray();
const _cityRay = new THREE.Ray();
const _hit = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * An authored city assembled from a Blender architecture kit. Every placement is baked into one mesh
 * per material and LOD (the city is static, so the whole of it is a handful of draw calls per pass
 * instead of one per building and material). Pieces follow the site's construction phase.
 */
export class ArchitectureCity {
  readonly group = new THREE.Group();
  private readonly lodGroups: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  protected phase: string;
  private models = new Map<ArchAssetId, ArchModel>();
  /** Per-city material clones: the cached kit materials are shared by every match, while fog of war
   * patches a material's shader with this match's uniforms. */
  private readonly materials = new Map<string, THREE.Material>();
  private readonly center = new THREE.Vector3();
  /**
   * The next phase's changed pieces, rising out of the current ones while a work turn runs: a horizontal cut
   * climbs from `from` to `to` (world Y) with the timer, so the monument goes up terrace by terrace.
   */
  private rising: {
    key: string;
    group: THREE.Group;
    plane: THREE.Plane;
    from: number;
    to: number;
    materials: THREE.Material[];
    /** The old piece a turn takes down before the new one rises, cut by its own descending plane. */
    fall?: { plane: THREE.Plane; from: number; to: number };
  } | null = null;
  /** The phase whose turn is taking pieces down now: the bake leaves them out. */
  private falling: string | null = null;
  /** The baked pieces with their placed bounds, for the tooltip (`pieceUnder`). */
  private standing: StandingPiece[] = [];
  /** Told which pieces stand after every bake. */
  onStanding: ((pieces: readonly StandingPiece[]) => void) | null = null;
  /** Buildings the player has raised one by one (`ArchPlacement.build`). */
  private builds = new Set<string>();

  constructor(
    readonly name: string,
    private readonly kit: ArchitectureKitId,
    private readonly placements: readonly ArchPlacement[],
    private readonly heightAt: (x: number, z: number) => number,
    private readonly plan: SitePhasePlan,
  ) {
    this.phase = plan.initial;
    this.group.name = name;
    this.lodGroups.forEach((g, lod) => {
      g.name = `${name}_lod${lod}`;
      this.group.add(g);
    });
    this.lodGroups[1].visible = false;
    const xs = placements.map((p) => p.x);
    const zs = placements.map((p) => p.z);
    this.center.set((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2);
  }

  /** The kit pieces this city needs (all phase assets, so phase changes need no new load). */
  assets(): ArchAssetId[] {
    const ids = new Set<ArchAssetId>();
    for (const p of this.placements) {
      ids.add(p.asset);
      for (const id of Object.values(p.phaseAssets ?? {})) if (id) ids.add(id);
    }
    return [...ids];
  }

  /**
   * Load the kit and bake the city; resolves false when a piece the layout needs right now failed to
   * load (the other phase assets are optional until a phase change asks for them).
   */
  async load(): Promise<boolean> {
    const results = await Promise.allSettled(this.assets().map((id) => loadArchModel(this.kit, id)));
    for (const r of results) {
      if (r.status === 'fulfilled') this.models.set(r.value.id, r.value);
      else console.warn('[architecture-kit] model failed to load', r.reason);
    }
    if (this.placements.some((p) => !this.models.has(this.assetFor(p)))) return false;
    this.bake();
    return true;
  }

  /** Assets of the pieces standing in the current phase, resolved per placement as `bake` resolves them. */
  standingAssets(): ArchAssetId[] {
    return this.placements.filter((p) => this.stands(p)).map((p) => this.assetFor(p));
  }

  /** Dwellings standing in the current phase (cooking smoke rises behind them). */
  standingHouses(): { x: number; z: number }[] {
    return this.placements
      .filter((p) => p.asset.startsWith('house_') && this.stands(p))
      .map((p) => ({ x: p.x, z: p.z }));
  }

  /** The standing piece a ray meets first, by its turned bounds, and how far along the ray. */
  pieceUnder(ray: THREE.Ray): { asset: ArchAssetId; x: number; z: number; distance: number } | null {
    this.group.updateWorldMatrix(true, false);
    const local = _cityRay.copy(ray).applyMatrix4(_inverse.copy(this.group.matrixWorld).invert());
    let best: { asset: ArchAssetId; x: number; z: number; distance: number } | null = null;
    for (const { asset, x, z, box, matrix, inverse } of this.standing) {
      const hit = _ray.copy(local).applyMatrix4(inverse).intersectBox(box, _hit);
      if (!hit) continue;
      const distance = hit.applyMatrix4(matrix).distanceTo(local.origin);
      if (!best || distance < best.distance) best = { asset, x, z, distance };
    }
    return best;
  }

  get currentPhase(): string {
    return this.phase;
  }

  setPhase(phase: string): void {
    if (phase === this.phase) return;
    this.phase = phase;
    if (this.models.size) this.bake();
  }

  /** The player's finished buildings (`ArchPlacement.build`); the city rebakes when the set changes. */
  setBuilds(ids: Iterable<string>): void {
    const next = new Set(ids);
    if (next.size === this.builds.size && [...next].every((id) => this.builds.has(id))) return;
    this.builds = next;
    this.clearRising();
    if (this.models.size) this.bake();
  }

  /**
   * Show the pieces that change model in a later `phase` (the Pyramid Mayor's next platform) growing up
   * from the ground to `ratio` of their height, over the current ones; `null` clears them. Presentation
   * only: the phase itself still changes through `setPhase`.
   */
  setRising(phase: string | null, ratio: number, build?: string): void {
    const pending = build !== undefined && !this.builds.has(build);
    const later = phase !== null && this.plan.phases.indexOf(phase) > this.plan.phases.indexOf(this.phase);
    if ((!later && !pending) || !this.models.size) {
      this.clearRising();
      return;
    }
    const key = pending ? `build:${build}` : `phase:${phase}`;
    if (this.rising?.key !== key) {
      if (pending) this.buildRisingFor(key, (p) => p.build === build && !!p.grows && this.standsByPhase(p));
      else this.buildRising(phase!);
    }
    const rising = this.rising!;
    if (rising.fall) {
      // The old walls come down first, then the new ones go up on the cleared ground.
      const { plane, from, to } = rising.fall;
      plane.constant = from + (to - from) * Math.max(0, 1 - ratio / FALL_SHARE);
      ratio = Math.max(0, (ratio - FALL_SHARE) / (1 - FALL_SHARE));
    }
    const grow = RISING_START + (1 - RISING_START) * Math.min(1, Math.max(0, ratio));
    // The plane keeps what lies below it: its constant is the cut's height.
    rising.plane.constant = rising.from + (rising.to - rising.from) * grow;
  }

  /** Whether the running turn is taking this piece down: it is drawn cut, apart from the baked city. */
  private isFalling(p: ArchPlacement, phase: string): boolean {
    return !!p.falls && this.stands(p) && !this.stands(p, phase);
  }

  /** Draw the pieces `phase` takes down on their own, cut by a plane that descends with the timer. */
  private buildFall(phase: string): void {
    if (!this.rising || !this.placements.some((p) => this.isFalling(p, phase))) return;
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const materials = new Map<string, THREE.Material>();
    const group = new THREE.Group();
    for (const p of this.placements) {
      const model = this.isFalling(p, phase) && this.models.get(this.assetFor(p));
      if (model) group.add(this.cutPiece(p, model, plane, materials));
    }
    this.rising.group.add(group);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    this.rising.fall = { plane, from: box.min.y, to: box.max.y };
    this.rising.materials.push(...materials.values());
    this.falling = phase;
    this.bake();
  }

  /** A piece at its place in clipped copies of its materials. */
  private cutPiece(
    p: ArchPlacement,
    model: ArchModel,
    plane: THREE.Plane,
    materials: Map<string, THREE.Material>,
  ): THREE.Group {
    const node = new THREE.Group();
    node.position.set(p.x, this.seatY(p, model), p.z);
    node.rotation.y = p.rotY;
    node.scale.set(p.scale[0], p.scale[1], p.scale[2]);
    for (const [name, part] of model.lods[0]) {
      let material = materials.get(name);
      if (!material) {
        material = this.risingMaterial(name, part.material, plane);
        materials.set(name, material);
      }
      const mesh = new THREE.Mesh(part.geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      node.add(mesh);
    }
    return node;
  }

  private buildRising(phase: string): void {
    // Only monuments raised by the works (the Mayor's platforms); houses and camps appear with the phase.
    this.buildRisingFor(
      `phase:${phase}`,
      (p) => !!p.grows && this.stands(p, phase) && !(this.stands(p) && this.assetFor(p, phase) === this.assetFor(p)),
      phase,
    );
    this.buildFall(phase);
  }

  /**
   * Raise the pieces `pick` selects (their model in `phase`) while a work turn runs. They are drawn whole and
   * cut by a horizontal plane that climbs with the timer: the terraces appear one over the other, and the cut
   * shows the shicra fill inside. A piece that replaces one already standing (the Mayor's next platform)
   * starts the cut at the standing piece's top, so the rise is the new work only.
   */
  private buildRisingFor(key: string, pick: (p: ArchPlacement) => boolean, phase = this.phase): void {
    this.clearRising();
    const group = new THREE.Group();
    group.name = `${this.name}_rising`;
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const materials = new Map<string, THREE.Material>();
    const box = new THREE.Box3();
    let from = Infinity;
    for (const p of this.placements) {
      if (!pick(p)) continue;
      const asset = this.assetFor(p, phase);
      const model = this.models.get(asset);
      if (!model) continue;
      const seat = this.seatY(p, model);
      group.add(this.cutPiece(p, model, plane, materials));
      const before = this.stands(p) ? this.assetFor(p) : undefined;
      // A foundation is an open pen of walls: the finished work rises from its floor, not from their crest.
      const standing = before && !before.endsWith('_foundation') ? this.models.get(before) : undefined;
      from = Math.min(from, standing ? seat + footprintHeight(standing) * p.scale[1] : seat);
    }
    this.group.add(group);
    // The plane cuts in world space; the city group may sit at its own height.
    group.updateMatrixWorld(true);
    box.setFromObject(group);
    const lift = group.getWorldPosition(new THREE.Vector3()).y;
    from += lift;
    const to = box.isEmpty() ? 0 : box.max.y;
    this.rising = {
      key,
      group,
      plane,
      from: Number.isFinite(from) ? Math.min(from, to) : to,
      to,
      materials: [...materials.values()],
    };
  }

  /**
   * A clipped copy of a kit material for the rising work: it cuts at the plane, draws its inner faces (the cut
   * would otherwise show the piece hollow) in the colour of the shicra fill, and keeps the city's fog of war.
   */
  private risingMaterial(name: string, source: THREE.Material, plane: THREE.Plane): THREE.Material {
    const material = source.clone() as THREE.MeshStandardMaterial;
    applyArchSurface(material, name);
    material.clippingPlanes = [plane];
    material.clipShadows = true;
    material.side = THREE.DoubleSide;
    material.shadowSide = THREE.FrontSide;
    // Over the standing platform the new one shares its lower faces: the standing one wins them.
    material.polygonOffset = true;
    material.polygonOffsetFactor = 1;
    material.polygonOffsetUnits = 1;
    const previous = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb = vec3(${RISING_FILL.join(', ')});`,
      );
    };
    const previousKey = material.customProgramCacheKey.bind(material);
    material.customProgramCacheKey = () => `${previousKey()}|arch-rising`;
    const fow = this.materials.get(name)?.userData.fow as FowUniforms | undefined;
    if (fow) applyFow(material, fow);
    material.needsUpdate = true;
    return material;
  }

  private clearRising(): void {
    // The meshes share the kit's geometry; the clipped materials are this rise's own.
    this.rising?.group.removeFromParent();
    for (const material of this.rising?.materials ?? []) material.dispose();
    this.rising = null;
    if (this.falling === null) return;
    this.falling = null;
    if (this.models.size) this.bake();
  }

  /** Draw the near or far city from the camera position. */
  update(camera: THREE.Vector3): void {
    const far = camera.distanceTo(this.center) > CITY_LOD1_DISTANCE;
    this.lodGroups[0].visible = !far;
    this.lodGroups[1].visible = far;
  }

  private stands(p: ArchPlacement, phase = this.phase): boolean {
    return this.standsByPhase(p, phase) && (!p.build || this.builds.has(p.build));
  }

  private standsByPhase(p: ArchPlacement, phase = this.phase): boolean {
    return standsIn(p.since, p.until, phase, this.plan);
  }

  private assetFor(p: ArchPlacement, phase = this.phase): ArchAssetId {
    if (!p.phaseAssets) return p.asset;
    let asset = p.asset;
    const current = this.plan.phases.indexOf(phase);
    for (let i = 0; i <= current; i++) {
      const id = p.phaseAssets[this.plan.phases[i]!];
      if (id) asset = id;
    }
    return asset;
  }

  private bake(): void {
    this.standing = [];
    for (let lod = 0; lod < 2; lod++) {
      const target = this.lodGroups[lod];
      for (const child of [...target.children]) {
        (child as THREE.Mesh).geometry.dispose();
        target.remove(child);
      }
      const byName = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();
      for (const p of this.placements) {
        if (!this.stands(p) || (this.falling !== null && this.isFalling(p, this.falling))) continue;
        const model = this.models.get(this.assetFor(p));
        if (!model) continue;
        const y = this.seatY(p, model);
        _q.setFromAxisAngle(_up, p.rotY);
        _m.compose(_pos.set(p.x, y, p.z), _q, _scale.set(p.scale[0], p.scale[1], p.scale[2]));
        if (lod === 0) {
          const [matrix, inverse] = [_m.clone(), _m.clone().invert()];
          this.standing.push({ asset: model.id, x: p.x, z: p.z, yaw: p.rotY, box: footprint(model), matrix, inverse });
        }
        for (const [name, part] of model.lods[lod]) {
          const entry = byName.get(name) ?? { material: this.material(name, part.material), geometries: [] };
          const geometry = part.geometry.clone().applyMatrix4(_m);
          if (name === TERRACE_EARTH && isNaturalLook()) {
            const planted = new Float32Array(geometry.getAttribute('position').count);
            if (model.id === 'terrace') planted.fill(1);
            geometry.setAttribute('planted', new THREE.BufferAttribute(planted, 1));
            if (model.id === 'terrace') {
              geometry.computeBoundingBox();
              const maize = terraceMaize(geometry.boundingBox!);
              const crop = byName.get(TERRACE_CROP) ?? { material: this.cropMaterial(), geometries: [] };
              if (maize) crop.geometries.push(maize);
              byName.set(TERRACE_CROP, crop);
            }
          }
          entry.geometries.push(geometry);
          byName.set(name, entry);
        }
      }
      for (const [name, { material, geometries }] of byName) {
        const geometry = mergeGeometries(geometries, false);
        geometries.forEach((g) => g.dispose());
        if (!geometry) continue;
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = `${this.name}_${name}`;
        mesh.castShadow = name !== TERRACE_CROP;
        mesh.receiveShadow = true;
        target.add(mesh);
      }
    }
    this.onStanding?.(this.standing);
  }

  /**
   * Buildings sit on the lowest ground under their footprint (slightly sunk, never floating); lifted pieces
   * (a plaza seated by its floor) on the highest, so the floor clears the terrain. A hillside piece with a
   * modelled footing is seated at its centre so the uphill wall cuts into the slope and the downhill face
   * shows the foundation, without the roof sinking into the hill.
   */
  private seatY(p: ArchPlacement, model: ArchModel): number {
    if (p.lift) return this.groundUnder(p, model, Math.max) + p.lift * p.scale[1];
    if (p.seat === 'centre') return this.heightAt(p.x, p.z) - 0.08;
    return this.groundUnder(p, model, Math.min) - 0.08;
  }

  private cropMaterial(): THREE.Material {
    let material = this.materials.get(TERRACE_CROP);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
      this.materials.set(TERRACE_CROP, material);
    }
    return material;
  }

  private material(name: string, source: THREE.Material): THREE.Material {
    let material = this.materials.get(name);
    if (!material) {
      material = source.clone();
      applyArchSurface(material as THREE.MeshStandardMaterial, name);
      if (name === TERRACE_EARTH) plantEarth(material as THREE.MeshStandardMaterial);
      this.materials.set(name, material);
    }
    return material;
  }

  /** Ground height under the placed model's footprint: its centre, corners and edge midpoints. */
  private groundUnder(p: ArchPlacement, model: ArchModel, pick: (a: number, b: number) => number): number {
    const box = footprint(model);
    const cos = Math.cos(p.rotY);
    const sin = Math.sin(p.rotY);
    let y = this.heightAt(p.x, p.z);
    for (const u of [0, 0.5, 1]) {
      for (const v of [0, 0.5, 1]) {
        const lx = (box.min.x + (box.max.x - box.min.x) * u) * p.scale[0];
        const lz = (box.min.z + (box.max.z - box.min.z) * v) * p.scale[2];
        // Same yaw as Matrix4.compose with a +Y rotation: x' = x cos + z sin, z' = -x sin + z cos.
        y = pick(y, this.heightAt(p.x + lx * cos + lz * sin, p.z - lx * sin + lz * cos));
      }
    }
    return y;
  }

  dispose(): void {
    for (const g of this.lodGroups) for (const child of g.children) (child as THREE.Mesh).geometry.dispose();
    this.materials.forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}

/** The Caral Sacred City in use, built from the Caral architecture kit. */
export class CaralCity extends ArchitectureCity {
  constructor(placements: readonly CaralArchPlacement[], heightAt: (x: number, z: number) => number) {
    super(
      'caral_city',
      'caral',
      placements.map((p) => (p.mayor ? { ...p, phaseAssets: CARAL_MAYOR_PHASE_ASSET } : p)),
      heightAt,
      CARAL_PHASE_PLAN,
    );
  }

  get mayorPhase(): CaralMayorPhase {
    return this.phase as CaralMayorPhase;
  }

  setMayorPhase(phase: CaralMayorPhase): void {
    this.setPhase(phase);
  }
}
