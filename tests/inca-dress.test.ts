import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { CivId, Era, UnitKind } from '../src/core/types';
import { COMMANDERS } from '../src/model/defs/commanders';
import { INCA_DRESS, incaLooks } from '../src/model/defs/incaDress';
import { unitModelAsset, type RigVariant } from '../src/model/defs/modelAssets';
import { acquireRig, clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
import { coversHair, headwearPieces } from '../src/rendering/preincaHeadwear';
import type { DressLook } from '../src/model/defs/preincaDress';
import { usutaPieces } from '../src/rendering/usuta';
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
    // No chronicle describes face paint, and the bars drawn for it stood off the cheeks.
    expect(rig.root.getObjectByName('attire_headband')!.userData.facePaint).toBe(false);
    rig.dispose();
  });

  it('gives the Inca warrior a woven helmet with its fret and plumes, not a plain bowl', () => {
    setNaturalLook(true);
    expect(incaLooks('inca', 'elite', true)![0]!.head).toBe('cane_helmet');
    const rig = acquireRig('human_base', 'inca_elite_m')!;
    const helmet = (rig.root.getObjectByName('attire_headband') as THREE.Mesh).geometry;
    const color = helmet.getAttribute('color');
    const tones = new Set<string>();
    for (let i = 0; i < color.count; i++) tones.add([color.getX(i), color.getY(i), color.getZ(i)].join());
    // Brown, white, the red binding and the disc on the brow.
    expect(tones.size).toBeGreaterThanOrEqual(4);
    // An army wears it: the woven design may not cost more than a small prop.
    expect((helmet.index?.count ?? color.count) / 3).toBeLessThan(2200);
    helmet.computeBoundingBox();
    expect(helmet.boundingBox!.max.y).toBeGreaterThan(0.42);
    expect(rig.root.getObjectByName('Hair_m')?.visible ?? false).toBe(false);
    rig.dispose();
  });

  it('draws the thigh in under a patterned skirt, where no one colour would hide it', () => {
    setNaturalLook(true);
    const thigh = (variant: RigVariant): THREE.BufferAttribute => {
      const rig = acquireRig('human_base', variant)!;
      const position = (rig.root.getObjectByName('Body_m') as THREE.Mesh).geometry.getAttribute('position');
      rig.dispose();
      return position as THREE.BufferAttribute;
    };
    const plain = thigh('inca_soldier_m');
    const checked = thigh('inca_elite_m');
    expect(checked.count).toBe(plain.count);
    let moved = 0;
    for (let i = 0; i < plain.count; i++) if (Math.abs(plain.getX(i) - checked.getX(i)) > 1e-4) moved++;
    expect(moved).toBeGreaterThan(20);
    expect(moved).toBeLessThan(plain.count / 2);
  });

  it('gives Chimú warriors and bearers the tall flat cap, a half-moon only to the elite', () => {
    const chimu = INCA_DRESS.chimu!;
    const [soldier, elite] = [chimu.soldier as readonly DressLook[], chimu.elite as readonly DressLook[]];
    const skull = { crown: 0.292, brow: 0.12, radius: 0.102, centreZ: 0.04 };
    const box = new THREE.Box3();
    const bounds = (look: DressLook): THREE.Box3 => {
      box.makeEmpty();
      for (const [geometry] of headwearPieces(skull, look)!) {
        geometry.computeBoundingBox();
        box.union(geometry.boundingBox!);
        geometry.dispose();
      }
      return box.clone();
    };
    for (const look of [...soldier, ...elite]) {
      expect(look.head).toBe('tall_cap');
      expect(coversHair(look)).toBe(true);
      expect(look.squareShield).toBe(true);
      expect(bounds(look).max.y, 'it rises over the crown').toBeGreaterThan(skull.crown + 0.02);
    }
    expect(soldier.some((look) => look.halfMoon)).toBe(false);
    expect(elite.every((look) => look.halfMoon)).toBe(true);
    expect(bounds(elite[0]!).max.z).toBeGreaterThan(bounds(soldier[0]!).max.z);
    const men = (role: 'worker' | 'villager') => (chimu[role] as { m: readonly DressLook[] }).m;
    expect(men('villager').every((look) => look.head === 'tall_cap')).toBe(true);
    expect(
      men('worker').every((look) => look.head === 'headcloth'),
      'a cloth for the common people',
    ).toBe(true);
  });

  it('cuts each usuta to its own foot, whatever way the foot is turned', () => {
    const rig = acquireRig('human_base', 'inca_elite_m')!;
    const body = rig.root.getObjectByName('Body_m') as THREE.SkinnedMesh;
    for (const side of ['l', 'r'] as const) {
      const inverse = body.skeleton.boneInverses[body.skeleton.bones.findIndex((b) => b.name === `foot_${side}`)]!;
      const ball = new THREE.Vector3().setFromMatrixPosition(
        body.skeleton.boneInverses[body.skeleton.bones.findIndex((b) => b.name === `ball_${side}`)]!.clone().invert(),
      );
      const box = new THREE.Box3();
      const sole = usutaPieces(rig.root, side)![0]![0].applyMatrix4(inverse.clone().invert());
      sole.computeBoundingBox();
      box.copy(sole.boundingBox!);
      // Under the foot from heel to ball, with the toes left free, as the pair in the Brooklyn Museum.
      expect(box.min.x).toBeLessThan(ball.x);
      expect(box.max.x).toBeGreaterThan(ball.x);
      expect(box.max.z).toBeLessThan(ball.z + 0.04);
      expect(box.max.z - box.min.z).toBeGreaterThan(0.17);
      const sandal = rig.root.getObjectByName(`attire_andean_sandal_${side}`) as THREE.Mesh;
      expect(sandal.parent?.name).toBe(`foot_${side}`);
      expect((sandal.geometry.index?.count ?? sandal.geometry.getAttribute('position').count) / 3).toBeLessThan(900);
    }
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
