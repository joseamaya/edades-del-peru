import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getAuthoredSite } from '../src/model/defs/sites';

const authoredIds = MISSIONS.filter((m) => m.id !== 'm1_caral').map((m) => m.id);
const BASE_MARGIN = 0.1;
const BASE_MAX = 0.9;

describe('campaign authored geography', () => {
  it('every non-Caral mission has a fixed base and a geographic feature', () => {
    for (const id of authoredIds) {
      const mission = MISSIONS.find((m) => m.id === id)!;
      const layout = mission.layout;
      expect(layout, `${id} has no layout`).toBeDefined();
      expect(layout!.base, `${id} has no authored base`).toBeDefined();
      expect(layout!.base!.x, `${id} base x outside map`).toBeGreaterThan(BASE_MARGIN);
      expect(layout!.base!.x, `${id} base x outside map`).toBeLessThan(BASE_MAX);
      expect(layout!.base!.z, `${id} base z outside map`).toBeGreaterThan(BASE_MARGIN);
      expect(layout!.base!.z, `${id} base z outside map`).toBeLessThan(BASE_MAX);

      const site = getAuthoredSite(layout!.site?.id);
      const features = [
        layout!.setpiece ? 'setpiece' : null,
        layout!.terrain?.river ? 'river' : null,
        layout!.terrain?.flats?.length ? 'flats' : null,
        layout!.canal ? 'canal' : null,
        layout!.decor ? 'decor' : null,
        MISSIONS.find((m) => m.id === id)?.markers?.some((k) => k.kind === 'brook') ? 'brook' : null,
        // A plaza by the sea, with ships that come and go (Arica).
        MISSIONS.find((m) => m.id === id)?.markers?.some((k) => k.kind === 'steamer') ? 'sea' : null,
        // An authored site owns its own heightfield, river and fords (Chavín).
        site?.heightField?.river ? 'site-river' : null,
        // ...or the mission's own heightfield does (the civil war's Cotabamba).
        layout!.site?.heightField?.river ? 'mission-river' : null,
      ].filter(Boolean);
      expect(features.length, `${id} only has a procedural map`).toBeGreaterThan(0);
      const named = [
        layout!.terrain?.river?.name,
        ...(layout!.terrain?.flats?.map((flat) => flat.name) ?? []),
        layout!.canal?.name,
        site?.label,
      ].filter(Boolean);
      expect(named.length, `${id} geography is unnamed`).toBeGreaterThan(0);
    }
  });

  it('pins every save-repair phase to the authored site plan', () => {
    for (const mission of MISSIONS) {
      const site = getAuthoredSite(mission.layout?.site?.id);
      for (const objective of mission.objectives) {
        if (!objective.afterPhase) continue;
        expect(site, `${mission.id}/${objective.id} has no authored site`).toBeDefined();
        expect(site!.phases?.phases, `${mission.id}/${objective.id} afterPhase`).toContain(objective.afterPhase);
      }
    }
  });

  it('pins the documented local features', () => {
    const byId = (id: string) => MISSIONS.find((m) => m.id === id)!;
    expect(
      getAuthoredSite(byId('m2_chavin').layout?.site?.id)?.heightField?.river,
      'Chavín keeps its authored Huachecsa–Mosna channels',
    ).toBeDefined();
    expect(byId('m4_wari').layout?.terrain?.flats?.length).toBeGreaterThan(0);
    expect(byId('m6_chimu_inca').layout?.canal).toBeDefined();
    expect(byId('m_cusco_1536').layout?.site?.id).toBe('cusco_inca_site');
    expect(byId('m_vilcabamba').layout?.site?.id).toBe('vilcabamba_site');
    expect(byId('m9_guerra_pacifico').layout?.site?.id).toBe('arica_site');
    expect(byId('m6b_guerra_civil').layout?.site?.id).toBe('quipaipan_site');
    expect(byId('m_lima_1821').layout?.site?.id).toBe('lima_1821_site');
    expect(byId('m_real_felipe').layout?.site?.id).toBe('real_felipe_site');
    expect(byId('m_tarapaca').layout?.site?.id).toBe('tarapaca_site');
    expect(byId('m_miraflores').layout?.site?.id).toBe('miraflores_site');
    expect(byId('m_brena').layout?.site?.id).toBe('brena_site');
    expect(byId('m8_independencia').layout?.terrain?.flats?.length).toBeGreaterThan(0);
  });

  it('places later enemy openings at their authored sites, away from the player base', () => {
    for (const id of [
      'm3_moche_recuay',
      'm5_yahuar_pampa',
      'm6_chimu_inca',
      'm6b_guerra_civil',
      'm_cusco_1536',
      'm_vilcabamba',
      'm7_tupac_amaru',
      'm8_independencia',
      'm_lima_1821',
      'm_real_felipe',
      'm_tarapaca',
      'm_miraflores',
      'm_brena',
    ]) {
      const layout = MISSIONS.find((m) => m.id === id)!.layout!;
      expect(layout.enemyBase, `${id} enemyBase`).toBeDefined();
      const distance = Math.hypot(layout.enemyBase!.x - layout.base!.x, layout.enemyBase!.z - layout.base!.z);
      expect(distance, `${id} enemy opening too close`).toBeGreaterThan(0.25);
    }
  });

  it('keeps Caral on its authored sacred-site model', () => {
    const caral = MISSIONS.find((m) => m.id === 'm1_caral')!;
    expect(caral.layout?.setpiece).toBeUndefined();
    expect(caral.layout?.site?.id).toBe('caral_site');
    // The authored transect heightfield carves the sea, the Supe and its mouth.
    expect(caral.map.size).toBe(320);
    expect(caral.layout?.site?.buildKeepout?.length).toBe(4);
    const base = caral.layout!.base!;
    for (const rect of caral.layout!.site!.buildKeepout!) {
      expect(Math.abs(base.x - rect.x) > rect.rx || Math.abs(base.z - rect.z) > rect.rz).toBe(true);
    }
  });
});
