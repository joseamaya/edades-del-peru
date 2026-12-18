import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Merge same-bone accessories into one vertex-coloured geometry (one draw per bone). */
export function mergeColoredGeometry(
  pieces: readonly (readonly [THREE.BufferGeometry, THREE.Color])[],
): THREE.BufferGeometry | null {
  if (!pieces.length) return null;
  const flat: THREE.BufferGeometry[] = [];
  for (const [geometry, color] of pieces) {
    const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
    if (nonIndexed !== geometry) geometry.dispose();
    const count = nonIndexed.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    flat.push(nonIndexed);
  }
  const merged = mergeGeometries(flat, false);
  flat.forEach((geometry) => geometry.dispose());
  return merged;
}

/** Merge same-material pieces into one geometry and release the inputs. */
export function mergePieces(pieces: readonly THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const merged = mergeGeometries([...pieces], false);
  pieces.forEach((geometry) => geometry.dispose());
  return merged;
}

/** Extrude a 2D shape into a thin plate centred on z=0. */
export function extrudedPlate(shape: THREE.Shape, thickness: number, curveSegments = 1): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments });
  geometry.translate(0, 0, -thickness / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/** A surface of revolution from `[radius, height]` pairs. */
export function latheProfile(points: readonly (readonly [number, number])[], segments: number): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );
}

/** Shared helpers for project-authored, presentation-only rig accessories. */
export interface RigAttireTools {
  readonly ownedGeometries: THREE.BufferGeometry[];
  readonly ownedMaterials: THREE.Material[];
  track<T extends THREE.BufferGeometry>(geometry: T): T;
  material(color: number, roughness?: number, metalness?: number): THREE.MeshStandardMaterial;
  vertexMaterial(roughness?: number): THREE.MeshStandardMaterial;
  show(name: string, visible: boolean): void;
  tint(name: string, color: number): void;
  bone(name: string): THREE.Object3D | null;
  bonePosition(name: string): THREE.Vector3 | null;
  attach(boneName: string, object: THREE.Object3D, position: THREE.Vector3): void;
  enableShadows(object: THREE.Object3D): void;
  dispose(): void;
}

/**
 * Compose a bone's transform up to (but excluding) the rig root. Both weapon grips solve their aim in the
 * root's space from local matrices, so a per-frame update never walks world matrices per unit.
 */
export function boneToRoot(root: THREE.Object3D, bone: THREE.Object3D, out: THREE.Matrix4): THREE.Matrix4 {
  out.identity();
  for (let q: THREE.Object3D | null = bone; q && q !== root; q = q.parent) {
    q.updateMatrix();
    out.premultiply(q.matrix);
  }
  return out;
}

/** Show the shared humanoid body and hide every culture-specific attachment. */
export function showSharedHumanoidBody(root: THREE.Object3D, male: boolean): void {
  const show = (name: string, visible: boolean): void => {
    const object = root.getObjectByName(name);
    if (object) object.visible = visible;
  };
  show('Body_f', !male);
  show('Body_m', male);
  show('Hair_f', !male);
  show('Hair_m', male);
  show('Eyes_f', !male);
  show('Eyes_m', male);
  show('Eyebrows_f', !male);
  show('Eyebrows_m', male);
  show('attire_tunic_f', !male);
  show('attire_tunic_m', male);
  show('attire_skirt_f', !male);
  show('attire_wrap_m', male);
  show('attire_skirt_chasqui_f', false);
  show('attire_belt_chasqui', false);
  show('attire_sash', false);
  show('attire_sash_m', false);
  show('attire_headband', false);
  show('attire_mantle', false);
  show('attire_canteen', false);
  show('attire_carry', false);
  show('attire_tool', false);
}

/** Generic kit a hero replaces with its own headdress, sash and weapon. */
export const HERO_HIDDEN_PARTS = [
  'attire_headband',
  'attire_andean_face_paint',
  'attire_andean_shield',
  'attire_andean_belt',
  'attire_andean_manta',
  // The Inca infantry's quilted cap: an Inca hero wears the llauto instead.
  'attire_andean_padded_helmet',
  // The fighter's chest band: the hero dress has its own strap.
  'attire_andean_sash',
] as const;

/** The macana the hero shows or hides from its commander's weapon. */
export const HERO_WEAPON_PARTS = ['attire_andean_macana', 'attire_andean_macana_head'] as const;

/**
 * Keep only the body in a unit's shadow pass: from the RTS camera the hair, garments and gear add nothing to
 * its silhouette, and each caster is a shadow-pass draw per unit. The receiver flag goes too, matching the
 * worker rule (and the old VSM receiver pass), so a later shadow-mode change cannot put the detail back in.
 * A rig without a base body keeps whatever it had.
 */
export function bodyOnlyShadows(root: THREE.Object3D): boolean {
  if (!root.getObjectByName('Body_f') && !root.getObjectByName('Body_m')) return false;
  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh || /^Body_[fm]$/.test(child.name)) return;
    child.castShadow = false;
    child.receiveShadow = false;
  });
  return true;
}

export function createRigAttireTools(root: THREE.Object3D): RigAttireTools {
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const track = <T extends THREE.BufferGeometry>(geometry: T): T => {
    ownedGeometries.push(geometry);
    return geometry;
  };
  const material = (color: number, roughness = 0.9, metalness = 0): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    ownedMaterials.push(mat);
    return mat;
  };
  const vertexMaterial = (roughness = 0.9): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 });
    ownedMaterials.push(mat);
    return mat;
  };
  const show = (name: string, visible: boolean): void => {
    const object = root.getObjectByName(name);
    if (object) object.visible = visible;
  };
  const tint = (name: string, color: number): void => {
    const mesh = root.getObjectByName(name) as THREE.Mesh | null;
    if (!mesh) return;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    mat.color.setHex(color);
    ownedMaterials.push(mat);
    mesh.material = mat;
  };
  const bone = (name: string): THREE.Object3D | null => root.getObjectByName(name) ?? null;
  const bonePosition = (name: string): THREE.Vector3 | null => {
    const b = bone(name);
    if (!b) return null;
    b.updateWorldMatrix(true, false);
    return b.getWorldPosition(new THREE.Vector3());
  };
  const enableShadows = (object: THREE.Object3D): void => {
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  };
  const attach = (boneName: string, object: THREE.Object3D, position: THREE.Vector3): void => {
    const b = bone(boneName);
    if (!b) return;
    object.position.copy(position);
    object.updateMatrixWorld(true);
    b.attach(object);
    enableShadows(object);
  };
  return {
    ownedGeometries,
    ownedMaterials,
    track,
    material,
    vertexMaterial,
    show,
    tint,
    bone,
    bonePosition,
    attach,
    enableShadows,
    dispose(): void {
      for (const geometry of ownedGeometries) geometry.dispose();
      for (const mat of ownedMaterials) mat.dispose();
    },
  };
}
