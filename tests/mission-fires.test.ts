import { CUSCO_1536_PLACES } from '../src/model/defs/cusco1536Valley';
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CUSCO_CITY_FIRES, CUSCO_CITY_LAYOUT } from '../src/model/defs/cuscoCity';
import { VILCABAMBA_REFUGE_FIRES, VILCABAMBA_REFUGE_LAYOUT } from '../src/model/defs/wariChancaCity';

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('documented mission fires', () => {
  it('burns the Cusco by quarters, and leaves the refuge standing', () => {
    const fires = mission('m_cusco_1536').fires ?? [];
    const roofs = fires.filter((f) => f.height > 1);
    expect(new Set(roofs.map((f) => f.objectiveId))).toEqual(
      new Set(['a1_quema_colcampata', 'a1_quema_coracora', 'a1_arde']),
    );
    const { suntur } = CUSCO_1536_PLACES;
    for (const f of roofs) expect(Math.hypot(f.pos.dx - suntur.x, f.pos.dz - suntur.z)).toBeGreaterThan(12);
  });

  it('burns the Vilcabamba refuge during the evacuation', () => {
    const fires = mission('m_vilcabamba').fires ?? [];
    expect(fires.length).toBeGreaterThan(0);
    expect(fires.every((fire) => fire.objectiveId === 'a3_evacua')).toBe(true);
  });
});

describe('Cusco fire placement', () => {
  it('burns on buildings the kit actually places, not on empty ground', () => {
    const placed = new Set(CUSCO_CITY_LAYOUT.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`));
    for (const fire of CUSCO_CITY_FIRES) {
      expect(placed.has(`${fire.pos.dx.toFixed(2)},${fire.pos.dz.toFixed(2)}`)).toBe(true);
      expect(fire.height).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('Vilcabamba fire placement', () => {
  it('burns the refuge longhouses the kit places, not the open valley', () => {
    const rooms = new Set(
      VILCABAMBA_REFUGE_LAYOUT.filter((p) => p.asset === 'room').map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`),
    );
    expect(VILCABAMBA_REFUGE_FIRES.length).toBe(rooms.size);
    for (const fire of VILCABAMBA_REFUGE_FIRES) {
      expect(rooms.has(`${fire.pos.dx.toFixed(2)},${fire.pos.dz.toFixed(2)}`)).toBe(true);
      expect(fire.height).toBeGreaterThanOrEqual(3);
    }
    const lit = mission('m_vilcabamba').fires?.map((fire) => fire.pos);
    expect(lit).toEqual(VILCABAMBA_REFUGE_FIRES.map((fire) => fire.pos));
  });
});
