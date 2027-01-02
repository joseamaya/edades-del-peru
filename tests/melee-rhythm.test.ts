import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { addMeleeClips } from '../src/rendering/meleeClips';
import { blowDelay } from '../src/rendering/meleeRhythm';

describe('the beat of a melee', () => {
  it('spreads over a whole turn the blows of a line that struck at once', () => {
    const delays = Array.from({ length: 40 }, (_, i) => blowDelay(i + 1, i + 101, 1, 1.5));
    for (const d of delays) {
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d, 'before the next blow is dealt').toBeLessThan(1.5);
    }
    for (let third = 0; third < 3; third++)
      expect(delays.filter((d) => Math.floor(d / 0.45) === third).length, `third ${third}`).toBeGreaterThan(5);
  });

  it('has two rivals answer each other instead of striking together', () => {
    for (let i = 0; i < 40; i++) {
      const gap = Math.abs(blowDelay(i, i + 50, 3, 1) - blowDelay(i + 50, i, 3, 1)) / 0.9;
      expect(Math.min(gap, 1 - gap)).toBeGreaterThan(0.3);
    }
  });

  it('joins each blow and its recovery in one clip', () => {
    const clip = (name: string, seconds: number, from: number, to: number): THREE.AnimationClip =>
      new THREE.AnimationClip(name, seconds, [new THREE.NumberKeyframeTrack('a.x', [0, seconds], [from, to])]);
    const clips = new Map([['Sword_Regular_A', clip('Sword_Regular_A', 0.4, 0, 1)]]);
    addMeleeClips(clips, [
      clip('Sword_Regular_A_Rec', 1, 1, 0),
      clip('Sword_Regular_B', 0.5, 0, 2),
      clip('Sword_Regular_B_Rec', 1, 2, 0),
    ]);
    const swing = clips.get('Swing_A')!;
    expect(swing.duration).toBeCloseTo(1.4);
    expect([...swing.tracks[0]!.times].map((t) => Number(t.toFixed(2)))).toEqual([0, 0.4, 1.4]);
    expect([...swing.tracks[0]!.values]).toEqual([0, 1, 0]);
  });

  it('leaves a figure without the pack with its plain swing', () => {
    const clips = new Map<string, THREE.AnimationClip>([['Sword_Regular_A', new THREE.AnimationClip('a', 1, [])]]);
    addMeleeClips(clips, []);
    expect([...clips.keys()]).toEqual(['Sword_Regular_A']);
  });
});
