import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/**
 * Far level of detail for rigged figures: the same skinned vertex buffers with a simplified index
 * buffer, so skin weights, UVs, materials and clips are untouched and the swap costs no draw call.
 * A rigged worker is ~10k triangles (body, tunic, hair, the consolidated attire); at the opening's
 * zoom it is ~25 px tall, where a third of that reads the same.
 *
 * The simplifier is a small inline WebAssembly module; until it is ready (or if it fails) figures stay
 * at full detail.
 */

/**
 * Camera distance beyond which a figure draws its far geometry. The camera zoom is its distance to the
 * focus: at the opening's zoom 54 (pitch ~51°, 48° fov) the nearest ground in view is ~43 m from the eye
 * and a figure at the focus is ~30 px tall, so the whole view draws far. From zoom ~38 inwards the focus
 * comes inside this distance and the figures there keep every triangle.
 */
export const RIG_FAR_DISTANCE = 40;
/** Share of the triangles the far geometry keeps. */
export const RIG_LOD_RATIO = 0.3;
/** Relative error the simplifier may introduce (a fraction of the part's extent). */
const RIG_LOD_ERROR = 0.03;
/** Parts under this many triangles are not worth a second index buffer. */
const MIN_TRIANGLES = 120;
/**
 * Facial detail invisible at the far distance, where a face is a few pixels: hiding the brows and the eyes
 * saves a draw call each per figure, with no visible change.
 */
const FAR_HIDDEN = /^(Eyebrows|Eyes)_/;

let ready = false;
let readyPromise: Promise<boolean> | null = null;
const farGeometry = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry | null>();

export function rigLodReady(): Promise<boolean> {
  readyPromise ??= MeshoptSimplifier.ready.then(
    () => (ready = true),
    () => false,
  );
  return readyPromise;
}
// Start compiling at import: the first figures are built long after the module loads.
void rigLodReady();

/** Far geometries built by whoever made the full one (`onePiece.ts`) instead of simplified as a whole. */
const farBuilders = new WeakMap<THREE.BufferGeometry, () => THREE.BufferGeometry>();

export function registerFarGeometry(geometry: THREE.BufferGeometry, build: () => THREE.BufferGeometry): void {
  farBuilders.set(geometry, build);
}

/** The far geometry of a skinned part (cached per shared geometry), or null to keep the original. */
export function farGeometryFor(geometry: THREE.BufferGeometry): THREE.BufferGeometry | null {
  if (!ready) return null;
  const cached = farGeometry.get(geometry);
  if (cached !== undefined) return cached;
  const far = farBuilders.get(geometry)?.() ?? simplify(geometry);
  farGeometry.set(geometry, far);
  return far;
}

function simplify(geometry: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const index = geometry.index;
  const position = geometry.getAttribute('position');
  if (!index || !position || Object.keys(geometry.morphAttributes).length) return null;
  if (index.count / 3 < MIN_TRIANGLES) return null;
  // Multi-material parts would need a simplification per group; the worker's parts are single-material.
  if (geometry.groups.length > 1) return null;
  // Positions may be quantized (KHR_mesh_quantization) or interleaved: the simplifier wants plain floats.
  const positions = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    positions[i * 3] = position.getX(i);
    positions[i * 3 + 1] = position.getY(i);
    positions[i * 3 + 2] = position.getZ(i);
  }
  const indices = new Uint32Array(index.count);
  for (let i = 0; i < index.count; i++) indices[i] = index.getX(i);
  const target = Math.max(3, Math.floor((index.count * RIG_LOD_RATIO) / 3) * 3);
  // Open borders (hems, cuffs, UV seams split into separate vertices) stay put, so no cracks open.
  const [result] = MeshoptSimplifier.simplify(indices, positions, 3, target, RIG_LOD_ERROR, ['LockBorder']);
  if (result.length >= index.count * 0.85) return null;
  const far = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) far.setAttribute(name, geometry.attributes[name]!);
  far.setIndex(new THREE.BufferAttribute(position.count > 65535 ? result : new Uint16Array(result), 1));
  for (const group of geometry.groups) far.addGroup(0, result.length, group.materialIndex);
  far.boundingBox = geometry.boundingBox?.clone() ?? null;
  far.boundingSphere = geometry.boundingSphere?.clone() ?? null;
  far.name = `${geometry.name}:far`;
  return far;
}

/**
 * Swap a rig's skinned parts between their full and far geometry. Idempotent; remembers the full
 * geometry on each mesh so variant or carry changes made while far are kept.
 */
export function setRigFar(root: THREE.Object3D, far: boolean): void {
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    // `consolidateRig` keeps its merged sources on layer 31 for inspection; they never draw.
    // The x-ray copies (UnitSilhouettes) follow their source's geometry themselves.
    if (!mesh.isSkinnedMesh || !mesh.layers.isEnabled(0) || mesh.userData.silhouette) return;
    const data = mesh.userData as { lodNear?: THREE.BufferGeometry; lodHidden?: boolean };
    if (FAR_HIDDEN.test(mesh.name)) {
      if (far && mesh.visible) {
        mesh.visible = false;
        data.lodHidden = true;
      } else if (!far && data.lodHidden) {
        mesh.visible = true;
        data.lodHidden = false;
      }
      return;
    }
    if (far) {
      if (data.lodNear) return;
      const lod = farGeometryFor(mesh.geometry);
      if (!lod) return;
      data.lodNear = mesh.geometry;
      mesh.geometry = lod;
    } else if (data.lodNear) {
      mesh.geometry = data.lodNear;
      data.lodNear = undefined;
    }
  });
}
