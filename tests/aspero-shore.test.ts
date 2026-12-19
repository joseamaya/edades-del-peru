import { describe, expect, it } from 'vitest';
import { caralCoastX, planAsperoShore, planCaralPoolReeds, type CaralValleyQuery } from '../src/model/defs/caralValley';

/** The sea west of the authored coastline, plus one marsh pool behind the beach. */
const POOL = { x: 50, z: 288, r: 5 };
const inPool = (x: number, z: number) => Math.hypot(x - POOL.x, z - POOL.z) < POOL.r;

function shoreQuery(overrides: Partial<CaralValleyQuery> = {}): CaralValleyQuery {
  return {
    isWater: (x, z) => x < caralCoastX(z) || inPool(x, z),
    isBuildable: () => true,
    getSlope: () => 0,
    isReserved: () => false,
    ...overrides,
  };
}

const BASE = { x: 52.5, z: 215 };

describe("Áspero's beach camps", () => {
  it('lays nets, a rack and a shell heap on the strand, clear of the surf', () => {
    const q = shoreQuery();
    const camp = planAsperoShore(7, BASE, q);
    expect(planAsperoShore(7, BASE, q)).toEqual(camp);
    expect(camp.filter((p) => p.kind === 'fishing_net').length).toBeGreaterThanOrEqual(6);
    expect(camp.some((p) => p.kind === 'drying_rack')).toBe(true);
    expect(camp.some((p) => p.kind === 'shell_pile')).toBe(true);
    for (const p of camp) {
      const fromSea = p.x - caralCoastX(p.z);
      expect(fromSea, `${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThanOrEqual(3);
      expect(fromSea).toBeLessThan(16);
      expect(Math.hypot(p.x - BASE.x, p.z - BASE.z)).toBeGreaterThanOrEqual(12);
    }
  });

  it('leaves out a piece on reserved ground instead of moving it', () => {
    const all = planAsperoShore(7, BASE, shoreQuery());
    const blocked = planAsperoShore(7, BASE, shoreQuery({ isReserved: (_x, z) => z > 160 && z < 200 }));
    expect(blocked.length).toBeLessThan(all.length);
    for (const p of blocked) expect(p.z <= 160 || p.z >= 200).toBe(true);
  });
});

describe('totora round the marsh pools', () => {
  it('rings each pool on dry ground at its edge, never in the sea or the river', () => {
    const reeds = planCaralPoolReeds(7, shoreQuery());
    expect(reeds.length).toBeGreaterThanOrEqual(8);
    for (const r of reeds) {
      expect(r.id).toBe('totora');
      expect(inPool(r.x, r.z)).toBe(false);
      const d = Math.hypot(r.x - POOL.x, r.z - POOL.z);
      expect(d).toBeLessThan(POOL.r + 2.6);
    }
  });
});
