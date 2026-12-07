import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { AUTHORED_SITES, getAuthoredSite } from '../src/model/defs/sites';
import { colonialCityBlockers } from '../src/model/defs/colonialCity';
import { citySkirtBlockers } from '../src/model/defs/cityFabric';
import {
  TUPAC_TRINCHERA_GATE,
  TUPAC_VIVERES,
  TUPAC_WORKS_LAYOUT,
  tupacWorksBlockers,
} from '../src/model/defs/tupacWorks';
import { CivId, HistoricalPeriod, UnitKind } from '../src/core/types';

const AMARU = MISSIONS.find((m) => m.id === 'm7_tupac_amaru')!;
const goal = (id: string) => AMARU.objectives.find((o) => o.id === id)!;

describe('La Gran Rebelión', () => {
  it('raises the provisions and the siege line as phases of its own site', () => {
    expect(AMARU.modelMission).toBe(true);
    expect(AMARU.map.size).toBe(256);
    expect(AMARU.period).toBe(HistoricalPeriod.VICEROYALTY);
    expect(AMARU.playerCiv).toBe(CivId.INCA);
    const site = getAuthoredSite(AMARU.layout?.site?.id)!;
    expect(site.id).toBe('colonial_site');
    expect(site.phases?.phases).toEqual(['alzamiento', 'acopio', 'cerco_obras', 'cerco']);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['colonial_church', 'tupac_viveres', 'tupac_trincheras']);
    // The siege line's card appears when Act III starts the works, not before.
    expect(site.heritageSince).toEqual({ tupac_trincheras: 'cerco_obras' });
    const phases = AMARU.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(phases).toEqual(['acopio', 'cerco_obras', 'cerco']);
    expect(TUPAC_WORKS_LAYOUT.filter((p) => p.asset === 'pirca_works').every((p) => p.phaseAssets?.cerco)).toBe(true);
  });

  it('plays four acts: the rising, Sangarará, the siege line, the retreat', () => {
    expect(goal('a1_cuartel').kind).toBe('build');
    expect(goal('a1_viveres')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      count: 350,
      heritageId: 'tupac_viveres',
      requires: 'a1_cuartel',
    });
    expect(goal('a1_acopio')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'acopio' });
    expect(goal('a1_acopio').consume).toEqual({ resource: 'food', perSecond: 1.5 });
    expect(goal('a2_sangarara')).toMatchObject({ kind: 'reach', requires: 'a1_acopio' });
    expect(goal('a2_batalla')).toMatchObject({ kind: 'hold', minUnits: 4, time: 75 });
    expect(goal('a3_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      heritageId: 'tupac_trincheras',
      requires: 'a2_batalla',
    });
    expect(goal('a3_trincheras')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'cerco' });
    expect(goal('a3_sostener')).toMatchObject({ kind: 'hold', minUnits: 4, requires: 'a3_trincheras' });
    expect(goal('a4_retirada')).toMatchObject({ kind: 'reach', entityTag: 'tupac_amaru', requires: 'a3_sostener' });
    expect(goal('bonus_micaela').optional).toBe(true);
    // Every act goal after the first waits for its act; the deliveries outweigh the starting stock.
    for (const o of AMARU.objectives.filter((o) => o.id !== 'a1_cuartel' && o.id !== 'bonus_micaela')) {
      expect(o.hidden, o.id).toBe(true);
    }
    expect(AMARU.startingResources.food).toBeLessThan(350);
    expect(AMARU.startingResources.stone).toBeLessThan(300);
    const acts = AMARU.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
  });

  it('keeps the royalists on authored waves that answer the works and the acts', () => {
    expect(AMARU.enemy.active).toBe(false);
    const waves = AMARU.triggers.filter((t) => t.effects.some((fx) => fx.type === 'wave'));
    for (const t of waves) expect(t.condition.type, t.id).toBe('objective');
    // A party tests the siege works while the crew raises them: the work turn is guarded.
    const probe = AMARU.triggers.find((t) => t.id === 't_tanteo')!;
    expect(probe.condition).toEqual({ type: 'objective', objectiveId: 'a3_trincheras', state: 'activate' });
  });

  it('draws the works clear of the city and its fabric', () => {
    const city = [...colonialCityBlockers(AUTHORED_SITES.colonial_site.anchor), ...citySkirtBlockers('colonial_site')];
    const overlaps = (a: { x: number; z: number; w: number; d: number }, b: typeof a, pad: number) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;
    for (const w of tupacWorksBlockers()) {
      for (const b of city) expect(overlaps(w, b, 1), `${w.since ?? w.until ?? ''} vs city`).toBe(false);
    }
    // The pits dug 2.7 m in front of the parapets (towards the city) stay off the houses too.
    for (const b of city) {
      const pits = { x: TUPAC_TRINCHERA_GATE.x - 3.2, z: TUPAC_TRINCHERA_GATE.z, w: 2.6, d: 30 };
      expect(overlaps(pits, b, 0), `pits vs ${b.x},${b.z}`).toBe(false);
    }
    // The provisions at Tungasuca, by the rebel camp; the siege line east of the city, facing it.
    expect(TUPAC_VIVERES.x).toBeGreaterThan(AUTHORED_SITES.colonial_site.anchor.x + 100);
    expect(TUPAC_TRINCHERA_GATE.x).toBeGreaterThan(AUTHORED_SITES.colonial_site.anchor.x + 40);
  });

  it('teaches the cuartel, the provisions and guarding the diggers', () => {
    expect(tutorialForMission('m7_tupac_amaru')!.steps.map((s) => s.id)).toEqual(['cuartel', 'viveres', 'trincheras']);
  });
});
