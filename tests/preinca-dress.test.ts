import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { PREINCA_DRESS, preincaLooks } from '../src/model/defs/preincaDress';
import type { RigVariant } from '../src/model/defs/modelAssets';
import { acquireRig, clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
import { CONSOLIDATED_SOURCE_LAYER } from '../src/rendering/modelConsolidation';
import { setNaturalLook } from '../src/rendering/naturalLook';

const textureLoad = THREE.TextureLoader.prototype.load;
const previousSelf = (globalThis as { self?: unknown }).self;

beforeAll(async () => {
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
});

afterAll(() => {
  setNaturalLook(false);
  THREE.TextureLoader.prototype.load = textureLoad;
  if (previousSelf === undefined) delete (globalThis as { self?: unknown }).self;
  else (globalThis as { self?: unknown }).self = previousSelf;
  clearModelAssets();
});

/** Draw calls of a dressed figure: what the camera sees, tools put away. */
function draws(variant: RigVariant, natural: boolean): number {
  setNaturalLook(natural);
  const rig = acquireRig('human_base', variant)!;
  let count = 0;
  rig.root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !mesh.layers.isEnabled(CONSOLIDATED_SOURCE_LAYER)) count++;
  });
  rig.dispose();
  return count;
}

function tunicColor(variant: RigVariant): string {
  const rig = acquireRig('human_base', variant)!;
  const tunic = rig.root.getObjectByName(`attire_tunic_${variant.slice(-1)}`) as THREE.Mesh;
  const color = (tunic.material as THREE.MeshStandardMaterial).color;
  const text = [color.r, color.g, color.b].map((v) => v.toFixed(3)).join();
  rig.dispose();
  return text;
}

describe('pre-Inca dress', () => {
  it('gives the workers of the four peoples at least three looks', () => {
    for (const culture of ['caral', 'chavin', 'moche', 'wari'] as const) {
      for (const male of [true, false]) {
        const looks = preincaLooks(culture, 'worker', male);
        expect(looks?.length, culture).toBeGreaterThanOrEqual(3);
        expect(new Set(looks!.map((look) => look.tunic)).size).toBe(looks!.length);
      }
    }
  });

  it('keeps the tapestry and the four-cornered hat for the Wari guardian', () => {
    for (const role of Object.keys(PREINCA_DRESS.wari!) as (keyof NonNullable<typeof PREINCA_DRESS.wari>)[]) {
      for (const male of [true, false]) {
        for (const look of preincaLooks('wari', role, male)!) {
          expect(look.pattern === 'wari_tapestry', role).toBe(role === 'soldier');
          expect(look.head === 'corners', role).toBe(role === 'soldier' && male);
        }
      }
    }
  });

  it('dresses Moche women in one long dress and covers the men’s heads', () => {
    for (const role of ['worker', 'scout', 'amauta', 'villager'] as const) {
      for (const look of preincaLooks('moche', role, false)!) expect(look.lower).toBe(look.tunic);
      for (const look of preincaLooks('moche', role, true)!) expect(look.head).toBe('headcloth');
    }
  });

  it('gives consecutive figures different cloth', () => {
    setNaturalLook(true);
    const shades = Array.from({ length: 3 }, () => tunicColor('moche_worker_m'));
    expect(new Set(shades).size).toBe(3);
  });

  it('adds no draw call to any figure', () => {
    for (const variant of [
      'caral_worker_f',
      'caral_priest_m',
      'caral_scout_m',
      'chavin_worker_m',
      'chavin_amauta_m',
      'chavin_villager_f',
      'moche_worker_m',
      'moche_worker_f',
      'moche_soldier_m',
      'moche_villager_m',
      'recuay_soldier_m',
      'wari_worker_m',
      'wari_soldier_m',
      'wari_villager_f',
    ] as const) {
      expect(draws(variant, true), variant).toBeLessThanOrEqual(draws(variant, false));
    }
  });

  it('leaves the other matches as they were', () => {
    setNaturalLook(false);
    const rig = acquireRig('human_base', 'wari_worker_m')!;
    const tunic = rig.root.getObjectByName('attire_tunic_m') as THREE.Mesh;
    expect((tunic.material as THREE.MeshStandardMaterial).map?.name).not.toBe('natural-weave');
    rig.dispose();
  });
});
