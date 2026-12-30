import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import achupallaLod0 from '../assets/vegetation/caral/caral_achupalla_lod0.glb?url';
import achupallaLod1 from '../assets/vegetation/caral/caral_achupalla_lod1.glb?url';
import canaBravaLod0 from '../assets/vegetation/caral/caral_cana_brava_lod0.glb?url';
import canaBravaLod1 from '../assets/vegetation/caral/caral_cana_brava_lod1.glb?url';
import carrizoLod0 from '../assets/vegetation/caral/caral_carrizo_lod0.glb?url';
import carrizoLod1 from '../assets/vegetation/caral/caral_carrizo_lod1.glb?url';
import huarangoLod0 from '../assets/vegetation/caral/caral_huarango_lod0.glb?url';
import huarangoLod1 from '../assets/vegetation/caral/caral_huarango_lod1.glb?url';
import huarangoBLod0 from '../assets/vegetation/caral/caral_huarango_b_lod0.glb?url';
import huarangoBLod1 from '../assets/vegetation/caral/caral_huarango_b_lod1.glb?url';
import huarangoCLod0 from '../assets/vegetation/caral/caral_huarango_c_lod0.glb?url';
import huarangoCLod1 from '../assets/vegetation/caral/caral_huarango_c_lod1.glb?url';
import sauceLod0 from '../assets/vegetation/caral/caral_sauce_lod0.glb?url';
import sauceLod1 from '../assets/vegetation/caral/caral_sauce_lod1.glb?url';
import sauceBLod0 from '../assets/vegetation/caral/caral_sauce_b_lod0.glb?url';
import sauceBLod1 from '../assets/vegetation/caral/caral_sauce_b_lod1.glb?url';
import chilcaLod0 from '../assets/vegetation/caral/caral_chilca_lod0.glb?url';
import chilcaLod1 from '../assets/vegetation/caral/caral_chilca_lod1.glb?url';
import pajaroBoboLod0 from '../assets/vegetation/caral/caral_pajaro_bobo_lod0.glb?url';
import pajaroBoboLod1 from '../assets/vegetation/caral/caral_pajaro_bobo_lod1.glb?url';
import pacaeLod0 from '../assets/vegetation/caral/caral_pacae_lod0.glb?url';
import pacaeLod1 from '../assets/vegetation/caral/caral_pacae_lod1.glb?url';
import totoraLod0 from '../assets/vegetation/caral/caral_totora_lod0.glb?url';
import totoraLod1 from '../assets/vegetation/caral/caral_totora_lod1.glb?url';
import molleLod0 from '../assets/vegetation/andes/andes_molle_lod0.glb?url';
import molleLod1 from '../assets/vegetation/andes/andes_molle_lod1.glb?url';
import pacayLod0 from '../assets/vegetation/andes/andes_pacay_lod0.glb?url';
import pacayLod1 from '../assets/vegetation/andes/andes_pacay_lod1.glb?url';
import ichuLod0 from '../assets/vegetation/andes/andes_ichu_lod0.glb?url';
import ichuLod1 from '../assets/vegetation/andes/andes_ichu_lod1.glb?url';
import andesRockLod0 from '../assets/vegetation/andes/andes_rock_lod0.glb?url';
import andesRockLod1 from '../assets/vegetation/andes/andes_rock_lod1.glb?url';
import { loadStaticGltf } from './StaticModel';
import { preserveAlphaCoverage } from './alphaCoverage';
import { dequantize } from './mergeStatic';
import type { GeographicRegion, TreeVariant, VegetationPack } from '../model/defs/profiles';
import type { PropId } from '../model/defs/props';

/**
 * Blender vegetation kit for the Supe valley (scripts/blender/build_caral_vegetation_kit.py,
 * docs/design/art-direction.md §7). Each species ships a LOD0 and a LOD1 GLB; every LOD holds one
 * mesh per material (bark/stems and alpha-masked leaf or plume cards).
 */
export type VegetationKitId =
  | 'huarango'
  | 'huarango_b'
  | 'huarango_c'
  | 'sauce'
  | 'sauce_b'
  | 'cana_brava'
  | 'carrizo'
  | 'totora'
  | 'pacae'
  | 'achupalla'
  | 'chilca'
  | 'pajaro_bobo'
  | 'molle'
  | 'pacay'
  | 'ichu'
  | 'rock';

/** Kit LOD0 radii by pack; a pack owns its own policy. */
export const KIT_LOD0_RADIUS = 45;
export const KIT_LOD0_RADIUS_LOW = 25;
export const KIT_LOD0_RADIUS_ANDES = 18;

/** A regional kit set; the mission chooses its pack explicitly (`MapOverrides.vegetationKit`). */
export type { VegetationPack };

const VEGETATION_KIT_URLS: Record<VegetationKitId, { lod0: string; lod1: string }> = {
  huarango: { lod0: huarangoLod0, lod1: huarangoLod1 },
  huarango_b: { lod0: huarangoBLod0, lod1: huarangoBLod1 },
  huarango_c: { lod0: huarangoCLod0, lod1: huarangoCLod1 },
  sauce: { lod0: sauceLod0, lod1: sauceLod1 },
  sauce_b: { lod0: sauceBLod0, lod1: sauceBLod1 },
  cana_brava: { lod0: canaBravaLod0, lod1: canaBravaLod1 },
  carrizo: { lod0: carrizoLod0, lod1: carrizoLod1 },
  totora: { lod0: totoraLod0, lod1: totoraLod1 },
  pacae: { lod0: pacaeLod0, lod1: pacaeLod1 },
  achupalla: { lod0: achupallaLod0, lod1: achupallaLod1 },
  chilca: { lod0: chilcaLod0, lod1: chilcaLod1 },
  pajaro_bobo: { lod0: pajaroBoboLod0, lod1: pajaroBoboLod1 },
  molle: { lod0: molleLod0, lod1: molleLod1 },
  pacay: { lod0: pacayLod0, lod1: pacayLod1 },
  ichu: { lod0: ichuLod0, lod1: ichuLod1 },
  rock: { lod0: andesRockLod0, lod1: andesRockLod1 },
};

/**
 * Tree variants drawn with the kit. The game's `algarrobo` is Prosopis, i.e. the huarango. A mission
 * opts into a regional pack (`MapOverrides.vegetationKit`); Caral's coastal profile does so by region.
 */
export const KIT_TREE_VARIANTS: Partial<Record<TreeVariant, VegetationKitId>> = {
  algarrobo: 'huarango',
  sauce: 'sauce',
};

/**
 * Extra forms of a kit tree: each tree draws one of them, picked from its position (TreeInstances
 * `kitFormFor`), so a grove of huarangos mixes a mature spreading tree, an old leaning one and one
 * grown from several stems instead of repeating a single model.
 */
export const KIT_TREE_FORMS: Partial<Record<VegetationKitId, readonly VegetationKitId[]>> = {
  huarango: ['huarango', 'huarango_b', 'huarango_c'],
  sauce: ['sauce', 'sauce_b'],
};

/**
 * Valley scrub drawn by the ground-cover instancer (`GroundCover`, cover style `caral`): chilca on the field
 * margins, pájaro bobo on the wet ground by the river.
 */
export const KIT_SHRUB_FORMS = { dry: 'chilca', wet: 'pajaro_bobo' } as const satisfies Record<string, VegetationKitId>;

/** Tambotoco's highland valley: the two valley trees plus the shared riverbank willow. */
export const KIT_TREE_VARIANTS_ANDES: Partial<Record<TreeVariant, VegetationKitId>> = {
  molle: 'molle',
  pacay: 'pacay',
  sauce: 'sauce',
};

export function isCoastalRegion(region: GeographicRegion): boolean {
  return region === 'north_coast' || region === 'central_coast' || region === 'south_coast';
}

/** Terrain props drawn with the kit (visual only). */
export const KIT_PROPS: Partial<Record<PropId, VegetationKitId>> = {
  totora: 'totora',
  cana_brava: 'cana_brava',
  carrizo: 'carrizo',
  achupalla: 'achupalla',
};

/**
 * Highland pack: the shared reeds, plus the fieldstone boulders that replace the primitive rock
 * cluster (`scripts/blender/build_andes_rocks_kit.py`). The ichu tufts stay in the procedural
 * ground-cover instancer. The shrub is the chilca, in the flora of Urubamba (`docs/historia/paisaje-inca.md`).
 */
export const KIT_PROPS_ANDES: Partial<Record<PropId, VegetationKitId>> = {
  totora: 'totora',
  carrizo: 'carrizo',
  rock: 'rock',
  shrub: 'chilca',
};

export interface VegetationPackDef {
  trees: Partial<Record<TreeVariant, VegetationKitId>>;
  props: Partial<Record<PropId, VegetationKitId>>;
  /** Dense pack: only the near leaf cards cast, keeping the shared shadow pass inside its cap. */
  nearLeafShadows: boolean;
  lod0Radius: { high: number; low: number };
}

export const VEGETATION_PACKS: Record<VegetationPack, VegetationPackDef> = {
  caral: {
    trees: KIT_TREE_VARIANTS,
    props: { ...KIT_PROPS, shrub: 'chilca' },
    nearLeafShadows: false,
    lod0Radius: { high: KIT_LOD0_RADIUS, low: KIT_LOD0_RADIUS_LOW },
  },
  andes: {
    trees: KIT_TREE_VARIANTS_ANDES,
    props: KIT_PROPS_ANDES,
    nearLeafShadows: true,
    lod0Radius: { high: 14, low: 14 },
  },
};

export interface KitPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Alpha-masked cards that sway with the wind (leaves, plumes). */
  leaf: boolean;
}

/** `lods[0]` is the near model, `lods[1]` the far one. */
export interface KitModel {
  id: VegetationKitId;
  lods: [KitPart[], KitPart[]];
}

/**
 * Leaf cards carry crown normals (the whole crown shades as one volume). Double-sided rendering
 * would flip them on a card's back face, so a card turned away from the camera shades as if it faced
 * into the crown and reads as a black slash: keep the authored normal on both faces.
 */
function keepCrownNormals(material: THREE.Material): void {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n  normal = normalize( vNormal );',
    );
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|crown-normals`;
}

/** Card materials need alpha testing (not blending) so they sort and cast shadows correctly. */
function prepareMaterial(material: THREE.Material): boolean {
  const std = material as THREE.MeshStandardMaterial;
  const leaf = material.alphaTest > 0 || material.transparent || /Leaf|Plume/.test(material.name);
  if (leaf) {
    std.alphaTest = 0.5;
    std.transparent = false;
    std.depthWrite = true;
    preserveAlphaCoverage(std);
    keepCrownNormals(std);
  }
  // Cards are seen from both sides; the glTF flag is enough for closed meshes (the rock kit culls).
  if (leaf) std.side = THREE.DoubleSide;
  material.needsUpdate = true;
  return leaf;
}

/**
 * The leaves in the shadow map. Its texels are wide, so the cards are sampled several mip levels up, where most of the
 * averaged alpha falls under `alphaTest`: without the coverage fix the crown drops out and the tree casts bare boughs.
 * The renderer copies the map and the threshold from the leaf's own material.
 */
export function leafShadowMaterial(): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial();
  preserveAlphaCoverage(material);
  return material;
}

/** Bake every mesh of a loaded GLB into one geometry per material. */
export function partsFromScene(root: THREE.Object3D): KitPart[] {
  root.updateMatrixWorld(true);
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const geometry = dequantize(mesh.geometry);
    geometry.applyMatrix4(mesh.matrixWorld);
    const list = byMaterial.get(mesh.material) ?? [];
    list.push(geometry);
    byMaterial.set(mesh.material, list);
    mesh.geometry.dispose();
  });
  const parts: KitPart[] = [];
  for (const [material, geometries] of byMaterial) {
    const geometry = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries, false);
    if (!geometry) continue;
    if (geometries.length > 1) geometries.forEach((g) => g.dispose());
    geometry.computeBoundingSphere();
    parts.push({ geometry, material, leaf: prepareMaterial(material) });
  }
  parts.sort((a, b) => Number(a.leaf) - Number(b.leaf));
  return parts;
}

/**
 * Prepared kit models are kept for the session (like the rigged model assets): every match reuses
 * them instead of fetching, meshopt-decoding and merging the GLBs again. Instancers never dispose
 * them; a failed load is forgotten so the next match retries.
 */
const kitCache = new Map<VegetationKitId, Promise<KitModel>>();

export function loadKitModel(id: VegetationKitId): Promise<KitModel> {
  let model = kitCache.get(id);
  if (!model) {
    const urls = VEGETATION_KIT_URLS[id];
    model = Promise.all([loadStaticGltf(urls.lod0), loadStaticGltf(urls.lod1)]).then(([lod0, lod1]): KitModel => ({
      id,
      lods: [partsFromScene(lod0), partsFromScene(lod1)],
    }));
    model.catch(() => kitCache.delete(id));
    kitCache.set(id, model);
  }
  return model;
}
