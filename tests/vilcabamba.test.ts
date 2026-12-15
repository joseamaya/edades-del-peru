import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { getAuthoredSite } from '../src/model/defs/sites';
import {
  VILCABAMBA_FARDOS,
  VILCABAMBA_GALGAS,
  VILCABAMBA_PHASE_PLAN,
  VILCABAMBA_WORKS_LAYOUT,
  vilcabambaWorksBlockers,
} from '../src/model/defs/vilcabambaWorks';
import { VILCABAMBA_REFUGE_ANCHOR, vilcabambaRefugeBlockers } from '../src/model/defs/wariChancaCity';
import { BuildingKind, CivId, HistoricalPeriod, UnitKind } from '../src/core/types';

const VILCABAMBA = MISSIONS.find((m) => m.id === 'm_vilcabamba')!;
const goal = (id: string) => VILCABAMBA.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => VILCABAMBA.triggers.find((t) => t.id === id)!;

describe('El último Inca', () => {
  it('raises the galgas and the court cargo as phases of its own site', () => {
    expect(VILCABAMBA.modelMission).toBe(true);
    expect(VILCABAMBA.map.size).toBe(320);
    expect(VILCABAMBA.period).toBe(HistoricalPeriod.VICEROYALTY);
    expect(VILCABAMBA.playerCiv).toBe(CivId.INCA);
    const site = getAuthoredSite(VILCABAMBA.layout?.site?.id)!;
    expect(site.id).toBe('vilcabamba_site');
    expect(site.phases?.phases).toEqual(['huayna', 'galgas_obras', 'galgas', 'carga', 'fardos_obras', 'fardos']);
    expect(VILCABAMBA_PHASE_PLAN.phases).toEqual(site.phases?.phases);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['vilcabamba_galgas', 'vilcabamba_fardos']);
    // The cargo's card appears when the court starts to make it up, not before.
    expect(site.heritageSince).toEqual({ vilcabamba_fardos: 'carga' });
    const phases = VILCABAMBA.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(phases).toEqual(['galgas_obras', 'galgas', 'carga', 'fardos_obras', 'fardos']);
    expect(VILCABAMBA_WORKS_LAYOUT.find((p) => p.asset === 'fardos_works')?.phaseAssets).toEqual({ fardos: 'fardos' });
  });

  it('gathers into the depot and builds by work turns: no hand-over at the works', () => {
    // The two old deliveries are gone: no objective takes materials to a field card.
    expect(VILCABAMBA.objectives.filter((o) => o.kind === 'deliver')).toEqual([]);
    expect(goal('a1_piedra')).toMatchObject({ kind: 'gather', stockpile: { stone: 250, wood: 40 } });
    expect(goal('a3_viveres')).toMatchObject({ kind: 'gather', stockpile: { food: 360, wood: 80 } });
    for (const [id, materials, afterPhase] of [
      ['a1_galgas_obras', { stone: 125, wood: 20 }, 'galgas_obras'],
      ['a1_galgas', { stone: 125, wood: 20 }, 'galgas'],
      ['a3_fardos_obras', { food: 150, wood: 40 }, 'fardos_obras'],
      ['a3_fardos', { food: 150, wood: 40 }, 'fardos'],
    ] as const) {
      const o = goal(id);
      expect(o.kind, id).toBe('hold');
      expect(o.unitKind, id).toBe(UnitKind.WORKER);
      expect(o.consume?.store, id).toBe(BuildingKind.MILL);
      expect(o.consume?.materials, id).toEqual(materials);
      expect(o.raisesPhase, id).toBe(afterPhase);
      expect(o.afterPhase, id).toBe(afterPhase);
      expect(o.awaitsCall, id).toBe(true);
      expect(o.startsAt?.heritageId, id).toBe(id.startsWith('a1') ? 'vilcabamba_galgas' : 'vilcabamba_fardos');
    }
    // The court's depot is the store the turns pay from.
    expect(VILCABAMBA.start.buildings?.some((b) => b.kind === BuildingKind.MILL && b.tag === 'deposito')).toBe(true);
    expect(VILCABAMBA.buildingDropTypes?.[BuildingKind.MILL]).toEqual(['food', 'wood', 'stone']);
    // Every turn that spends materials names the depot as its store.
    for (const o of VILCABAMBA.objectives) {
      if (o.consume?.materials) expect(o.consume.store, o.id).toBe(BuildingKind.MILL);
    }
    // The stock was not enough: the stores start below what the works ask.
    expect(VILCABAMBA.startingResources.stone).toBeLessThan(250);
    expect(VILCABAMBA.startingResources.food).toBeLessThan(360);
    expect(VILCABAMBA.startingResources.wood).toBeLessThan(80);
  });

  it('plays four acts: the galgas, Huayna Pucará, the cargo and the evacuation, the flight', () => {
    expect(goal('a2_acceso')).toMatchObject({ kind: 'hold', clearEnemies: true, requires: 'a1_galgas' });
    expect(goal('a2_soltar')).toMatchObject({ kind: 'hold', unitKind: UnitKind.WORKER });
    expect(goal('a2_huayna')).toMatchObject({
      kind: 'hold',
      minUnits: 5,
      clearEnemies: true,
      requiresAll: ['a2_acceso', 'a2_soltar'],
    });
    // The boulders can be released before the access is cleared, and the two optional plays pay off.
    expect(goal('a2_soltar').requires).toBeUndefined();
    for (const [id, triggerId] of [
      ['a2_cresta', 't_cresta'],
      ['a2_ruta', 't_ruta'],
    ] as const) {
      expect(goal(id).optional, id).toBe(true);
      const t = trigger(triggerId);
      expect(t.condition).toEqual({ type: 'objective', objectiveId: id, state: 'completed' });
      expect(
        t.effects.some((fx) => fx.type === 'reinforce'),
        `${id} reward`,
      ).toBe(true);
    }
    expect(goal('a2_repliegue')).toMatchObject({ kind: 'hold', minUnits: 4, requires: 'a2_huayna' });
    // The boulders are a real strike on the column, not only a narrated line.
    const soltar = trigger('t_soltar');
    expect(soltar.condition).toEqual({ type: 'objective', objectiveId: 'a2_soltar', state: 'completed' });
    const strike = soltar.effects.find((fx) => fx.type === 'strike');
    expect(strike).toMatchObject({ type: 'strike', radius: 18, damage: 100 });
    expect(soltar.effects.some((fx) => fx.type === 'withdraw')).toBe(true);
    // The court leaves as a column, not as one unit reaching a point.
    expect(goal('a3_evacua')).toMatchObject({ kind: 'hold', minUnits: 4, requires: 'a3_fardos' });
    expect(goal('a4_vado')).toMatchObject({ kind: 'hold', clearEnemies: true, requires: 'a3_evacua' });
    expect(goal('a4_huida')).toMatchObject({ kind: 'hold', minUnits: 3, requires: 'a4_reagrupa' });
    expect(goal('a4_reagrupa').kind).toBe('hold');
    expect(goal('obj_curi')).toMatchObject({ kind: 'protect', optional: true });
    expect(goal('a3_senderos').optional).toBe(true);
    expect(goal('a4_retaguardia').optional).toBe(true);
    // Every act goal after the first waits for its act; the works outweigh the starting stock.
    for (const o of VILCABAMBA.objectives.filter((o) => o.id !== 'a1_piedra' && o.id !== 'obj_curi')) {
      expect(o.hidden, o.id).toBe(true);
    }
    // The way out is a march from the porters, not inside their circle.
    const exit = goal('a3_evacua');
    const front = goal('a3_fardos').pos!;
    expect(Math.hypot(exit.pos!.dx - front.dx, exit.pos!.dz - front.dz)).toBeGreaterThan(exit.radius! + 8);
    const acts = VILCABAMBA.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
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
      ['t_probe', 'a1_galgas_obras'],
      ['t_canaris', 'a3_fardos_obras'],
    ] as const) {
      const t = trigger(id);
      expect(t.condition).toEqual({ type: 'objective', objectiveId: work, state: 'activate' });
    }
    // The column marches in order and plays a period tactic instead of scattering.
    const column = trigger('t_columna').effects.find((fx) => fx.type === 'wave');
    expect(column).toMatchObject({ type: 'wave', formation: 'column' });
    if (column?.type === 'wave') expect(column.tactic?.kind).toBe('volley');
    // No wave pops in mid-map: every one names an entry point and a destination.
    for (const t of waves) {
      for (const fx of t.effects) {
        if (fx.type !== 'wave') continue;
        expect(fx.spawn, `${t.id} spawn`).toBeDefined();
        expect(fx.target ?? fx.pos, `${t.id} destination`).toBeDefined();
      }
    }
  });

  it('does not put invented lines in the mouth of the historical cast', () => {
    // No documented quote exists for the court's words in this episode: everything is narration.
    const spoken = VILCABAMBA.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'dialogue' && fx.speaker !== undefined),
    );
    expect(spoken).toEqual([]);
    expect(VILCABAMBA.narrator).toBe('Vilcabamba');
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

  it('teaches supplying the depot, the pucará, guarding the porters and the escape route', () => {
    expect(tutorialForMission('m_vilcabamba')!.steps.map((s) => s.id)).toEqual([
      'galgas',
      'huayna',
      'fardos',
      'evacua',
    ]);
  });
});
