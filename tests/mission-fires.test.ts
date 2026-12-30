import { CUSCO_1536_PLACES } from '../src/model/defs/cusco1536Valley';
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CUSCO_CITY_FIRES, CUSCO_CITY_LAYOUT } from '../src/model/defs/cuscoCity';
import { VILCABAMBA_1572_FIRES, VILCABAMBA_1572_LAYOUT } from '../src/model/defs/vilcabamba1572Works';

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

  it('burns at Vilcabamba only what its people burned: the stores and the house of the Sun', () => {
    const roofs = (mission('m_vilcabamba').fires ?? []).filter((f) => f.height > 1);
    expect(new Set(roofs.map((f) => f.objectiveId))).toEqual(new Set(['a4_quema_depositos', 'a4_quema_sol']));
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
  it('burns on the buildings themselves', () => {
    for (const [asset, fires] of [
      ['deposito', VILCABAMBA_1572_FIRES.depositos],
      ['casa_sol', VILCABAMBA_1572_FIRES.casaSol],
    ] as const) {
      const built = VILCABAMBA_1572_LAYOUT.filter((p) => p.asset === asset);
      expect(fires.length).toBeGreaterThan(0);
      for (const f of fires)
        expect(Math.min(...built.map((b) => Math.hypot(b.x - f.pos.dx, b.z - f.pos.dz)))).toBeLessThan(10);
    }
  });
});
