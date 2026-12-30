import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { ESPLANADES, planLooseStones } from '../src/model/defs/esplanades';
import { esplanadeStrokes, trackStrokes, TroddenGround } from '../src/rendering/TroddenGround';

const PLAN = {
  tracks: [{ points: [[20, 20] as const, [60, 20] as const], width: 4 }],
  stony: [{ points: [[20, 50] as const, [40, 50] as const], width: 16 }],
  pale: [{ points: [[70, 70] as const, [80, 70] as const], width: 10 }],
};
const piece = (x: number, z: number) => ({ at: { x, z }, half: { x: 3, z: 3 }, yaw: 0 });

describe('esplanades', () => {
  it('wears a track only between two pieces that stand', () => {
    expect(trackStrokes(PLAN, [piece(14, 20)])).toHaveLength(0);
    expect(trackStrokes(PLAN, [piece(14, 20), piece(66, 20)])).toHaveLength(1);
  });

  it('keeps each kind of ground in its own channel', () => {
    const ground = new TroddenGround(96, () => false, 384);
    ground.set('esplanade', esplanadeStrokes(PLAN));
    const { data } = ground.texture.image as { data: Uint8Array };
    const texel = (x: number, z: number) => [...data.slice((z * 4 * 384 + x * 4) * 4, (z * 4 * 384 + x * 4) * 4 + 4)];
    expect(texel(30, 50)[2]).toBeGreaterThan(150);
    expect(texel(75, 70)[3]).toBeGreaterThan(150);
    expect(texel(30, 50).filter((v) => v > 0)).toHaveLength(1);
    expect(ground.at(30, 50)).toEqual({ trodden: 0, tilled: 0 });
  });

  it('scatters the same small stones each time, off taken ground', () => {
    const stones = planLooseStones(PLAN.stony, 7, (x) => x > 35);
    expect(stones.length).toBeGreaterThan(10);
    expect(stones).toEqual(planLooseStones(PLAN.stony, 7, (x) => x > 35));
    for (const { x, z, species, scale } of stones) {
      expect(x).toBeLessThanOrEqual(35);
      expect(Math.abs(z - 50)).toBeLessThanOrEqual(16 * 0.6);
      expect(['pebble', 'gravel']).toContain(species);
      expect(scale).toBeLessThanOrEqual(2);
    }
  });

  it('belongs to missions with natural light, inside their map, with a colour for each ground', () => {
    for (const [site, plan] of Object.entries(ESPLANADES)) {
      const mission = MISSIONS.find((m) => m.layout?.site?.id === site && m.atmosphere?.naturalLight);
      expect(mission, site).toBeDefined();
      const earths = mission!.atmosphere!.naturalLight!.ground!;
      if (plan.stony.length) expect(earths.stony, site).toBeDefined();
      if (plan.pale.length) expect(earths.pale, site).toBeDefined();
      for (const { points } of [...plan.tracks, ...(plan.roads ?? []), ...plan.stony, ...plan.pale]) {
        expect(points.length).toBeGreaterThan(1);
        for (const v of points.flat()) expect(v > 0 && v < mission!.map!.size!).toBe(true);
      }
    }
  });
});
