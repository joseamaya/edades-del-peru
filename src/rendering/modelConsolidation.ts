import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dequantize } from './mergeStatic';

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
] as const;

interface Candidate {
  mesh: THREE.SkinnedMesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}

function isBakeable(material: THREE.Material): material is THREE.MeshStandardMaterial {
  const m = material as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial || m.transparent || m.alphaTest > 0) return false;
  for (const slot of TEXTURE_SLOTS) if (m[slot]) return false;
  return true;
}

function sameLayout(a: THREE.BufferGeometry, b: THREE.BufferGeometry): boolean {
  const an = Object.keys(a.attributes).sort();
  const bn = Object.keys(b.attributes).sort();
  if (an.length !== bn.length) return false;
  for (let i = 0; i < an.length; i++) {
    if (an[i] !== bn[i]) return false;
    const aa = a.attributes[an[i]];
    const ba = b.attributes[bn[i]];
    if (aa.itemSize !== ba.itemSize || aa.normalized !== ba.normalized) return false;
  }
  return true;
}

function bakeColor(geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial): THREE.BufferGeometry {
  const out = geometry.clone();
  const count = out.getAttribute('position').count;
  const existing = out.getAttribute('color');
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = material.color.r * (existing ? existing.getX(i) : 1);
    colors[i * 3 + 1] = material.color.g * (existing ? existing.getY(i) : 1);
    colors[i * 3 + 2] = material.color.b * (existing ? existing.getZ(i) : 1);
  }
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

/**
 * Merge a skinned mesh's flat-coloured primitives into one mesh/material by
 * baking each material colour into vertex colours. Textured or transparent
 * materials are left untouched because merging them would change the look.
 * Returns the number of primitives that were merged.
 */
export function consolidateSkinnedPrimitives(root: THREE.Object3D): number {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) meshes.push(mesh);
  });

  const groups = new Map<string, THREE.SkinnedMesh[]>();
  for (const mesh of meshes) {
    if (!mesh.skeleton || !mesh.parent) continue;
    const key = `${mesh.skeleton.uuid}:${mesh.parent.uuid}`;
    const group = groups.get(key);
    if (group) group.push(mesh);
    else groups.set(key, [mesh]);
  }

  let merged = 0;
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const candidates: Candidate[] = [];
    let skip = false;
    for (const mesh of group) {
      const material = mesh.material;
      if (Array.isArray(material) || !isBakeable(material) || !mesh.geometry.getAttribute('skinIndex')) {
        skip = true;
        break;
      }
      candidates.push({ mesh, geometry: bakeColor(mesh.geometry, material), material });
    }
    if (skip || candidates.length < 2 || !candidates.every((c) => sameLayout(c.geometry, candidates[0].geometry))) {
      for (const c of candidates) c.geometry.dispose();
      continue;
    }

    const geometry = mergeGeometries(
      candidates.map((c) => c.geometry),
      false,
    );
    if (!geometry) {
      for (const c of candidates) c.geometry.dispose();
      continue;
    }

    const first = candidates[0];
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: first.material.roughness,
      metalness: first.material.metalness,
      side: first.material.side,
      flatShading: first.material.flatShading,
    });
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = `${first.mesh.name || 'skinned'}:consolidated`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bindMode = first.mesh.bindMode;
    mesh.bind(first.mesh.skeleton, first.mesh.bindMatrix);
    first.mesh.parent!.add(mesh);

    const keptGeometries = new Set<THREE.BufferGeometry>();
    const keptMaterials = new Set<THREE.Material>();
    root.traverse((object) => {
      const other = object as THREE.Mesh;
      if (!other.isMesh || group.includes(other as THREE.SkinnedMesh)) return;
      if (other.geometry) keptGeometries.add(other.geometry);
      const mats = Array.isArray(other.material) ? other.material : [other.material];
      for (const m of mats) if (m) keptMaterials.add(m);
    });

    for (const c of candidates) {
      c.mesh.removeFromParent();
      c.geometry.dispose();
      if (!keptGeometries.has(c.mesh.geometry)) c.mesh.geometry.dispose();
      if (!keptMaterials.has(c.material)) c.material.dispose();
    }
    merged += candidates.length;
  }
  return merged;
}

/**
 * Layer for meshes replaced by a consolidated copy: they stay in the hierarchy (names, visibility
 * and materials remain inspectable) but neither the camera nor the shadow pass draws layer 31.
 */
export const CONSOLIDATED_SOURCE_LAYER = 31;

/** Merged rig geometry per variant and part group, shared by every unit of that variant. */
const rigGeometryCache = new Map<string, THREE.BufferGeometry>();
/** The merged draw's culling sphere in its own space, per variant and part group (see `consolidateRig`). */
const rigSphereCache = new Map<string, THREE.Sphere>();

export interface RigConsolidation {
  meshes: THREE.SkinnedMesh[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

export interface RigPart {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  /** Bone that carries a rigid (non-skinned) part. */
  bone: THREE.Bone | null;
  /** Rigid parts: the mesh's transform in that bone's space (they may sit in a nested group). */
  toBone: THREE.Matrix4;
}

/** Names (on the mesh or any ancestor) whose visibility changes at runtime and must keep a draw. */
export interface RigConsolidationOptions {
  dynamic?: readonly string[];
  /** The variant: merged geometry is built once and shared by every rig with this key. */
  cacheKey?: string;
}

function shownUpTo(object: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === root) return true;
  }
  return false;
}

function nearestBone(object: THREE.Object3D, root: THREE.Object3D): THREE.Bone | null {
  for (let o: THREE.Object3D | null = object.parent; o && o !== root; o = o.parent) {
    if ((o as THREE.Bone).isBone) return o as THREE.Bone;
  }
  return null;
}

function inDynamicSubtree(object: THREE.Object3D, root: THREE.Object3D, dynamic: ReadonlySet<string>): boolean {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) {
    if (o.name && dynamic.has(o.name)) return true;
  }
  return false;
}

/**
 * Only flat colours (or vertex colours the geometry actually carries) or one shared base-colour
 * map: those survive baking the colour into vertices.
 */
function consolidatableMaterial(mesh: THREE.Mesh): THREE.MeshStandardMaterial | null {
  const material = mesh.material;
  if (Array.isArray(material)) return null;
  const m = material as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial || m.transparent || m.alphaTest > 0) return null;
  if (m.vertexColors && !mesh.geometry.getAttribute('color')) return null;
  for (const slot of TEXTURE_SLOTS) if (slot !== 'map' && m[slot]) return null;
  return m;
}

const _eps = 1e-4;
function sameMatrix(a: THREE.Matrix4, b: THREE.Matrix4): boolean {
  for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > _eps) return false;
  return true;
}

/**
 * Merge a dressed rig's visible skinned meshes and rigid bone-attached gear into one skinned mesh
 * per base-colour map and shadow flag: material colours are baked into vertex colours and every
 * part's bones are remapped onto one shared skeleton, so a rig that was ~20 draws becomes less than
 * ten. Parts that would change the look (other texture slots, transparency, vertex colours without a
 * colour attribute) or whose bind pose disagrees are left as they are; the merged sources move to
 * `CONSOLIDATED_SOURCE_LAYER`. Call after the variant is final (visibility and tints), and list in
 * `dynamic` every part whose visibility changes later — those keep their own draw call. With
 * `cacheKey` (the variant) the merged geometry is built once and shared by every rig with that key; it
 * is then not in the returned `geometries` (which the caller owns and disposes) but lives for the
 * session, like the loaded asset.
 */
export function consolidateRig(root: THREE.Object3D, options: RigConsolidationOptions = {}): RigConsolidation {
  const out: RigConsolidation = { meshes: [], geometries: [], materials: [] };
  const { dynamic = [], cacheKey } = options;
  root.updateMatrixWorld(true);
  const dynamicNames = new Set(dynamic);
  const groups = new Map<string, RigPart[]>();
  let anchor: THREE.SkinnedMesh | null = null;
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !shownUpTo(mesh, root)) return;
    const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh;
    if (!anchor && skinned && (mesh as THREE.SkinnedMesh).skeleton && mesh.geometry.getAttribute('skinIndex')) {
      anchor = mesh as THREE.SkinnedMesh;
    }
    if (inDynamicSubtree(mesh, root, dynamicNames)) return;
    const material = consolidatableMaterial(mesh);
    if (!material) return;
    if (skinned && !mesh.geometry.getAttribute('skinIndex')) return;
    const bone = skinned ? null : nearestBone(mesh, root);
    if (!skinned && !bone) return;
    const toBone = bone
      ? new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(mesh.matrixWorld)
      : new THREE.Matrix4();
    const key = `${material.map?.uuid ?? 'flat'}|${mesh.castShadow}|${mesh.receiveShadow}`;
    const list = groups.get(key) ?? [];
    list.push({ mesh, material, bone, toBone });
    groups.set(key, list);
  });
  const shared = anchor as THREE.SkinnedMesh | null;

  for (const [groupKey, parts] of groups) {
    if (parts.length < 2 || !shared) continue;
    const bones = [...shared.skeleton.bones];
    const inverses = shared.skeleton.boneInverses.map((m) => m.clone());
    const boneIndex = new Map(bones.map((b, i) => [b, i]));
    const bindInverse = shared.bindMatrix.clone().invert();
    const merged: { part: RigPart; binding: PartBinding }[] = [];
    for (const part of parts) {
      const binding = partBinding(part, bones, inverses, boneIndex, bindInverse);
      if (binding) merged.push({ part, binding });
    }
    if (merged.length < 2) continue;
    // Clones of one variant have the same parts, bone order and baked colours, so they can share the
    // merged geometry (only the skeleton and material are per unit).
    const key = cacheKey && `${cacheKey}|${groupKey}|${merged.map((m) => m.part.mesh.name).join(',')}`;
    let geometry = key ? rigGeometryCache.get(key) : undefined;
    if (!geometry) {
      const hasMap = !!merged[0].part.material.map;
      const pieces = merged.map((m) => partGeometry(m.part, m.binding, hasMap));
      if (pieces.some((g) => !g)) {
        pieces.forEach((g) => g?.dispose());
        continue;
      }
      geometry = mergeGeometries(pieces as THREE.BufferGeometry[], false) ?? undefined;
      pieces.forEach((g) => g?.dispose());
      if (!geometry) continue;
      // A generous bind-pose bound so the merged draw can be frustum-culled per unit without popping
      // while a weapon swings; computed once per variant, not once per rig.
      geometry.computeBoundingSphere();
      if (geometry.boundingSphere) geometry.boundingSphere.radius *= 1.35;
      if (key) rigGeometryCache.set(key, geometry);
      else out.geometries.push(geometry);
    }
    const base = merged[0].part.material;
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: base.map,
      roughness: base.roughness,
      metalness: base.metalness,
      // Closed rigid parts render the same double-sided; open garments need it.
      side: merged.some((m) => m.part.material.side !== THREE.FrontSide) ? THREE.DoubleSide : THREE.FrontSide,
    });
    material.name = `${base.name || 'rig'}:consolidated`;
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = 'rig:consolidated';
    mesh.castShadow = merged[0].part.mesh.castShadow;
    mesh.receiveShadow = merged[0].part.mesh.receiveShadow;
    // Cull the whole merged draw when the unit leaves the view: a crowd's off-screen garments and gear
    // used to be one mesh per part, and the merged one has to be cullable too or it costs more than it saves.
    mesh.frustumCulled = true;
    mesh.bindMode = shared.bindMode;
    shared.parent!.add(mesh);
    mesh.position.copy(shared.position);
    mesh.quaternion.copy(shared.quaternion);
    mesh.scale.copy(shared.scale);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones, inverses), shared.bindMatrix);
    // `Frustum` prefers a SkinnedMesh's own sphere over the geometry's. The geometry's sphere is in the
    // skeleton's bind space, which for the shared worker sits ~0.85 m below the posed body: handed to the
    // mesh, it covered the legs and chest but not the head, so a close-up that framed only the head culled
    // the hair, the headband and the merged gear. The sphere is taken from the posed, skinned vertices (the
    // rig is in its dressing pose here, the same for every unit of a variant) with the same margin.
    let sphere = key ? rigSphereCache.get(key) : undefined;
    if (!sphere) {
      mesh.computeBoundingSphere();
      sphere = mesh.boundingSphere!.clone();
      sphere.radius *= 1.35;
      if (key) rigSphereCache.set(key, sphere);
    }
    mesh.boundingSphere = sphere.clone();
    for (const { part } of merged) part.mesh.layers.set(CONSOLIDATED_SOURCE_LAYER);
    out.meshes.push(mesh);
    out.materials.push(material);
  }
  return out;
}

export interface PartBinding {
  /** Part bone index -> shared bone index (a rigid part has one entry: its bone). */
  remap: number[];
  /** From the part's geometry space to the anchor's bind space. */
  toAnchor: THREE.Matrix4;
}

/**
 * How a part maps onto the shared skeleton, adding its missing bones to it. Null when its skeleton
 * disagrees with the shared one.
 */
export function partBinding(
  part: RigPart,
  bones: THREE.Bone[],
  inverses: THREE.Matrix4[],
  boneIndex: Map<THREE.Bone, number>,
  bindInverse: THREE.Matrix4,
): PartBinding | null {
  if (part.bone) {
    // Rigid part on a bone: weight 1 on that bone. world = bone · toBone · v must equal
    // bone · inverse(bone) · bind · v', so v' = bind⁻¹ · inverse(bone)⁻¹ · toBone · v.
    const index = boneIndex.get(part.bone);
    if (index === undefined) return null;
    return {
      remap: [index],
      toAnchor: bindInverse.clone().multiply(inverses[index].clone().invert()).multiply(part.toBone),
    };
  }
  // Each glTF skin may be bound in its own space: its inverse bind matrices can differ from the
  // shared ones by one constant transform C (shared⁻¹ · own, the same for every bone). The part is
  // re-expressed in the shared space with C; a part whose offset is not constant is left alone.
  const skinned = part.mesh as THREE.SkinnedMesh;
  const { bones: own, boneInverses: ownInverses } = skinned.skeleton;
  let offset: THREE.Matrix4 | null = null;
  for (let i = 0; i < own.length; i++) {
    const index = boneIndex.get(own[i]);
    if (index === undefined) continue;
    const c = inverses[index].clone().invert().multiply(ownInverses[i]);
    if (!offset) offset = c;
    else if (!sameMatrix(offset, c)) return null;
  }
  if (!offset) return null;
  const offsetInverse = offset.clone().invert();
  const remap: number[] = [];
  for (let i = 0; i < own.length; i++) {
    let index = boneIndex.get(own[i]);
    if (index === undefined) {
      index = bones.length;
      bones.push(own[i]);
      inverses.push(ownInverses[i].clone().multiply(offsetInverse));
      boneIndex.set(own[i], index);
    }
    remap.push(index);
  }
  return { remap, toAnchor: bindInverse.clone().multiply(offset).multiply(skinned.bindMatrix) };
}

/**
 * One part's geometry in the anchor's bind space: position, normal, optional uv, colour (material
 * colour × existing colour) and skin attributes remapped onto the shared bone list. Null when it
 * lacks an attribute the merge needs.
 */
export function partGeometry(
  part: RigPart,
  { remap, toAnchor }: PartBinding,
  hasMap: boolean,
  source: THREE.BufferGeometry = part.mesh.geometry,
): THREE.BufferGeometry | null {
  const src = dequantize(source);
  if (!src.getAttribute('normal') || (hasMap && !src.getAttribute('uv'))) {
    src.dispose();
    return null;
  }
  const count = src.getAttribute('position').count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', src.getAttribute('position'));
  g.setAttribute('normal', src.getAttribute('normal'));
  if (hasMap) g.setAttribute('uv', src.getAttribute('uv'));
  const existing = src.getAttribute('color');
  const colors = new Float32Array(count * 3);
  const c = part.material.color;
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r * (existing ? existing.getX(i) : 1);
    colors[i * 3 + 1] = c.g * (existing ? existing.getY(i) : 1);
    colors[i * 3 + 2] = c.b * (existing ? existing.getZ(i) : 1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const skinIndex = new Float32Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  if (part.bone) {
    for (let i = 0; i < count; i++) {
      skinIndex[i * 4] = remap[0];
      skinWeight[i * 4] = 1;
    }
  } else {
    const si = src.getAttribute('skinIndex');
    const sw = src.getAttribute('skinWeight');
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 4; k++) {
        skinIndex[i * 4 + k] = remap[si.getComponent(i, k)] ?? 0;
        skinWeight[i * 4 + k] = sw.getComponent(i, k);
      }
    }
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  g.setIndex(src.index ?? Array.from({ length: count }, (_, i) => i));
  g.applyMatrix4(toAnchor);
  return g;
}
