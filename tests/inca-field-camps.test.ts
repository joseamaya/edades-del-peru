import { afterEach, describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { setAutoStart, type Game } from '../src/core/Game';
import { BuildingKind } from '../src/core/types';
import { CHIMU_ALLIES_CAMP, CHIMU_SANTA_CAMP, CHIMU_SOWN, CHIMU_TENTS } from '../src/model/defs/chimuSite';
import { fieldCampBlockers, type FieldCamp } from '../src/model/defs/fieldCamp';
import { CHIMU_CREWS, chimuCityBlockers } from '../src/model/defs/chimuCity';
import {
  QUIPAIPAN_CREWS,
  QUIPAIPAN_HUASCAR,
  QUIPAIPAN_TENTS,
  quipaipanTentBlockers,
  quipaipanWorksBlockers,
} from '../src/model/defs/quipaipanCamp';
import { insideSiteBlocker } from '../src/model/defs/sites';
import { headlessMission } from './headless';

let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

const solid = (camp: FieldCamp) => {
  const blockers = fieldCampBlockers(camp);
  return (p: { x: number; z: number }, pad = 0) => blockers.some((b) => insideSiteBlocker(b, p.x, p.z, pad));
};

describe('the tents of the Inca armies in the field', () => {
  for (const [id, camps] of [
    ['m6_chimu_inca', CHIMU_TENTS],
    ['m6b_guerra_civil', QUIPAIPAN_TENTS],
  ] as const) {
    it(`lodges ${id} in tents that stand clear of the people, the buildings and the trees`, () => {
      const g = (game = headlessMission(id));
      const def = MISSIONS.find((m) => m.id === id)!;
      expect(def.buildingModels?.[BuildingKind.CENTER]?.type).toBe('chiefs_tent');
      expect(def.buildingModels?.[BuildingKind.HOUSE]?.type).toBe('camp_tent');
      // The opening base is raised before the mission starts, and already takes its tents.
      expect(g.makeBuildContext(0).buildingModels).toEqual(def.buildingModels);
      // Nothing of stone among the tents.
      const kinds = new Set([...g.buildings.values()].filter((b) => b.owner === 0).map((b) => b.kind));
      expect(kinds).toEqual(new Set([BuildingKind.CENTER, BuildingKind.HOUSE]));
      const things = [
        ...[...g.units.values()].map((o) => ({ name: `unit ${o.kind}`, x: o.pos.x, z: o.pos.z, pad: 0.7 })),
        ...[...g.buildings.values()].map((o) => ({ name: `building ${o.kind}`, x: o.pos.x, z: o.pos.z, pad: 2 })),
        ...[...g.resourceNodes.values()].map((o) => ({ name: `node ${o.type}`, x: o.pos.x, z: o.pos.z, pad: 0.5 })),
      ];
      for (const [name, camp] of Object.entries(camps)) {
        const inside = solid(camp);
        expect(
          things.filter((t) => inside(t, t.pad)).map((t) => t.name),
          name,
        ).toEqual([]);
        // Neither tree nor grass grows through the cloth.
        for (const { x, z } of [...camp.tents, ...('chief' in camp && camp.chief ? [camp.chief] : [])])
          for (const dx of [-2, 0, 2])
            for (const dz of [-2, 0, 2]) expect(g.isCleared(x + dx, z + dz), `${name} ${x},${z}`).toBe(true);
        // On ground level enough to pitch a tent.
        for (const { x, z } of camp.tents) {
          const heights = [-2, 0, 2].flatMap((dx) => [-2, 0, 2].map((dz) => g.terrain.getHeight(x + dx, z + dz)));
          expect(Math.max(...heights) - Math.min(...heights), `${name} ${x},${z}`).toBeLessThan(1);
        }
      }
    });
  }

  it('seats the people of the camps by their fires, on open ground, and never a soldier among them', () => {
    const crews = [
      [QUIPAIPAN_CREWS.camp, QUIPAIPAN_TENTS.captains],
      [CHIMU_CREWS.princeCamp, CHIMU_TENTS.prince],
      [CHIMU_CREWS.alliesCamp, CHIMU_TENTS.allies],
      [CHIMU_CREWS.santaCamp, CHIMU_TENTS.santa],
    ] as const;
    const blockers = [...quipaipanTentBlockers(), ...quipaipanWorksBlockers()];
    for (const [crew, camp] of crews) {
      expect(crew.stations).toHaveLength(camp.hearths.length * 2);
      const blocked = camp === QUIPAIPAN_TENTS.captains ? blockers : chimuCityBlockers();
      const legs = crew.route.slice(1).flatMap((b, i) => {
        const a = crew.route[i]!;
        return Array.from({ length: 21 }, (_, k) => ({
          x: a.x + ((b.x - a.x) * k) / 20,
          z: a.z + ((b.z - a.z) * k) / 20,
        }));
      });
      for (const p of [...crew.stations, ...legs])
        expect(
          blocked.some((b) => insideSiteBlocker(b, p.x, p.z, 0.3)),
          `${p.x},${p.z}`,
        ).toBe(false);
    }
  });

  it('pitches no tent on the sown fields of the northern valleys', () => {
    for (const { tents } of Object.values(CHIMU_TENTS))
      for (const t of tents)
        for (const f of CHIMU_SOWN)
          expect(Math.abs(t.x - f.x) > f.rx + 1.5 || Math.abs(t.z - f.z) > f.rz + 1.5, `${t.x},${t.z}`).toBe(true);
  });

  it('leaves open the ground where the goals are held and where the companies form', () => {
    for (const [camp, centre] of [
      [CHIMU_TENTS.allies, CHIMU_ALLIES_CAMP],
      [CHIMU_TENTS.santa, CHIMU_SANTA_CAMP],
      [QUIPAIPAN_TENTS.huascar, QUIPAIPAN_HUASCAR],
    ] as const) {
      const inside = solid(camp);
      for (let a = 0; a < 16; a++) {
        const p = { x: centre.x + Math.sin(a) * 4, z: centre.z + Math.cos(a) * 4 };
        expect(inside(p, 0.7)).toBe(false);
      }
    }
    const huascar = solid(QUIPAIPAN_TENTS.huascar);
    for (let dx = -34; dx <= -2; dx += 2)
      for (let dz = -34; dz <= 18; dz += 2)
        expect(huascar({ x: QUIPAIPAN_HUASCAR.x + dx, z: QUIPAIPAN_HUASCAR.z + dz }, 0.7), `${dx},${dz}`).toBe(false);
  });
});
