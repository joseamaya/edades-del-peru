import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import { colonialCityBlockers } from '../src/model/defs/colonialCity';
import { citySkirtBlockers } from '../src/model/defs/cityFabric';
import { TUPAC_CUSCO, TUPAC_SIZE } from '../src/model/defs/tupacValley';
import { TUPAC_VIVERES, TUPAC_WALL_RUNS, tupacWorksBlockers } from '../src/model/defs/tupacWorks';
import { unitModelAsset } from '../src/model/defs/modelAssets';
import { CivId, Era, HistoricalPeriod, UnitKind } from '../src/core/types';

const AMARU = MISSIONS.find((m) => m.id === 'm7_tupac_amaru')!;
const goal = (id: string) => AMARU.objectives.find((o) => o.id === id)!;
const effects = (id: string) => AMARU.triggers.find((t) => t.id === id)!.effects;

describe('La Gran Rebelión', () => {
  it('ruins the church and raises the wall as phases of its own site', () => {
    expect(AMARU.modelMission).toBe(true);
    expect(AMARU.map.size).toBe(TUPAC_SIZE);
    expect(AMARU.period).toBe(HistoricalPeriod.VICEROYALTY);
    expect(AMARU.playerCiv).toBe(CivId.INCA);
    const site = getAuthoredSite(AMARU.layout?.site?.id)!;
    expect(site.id).toBe('colonial_site');
    expect(site.phases?.phases).toEqual(['alzamiento', 'sangarara', 'muro_obras', 'muro']);
    expect(site.heritageProxies.map((p) => p.id)).toEqual([
      'colonial_church',
      'tupac_viveres',
      'tupac_obraje',
      'tupac_muro',
    ]);
    expect(site.heritageSince).toEqual({ tupac_muro: 'muro_obras' });
    const phases = AMARU.triggers.flatMap((t) =>
      t.effects.flatMap((fx) => (fx.type === 'site_phase' ? [fx.phase] : [])),
    );
    expect(phases).toEqual(['sangarara', 'muro_obras', 'muro']);
  });

  it('plays five acts', () => {
    const acts = AMARU.triggers.flatMap((t) => t.effects.flatMap((fx) => (fx.type === 'act' ? [fx.kicker] : [])));
    expect(acts.map((k) => k.split(' ·')[0])).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    expect(goal('a1_obraje')).toMatchObject({ kind: 'destroy', entityTag: 'guardia_obraje' });
    expect(goal('a3_viveres')).toMatchObject({ kind: 'deliver', resource: 'food', heritageId: 'tupac_viveres' });
    expect(goal('a5_muro')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, raisesPhase: 'muro' });
    expect(goal('a5_diego')).toMatchObject({ kind: 'reach', entityTag: 'diego_cristobal' });
    // The larder has to be filled: the opening stock does not pay for the march.
    expect(AMARU.startingResources.food).toBeLessThan(goal('a3_viveres').count!);
  });

  it('offers the two decisions of the sources, and closes the way not taken', () => {
    for (const [group, ids] of [
      ['iglesia', ['a2_esperar', 'a2_atacar']],
      ['vanguardia', ['a4_contener', 'a4_atacar']],
    ] as const) {
      expect(AMARU.objectives.filter((o) => o.group === group).map((o) => o.id)).toEqual(ids);
      for (const id of ids) expect(goal(id)).toMatchObject({ kind: 'signal', call: expect.any(Object) });
    }
    const failed = (id: string) =>
      effects(id).flatMap((fx) => (fx.type === 'objective' && fx.state === 'fail' ? [fx.objectiveId] : []));
    expect(failed('t_esperar')).toContain('a2_atacar');
    expect(failed('t_atacar')).toContain('a2_esperar');
    expect(failed('t_contener')).toEqual(['a4_atacar', 'a4_vanguardia']);
    expect(failed('t_atacar_vanguardia')).toEqual(['a4_contener', 'a4_sostener']);
  });

  it('never rewards the fire in the church, and never makes a target of those who leave it', () => {
    const gifts = effects('t_polvora').filter(
      (fx) => fx.type === 'resources' || (fx.type === 'wave' && fx.owner === 0),
    );
    expect(gifts).toEqual([]);
    expect(AMARU.fates?.salen).toBe('untouchable');
    expect(AMARU.bystanders).toContainEqual({ tag: 'salen' });
    // Nobody can strike the Indians of the vanguard unless the player chooses to.
    expect(AMARU.bystanders).toContainEqual({ tag: 'vanguardia', until: 'a4_atacar' });
  });

  it('leaves the capture and the executions to the epilogue', () => {
    const said = AMARU.triggers.flatMap((t) => t.effects.flatMap((fx) => ('text' in fx ? [fx.text] : [])));
    for (const line of said) expect(line).not.toMatch(/ejecut|descuartiz|18 de mayo/i);
    expect(AMARU.victory).toContain('18 de mayo de 1781');
  });

  it('dresses nobody of 1780 as the army of the Inca', () => {
    const look = (kind: UnitKind, civ: CivId, tag = '') =>
      unitModelAsset(kind, Era.VICEROYALTY, civ, 1, undefined, tag, 'm7_tupac_amaru')?.variant;
    expect(look(UnitKind.INCA_SLINGER, CivId.INCA)).toBe('rebelde_slinger_m');
    expect(look(UnitKind.INCA_WARRIOR, CivId.REALISTAS)).toBe('rebelde_soldier_m');
  });

  it('draws the works clear of the city and leaves the gap of the wall open', () => {
    const city = [...colonialCityBlockers(TUPAC_CUSCO), ...citySkirtBlockers('colonial_site')];
    for (const w of tupacWorksBlockers())
      for (const b of city)
        expect(
          Math.abs(w.x - b.x) < (w.w + b.w) / 2 + 1 && Math.abs(w.z - b.z) < (w.d + b.d) / 2 + 1,
          `${w.x},${w.z} vs city`,
        ).toBe(false);
    expect(TUPAC_VIVERES.x).toBeGreaterThan(TUPAC_CUSCO.x + 100);
    expect(TUPAC_WALL_RUNS).toHaveLength(2);
  });

  it('teaches the pack trains, the exits, the larder and the wall', () => {
    expect(tutorialForMission('m7_tupac_amaru')!.steps.map((s) => s.id)).toEqual([
      'recuas',
      'telas',
      'salidas',
      'viveres',
      'muro',
    ]);
  });
});
