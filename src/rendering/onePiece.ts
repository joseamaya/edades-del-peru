import * as THREE from 'three';
import {
  CONSOLIDATED_SOURCE_LAYER,
  partBinding,
  partGeometry,
  type PartBinding,
  type RigPart,
} from './modelConsolidation';
import { farGeometryFor, registerFarGeometry } from './rigLod';

/**
 * Draw a dressed soldier with a single call. `consolidateRig` already folds the garments that share a
 * material, but the painted body, the woven cloth, the flat-coloured gear and every piece a hero could swap
 * were still a draw each, seven or eight per figure. Here they become one skinned mesh: the colour, roughness
 * and shadow reception of each piece travel in its vertices, and the shader picks the piece's own texture.
 *
 * The look is the one of the separate pieces, and so is the shadow pass: only the body casts.
 */

/** Groups the dressing re-aims every frame: their pieces follow the group, not the bone it hangs from. */
const MOVING_GROUPS = new Set(['attire_andean_weapon']);
/** Put away and taken out while the figure works: they keep their own draw, which only counts when shown. */
const HANDLED = new Set(['attire_tool', 'attire_axe', 'attire_maul', 'attire_carry', 'attire_net']);
/** The far level of detail hides the face; it stays apart so that a close figure keeps it. */
const FACE = /^(Eyebrows|Eyes)_/;
const BODY = /^Body_[fm]$/;

/** `part.x`: which texture a vertex reads. */
const SLOT_BODY = 0;
const SLOT_CLOTH = 0.5;
const SLOT_NONE = 1;

/** Generous bound: the sphere is taken from one pose, and the figure swings, falls and lies down. */
const SPHERE_MARGIN = 1.6;

interface SharedGeometry {
  geometry: THREE.BufferGeometry;
  sphere: THREE.Sphere;
}

/** One geometry per outfit, for the session: every soldier dressed alike shares it. */
const outfits = new Map<string, SharedGeometry>();
/** One material per pair of textures (body and cloth), so consecutive soldiers do not even change state. */
const materials = new Map<string, THREE.MeshStandardMaterial>();

export interface OnePiece {
  readonly mesh: THREE.SkinnedMesh;
  /** Back to separate pieces (a soldier the mission turns into a commander). */
  split(): void;
}

function onePieceMaterial(body: THREE.Texture, cloth: THREE.Texture): THREE.MeshStandardMaterial {
  const key = `${body.uuid}|${cloth.uuid}`;
  const cached = materials.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    map: body,
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    // Closed rigid parts render the same double-sided; open garments need it.
    side: THREE.DoubleSide,
  });
  material.name = 'one-piece';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clothMap = { value: cloth };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 paint;
        attribute vec4 part;
        varying vec4 vPaint;
        varying vec4 vPart;
        varying vec2 vPartUv;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPaint = paint;
        vPart = part;
        vPartUv = uv;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D clothMap;
        varying vec4 vPaint;
        varying vec4 vPart;
        varying vec2 vPartUv;`,
      )
      // The body receives shadows and what it wears does not: the flag is per vertex instead of per mesh.
      .replace(
        '#include <lights_pars_begin>',
        `#include <lights_pars_begin>
        #define receiveShadow ( vPart.w > 0.5 )`,
      )
      // The gradients are taken outside the branch, where they are defined for every pixel.
      .replace(
        '#include <map_fragment>',
        `vec2 partDx = dFdx( vPartUv );
        vec2 partDy = dFdy( vPartUv );
        if ( vPart.x < 0.25 ) diffuseColor *= textureGrad( map, vPartUv, partDx, partDy );
        else if ( vPart.x < 0.75 ) diffuseColor *= textureGrad( clothMap, vPartUv, partDx, partDy );`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix( diffuseColor.rgb, vPaint.rgb, vPaint.a );`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPart.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPart.z;');
  };
  material.customProgramCacheKey = () => 'one-piece';
  materials.set(key, material);
  return material;
}

function shown(object: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (!o.visible) return false;
  return true;
}

function under(object: THREE.Object3D, root: THREE.Object3D, names: ReadonlySet<string>): boolean {
  for (let o: THREE.Object3D | null = object; o && o !== root; o = o.parent) if (names.has(o.name)) return true;
  return false;
}

/** What carries a rigid piece: its moving group or its nearest bone. */
function carrier(object: THREE.Object3D, root: THREE.Object3D): THREE.Object3D | null {
  for (let o = object.parent; o && o !== root; o = o.parent) {
    if ((o as THREE.Bone).isBone || MOVING_GROUPS.has(o.name)) return o;
  }
  return null;
}

const OTHER_MAPS = [
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
] as const;

/** Whether the shared shader can draw this material exactly; only the painted body may carry a shader patch. */
function drawable(mesh: THREE.Mesh): boolean {
  if (Array.isArray(mesh.material)) return false;
  const m = mesh.material as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial || (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) return false;
  if (m.transparent || m.alphaTest > 0 || m.flatShading || m.wireframe || m.side === THREE.BackSide) return false;
  if (m.emissive.getHex() !== 0) return false;
  if (OTHER_MAPS.some((slot) => m[slot])) return false;
  if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') && !mesh.geometry.getAttribute('paint')) return false;
  return !m.vertexColors || !!mesh.geometry.getAttribute('color');
}

/** The figure's own geometry even while it draws the far one. */
function fullGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  return (mesh.userData as { lodNear?: THREE.BufferGeometry }).lodNear ?? mesh.geometry;
}

function outfitKey(variant: string, parts: readonly RigPart[]): string {
  const names = parts.map(({ mesh, material }) => {
    // The cached geometries (the painted body, the merged garments) carry the shade in their identity; the
    // pieces built for each figure are the same for a variant, name and colour.
    const own = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? fullGeometry(mesh).uuid : material.color.getHexString();
    return `${mesh.name}:${own}`;
  });
  return `${variant}|${names.join('|')}`;
}

/** Smaller vertex data where the loss cannot be seen; a value outside the range keeps its floats. */
function packed(data: Float32Array, size: number, bits: 8 | 16): THREE.BufferAttribute {
  if (data.some((v) => v < 0 || v > 1)) return new THREE.BufferAttribute(data, size);
  const max = bits === 8 ? 255 : 65535;
  const out = bits === 8 ? new Uint8Array(data.length) : new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = Math.round(data[i]! * max);
  return new THREE.BufferAttribute(out, size, true);
}

function buildGeometry(
  parts: readonly RigPart[],
  bindings: readonly PartBinding[],
  body: THREE.Texture,
): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < parts.length; i++) {
    const piece = partGeometry(parts[i]!, bindings[i]!, !!parts[i]!.material.map, fullGeometry(parts[i]!.mesh));
    if (!piece) return null;
    pieces.push(piece);
  }
  const total = pieces.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const color = new Float32Array(total * 4).fill(1);
  const paint = new Float32Array(total * 4);
  const part = new Float32Array(total * 4);
  const skinIndex = new Uint16Array(total * 4);
  const skinWeight = new Float32Array(total * 4);
  const near: number[] = [];
  const starts: number[] = [];
  const st = new THREE.Vector2();
  let start = 0;
  pieces.forEach((g, p) => {
    const { mesh, material } = parts[p]!;
    const count = g.getAttribute('position').count;
    starts.push(start);
    position.set(g.getAttribute('position').array, start * 3);
    normal.set(g.getAttribute('normal').array, start * 3);
    skinIndex.set(g.getAttribute('skinIndex').array, start * 4);
    skinWeight.set(g.getAttribute('skinWeight').array, start * 4);
    const colors = g.getAttribute('color');
    const uvs = material.map ? g.getAttribute('uv') : null;
    const painted = fullGeometry(mesh).getAttribute('paint');
    const slot = !material.map ? SLOT_NONE : material.map === body ? SLOT_BODY : SLOT_CLOTH;
    material.map?.updateMatrix();
    for (let i = 0; i < count; i++) {
      const at = (start + i) * 4;
      color.set([colors.getX(i), colors.getY(i), colors.getZ(i)], at);
      if (uvs) {
        st.set(uvs.getX(i), uvs.getY(i)).applyMatrix3(material.map!.matrix);
        uv.set([st.x, st.y], (start + i) * 2);
      }
      if (painted) paint.set([painted.getX(i), painted.getY(i), painted.getZ(i), painted.getW(i)], at);
      part.set([slot, material.roughness, material.metalness, mesh.receiveShadow ? 1 : 0], at);
    }
    for (let i = 0; i < g.index!.count; i++) near.push(g.index!.getX(i) + start);
    start += count;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', packed(color, 4, 16));
  geometry.setAttribute('paint', packed(paint, 4, 16));
  geometry.setAttribute('part', packed(part, 4, 8));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', packed(skinWeight, 4, 16));
  geometry.setIndex(near);
  geometry.userData.bodyIndices = pieces[0]!.index!.count;

  // The far geometry is each piece's own: simplified together, the error allowed for a whole figure would eat
  // the hands and the weapon.
  const sources = parts.map((p) => ({
    geometry: fullGeometry(p.mesh),
    skinned: (p.mesh as THREE.SkinnedMesh).isSkinnedMesh,
  }));
  const fullIndex = pieces.map((g) => Array.from(g.index!.array));
  registerFarGeometry(geometry, () => {
    const indices: number[] = [];
    let bodyIndices = 0;
    sources.forEach(({ geometry: source, skinned }, p) => {
      const index = (skinned ? farGeometryFor(source)?.index?.array : null) ?? fullIndex[p]!;
      for (let i = 0; i < index.length; i++) indices.push(index[i]! + starts[p]!);
      if (p === 0) bodyIndices = index.length;
    });
    const far = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) far.setAttribute(name, attribute);
    far.setIndex(indices);
    far.userData.bodyIndices = bodyIndices;
    return far;
  });
  pieces.forEach((g) => g.dispose());
  return geometry;
}

function bodyOnly(this: THREE.Object3D): void {
  const { geometry } = this as THREE.Mesh;
  geometry.setDrawRange(0, geometry.userData.bodyIndices as number);
}

function wholeFigure(this: THREE.Object3D): void {
  (this as THREE.Mesh).geometry.setDrawRange(0, Infinity);
}

/**
 * Fold every visible piece of a dressed rig into one draw, or return null (and leave the rig as it was) when
 * a piece needs something the shared shader does not do. Call it once the dressing is final.
 */
export function drawAsOnePiece(root: THREE.Object3D, variant: string): OnePiece | null {
  root.updateMatrixWorld(true);
  const parts: RigPart[] = [];
  let whole = true;
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.layers.isEnabled(0) || !shown(mesh, root)) return;
    if (FACE.test(mesh.name) || mesh.userData.silhouette || under(mesh, root, HANDLED)) return;
    const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh;
    const bone = skinned ? null : carrier(mesh, root);
    // The pick proxy, the ring and the bars hang from the figure, not from a bone.
    if (!skinned && !bone) return;
    if (!drawable(mesh)) {
      whole = false;
      return;
    }
    const toBone = bone
      ? new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(mesh.matrixWorld)
      : new THREE.Matrix4();
    parts.push({
      mesh,
      material: mesh.material as THREE.MeshStandardMaterial,
      bone: bone as THREE.Bone | null,
      toBone,
    });
  });
  const at = parts.findIndex((p) => BODY.test(p.mesh.name));
  if (!whole || at < 0 || parts.length < 2) return null;
  // The body goes first: the shadow pass draws that stretch alone.
  parts.unshift(...parts.splice(at, 1));
  const body = parts[0]!.mesh as THREE.SkinnedMesh;
  const maps = new Set(parts.map((p) => p.material.map).filter((m) => m !== null));
  const bodyMap = parts[0]!.material.map;
  if (!bodyMap || maps.size > 2) return null;
  const cloth = [...maps].find((m) => m !== bodyMap) ?? bodyMap;

  const bones: THREE.Bone[] = [...body.skeleton.bones];
  const inverses = body.skeleton.boneInverses.map((m) => m.clone());
  const boneIndex = new Map(bones.map((b, i) => [b, i]));
  const bindInverse = body.bindMatrix.clone().invert();
  const bindings: PartBinding[] = [];
  for (const part of parts) {
    if (part.bone && MOVING_GROUPS.has(part.bone.name) && !boneIndex.has(part.bone)) {
      boneIndex.set(part.bone, bones.length);
      bones.push(part.bone);
      inverses.push(new THREE.Matrix4());
    }
    const binding = partBinding(part, bones, inverses, boneIndex, bindInverse);
    if (!binding) return null;
    bindings.push(binding);
  }

  const key = outfitKey(variant, parts);
  let outfit = outfits.get(key);
  const geometry = outfit?.geometry ?? buildGeometry(parts, bindings, bodyMap);
  if (!geometry) return null;
  const mesh = new THREE.SkinnedMesh(geometry, onePieceMaterial(bodyMap, cloth));
  mesh.name = 'rig:one-piece';
  mesh.castShadow = body.castShadow;
  mesh.receiveShadow = true;
  mesh.renderOrder = body.renderOrder;
  mesh.onBeforeShadow = bodyOnly;
  mesh.onAfterShadow = wholeFigure;
  // The outline behind a tree needs no other piece (`UnitSilhouettes.ts`).
  mesh.userData.onePiece = true;
  mesh.bindMode = body.bindMode;
  body.parent!.add(mesh);
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  const skeleton = new THREE.Skeleton(bones, inverses);
  mesh.bind(skeleton, body.bindMatrix);
  // `bind` leaves the inverse of the bind pose; an attached mesh needs the one of where it stands now.
  mesh.updateMatrixWorld(true);
  if (!outfit) {
    skeleton.update();
    mesh.computeBoundingSphere();
    const sphere = mesh.boundingSphere!.clone();
    sphere.radius *= SPHERE_MARGIN;
    outfit = { geometry, sphere };
    outfits.set(key, outfit);
  }
  mesh.boundingSphere = outfit.sphere.clone();
  for (const { mesh: source } of parts) source.layers.set(CONSOLIDATED_SOURCE_LAYER);

  return {
    mesh,
    split(): void {
      mesh.removeFromParent();
      skeleton.dispose();
      for (const { mesh: source } of parts) source.layers.set(0);
    },
  };
}
