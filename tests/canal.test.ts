import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { HERITAGE_BUILDINGS } from '../src/model/defs/heritage';
import { CARAL_RIVER, caralLength } from '../src/model/defs/sites';
import { canalIrrigationAt } from '../src/model/defs/canal';
import { buildCanalGeometry, CANAL_BANK_LIFT, CANAL_WATER_LIFT } from '../src/rendering/canal';
import { canalEdgeHalfWidth } from '../src/model/defs/canal';
import { distanceToPolyline, type XZPoint } from '../src/util/math';

const CARAL = MISSIONS.find((mission) => mission.id === 'm1_caral')!;
const SIZE = CARAL.map.size;

/** Caral's authored canal in world metres. */
function canalPath(): { x: number; z: number }[] {
  return (CARAL.layout?.canal?.path ?? []).map((p) => ({ x: p.x * SIZE, z: p.z * SIZE }));
}

describe('Caral communal canal', () => {
  it('takes water from the Supe and runs inland to the fields', () => {
    const path = canalPath();
    expect(path.length).toBeGreaterThanOrEqual(4);
    const intake = path[0];
    const river = CARAL_RIVER.path as readonly XZPoint[];
    // The intake starts in the river channel, so the water visibly comes from the Supe.
    expect(distanceToPolyline(intake.x, intake.z, river)).toBeLessThan(CARAL_RIVER.halfWidth);
    // The trace runs downstream across the floodplain, away from the river and up the valley from Áspero
    // (the coast is the map's west edge; Áspero's huaca stands near x 50, z 185).
    const end = path[path.length - 1];
    expect(end.z).toBeGreaterThan(intake.z + 40);
    expect(distanceToPolyline(end.x, end.z, river)).toBeGreaterThan(distanceToPolyline(intake.x, intake.z, river) + 10);
    for (const point of path) expect(Math.hypot(point.x - 50, point.z - 185)).toBeGreaterThan(40);
    // Past the intake the whole trace runs on the left (Caral) bank.
    expect(Math.min(...path.slice(1).map((point) => point.x))).toBeGreaterThan(caralLength(70));
  });

  it('irrigates along the whole trace and nowhere else', () => {
    const path = canalPath();
    for (const point of path) expect(canalIrrigationAt(path, point.x, point.z)).toBeGreaterThan(0.9);
    const a = path[1];
    const b = path[2];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    expect(canalIrrigationAt(path, mid.x + nx, mid.z + nz)).toBeGreaterThan(0);
    expect(canalIrrigationAt(path, mid.x + nx * 3, mid.z + nz * 3)).toBe(0);
    expect(canalIrrigationAt(path, 200, 200)).toBe(0);
  });

  it('leaves no open water where the channel runs under a building', () => {
    const path = [
      { x: 0, z: 0 },
      { x: 30, z: 0 },
    ];
    const covered = (x: number) => x > 10 && x < 20;
    const geometry = buildCanalGeometry(path, 2, () => 0, -Infinity, covered)!;
    const xs = (geo: { index: any; getAttribute(name: string): any }): number[] =>
      Array.from(geo.index.array as ArrayLike<number>, (i) => geo.getAttribute('position').getX(i));
    expect(xs(geometry.water).filter((x) => x > 10.1 && x < 19.9)).toEqual([]);
    expect(xs(geometry.water).some((x) => x > 25)).toBe(true);
    // Slabs roof it, below the height of any paving.
    const roof = xs(geometry.banks).filter((x) => x > 12 && x < 18);
    expect(roof.length).toBeGreaterThan(0);
  });

  it('builds a channel between berms that follows the relief downstream', () => {
    const path = canalPath();
    const height = (x: number, z: number) => 2 + x * 0.05 + Math.sin(z * 0.2) * 0.4;
    const geometry = buildCanalGeometry(path, 2.2, height);
    expect(geometry).not.toBeNull();
    const water = geometry!.water.getAttribute('position');
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < water.count; i += 2) {
      // Level across each section: both edges of the sheet at one height.
      expect(water.getY(i)).toBeCloseTo(water.getY(i + 1), 5);
      for (const k of [i, i + 1]) {
        const lift = water.getY(k) - height(water.getX(k), water.getZ(k));
        expect(lift, `water vertex ${k} sits above the ground`).toBeGreaterThan(0.05);
        expect(lift, `water vertex ${k} is not perched`).toBeLessThan(1);
      }
      min = Math.min(min, water.getY(i));
      max = Math.max(max, water.getY(i));
    }
    expect(max - min, 'the water runs down the relief, not at one height').toBeGreaterThan(0.5);

    // The berms rise above the water and stay inside the footprint placement keeps clear.
    const banks = geometry!.banks.getAttribute('position');
    const reach = canalEdgeHalfWidth(2.2) + 0.02;
    const trace = path.map((p) => [p.x, p.z] as const) as XZPoint[];
    let crest = -Infinity;
    for (let i = 0; i < banks.count; i++) {
      crest = Math.max(crest, banks.getY(i) - height(banks.getX(i), banks.getZ(i)));
      expect(distanceToPolyline(banks.getX(i), banks.getZ(i), trace)).toBeLessThan(reach);
    }
    expect(crest).toBeGreaterThan(CANAL_BANK_LIFT - CANAL_WATER_LIFT);
    // Earth (outer slopes and crests) and lining (inner walls) are separate material groups.
    expect(geometry!.banks.groups.length).toBe(2);
    for (const geo of Object.values(geometry!)) if (geo) expect(geo.type).not.toBe('BoxGeometry');
  });

  it('starts the channel on the bank when the intake lies in the river', () => {
    const path = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 30, z: 0 },
    ];
    // A river below the water plane (2.2) for x < 8, a bank at 3 m beyond.
    const height = (x: number) => (x < 8 ? 1 : 3);
    const geometry = buildCanalGeometry(path, 2, height, 2.2)!;
    const water = geometry.water.getAttribute('position');
    for (let i = 0; i < water.count; i++) expect(water.getX(i)).toBeGreaterThan(5);
    geometry.jambs.computeBoundingBox();
    expect(geometry.jambs.boundingBox!.min.x, 'the sluice stands on the bank').toBeGreaterThan(7);
  });

  it('does not call Caral fields andenes', () => {
    expect(HERITAGE_BUILDINGS.caral_canal.summary.toLowerCase()).not.toContain('andenes');
    expect(JSON.stringify(CARAL).toLowerCase()).not.toContain('andenes');
  });
});
