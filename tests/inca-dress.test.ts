import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { CivId, Era, UnitKind } from '../src/core/types';
import { COMMANDERS } from '../src/model/defs/commanders';
import { INCA_DRESS, incaLooks } from '../src/model/defs/incaDress';
import { unitModelAsset, type RigVariant } from '../src/model/defs/modelAssets';
import { acquireRig, clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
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

const variantOf = (kind: UnitKind, civ: CivId, mission: string, tag = '', rival = false) =>
  unitModelAsset(kind, Era.TAHUANTINSUYO, civ, 1, 'male', tag, mission, rival)?.variant;

describe('dress by rank in the Inca missions', () => {
  it('tells the Inca warrior from the levy, only in the missions that dress by rank', () => {
    expect(variantOf(UnitKind.INCA_WARRIOR, CivId.INCA, 'm6_chimu_inca')).toBe('inca_elite_m');
    expect(variantOf(UnitKind.SOLDIER, CivId.INCA, 'm6_chimu_inca')).toBe('inca_soldier_m');
    expect(variantOf(UnitKind.INCA_WARRIOR, CivId.INCA, '')).toBe('inca_soldier_m');
    expect(variantOf(UnitKind.INCA_WARRIOR, CivId.INCA, 'm6b_guerra_civil', '', true)).toBe('inca_cusco_elite_m');
    expect(variantOf(UnitKind.CHIMU_FIXI, CivId.CHIMU, 'm6_chimu_inca', 'minchancaman', true)).toBe('chimu_noble_m');
    // The yunga allies keep the dress of their valleys.
    expect(variantOf(UnitKind.INCA_WARRIOR, CivId.INCA, 'm6_chimu_inca', 'cuismancu')).toBe('yungas_soldier_m');
  });

  it('keeps the checkerboard for the warrior and the red fringe for the reigning Inca', () => {
    for (const culture of ['inca', 'inca_cusco'] as const) {
      for (const role of Object.keys(INCA_DRESS[culture]!) as (keyof NonNullable<typeof INCA_DRESS.inca>)[])
        for (const male of [true, false])
          for (const look of incaLooks(culture, role, male)!)
            expect(look.painted === 'inca_checks', role).toBe(role === 'elite');
    }
    const fringed = Object.values(COMMANDERS).filter((c) => c.insignia === 'fringe');
    expect(fringed.map((c) => c.id).sort()).toEqual(['huascar', 'inca_viracocha']);
  });

  it('gives Huáscar’s side, and only it, a mantle of its own', () => {
    for (const role of ['soldier', 'elite', 'ranged'] as const) {
      expect(incaLooks('inca', role, true)!.every((l) => !l.mantle)).toBe(true);
      expect(incaLooks('inca_cusco', role, true)!.every((l) => l.mantle)).toBe(true);
    }
  });

  it('gives the Chancas the wool and the hanging cords of Andahuaylas, worn below the chin', () => {
    for (const role of ['worker', 'soldier', 'ranged'] as const)
      for (const look of incaLooks('chanca', role, true)!) {
        expect(look.head).toBe('cords');
        expect(look.mantle).toBeDefined();
      }
    setNaturalLook(true);
    const rig = acquireRig('human_base', 'chanca_soldier_m')!;
    const cords = (rig.root.getObjectByName('attire_headband') as THREE.Mesh).geometry;
    cords.computeBoundingBox();
    expect(cords.boundingBox!.min.y).toBeLessThan(-0.05);
    expect(rig.root.getObjectByName('attire_headband')!.userData.facePaint).toBe(true);
    rig.dispose();
  });

  it('bares the thighs of the men of Chimor', () => {
    setNaturalLook(true);
    const triangles = (variant: RigVariant) => {
      const rig = acquireRig('human_base', variant)!;
      const g = (rig.root.getObjectByName('attire_wrap_m') as THREE.Mesh).geometry;
      rig.dispose();
      return (g.index?.count ?? g.getAttribute('position').count) / 3;
    };
    expect(triangles('chimu_worker_m')).toBeLessThan(triangles('inca_worker_m') * 0.7);
  });

  it('draws a fighter in one piece, painted or plain', () => {
    setNaturalLook(true);
    for (const variant of ['inca_elite_m', 'inca_ranged_f', 'inca_cusco_soldier_m', 'chimu_ranged_m'] as const) {
      const rig = acquireRig('human_base', variant)!;
      rig.setOnePiece(true);
      let draws = 0;
      rig.root.traverseVisible((o) => {
        if ((o as THREE.Mesh).isMesh && o.layers.isEnabled(0)) draws++;
      });
      expect(draws, variant).toBe(1);
      rig.dispose();
    }
  });
});
