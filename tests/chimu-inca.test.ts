import { distance2D } from '../src/util/math';
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { MISSIONS } from '../src/campaign/defs/campaign';
import type { TriggerEffect } from '../src/campaign/types';
import { getAuthoredSite, insideSiteBlocker } from '../src/model/defs/sites';
import { standsIn } from '../src/model/defs/sitePhases';
import {
  CHIMU_CITY_LAYOUT,
  CHIMU_CIUDADELAS,
  CHIMU_CIUDADELA_GATE,
  CHIMU_CREWS,
  CHIMU_PHASE_PLAN,
  chimuCityBlockers,
} from '../src/model/defs/chimuCity';
import {
  CHIMU_ALLIES_CAMP,
  CHIMU_CAPTIVES,
  CHIMU_FORTRESS,
  CHIMU_GATE,
  CHIMU_HOMAGE,
  CHIMU_HUARMEY,
  CHIMU_LITTER_HALT,
  CHIMU_NEW_ACEQUIA,
  CHIMU_ACEQUIA,
  CHIMU_PARAMONGA,
  CHIMU_PRINCE,
  CHIMU_SANTA,
  CHIMU_SANTA_CAMP,
  CHIMU_SANTA_FORD,
  CHIMU_SANTA_UPSTREAM,
  CHIMU_VALLEY,
} from '../src/model/defs/chimuSite';
import { setAutoStart, type Game } from '../src/core/Game';
import { distanceToRiver } from '../src/util/math';
import { getEducational } from '../src/campaign/defs/educational';
import { unitModelAsset } from '../src/model/defs/modelAssets';
import { headlessMission } from './headless';
import { CivId, Era, UnitKind } from '../src/core/types';

const m6 = MISSIONS.find((m) => m.id === 'm6_chimu_inca')!;
const objective = (id: string) => m6.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => m6.triggers.find((t) => t.id === id)!;
const effects = m6.triggers.flatMap((t) => t.effects);
type Wave = Extract<TriggerEffect, { type: 'wave' }>;
const waves = (id: string) => trigger(id).effects.filter((e): e is Wave => e.type === 'wave');
const men = (list: readonly Wave[]) => list.flatMap((w) => w.units).reduce((sum, u) => sum + u.count, 0);

describe('La Guerra del Norte: the ground', () => {
  const blockers = chimuCityBlockers();
  const open = (p: { x: number; z: number }, phase: string) =>
    !blockers.some((b) => standsIn(b.since, b.until, phase, CHIMU_PHASE_PLAN) && insideSiteBlocker(b, p.x, p.z, 0.8));

  it('carves four rivers of the coast, each with its fords', () => {
    const field = getAuthoredSite('chimu_site')!.heightField!;
    const rivers = [field.river!.path, ...field.river!.tributaries!];
    expect(rivers).toHaveLength(4);
    expect(field.fords!.length).toBeGreaterThanOrEqual(4);
    // North to south in the order Garcilaso goes up them: Chimu, Santa, Huarmey, Paramonga.
    const z = rivers.map((path) => path.reduce((sum, p) => sum + p[1], 0) / path.length);
    expect(z).toEqual([...z].sort((a, b) => a - b));
  });

  it('measures to the nearest of the four channels', () => {
    const river = getAuthoredSite('chimu_site')!.heightField!.river!;
    for (const path of [river.path, ...river.tributaries!]) {
      const [x, z] = path[Math.floor(path.length / 2)]!;
      expect(distanceToRiver(x, z, river)).toBeLessThan(0.01);
    }
    expect(distanceToRiver(CHIMU_PARAMONGA.x, CHIMU_PARAMONGA.z, river)).toBeGreaterThan(river.halfWidth + 5);
  });

  it('keeps every goal on open ground in every phase', () => {
    const goals = {
      CHIMU_PARAMONGA,
      CHIMU_HUARMEY,
      CHIMU_CAPTIVES,
      CHIMU_ALLIES_CAMP,
      CHIMU_SANTA,
      CHIMU_SANTA_FORD,
      CHIMU_SANTA_UPSTREAM,
      CHIMU_SANTA_CAMP,
      CHIMU_VALLEY,
      CHIMU_LITTER_HALT,
      CHIMU_HOMAGE,
      CHIMU_PRINCE,
      CHIMU_GATE,
      CHIMU_CIUDADELA_GATE,
    };
    for (const phase of CHIMU_PHASE_PLAN.phases)
      for (const [name, point] of Object.entries(goals)) expect(open(point, phase), `${name} in ${phase}`).toBe(true);
  });

  it('raises three ciudadelas, each closed but for its north doorway', () => {
    expect(CHIMU_CIUDADELAS).toHaveLength(3);
    for (const x of CHIMU_CIUDADELAS) {
      expect(open({ x, z: CHIMU_CIUDADELA_GATE.z }, 'chimor'), `doorway of ${x}`).toBe(true);
      expect(open({ x: x - 8, z: CHIMU_CIUDADELA_GATE.z }, 'chimor'), `north wall of ${x}`).toBe(false);
      expect(open({ x, z: CHIMU_CIUDADELA_GATE.z + 36 }, 'chimor'), `south wall of ${x}`).toBe(false);
    }
  });

  it('raises the fortress of Paramonga only as the trophy of the war', () => {
    const fortress = CHIMU_CITY_LAYOUT.find((p) => p.asset === 'fortaleza')!;
    expect(fortress.since).toBe('fortaleza');
    expect(open(CHIMU_FORTRESS, 'rendicion')).toBe(true);
    expect(open(CHIMU_FORTRESS, 'fortaleza')).toBe(false);
    for (const lod of [0, 1])
      expect(fs.existsSync(`src/assets/architecture/moche/moche_fortaleza_lod${lod}.glb`)).toBe(true);
  });

  it('draws the captives as people of the scene, there only until the player decides', () => {
    expect(CHIMU_CREWS.captives.phases).toEqual({ cautivos: 12 });
    expect(Object.keys(CHIMU_CREWS.freed.phases)).toContain('libres');
    expect(Object.keys(CHIMU_CREWS.freed.phases)).not.toContain('llevados');
    for (const crew of Object.values(CHIMU_CREWS))
      for (const phase of Object.keys(crew.phases)) expect(CHIMU_PHASE_PLAN.phases).toContain(phase);
  });
});

describe('La Guerra del Norte: the five acts', () => {
  it('opens with thirty-six fighters against a defended valley', () => {
    const fighters = m6.start.units!.filter((u) => u.kind !== UnitKind.WORKER);
    expect(fighters.reduce((sum, u) => sum + (u.count ?? 1), 0)).toBe(36);
    expect(objective('a1_entrada')).toMatchObject({ kind: 'hold', leadTag: 'tupac_yupanqui', clearEnemies: true });
    // Time to read the ground and form the line, on a clock the player sees.
    expect(trigger('t_primer_choque').condition).toMatchObject({ type: 'objective', objectiveId: 'a1_formar' });
    expect(objective('a1_formar')).toMatchObject({ kind: 'wait', countdown: true });
    expect(objective('a1_formar').time).toBeGreaterThanOrEqual(45);
  });

  it('names five acts and pauses only for the surrender', () => {
    const acts = effects.filter((e) => e.type === 'act');
    expect(acts.map((e) => e.kicker.split(' · ')[0])).toEqual(['Acto II', 'Acto III', 'Acto IV', 'Acto V']);
    expect(acts.filter((e) => e.pause)).toHaveLength(1);
    expect(acts[3]!.pause).toBe(true);
    expect(objective('a1_entrada').title).toContain('Acto I ·');
  });

  it('brings the two yunga lords as real troops of the player, in a dress of their own', () => {
    const allied = waves('t_acto2').filter((w) => w.owner === 0);
    expect(allied).toHaveLength(2);
    for (const wave of allied) expect(men([wave])).toBe(13);
    for (const tag of ['cuismancu', 'hombres_chuquimancu', 'parten_cuismancu']) {
      const rig = unitModelAsset(UnitKind.INCA_WARRIOR, Era.TAHUANTINSUYO, CivId.INCA, 2, 'male', tag, m6.id);
      expect(rig?.variant, tag).toBe('yungas_soldier_m');
    }
    const inca = unitModelAsset(UnitKind.INCA_WARRIOR, Era.TAHUANTINSUYO, CivId.INCA, 2, 'male', '', m6.id);
    expect(inca?.variant).not.toContain('yungas');
  });

  it('makes the captives a choice with a price on each side', () => {
    const [free, taken] = [objective('a2_libres'), objective('a2_llevados')];
    expect(free.group).toBe('cautivos');
    expect(taken.group).toBe('cautivos');
    for (const o of [free, taken]) {
      expect(o.leadTag).toBe('tupac_yupanqui');
      expect(o.reward).toBeTruthy();
    }
    // Eight allies leave when they are forbidden the captives; nobody leaves otherwise.
    const leaving = trigger('t_libres').effects.filter((e) => e.type === 'withdraw');
    expect(leaving.map((e) => e.entityTag)).toEqual(['parten_cuismancu', 'parten_chuquimancu']);
    expect(trigger('t_llevados').effects.some((e) => e.type === 'withdraw')).toBe(false);
    expect(trigger('t_llevados').effects).toContainEqual({ type: 'site_phase', phase: 'llevados' });
    // And the Santa answers with more men, or fewer.
    expect(trigger('t_vuelta3_llevados').unlessAny).toEqual(['a2_libres']);
    expect(trigger('t_vuelta3_libres').unlessAny).toEqual(['a2_llevados']);
    expect(men(waves('t_vuelta3_llevados'))).toBeGreaterThan(men(waves('t_vuelta3_libres')) + 4);
    // Each way fails the other, so the group is settled.
    expect(trigger('t_libres').effects).toContainEqual(
      expect.objectContaining({ objectiveId: 'a2_llevados', state: 'fail' }),
    );
    expect(trigger('t_llevados').effects).toContainEqual(
      expect.objectContaining({ objectiveId: 'a2_libres', state: 'fail' }),
    );
  });

  it('sets the valleys a real march apart, with a clock before each fight', () => {
    const road = [CHIMU_PARAMONGA, CHIMU_HUARMEY, CHIMU_SANTA, CHIMU_VALLEY];
    for (let i = 1; i < road.length; i++)
      expect(distance2D(road[i - 1]!.x, road[i - 1]!.z, road[i]!.x, road[i]!.z)).toBeGreaterThan(55);
    for (const id of ['a1_formar', 'a1_filas', 'a2_paso', 'a3_vispera', 'a3_paso1', 'a3_paso2', 'a3_paso3'])
      expect(objective(id), id).toMatchObject({ kind: 'wait', countdown: true });
  });

  it('has the Santa attack by two fords and come back three times', () => {
    const spawns = waves('t_santa_ataca').map((w) => w.spawn!.dx);
    expect(Math.abs(spawns[0]! - spawns[1]!)).toBeGreaterThan(60);
    expect(men(waves('t_santa_ataca'))).toBeGreaterThanOrEqual(24);
    expect(waves('t_vuelta1')).toHaveLength(1);
    // The second return comes by both fords at once.
    expect(waves('t_vuelta2')).toHaveLength(2);
    expect(waves('t_vuelta3')).toHaveLength(1);
    expect(objective('a3_rancho')).toMatchObject({ unitKind: UnitKind.WORKER, optional: true });
  });

  it('answers the host of every valley with the relief from Cusco, sooner if the prince is falling', () => {
    const host = [...waves('t_valle'), ...waves('t_ola2'), ...waves('t_ola3'), ...waves('t_ola4')];
    expect(men(host)).toBeGreaterThanOrEqual(80);
    // And the lord's own men before the city, for the counterattack.
    expect(men(waves('t_refuerzo').filter((w) => w.owner === 1))).toBe(26);
    expect(host.every((w) => w.units.every((u) => u.tag === 'hueste_chimu'))).toBe(true);
    expect(trigger('t_apuro').condition).toMatchObject({ type: 'entity_hurt', entityTag: 'tupac_yupanqui' });
    expect(men(waves('t_refuerzo').filter((w) => w.owner === 0))).toBeGreaterThanOrEqual(28);
    // Garcilaso: the men of Chimu lose heart when the relief comes. They fall back, and nobody else is called.
    expect(trigger('t_refuerzo').effects).toContainEqual(
      expect.objectContaining({ type: 'withdraw', entityTag: 'hueste_chimu', rout: true }),
    );
    for (const id of ['t_ola2', 't_ola3', 't_ola4']) expect(trigger(id).unlessAny).toEqual(['a4_aguantar']);
  });

  it('asks for men when the army is thin, and sends more of the relief when it is broken', () => {
    expect(trigger('t_pocos')).toMatchObject({
      condition: { type: 'army_below' },
      requiresAll: ['a3_frente', 'a3_flanco'],
      unlessAny: ['a3_vuelta3'],
    });
    const ids = m6.triggers.map((t) => t.id);
    // It counts the men who held before the relief comes in on the same tick.
    expect(ids.indexOf('t_refuerzo_pocos')).toBeLessThan(ids.indexOf('t_refuerzo'));
    const arrived = (survivors: number) => {
      const g = headlessMission(m6.id);
      const mission = g.mission as any;
      const fighters = [...g.units.values()].filter((u) => u.owner === 0 && u.kind !== UnitKind.WORKER);
      for (const u of fighters.slice(survivors)) g.units.delete(u.id);
      for (const id of ['a4_valle', 'a4_aguantar']) mission.objState.set(id, 'completed');
      mission.fired = new Set(ids.filter((id) => !id.startsWith('t_refuerzo')));
      mission.evalTriggers();
      const relief = [...g.units.values()].filter((u) => u.owner === 0 && u.tag === 'refuerzo_cusco').length;
      g.destroy();
      return relief;
    };
    const whole = men(waves('t_refuerzo').filter((w) => w.owner === 0));
    expect(arrived(20)).toBe(whole);
    expect(arrived(5)).toBe(whole + men(waves('t_refuerzo_pocos')));
  });

  it('ends in a surrender, never in an assault on Chan Chan', () => {
    expect(m6.objectives.some((o) => o.entityTag === 'chan_chan')).toBe(false);
    expect(trigger('t_acto5').effects).toContainEqual({ type: 'truce' });
    // Whoever wins with the prince alone can still form before the lord.
    expect(men(waves('t_acto5').filter((w) => w.owner === 0))).toBeGreaterThanOrEqual(
      objective('a5_formar').minUnits! - 1,
    );
    expect(m6.layout?.litter).toEqual({ tag: 'minchancaman', halt: { ...CHIMU_LITTER_HALT } });
    const events = effects.flatMap((e) => (e.type === 'environment' ? [e.event] : []));
    expect(events).toEqual(['litter_down', 'homage', 'acequia_crop']);
  });

  it('opens a new acequia instead of cutting the water', () => {
    expect(m6.objectives.some((o) => o.kind === 'canal_closed')).toBe(false);
    expect(objective('a5_acequia')).toMatchObject({ kind: 'canal_open', branch: 0 });
    const canal = m6.layout!.canal!;
    expect(canal.initiallyOpen, 'the old acequia already waters the fields').toBe(true);
    expect(canal.branches![0]!.lockedUntilObjective).toBe('a5_acequia');
    // The new acequia leaves the old one at one of its bends.
    expect(CHIMU_ACEQUIA).toContainEqual(CHIMU_NEW_ACEQUIA[0]);
    const grown = m6.layout!.hazards!.filter((h) => h.kind === 'field' && h.grows);
    expect(grown).toHaveLength(1);
  });

  it('says which chronicle it follows and what the game invents', () => {
    const edu = getEducational(m6.id)!;
    expect(m6.intro!.map((beat) => beat.text).join(' ')).toMatch(/Garcilaso.*Inca Yupanqui.*Cieza/s);
    expect(edu.context).toMatch(/invención del juego/);
    const told = JSON.stringify([m6, edu]);
    expect(told, 'an unsourced word for the Chimú warriors').not.toMatch(/fixi chim/i);
  });
});

describe('La Guerra del Norte: played', { timeout: 60_000 }, () => {
  const DT = 1 / 30;
  let game: Game | null = null;
  afterEach(() => {
    game?.destroy();
    game = null;
    setAutoStart(true);
  });
  const step = (g: Game, seconds: number, until: () => boolean = () => false) => {
    for (let t = 0; t < seconds && !until(); t += DT) {
      if (g.getPaused()) g.togglePause();
      g.update(DT, t);
    }
  };
  const settle = (g: Game, ids: RegExp) => {
    for (const o of m6.objectives) if (ids.test(o.id)) g.mission!.objState.set(o.id, 'completed');
  };
  const enemies = (g: Game, tag: RegExp) =>
    [...g.units.values()].filter((u) => u.owner === 1 && !u.dead && tag.test(u.tag ?? ''));

  it('gives each answer to the captives its own consequences and not the other one’s', () => {
    const count = (choice: string) => {
      game = headlessMission(m6.id);
      settle(game, new RegExp(`^(a1_|a2_(?:huarmey|paso|vuelven)|${choice})`));
      step(game, 1);
      const leaving = [...game.units.values()].filter((u) => /^parten/.test(u.tag ?? '')).length;
      settle(game, /^a3_(marcha|frente|flanco|paso1|vuelta1|paso2|vuelta2|paso3)$/);
      step(game, 0.5);
      const result = {
        leaving,
        stayed: [...game.units.values()].filter((u) => /^parten/.test(u.tag ?? '')).length,
        santa: enemies(game, /^santa_vuelta3$/).length,
      };
      game.destroy();
      game = null;
      return result;
    };
    expect(count('a2_libres')).toEqual({ leaving: 8, stayed: 0, santa: 20 });
    expect(count('a2_llevados')).toEqual({ leaving: 8, stayed: 8, santa: 29 });
  });

  it('keeps a pressing wave coming when it is left without orders', () => {
    game = headlessMission(m6.id);
    game.mission!.runTrigger('t_vuelta1');
    const wave = enemies(game, /^santa_vuelta1$/);
    // Its tactic is over by then: the group has handed its men over.
    step(game, 40, () => wave.every((u) => game!.mission!.battleGroups.phaseOf(u.id) === null));
    for (const u of wave) {
      u.orderQueue.length = 0;
      u.pos.set(CHIMU_SANTA_FORD.x, u.pos.y, CHIMU_SANTA_FORD.z);
    }
    step(game, 1);
    expect(wave.every((u) => u.orderQueue.length > 0)).toBe(true);
  });

  it('sends the flanking column at the army on the Santa, not at the camp behind it', () => {
    game = headlessMission(m6.id);
    const g = game;
    expect(g.ais, 'the script moves every man of Chimor').toHaveLength(0);
    g.mission!.runTrigger('t_santa_ataca');
    const column = enemies(g, /^santa_flanco$/);
    expect(column).toHaveLength(15);
    step(g, 45);
    const reach = Math.max(
      ...column.filter((u) => !u.dead).map((u) => distance2D(u.pos.x, u.pos.z, CHIMU_SANTA.x, CHIMU_SANTA.z)),
    );
    expect(reach, 'metres from the Santa').toBeLessThan(45);
  });

  it('plays the surrender to its end with no new enemy on the field', () => {
    game = headlessMission(m6.id);
    settle(game, /^(a[1-4]_|a5_formar)/);
    const g = game;
    step(g, 60, () => g.mission!.getObjectiveState('a5_litera') === 'completed');
    expect(g.mission!.getObjectiveState('a5_litera'), 'the litter arrives in under a minute').toBe('completed');
    expect(g.players[1]!.team).toBe(g.players[0]!.team);
    step(g, 60, () => g.mission!.getObjectiveState('a5_homenaje') === 'completed');
    settle(g, /^a5_acequia$/);
    const before = enemies(g, /./).length;
    step(g, 40, () => g.mission!.ended);
    expect(g.mission!.won).toBe(true);
    expect(g.sitePhase).toBe('fortaleza');
    expect(enemies(g, /./).length).toBe(before);
  });
});
