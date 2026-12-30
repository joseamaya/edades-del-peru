import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CHANCA_HEIGHTMAP_SIZE } from '../src/model/defs/chancaHeightmap';
import { YAHUAR_MAP_SIZE } from '../src/model/defs/chancaSite';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { KANCHA_PAD, YAHUAR_COURT, YAHUAR_INTICANCHA, YAHUAR_KANCHAS } from '../src/model/defs/yahuarCusco';
import {
  YAHUAR_GROUND,
  YAHUAR_GROUND_VARIANT,
  YAHUAR_HEIGHTMAP,
  YAHUAR_ROCKS,
} from '../src/model/defs/yahuarHeightmap';
import {
  YAHUAR_CARMENCA_HILL,
  YAHUAR_SACSAYHUAMAN,
  YAHUAR_SITE_HEIGHTMAP,
  yahuarProtection,
} from '../src/model/defs/yahuarRelief';
import { MAX_WALKABLE_SLOPE } from '../src/game/Pathfinding';
import { terrainSlope } from '../src/util/math';

const N = CHANCA_HEIGHTMAP_SIZE;
const height = (x: number, z: number) => {
  const fx = (x / YAHUAR_MAP_SIZE) * (N - 1);
  const fz = (z / YAHUAR_MAP_SIZE) * (N - 1);
  const x0 = Math.min(N - 2, Math.floor(fx));
  const z0 = Math.min(N - 2, Math.floor(fz));
  const tx = fx - x0;
  const tz = fz - z0;
  // The field the mission plays: the Cusco relief with the generator's eroded hills.
  const at = (ix: number, iz: number) => YAHUAR_HEIGHTMAP[iz * N + ix]!;
  const a = at(x0, z0) + (at(x0 + 1, z0) - at(x0, z0)) * tx;
  const b = at(x0, z0 + 1) + (at(x0 + 1, z0 + 1) - at(x0, z0 + 1)) * tx;
  return a + (b - a) * tz;
};
const slope = (x: number, z: number) => terrainSlope(height, x, z, 2);

const m5 = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
const base = { x: m5.layout!.base!.x * YAHUAR_MAP_SIZE, z: m5.layout!.base!.z * YAHUAR_MAP_SIZE };

describe('Yahuar Pampa relief', () => {
  it('is the site the mission samples', () => {
    const field = AUTHORED_SITES.chanca_site.heightField!;
    expect(field.heights).toBe(YAHUAR_HEIGHTMAP);
    expect(field.ground?.weights).toBe(YAHUAR_GROUND);
    expect(field.ground?.variant).toBe(YAHUAR_GROUND_VARIANT);
    expect(field.rocks).toBe(YAHUAR_ROCKS);
    expect(YAHUAR_GROUND.length).toBe(field.ground!.size ** 2 * 4);
  });

  it('adds relief only on the open hills: the protected Cusco keeps its authored heights', () => {
    const cell = YAHUAR_MAP_SIZE / (N - 1);
    let protectedCells = 0;
    let changedHills = 0;
    for (let iz = 0; iz < N; iz += 2) {
      for (let ix = 0; ix < N; ix += 2) {
        const i = iz * N + ix;
        const change = Math.abs(YAHUAR_HEIGHTMAP[i]! - YAHUAR_SITE_HEIGHTMAP[i]!);
        if (yahuarProtection(ix * cell, iz * cell) >= 1) {
          protectedCells++;
          expect(change, `protected cell ${ix},${iz}`).toBeLessThan(0.03);
        } else if (change > 0.5) changedHills++;
      }
    }
    expect(protectedCells).toBeGreaterThan(1000);
    expect(changedHills, 'the open hills gain eroded relief').toBeGreaterThan(500);
  });

  it('keeps the order of Cusco heights: Sacsayhuamán, Carmenca, the upper town, the plaza, the Inticancha', () => {
    const sacsay = height(YAHUAR_SACSAYHUAMAN.x, YAHUAR_SACSAYHUAMAN.z);
    const carmenca = height(YAHUAR_CARMENCA_HILL.x, YAHUAR_CARMENCA_HILL.z);
    const plaza = height(base.x, base.z);
    const inticancha = height(YAHUAR_INTICANCHA.x, YAHUAR_INTICANCHA.z);
    expect(plaza).toBeCloseTo(5, 1);
    expect(sacsay).toBeGreaterThan(carmenca + 5);
    expect(carmenca).toBeGreaterThan(plaza + 5);
    expect(inticancha).toBeLessThan(plaza - 1);
    // The upper town's kanchas stand above the plaza, Carmenca's higher still.
    const upper = YAHUAR_KANCHAS.filter((k) => k.centre.z < base.z - 30 && k.centre.x > 190 && k.centre.x < 240);
    expect(upper.length).toBeGreaterThanOrEqual(2);
    for (const k of upper) expect(height(k.centre.x, k.centre.z)).toBeGreaterThan(plaza);
    const carmencaTown = YAHUAR_KANCHAS.filter((k) => k.centre.x < 190 && k.centre.z < base.z - 40);
    expect(carmencaTown.length).toBeGreaterThanOrEqual(2);
    for (const k of carmencaTown) expect(height(k.centre.x, k.centre.z)).toBeGreaterThan(plaza + 3);
  });

  it('levels a platform under every kancha and keeps the plaza flat', () => {
    for (const k of YAHUAR_KANCHAS) {
      const quarter = Math.abs(Math.sin(k.rotY)) > 0.5;
      const hw = (quarter ? KANCHA_PAD.d : KANCHA_PAD.w) / 2 - 1;
      const hd = (quarter ? KANCHA_PAD.w : KANCHA_PAD.d) / 2 - 1;
      const h0 = height(k.centre.x, k.centre.z);
      for (const [dx, dz] of [
        [-hw, -hd],
        [hw, -hd],
        [-hw, hd],
        [hw, hd],
      ]) {
        expect(
          Math.abs(height(k.centre.x + dx!, k.centre.z + dz!) - h0),
          `kancha at ${k.centre.x}, ${k.centre.z}`,
        ).toBeLessThan(0.05);
      }
    }
    for (let x = base.x - 15; x <= base.x + 25; x += 5) {
      for (let z = base.z - 12; z <= base.z + 25; z += 5) expect(Math.abs(height(x, z) - 5)).toBeLessThan(0.3);
    }
  });

  it('levels the court before the House of the Sun, with a walkable way up from it and down to the gateway', () => {
    const { x: cx, z: cz, w, d } = YAHUAR_COURT;
    for (let x = cx - w / 2; x <= cx + w / 2; x += 0.7) {
      for (let z = cz - d / 2; z <= cz + d / 2; z += 0.75) {
        expect(Math.abs(height(x, z) - height(cx, cz)), `court at ${x}, ${z}`).toBeLessThan(0.05);
      }
    }
    for (let x = cx - w / 2 - 8; x <= YAHUAR_INTICANCHA.x - 10; x += 0.5) {
      expect(terrainSlope(height, x, cz, 1), `way at ${x}`).toBeLessThan(MAX_WALKABLE_SLOPE);
    }
  });

  it('leaves the columns a walkable way down from their entries to the Cusco stand', () => {
    const point = (p: { ref?: string; dx: number; dz: number }) =>
      p.ref === 'player' ? { x: base.x + p.dx, z: base.z + p.dz } : { x: p.dx, z: p.dz };
    let routes = 0;
    for (const t of m5.triggers) {
      for (const e of t.effects) {
        if (e.type !== 'wave' || !e.spawn || !e.pos) continue;
        const a = point(e.spawn as { ref?: string; dx: number; dz: number });
        const b = point(e.pos as { ref?: string; dx: number; dz: number });
        // A post stands where it is put: one step, on its own ground.
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
        for (let i = 0; i <= steps; i++) {
          const x = a.x + ((b.x - a.x) * i) / steps;
          const z = a.z + ((b.z - a.z) * i) / steps;
          expect(slope(x, z), `${t.id} at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeLessThan(MAX_WALKABLE_SLOPE);
        }
        routes++;
      }
    }
    expect(routes).toBeGreaterThanOrEqual(3);
  });

  it('brings the west of the pampa down on a gentle bank, with no pit below the valley floor', () => {
    for (let x = 62; x <= 136; x += 2) {
      for (let z = 158; z <= 222; z += 2) {
        expect(height(x, z), `floor at ${x}, ${z}`).toBeGreaterThan(2.9);
        expect(slope(x, z), `bank at ${x}, ${z}`).toBeLessThan(0.3);
      }
    }
    // The high ground and the valley keep their levels.
    expect(height(122, 180)).toBeGreaterThan(4.7);
    expect(height(74, 200)).toBeLessThan(3.5);
  });

  it('cuts the hills in walkable andenes and floods nothing', () => {
    const water = 2.2;
    let steep = 0;
    let cells = 0;
    for (let x = 150; x <= 300; x += 2) {
      for (let z = 60; z <= 260; z += 2) {
        expect(height(x, z), `${x}, ${z}`).toBeGreaterThan(water + 0.4);
        cells++;
        if (slope(x, z) > MAX_WALKABLE_SLOPE) steep++;
      }
    }
    // Only the odd crest may be too steep to climb.
    expect(steep / cells).toBeLessThan(0.01);
  });
});
