import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { rigClipStateFor, type RigClipState, type RigVariant } from '../src/model/defs/modelAssets';
import { craftOf, type CraftId } from '../src/rendering/craftProps';
import { HuntHerd } from '../src/rendering/HuntHerd';
import { acquireRig, clearModelAssets, loadModelAssetFromData } from '../src/rendering/ModelAssets';
import { setNaturalLook } from '../src/rendering/naturalLook';
import type { RigInstance } from '../src/rendering/RigInstance';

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

function figure(variant: RigVariant, natural = true): RigInstance {
  setNaturalLook(natural);
  return acquireRig('human_base', variant)!;
}

/** Bone positions through one turn of the state's clip. */
function through(rig: RigInstance, bones: readonly string[], samples = 12): THREE.Vector3[][] {
  const clip = rig.asset.clipNames.get(rig.currentClipName!)!;
  const out: THREE.Vector3[][] = [];
  for (let i = 0; i < samples; i++) {
    rig.update(i === 0 ? 0 : clip.duration / samples);
    rig.root.updateMatrixWorld(true);
    out.push(bones.map((name) => rig.root.getObjectByName(name)!.getWorldPosition(new THREE.Vector3())));
  }
  return out;
}

const CULTURES = ['caral', 'chavin', 'moche', 'wari'] as const;

describe('pre-Inca work gestures', () => {
  it('gives each task of the four peoples its own gesture', () => {
    for (const culture of CULTURES) {
      const rig = figure(`${culture}_worker_m`);
      const clips = (['chop', 'quarry', 'dig', 'hunt', 'build', 'gather'] as RigClipState[]).map((state) => {
        rig.play(state, 0);
        return rig.currentClipName;
      });
      expect(clips).toEqual(['Fell_Loop', 'Quarry_Loop', 'Dig_Loop', 'Hunt_Loop', 'Lay_Loop', 'Farm_Harvest']);
      rig.dispose();
    }
  });

  it('leaves the other missions and peoples with the clips of the library', () => {
    for (const rig of [figure('caral_worker_m', false), figure('inca_worker_m')]) {
      rig.play('quarry', 0);
      expect(rig.currentClipName).toBe('TreeChopping_Loop');
      rig.play('dig', 0);
      expect(rig.currentClipName).toBe('Farm_Harvest');
      rig.play('hunt', 0);
      expect(rig.currentClipName).toBe('Farm_Harvest');
      rig.play('build', 0);
      expect(rig.currentClipName).toBe('TreeChopping_Loop');
      rig.dispose();
    }
  });

  it('asks for a gesture by what is worked, and only while working', () => {
    const work = { moving: false, gathering: true, building: false, attacking: false, carrying: false };
    expect(rigClipStateFor({ ...work, chopping: true, task: 'tree' })).toBe('chop');
    expect(rigClipStateFor({ ...work, chopping: true, task: 'mine' })).toBe('quarry');
    expect(rigClipStateFor({ ...work, task: 'farm' })).toBe('dig');
    expect(rigClipStateFor({ ...work, task: 'hunt' })).toBe('hunt');
    expect(rigClipStateFor({ ...work, task: 'fishing' })).toBe('gather');
    expect(rigClipStateFor({ ...work, moving: true, task: 'hunt' })).toBe('walk');
  });

  it('holds the axe and the hammer with both hands, feet on the ground', () => {
    const rig = figure('wari_worker_m');
    for (const state of ['chop', 'quarry'] as const) {
      rig.play(state, 0);
      for (const [right, left, footL, footR] of through(rig, ['hand_r', 'hand_l', 'foot_l', 'foot_r'])) {
        expect(right!.distanceTo(left!), state).toBeLessThan(0.36);
        for (const foot of [footL!, footR!]) expect(Math.abs(foot.y - 0.09), state).toBeLessThan(0.03);
      }
    }
    rig.dispose();
  });

  it('keeps knees, hands and seat above the ground', () => {
    const rig = figure('moche_worker_f');
    const bones = ['calf_l', 'calf_r', 'hand_l', 'hand_r', 'pelvis', 'Head'];
    const check = (label: string) => {
      for (const at of through(rig, bones)) for (const p of at) expect(p.y, label).toBeGreaterThan(0.03);
    };
    for (const state of ['dig', 'hunt', 'build'] as const) {
      rig.play(state, 0);
      check(state);
    }
    for (const craft of ['net', 'bone', 'loom', 'pot'] as const) {
      rig.sitAt(craft, 0);
      check(craft);
    }
    rig.dispose();
  });

  it('closes every loop', () => {
    const rig = figure('chavin_worker_m');
    for (const craft of ['net', 'bone', 'loom', 'pot'] as const) rig.sitAt(craft, 0);
    const solved = ['Fell', 'Quarry', 'Dig', 'Lay', 'Hunt', 'Net', 'Bone', 'Loom', 'Pot'].map((name) =>
      rig.asset.clipNames.get(`${name}_Loop`)!,
    );
    for (const clip of solved) {
      for (const track of clip.tracks) {
        const size = track.getValueSize();
        const end = track.values.length - size;
        const [a, b] = [0, end].map((from) => Array.from(track.values.slice(from, from + size)));
        const same = Math.max(...a!.map((v, i) => Math.abs(v - b![i]!)));
        const flipped = Math.max(...a!.map((v, i) => Math.abs(v + b![i]!)));
        expect(Math.min(same, size === 4 ? flipped : same), `${clip.name} ${track.name}`).toBeLessThan(1e-4);
      }
    }
    rig.dispose();
  });

  it('puts the tool in the hand that needs one: none to lay a wall or to hunt', () => {
    const rig = figure('moche_worker_m');
    const shown = () =>
      ['attire_tool', 'attire_axe', 'attire_maul'].filter((name) => rig.root.getObjectByName(name)?.visible);
    rig.setGatherKind('mine');
    rig.play('quarry', 0);
    expect(shown()).toEqual(['attire_maul']);
    rig.play('build', 0);
    expect(shown()).toEqual([]);
    rig.setGatherKind('farm');
    rig.play('dig', 0);
    expect(shown()).toEqual(['attire_tool']);
    rig.setGatherKind('hunt');
    rig.play('hunt', 0);
    expect(shown()).toEqual([]);
    rig.dispose();
  });
});

describe('seated crafts', () => {
  it('are one for each people', () => {
    const crafts = CULTURES.map((culture) => craftOf(`${culture}_worker_f`));
    expect(crafts).toEqual(['net', 'bone', 'loom', 'pot'] satisfies CraftId[]);
    expect(craftOf('inca_worker_f')).toBeNull();
  });

  it('show their things only while the figure sits, and share them between figures', () => {
    const [one, other] = [figure('moche_worker_f'), figure('moche_worker_m')];
    const prop = (rig: RigInstance) => rig.root.getObjectByName('craft_loom') as THREE.Mesh;
    one.sitAt('loom', 0);
    other.sitAt('loom', 0);
    expect(prop(one).visible).toBe(true);
    expect(prop(one).geometry).toBe(prop(other).geometry);
    expect(prop(one).material).toBe(prop(other).material);
    let freed = 0;
    prop(one).geometry.addEventListener('dispose', () => freed++);
    (prop(one).material as THREE.Material).addEventListener('dispose', () => freed++);
    one.play('walk', 0);
    expect(prop(one).visible).toBe(false);
    one.dispose();
    expect(freed, 'the other weaver keeps his loom').toBe(0);
    other.dispose();
  });
});

describe('the herd and its hunter', () => {
  it('moves off to the far side and comes back when he leaves', () => {
    const herd = new HuntHerd(7, 'vicuna');
    const bodies = herd.group.getObjectByName('hunt_bodies') as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    const nearest = (): number => {
      let least = Infinity;
      for (let i = 0; i < 3; i++) {
        bodies.getMatrixAt(i, m);
        least = Math.min(least, Math.hypot(m.elements[12]! - 1.4, m.elements[14]!));
      }
      return least;
    };
    let time = 0;
    const run = (seconds: number, hunted: boolean) => {
      for (let t = 0; t < seconds; t += 1 / 30) {
        time += 1 / 30;
        if (hunted) herd.shyFrom(1.4, 0);
        herd.update(time);
      }
    };
    run(4, true);
    expect(nearest()).toBeGreaterThan(1.8);
    let close = Infinity;
    for (let i = 0; i < 40; i++) {
      run(0.5, false);
      close = Math.min(close, nearest());
    }
    expect(close, 'back on its round').toBeLessThan(1.5);
    herd.dispose();
  });
});

describe('the iron tools of a Republican crew', () => {
  it('swings the pick or the axe only while a work turn asks for it', () => {
    const rig = figure('republica_worker_m', false);
    const shown = () =>
      ['attire_iron_pick', 'attire_iron_axe'].filter((name) => rig.root.getObjectByName(name)?.visible === true);
    expect(shown()).toEqual([]);
    rig.setWorkTool('pick');
    rig.play('quarry', 0);
    expect([rig.currentClipName, shown()]).toEqual(['Quarry_Loop', ['attire_iron_pick']]);
    rig.setWorkTool('axe');
    rig.play('chop', 0);
    expect([rig.currentClipName, shown()]).toEqual(['Fell_Loop', ['attire_iron_axe']]);
    rig.setWorkTool(null);
    expect(shown()).toEqual([]);
    rig.dispose();
  });
});
