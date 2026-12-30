import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getAuthoredSite } from '../src/model/defs/sites';
import { getUnitStats } from '../src/model/defs/units';
import { campaignSpeed } from '../src/game/campaignSpeed';
import { UnitKind } from '../src/core/types';

/**
 * The model-mission pattern (`docs/design/model-mission-pattern.md` §3) fixes the scale of a rebuilt
 * mission: a 256 m map, painted ground at ~2 m per point and a worker crossing inside a fixed
 * band of game seconds (`CAMPAIGN_PACE` turns it into 80–107 real seconds). Mark a promoted mission with `modelMission: true`; the guard follows the flag, not a list.
 */
const CROSSING_MIN = 120;
const CROSSING_MAX = 160;
/**
 * The 320 m maps (§3): Caral's, Chavín's, Moche's, Wari's, Lima 1535's, Cusco 1536's and Vilcabamba's transects, the civil
 * war's road to Cusco, Lima's siege of 1821 (Callao, city and the Cieneguilla road), Yahuar Pampa's field and the four valleys of the northern war stretch over a larger map and their units walk faster, so the crossing stays in
 * the band; the 128-sample ground is painted every ~2.5 m.
 */
const PILOT_SIZES: Record<string, number> = {
  m1_caral: 320,
  m2_chavin: 320,
  m3_moche_recuay: 320,
  m4_wari: 320,
  m_tambotoco: 320,
  m5_yahuar_pampa: 320,
  m6_chimu_inca: 400,
  m6b_guerra_civil: 320,
  m_lima: 320,
  m_cusco_1536: 320,
  m_vilcabamba: 320,
  m_lima_1821: 320,
  m7_tupac_amaru: 320,
  m_junta_cusco: 320,
  m_miraflores: 320,
  m_tarapaca: 320,
  m_brena: 320,
  m9_guerra_pacifico: 320,
  m8_independencia: 320,
};

describe('model-mission scale', () => {
  for (const mission of MISSIONS.filter((m) => m.modelMission)) {
    const size = PILOT_SIZES[mission.id] ?? 256;
    it(`${mission.id} keeps the ${size} m map, 2 m ground and crossing band`, () => {
      expect(mission.map.size, `${mission.id} map size`).toBe(size);

      const siteId = mission.layout?.site?.id;
      expect(siteId, `${mission.id} has no authored site`).toBeTruthy();
      const site = getAuthoredSite(siteId!)!;
      // A mission may override its site's field (Phase 1/2); the scale rules follow what the mission runs.
      const field = mission.layout?.site?.heightField ?? site.heightField!;
      expect(field.worldSize, `${mission.id} heightfield world size`).toBe(size);
      // 128 samples is the floor; an eroded relief may paint on 256 so the paint follows its gullies (§3).
      expect(field.ground?.size, `${mission.id} painted ground samples`).toBeGreaterThanOrEqual(128);
      const groundStep = field.worldSize / ((field.ground?.size ?? 0) - 1);
      expect(groundStep, `${mission.id} painted ground spacing`).toBeLessThanOrEqual(2.1 * (size / 256));

      const base = getUnitStats(UnitKind.WORKER, mission.startingEra).speed;
      const speed = campaignSpeed(UnitKind.WORKER, base, mission.unitSpeedScale ?? 1);
      const crossing = mission.map.size / speed;
      expect(crossing, `${mission.id} worker crossing time`).toBeGreaterThanOrEqual(CROSSING_MIN);
      expect(crossing, `${mission.id} worker crossing time`).toBeLessThanOrEqual(CROSSING_MAX);
    });
  }

  it('marks the rebuilt model missions', () => {
    expect(MISSIONS.filter((m) => m.modelMission).map((m) => m.id)).toEqual([
      'm1_caral',
      'm2_chavin',
      'm3_moche_recuay',
      'm4_wari',
      'm_tambotoco',
      'm5_yahuar_pampa',
      'm6_chimu_inca',
      'm6b_guerra_civil',
      'm_lima',
      'm_cusco_1536',
      'm_vilcabamba',
      'm7_tupac_amaru',
      'm_junta_cusco',
      'm_lima_1821',
      'm8_independencia',
      'm_real_felipe',
      'm_tarapaca',
      'm9_guerra_pacifico',
      'm_miraflores',
      'm_brena',
    ]);
  });
});
