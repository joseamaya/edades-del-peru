import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import type { TriggerEffect } from '../src/campaign/types';
import { UnitKind } from '../src/core/types';
import { getAuthoredSite } from '../src/model/defs/sites';
import { vilcabamba1572Blockers, VILCABAMBA_1572_LAYOUT } from '../src/model/defs/vilcabamba1572Works';

const VILCABAMBA = MISSIONS.find((m) => m.id === 'm_vilcabamba')!;
const goal = (id: string) => VILCABAMBA.objectives.find((o) => o.id === id)!;
const effects = VILCABAMBA.triggers.flatMap((t) => t.effects);
const of = <T extends TriggerEffect['type']>(type: T) =>
  effects.filter((fx): fx is Extract<TriggerEffect, { type: T }> => fx.type === type);

describe('El último Inca', () => {
  it('gathers nothing, builds nothing and trains no one', () => {
    expect([VILCABAMBA.allowedUnits, VILCABAMBA.allowedBuildings, VILCABAMBA.allowedTechs]).toEqual([[], [], []]);
    expect(VILCABAMBA.objectives.filter((o) => ['gather', 'deliver', 'build', 'train'].includes(o.kind))).toEqual([]);
  });

  it('pays every delay of the first three acts with time on the last night', () => {
    const night = goal('a4_noche');
    expect(night.time).toBe(80);
    const paid = night.moreTime!;
    expect(paid.map((d) => d.id)).toEqual([
      'a1_tramo_1',
      'a1_tramo_2',
      ...[1, 2, 3].map((n) => `a2_golpe_${n}`),
      'a2_canaris',
      'a3_soltar',
      ...[1, 2, 3].map((n) => `a3_tramo_${n}`),
      'a4_rebato',
    ]);
    // The reward each goal announces is the time it gives.
    for (const { id, seconds } of paid) {
      const o = goal(id);
      if (o.reward) expect(o.reward, id).toContain(`${seconds} segundos`);
    }
  });

  it('puts no rider in the column: the expedition entered on foot', () => {
    const riders = new Set<UnitKind>([UnitKind.CAVALRY, UnitKind.HUSSAR, UnitKind.REALISTA_DRAGON]);
    const kinds = [...of('wave'), ...of('reinforce')].flatMap((fx) => fx.units.map((u) => u.kind));
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds.filter((k) => riders.has(k))).toEqual([]);
  });

  it('lets the boulders of Huayna Pucará fall on an empty road', () => {
    const release = VILCABAMBA.triggers.filter(
      (t) => t.condition.type === 'objective' && t.condition.objectiveId === 'a3_soltar',
    );
    expect(release.length).toBeGreaterThan(0);
    const strikes = release.flatMap((t) => t.effects.filter((fx) => fx.type === 'strike'));
    for (const fx of strikes) if (fx.type === 'strike') expect(fx.damage ?? 0).toBe(0);
  });

  it('takes the Inca alive, whatever the player did, and shows no execution', () => {
    expect(VILCABAMBA.fates?.tupac_amaru_i).toBe('untouchable');
    expect(goal('a5_prenden').optional).toBe(false);
    expect(goal('a4_gente').optional).toBe(false);
  });

  it('draws the city, the fort and the longhouse of the river, none on top of another', () => {
    const site = getAuthoredSite('vilcabamba_site')!;
    expect(site.blockers).toEqual(vilcabamba1572Blockers());
    const assets = new Set(VILCABAMBA_1572_LAYOUT.map((p) => p.asset));
    for (const asset of ['casa_inca', 'casa_sol', 'deposito', 'buhios', 'fuerte', 'bohio_manari', 'galgas'])
      expect(assets, asset).toContain(asset);
  });

  it('teaches the ambush, the rock, the night and the river', () => {
    expect(tutorialForMission('m_vilcabamba')!.steps.map((s) => s.id)).toEqual([
      'trampas',
      'emboscada',
      'pena',
      'ultima_noche',
      'rio',
    ]);
  });
});
