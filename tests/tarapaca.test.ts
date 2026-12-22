import { describe, expect, it } from 'vitest';
import { UnitKind } from '../src/core/types';
import { mTarapaca } from '../src/campaign/defs/missions/m_tarapaca';
import { getAuthoredSite } from '../src/model/defs/sites';
import { blockersCover } from './site-blockers';

const distance = (a: { dx: number; dz: number }, b: { dx: number; dz: number }): number =>
  Math.hypot(a.dx - b.dx, a.dz - b.dz);

describe('Tarapacá battle contract', () => {
  it('is a one-day battle: no generic base, economy or opening crew on either side', () => {
    expect(mTarapaca.start.playerBase).toBe(false);
    expect(mTarapaca.start.enemyBase).toBe(false);
    expect(mTarapaca.start.openingUnits).toBe(false);
    expect(mTarapaca.enemy.economy).toBe(false);
    expect(mTarapaca.enemy.attacks).toBe(false);
    expect(mTarapaca.allowedBuildings).toEqual([]);
    // The army lives off its short rations and the oasis: the rancho and the convoy are gathered.
    expect(mTarapaca.startingResources).toEqual({ food: 60, wood: 0, silver: 0, stone: 0 });
    expect(mTarapaca.start.units?.find((u) => u.kind === UnitKind.WORKER)?.count).toBe(6);
    expect(mTarapaca.start.buildings?.map((b) => b.tag)).toEqual(['cuartel_tarapaca', 'chacra', 'chacra']);
  });

  it('keeps the named roster and the historical labels', () => {
    const roster = (mTarapaca.start.units ?? []).reduce((sum, u) => sum + (u.count ?? 1), 0);
    expect(roster).toBeGreaterThanOrEqual(12);
    expect(mTarapaca.start.units?.some((u) => u.tag === 'caceres')).toBe(true);
    expect(mTarapaca.unitNames?.[UnitKind.REPUBLICA_DEFENSOR]).toBe('Defensor de Tarapacá');
    expect(mTarapaca.commanderNotes?.buendia).toContain('no es una unidad del mapa');
    // His card must say he stays in the rear: sending him with the assault is how the mission is lost.
    expect(mTarapaca.commanderNotes?.caceres).toMatch(/retaguardia/i);
    expect(mTarapaca.commanderNotes?.caceres).toMatch(/no lo lleves al asalto/i);
    // The commander card must not label Cáceres with the other campaign while he fights here.
    expect(mTarapaca.commanderRoles?.caceres).toBe('Perú · Tarapacá');
    const act = mTarapaca.triggers.find((t) => t.id === 't_pueblo')?.effects.find((e) => e.type === 'act');
    expect(act?.type).toBe('act');
    if (act?.type === 'act') expect(act.text).not.toContain('antes de que lleguen');
  });

  it('posts the protected commander behind the line', () => {
    const units = mTarapaca.start.units ?? [];
    const caceres = units.find((u) => u.tag === 'caceres')!;
    for (const unit of units.filter((u) => !u.tag)) {
      expect(caceres.dz, 'Cáceres must not stand in front of the line').toBeGreaterThan(unit.dz);
    }
  });

  it('marches every enemy column in from outside the objective', () => {
    const waves = mTarapaca.triggers
      .flatMap((t) => t.effects)
      .filter((e): e is Extract<typeof e, { type: 'wave' }> => e.type === 'wave');
    expect(waves).toHaveLength(3);
    for (const wave of waves) {
      expect(wave.spawn, 'every wave has an explicit spawn origin').toBeDefined();
      expect(distance(wave.spawn!, wave.pos), 'a wave does not spawn on its objective').toBeGreaterThan(30);
      expect(wave.target, 'every enemy wave marches to a target').toBeDefined();
    }
    const opening = mTarapaca.triggers.find((t) => t.id === 't_apertura');
    // Contact waits for the briefing window instead of starting three seconds into the mission.
    expect(opening?.condition).toEqual({ type: 'time', seconds: 20 });
  });

  it('only takes the heights once the Chilean column is cleared', () => {
    const heights = mTarapaca.objectives.find((o) => o.id === 'a2_alturas')!;
    expect(heights.kind).toBe('reach');
    expect(heights.clearEnemies, 'a reconquest is not a walk-in').toBe(true);
    expect(heights.radius).toBeGreaterThanOrEqual(18);
    expect(heights.clearRadius, 'the clear check is wider than the reach radius').toBeGreaterThan(heights.radius!);
  });

  it('makes Pachica a real march and puts Arica to the north', () => {
    const pachica = mTarapaca.objectives.find((o) => o.id === 'a2_pachica')!;
    const village = mTarapaca.objectives.find((o) => o.id === 'a1_pueblo')!;
    expect(distance(pachica.pos!, village.pos!)).toBeGreaterThan((pachica.radius ?? 0) + 40);
    const aArica = mTarapaca.objectives.find((o) => o.id === 'a4_retirada')!;
    expect(aArica.pos!.dz).toBeLessThan(village.pos!.dz - 60);
    // The army may be spent when the heights are held; the retreat is the commander's, as in the Breña.
    expect(aArica.entityTag, 'the retreat must name Cáceres').toBe('caceres');
  });

  it('gives the heights a parapet and the ground an Atacama palette', () => {
    const site = getAuthoredSite('tarapaca_site')!;
    expect(site.terrain.palette).toBe('atacama');
    // The village is the battlefield: its plaza and the east approach stay walkable while the kit's
    // houses, crest parapet and Pachica corral block from the same layout.
    expect(blockersCover(site.blockers, 96, 168), 'the village plaza must stay walkable').toBe(false);
    expect(blockersCover(site.blockers, 106, 168), 'the east approach must stay walkable').toBe(false);
    expect(blockersCover(site.blockers, 160, 123), 'the crest has its parapet').toBe(true);
    expect(blockersCover(site.blockers, 198, 158), 'Pachica has its corral').toBe(true);
    expect(mTarapaca.layout?.terrain?.flats?.map((f) => f.name)).not.toContain('Alturas');
    expect(mTarapaca.mapOverrides?.resources?.scatter).toBe(0);
    expect(mTarapaca.mapOverrides?.culturalLandscape).toBeNull();
  });
});
