import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { acquireRig, clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
import type { RigInstance } from '../src/rendering/RigInstance';
import { farGeometryFor, rigLodReady } from '../src/rendering/rigLod';

const textureLoad = THREE.TextureLoader.prototype.load;
const previousSelf = (globalThis as { self?: unknown }).self;

beforeAll(async () => {
  // Node has no `self` and no image decoding; only the texture's identity matters here.
  (globalThis as { self?: unknown }).self = globalThis;
  THREE.TextureLoader.prototype.load = function (_url, onLoad) {
    const texture = new THREE.Texture();
    onLoad?.(texture);
    return texture;
  };
  const file = fs.readFileSync(fileURLToPath(new URL('../src/assets/models/human_base.glb', import.meta.url)));
  await loadModelAssetFromData(
    'human_base',
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer,
  );
  await rigLodReady();
});

afterAll(() => {
  THREE.TextureLoader.prototype.load = textureLoad;
  if (previousSelf === undefined) delete (globalThis as { self?: unknown }).self;
  else (globalThis as { self?: unknown }).self = previousSelf;
  clearModelAssets();
});

function drawn(rig: RigInstance): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  rig.root.traverseVisible((o) => {
    if ((o as THREE.Mesh).isMesh && o.layers.isEnabled(0) && !/^(Eyes|Eyebrows)_/.test(o.name))
      out.push(o as THREE.Mesh);
  });
  return out;
}

const pieceOf = (rig: RigInstance) => rig.root.getObjectByName('rig:one-piece') as THREE.SkinnedMesh | undefined;

/** Every drawn vertex in the world, as the vertex shader would place it. */
function posed(rig: RigInstance): THREE.Vector3[] {
  rig.root.updateMatrixWorld(true);
  return drawn(rig).flatMap((mesh) => {
    (mesh as THREE.SkinnedMesh).skeleton?.update();
    return Array.from({ length: mesh.geometry.getAttribute('position').count }, (_, i) =>
      mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
    );
  });
}

const byPlace = (a: THREE.Vector3, b: THREE.Vector3) => a.y - b.y || a.x - b.x || a.z - b.z;

describe('a soldier drawn as one piece', () => {
  it.each(['inca_soldier_m', 'inca_soldier_f', 'chanca_soldier_m', 'chimu_ranged_f'] as const)(
    'folds %s into one draw that follows the pose, weapon included',
    (variant) => {
      const rig = acquireRig('human_base', variant)!;
      rig.root.position.set(30, 2, -12);
      expect(drawn(rig).length).toBeGreaterThan(3);
      rig.setOnePiece(true);
      expect(drawn(rig)).toEqual([pieceOf(rig)]);
      // Another pose than the one it was joined in: the club is re-aimed inside the hand every frame.
      rig.play('attack', 0);
      rig.update(0.3);
      const joined = posed(rig).sort(byPlace);
      rig.setOnePiece(false);
      expect(pieceOf(rig)).toBeUndefined();
      const pieces = posed(rig).sort(byPlace);
      expect(joined).toHaveLength(pieces.length);
      const box = (points: THREE.Vector3[]) => new THREE.Box3().setFromPoints(points);
      expect(box(joined).min.distanceTo(box(pieces).min)).toBeLessThan(1e-3);
      expect(box(joined).max.distanceTo(box(pieces).max)).toBeLessThan(1e-3);
      const worst = joined.reduce((w, p, i) => Math.max(w, Math.abs(p.y - pieces[i]!.y)), 0);
      expect(worst).toBeLessThan(1e-3);
      rig.dispose();
    },
  );

  it('shares one geometry and one material between soldiers dressed alike', () => {
    const [a, b] = [0, 1].map(() => acquireRig('human_base', 'inca_soldier_m')!);
    a!.setOnePiece(true);
    b!.setOnePiece(true);
    expect(pieceOf(a!)!.geometry).toBe(pieceOf(b!)!.geometry);
    expect(pieceOf(a!)!.material).toBe(pieceOf(b!)!.material);
    expect(pieceOf(a!)!.skeleton).not.toBe(pieceOf(b!)!.skeleton);
    a!.dispose();
    b!.dispose();
  });

  it('casts the shadow of the body alone, near and far, and draws the whole figure after it', () => {
    const rig = acquireRig('human_base', 'inca_soldier_m')!;
    const body = (rig.root.getObjectByName('Body_m') as THREE.Mesh).geometry.index!.count;
    rig.setOnePiece(true);
    const mesh = pieceOf(rig)!;
    const near = mesh.geometry;
    const far = farGeometryFor(near)!;
    expect(far.index!.count).toBeLessThan(near.index!.count * 0.6);
    const shadow = mesh as unknown as { onBeforeShadow(): void; onAfterShadow(): void };
    for (const geometry of [near, far]) {
      mesh.geometry = geometry;
      shadow.onBeforeShadow();
      expect(geometry.drawRange.count).toBe(geometry.userData.bodyIndices);
      shadow.onAfterShadow();
      expect(geometry.drawRange.count).toBe(Infinity);
    }
    expect(near.userData.bodyIndices).toBe(body);
    expect(far.userData.bodyIndices).toBeLessThan(body);
    rig.dispose();
  });

  it('leaves a figure in pieces when one of them needs another shader', () => {
    const rig = acquireRig('human_base', 'inca_soldier_m')!;
    const before = drawn(rig);
    const odd = before.find((m) => m.name.startsWith('attire_'))!;
    const material = (odd.material as THREE.MeshStandardMaterial).clone();
    material.transparent = true;
    odd.material = material;
    rig.setOnePiece(true);
    expect(drawn(rig)).toEqual(before);
    rig.dispose();
  });
});
