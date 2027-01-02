import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { m6ChimuInca } from '../src/campaign/defs/missions/m6_chimu_inca';
import { CHIMU_CREWS } from '../src/model/defs/chimuCity';
import {
  CHIMU_ACEQUIA,
  CHIMU_CROSSINGS,
  CHIMU_NEW_ACEQUIA,
  CHIMU_NEW_CROSSINGS,
  CHIMU_SOWN,
} from '../src/model/defs/chimuSite';
import { wadesCanal } from '../src/model/defs/canal';
import { lungeBack, meleeStep } from '../src/rendering/meleeStance';
import { impactLook } from '../src/rendering/ProjectileView';
import { stretchSea } from '../src/rendering/Water';
import { distanceToPath } from '../src/util/math';

describe('the acequias of Chimu', () => {
  it('have crossings that lie on their channels, and the mission lays them', () => {
    for (const c of CHIMU_CROSSINGS) expect(distanceToPath(c.x, c.z, CHIMU_ACEQUIA)).toBeLessThan(0.5);
    for (const c of CHIMU_NEW_CROSSINGS) expect(distanceToPath(c.x, c.z, CHIMU_NEW_ACEQUIA)).toBeLessThan(0.5);
    const canal = m6ChimuInca.layout!.canal!;
    expect(canal.crossings).toHaveLength(CHIMU_CROSSINGS.length);
    expect(canal.branches![0]!.crossings).toHaveLength(CHIMU_NEW_CROSSINGS.length);
  });

  it('are never waded by the people drawn on a route', () => {
    for (const [name, { route }] of Object.entries(CHIMU_CREWS))
      for (let i = 1; i < route.length; i++)
        for (let t = 0; t <= 1; t += 0.02) {
          const x = route[i - 1]!.x + (route[i]!.x - route[i - 1]!.x) * t;
          const z = route[i - 1]!.z + (route[i]!.z - route[i - 1]!.z) * t;
          expect(wadesCanal(CHIMU_ACEQUIA, 2.2, CHIMU_CROSSINGS, x, z), `${name} at ${x}, ${z}`).toBe(false);
        }
  });

  it('the captives of Huarmey wait apart from one another', () => {
    const seats = CHIMU_CREWS.captives.stations;
    expect(CHIMU_CREWS.captives.phases.cautivos).toBe(seats.length);
    for (const [i, a] of seats.entries())
      for (const b of seats.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.1);
    const sown = (x: number, z: number) => CHIMU_SOWN.some((f) => Math.hypot((x - f.x) / f.rx, (z - f.z) / f.rz) < 1);
    for (const a of seats) expect(sown(a.x, a.z)).toBe(false);
  });
});

describe('a fight as it is drawn', () => {
  it('puts two men at arm’s length without moving them far from where the match has them', () => {
    const [a, b] = [
      { x: 10, z: 5 },
      { x: 10.8, z: 5 },
    ];
    const [sa, sb] = [meleeStep(a, b), meleeStep(b, a)];
    expect(b.x + sb.x - (a.x + sa.x)).toBeCloseTo(1.85);
    expect(Math.abs(sa.x)).toBeLessThanOrEqual(0.6);
    expect(meleeStep(a, { x: 13, z: 5 })).toEqual({ x: 0, z: 0 });
    expect(meleeStep(a, a)).toEqual({ x: 0, z: 0 });
  });

  it('keeps a quarter of the lunge of a strike, and nothing once the fight is over', () => {
    const back = lungeBack({ x: 0, z: -0.8 }, { x: 0, z: 0.4 });
    expect(back.z).toBeCloseTo(0.6);
    expect(back.x).toBeCloseTo(0);
    expect(lungeBack({ x: 0, z: 0.3 }, { x: 0, z: 0.4 }).z).toBeCloseTo(0);
    expect(lungeBack({ x: 0, z: -0.8 }, { x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });

  it('shows a flash for gunpowder only', () => {
    expect(impactLook('sling_stone', false)).toEqual(impactLook('arrow', false));
    expect(impactLook('sling_stone', false).size).toBeLessThan(impactLook('bullet', false).size);
    expect(impactLook('howitzer_shell', true).color).toBe(0xffaa55);
  });
});

describe('the open sea', () => {
  it('runs on to the west without moving the water of the map', () => {
    const geo = new THREE.PlaneGeometry(1000, 1000, 10, 10).rotateX(-Math.PI / 2);
    const before = geo.getAttribute('position').clone();
    stretchSea(geo, 500, 1880);
    const after = geo.getAttribute('position');
    let west = 0;
    for (let i = 0; i < after.count; i++) {
      west = Math.min(west, after.getX(i));
      if (before.getX(i) > -500 + 1 && Math.abs(before.getZ(i)) < 499) {
        expect(after.getX(i)).toBe(before.getX(i));
        expect(after.getZ(i)).toBe(before.getZ(i));
      }
    }
    expect(west).toBe(-1880);
  });
});
