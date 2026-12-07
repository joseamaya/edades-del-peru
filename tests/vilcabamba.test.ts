import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import {
  VILCABAMBA_FARDOS,
  VILCABAMBA_GALGAS,
  VILCABAMBA_WORKS_LAYOUT,
  vilcabambaWorksBlockers,
} from '../src/model/defs/vilcabambaWorks';
import { VILCABAMBA_REFUGE_ANCHOR, vilcabambaRefugeBlockers } from '../src/model/defs/wariChancaCity';
import { CivId, HistoricalPeriod, UnitKind } from '../src/core/types';

const VILCABAMBA = MISSIONS.find((m) => m.id === 'm_vilcabamba')!;
const goal = (id: string) => VILCABAMBA.objectives.find((o) => o.id === id)!;

describe('El último Inca', () => {
  it('raises the galgas and the court cargo as phases of its own site', () => {
    expect(VILCABAMBA.modelMission).toBe(true);
    expect(VILCABAMBA.map.size).toBe(256);
    expect(VILCABAMBA.period).toBe(HistoricalPeriod.VICEROYALTY);
    expect(VILCABAMBA.playerCiv).toBe(CivId.INCA);
    const site = getAuthoredSite(VILCABAMBA.layout?.site?.id)!;
    expect(site.id).toBe('vilcabamba_site');
    expect(site.phases?.phases).toEqual(['huayna', 'galgas', 'carga', 'fardos']);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['vilcabamba_galgas', 'vilcabamba_fardos']);
    // The cargo's card appears when the court starts to make it up, not before.
    expect(site.heritageSince).toEqual({ vilcabamba_fardos: 'carga' });
    const phases = VILCABAMBA.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(phases).toEqual(['galgas', 'carga', 'fardos']);
    expect(VILCABAMBA_WORKS_LAYOUT.find((p) => p.asset === 'fardos_works')?.phaseAssets).toEqual({ fardos: 'fardos' });
  });

  it('plays four acts: the galgas, Huayna Pucará, the cargo and the evacuation, the flight', () => {
    expect(goal('a1_piedra')).toMatchObject({
      kind: 'deliver',
      resource: 'stone',
      count: 250,
      heritageId: 'vilcabamba_galgas',
    });
    expect(goal('a1_galgas')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'galgas' });
    expect(goal('a1_galgas').consume).toEqual({ resource: 'food', perSecond: 1.5 });
    expect(goal('a2_huayna')).toMatchObject({ kind: 'hold', minUnits: 6, time: 75, requires: 'a1_galgas' });
    expect(goal('a3_maiz')).toMatchObject({
      kind: 'deliver',
      resource: 'food',
      count: 300,
      heritageId: 'vilcabamba_fardos',
    });
    expect(goal('a3_fardos')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER, afterPhase: 'fardos' });
    expect(goal('a3_evacua')).toMatchObject({ kind: 'reach', requires: 'a3_fardos' });
    expect(goal('a3_senderos').optional).toBe(true);
    expect(goal('a4_huida')).toMatchObject({ kind: 'hold', minUnits: 5, requires: 'a3_evacua' });
    expect(goal('obj_curi').kind).toBe('protect');
    // Every act goal after the first waits for its act; the deliveries outweigh the starting stock.
    for (const o of VILCABAMBA.objectives.filter((o) => o.id !== 'a1_piedra' && o.id !== 'obj_curi')) {
      expect(o.hidden, o.id).toBe(true);
    }
    expect(VILCABAMBA.startingResources.stone).toBeLessThan(250);
    expect(VILCABAMBA.startingResources.food).toBeLessThan(300);
    // The way out is a march from the porters, not inside their circle.
    const exit = goal('a3_evacua');
    const front = goal('a3_fardos').pos!;
    expect(Math.hypot(exit.pos!.dx - front.dx, exit.pos!.dz - front.dz)).toBeGreaterThan(exit.radius! + 8);
    const acts = VILCABAMBA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto I',
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    // The refuge burns as the court leaves it, not before.
    expect(VILCABAMBA.fires?.every((f) => f.objectiveId === 'a3_evacua')).toBe(true);
  });

  it('keeps the expedition on authored waves that answer the works and the acts', () => {
    expect(VILCABAMBA.enemy.attacks).toBe(false);
    expect(VILCABAMBA.enemy.economy).toBe(false);
    const waves = VILCABAMBA.triggers.filter((t) => t.effects.some((fx) => fx.type === 'wave'));
    for (const t of waves) expect(t.condition.type, t.id).toBe('objective');
    // A probe at the galgas crew, and Cañari scouts at the porters: each work turn is guarded.
    for (const [id, work] of [
      ['t_probe', 'a1_galgas'],
      ['t_canaris', 'a3_fardos'],
    ] as const) {
      const t = VILCABAMBA.triggers.find((tr) => tr.id === id)!;
      expect(t.condition).toEqual({ type: 'objective', objectiveId: work, state: 'activate' });
    }
  });

  it('draws the works clear of the refuge and its roads', () => {
    const refuge = vilcabambaRefugeBlockers();
    const overlaps = (a: { x: number; z: number; w: number; d: number }, b: typeof a) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
    for (const w of vilcabambaWorksBlockers()) {
      for (const r of refuge) expect(overlaps(w, r), `${w.since ?? ''} vs refuge`).toBe(false);
    }
    // The galgas stand north of the refuge, the cargo south-west of its gate.
    expect(VILCABAMBA_GALGAS.z).toBeLessThan(VILCABAMBA_REFUGE_ANCHOR.z - 15);
    expect(VILCABAMBA_FARDOS.z).toBeGreaterThan(VILCABAMBA_REFUGE_ANCHOR.z + 15);
  });

  it('teaches supplying the ridge, the pucará, guarding the porters and the escape route', () => {
    expect(tutorialForMission('m_vilcabamba')!.steps.map((s) => s.id)).toEqual([
      'galgas',
      'huayna',
      'fardos',
      'evacua',
    ]);
  });
});
