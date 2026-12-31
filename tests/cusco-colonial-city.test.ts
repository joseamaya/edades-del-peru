import { describe, expect, it } from 'vitest';
import { m7TupacAmaru } from '../src/campaign/defs/missions/m7_tupac_amaru';
import { mJuntaCusco } from '../src/campaign/defs/missions/m_junta_cusco';
import {
  CUSCO_1780_LAYOUT,
  CUSCO_1780_PLAZA,
  CUSCO_1814_LAYOUT,
  CUSCO_1814_PLAZA,
  CUSCO_CABILDO,
  cusco1780Blockers,
  cusco1814Blockers,
  cuscoStream,
} from '../src/model/defs/cuscoColonialCity';
import { AUTHORED_SITES } from '../src/model/defs/sites';

const CITIES = [
  { year: 1780, plaza: CUSCO_1780_PLAZA, layout: CUSCO_1780_LAYOUT, blockers: cusco1780Blockers() },
  { year: 1814, plaza: CUSCO_1814_PLAZA, layout: CUSCO_1814_LAYOUT, blockers: cusco1814Blockers() },
] as const;

describe.each(CITIES)('the Cusco of $year', ({ plaza, layout, blockers }) => {
  const piece = (asset: string) => layout.filter((p) => p.asset === asset);

  it('has the great buildings on the sides the sources give, turned an eighth', () => {
    const [cathedral] = piece('catedral_cusco');
    const [jesuits] = piece('compania');
    const [merced] = piece('merced');
    const [cabildo] = piece('cabildo');
    expect(cathedral!.z).toBeLessThan(plaza.z - 20);
    expect(jesuits!.x).toBeGreaterThan(plaza.x + 25);
    // La Merced and the cabildo face each other across the Regocijo, south-west of the great square.
    for (const p of [merced!, cabildo!]) {
      expect(p.x).toBeLessThan(plaza.x);
      expect(p.z).toBeGreaterThan(plaza.z + 20);
    }
    expect(cabildo!.x).toBeLessThan(merced!.x);
    expect(cabildo!.x - plaza.x).toBe(CUSCO_CABILDO.dx);
  });

  it('keeps the portales off the sides of the cathedral and the Jesuits', () => {
    const round = piece('portales').filter((p) => Math.abs(p.x - plaza.x) < 30 && Math.abs(p.z - plaza.z) < 25);
    expect(round).toHaveLength(3);
    for (const p of round) expect(p.x < plaza.x - 25 || p.z > plaza.z + 15).toBe(true);
  });

  it('stands no building in another or on the squares', () => {
    const near = (a: { x: number; w: number }, b: { x: number; w: number }) => Math.abs(a.x - b.x) < (a.w + b.w) / 2;
    const deep = (a: { z: number; d: number }, b: { z: number; d: number }) => Math.abs(a.z - b.z) < (a.d + b.d) / 2;
    // The river passes under the houses at its two ends.
    const solid = blockers.filter((b) => b.d !== cuscoStream(plaza).width);
    solid.forEach((a, i) => {
      for (const b of solid.slice(i + 1)) expect(near(a, b) && deep(a, b), `${a.x},${a.z} / ${b.x},${b.z}`).toBe(false);
    });
    const square = { ...plaza, w: 49, d: 31 };
    expect(solid.filter((b) => near(b, square) && deep(b, square))).toHaveLength(1); // the fountain
  });

  it('is crossed by its bridges only, where the river shows', () => {
    const stream = cuscoStream(plaza);
    const z = stream.path[0]!.z;
    const shut = (x: number) => blockers.some((b) => Math.abs(b.x - x) <= b.w / 2 && Math.abs(b.z - z) <= b.d / 2);
    const open = Array.from({ length: 125 }, (_, i) => plaza.x - 58 + i).filter((x) => !shut(x));
    expect(open.length).toBeGreaterThan(10);
    const slabs = (x: number) =>
      stream.crossings.some((c) => Math.abs(c.x - x) <= 1.6) ||
      stream.covered.some((c) => Math.abs(c.x - x) <= c.halfX);
    expect(open.filter((x) => !slabs(x))).toEqual([]);
  });
});

describe('the missions of the Cusco', () => {
  it('leave the barracks where they were and put the cabildo on the Regocijo', () => {
    const proxies = AUTHORED_SITES.cusco_junta_site.heritageProxies;
    expect(proxies.find((p) => p.id === 'junta_cuartel')).toMatchObject({ x: 92, z: 130 });
    expect(proxies.find((p) => p.id === 'cusco_cabildo_1814')).toMatchObject({ x: 32.5, z: 94.5 });
  });

  it('keep trees and quarries out of the city', () => {
    for (const [mission, blockers] of [
      [m7TupacAmaru, cusco1780Blockers()],
      [mJuntaCusco, cusco1814Blockers()],
    ] as const) {
      const rects = mission.layout!.site!.keepout!;
      for (const b of blockers)
        expect(
          rects.some((r) => Math.abs(b.x / 320 - r.x) <= r.rx && Math.abs(b.z / 320 - r.z) <= r.rz),
          `${mission.id} ${b.x},${b.z}`,
        ).toBe(true);
    }
  });
});
