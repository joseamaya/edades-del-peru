import { afterEach, describe, expect, it } from 'vitest';
import { OrderKind, UnitKind } from '../src/core/types';
import { setAutoStart, type Game } from '../src/core/Game';
import type { Unit } from '../src/entities/Unit';
import { distance2D } from '../src/util/math';
import {
  QUIPAIPAN_BRIDGE,
  QUIPAIPAN_FIELD,
  QUIPAIPAN_FLANK_NORTH,
  QUIPAIPAN_FLANK_SOUTH,
  QUIPAIPAN_FORD,
  QUIPAIPAN_GULLY,
  QUIPAIPAN_LITTER,
  QUIPAIPAN_QOLLQA_FRONT,
  QUIPAIPAN_QUIUIPAY_GATE,
  QUIPAIPAN_RAVINE,
  QUIPAIPAN_ROAD,
  QUIPAIPAN_YAUINA,
} from '../src/model/defs/quipaipanCamp';
import { getEducational } from '../src/campaign/defs/educational';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { commanderById } from '../src/model/defs/commanders';
import { headlessMission } from './headless';

type Ground = { x: number; z: number };
interface Plan {
  help: boolean;
  /** Answers nothing while Tomay Rima fights. */
  undecided?: boolean;
  spies: boolean;
  /** Give the word before the rear of the column is inside. */
  early?: boolean;
  /** Call the litter in as soon as the men are back on the flanks. */
  calls?: boolean;
  curtain: 'pronto' | 'justo' | 'tarde';
}

const DT = 1 / 20;
const COLUMN = ['tupac_atao', 'avanzada', 'zaga'];
let game: Game | null = null;
afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

/** Plays the whole mission as a player would: orders to groups, once a second. */
function play(plan: Plan) {
  const g = (game = headlessMission('m6b_guerra_civil'));
  const m = g.mission!;
  const state = (id: string) => m.getObjectiveState(id);
  const army = () => [...g.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind !== UnitKind.SCOUT);
  const foes = (tag = '') => [...g.units.values()].filter((u) => u.owner === 1 && !u.dead && (!tag || u.tag === tag));
  const send = (units: Unit[], to: Ground, kind: OrderKind = OrderKind.ATTACK_MOVE, wide = 7) =>
    units.forEach((u, i) => {
      const target = { x: to.x + ((i % wide) - (wide - 1) / 2) * 1.7, z: to.z + (Math.floor(i / wide) - 2) * 1.7 };
      if (u.orderQueue.length === 0 || kind === OrderKind.MOVE) {
        if (distance2D(u.pos.x, u.pos.z, target.x, target.z) > 3) u.issueOrder({ kind, target });
      }
    });
  /** The generals stay a few steps behind the line. */
  const line = (to: Ground, back: Ground) => {
    const lords = army().filter((u) => u.tag === 'quizquiz' || u.tag === 'chalcuchimac');
    send(lords, { x: to.x + back.x, z: to.z + back.z }, OrderKind.MOVE, 2);
    send(
      army().filter((u) => !lords.includes(u)),
      to,
    );
  };
  const north = () => army().filter((u) => u.tag === 'chalcuchimac' || (u.tag !== 'quizquiz' && u.id % 2 === 0));
  const south = () => army().filter((u) => u.tag === 'quizquiz' || (u.tag !== 'chalcuchimac' && u.id % 2 === 1));
  let done = new Set<string>();
  let peak = 0;
  let afterDay = 0;
  /** How long the army took to fall back to the dry grass, and what share of it was there. */
  let fallBack = 0;
  let gathered = 0;
  const once = (id: string, act: () => void) => {
    if (done.has(id)) return;
    done = done.add(id);
    act();
  };
  const hide = () => {
    send(north(), { x: QUIPAIPAN_FLANK_NORTH.x - 8, z: QUIPAIPAN_FLANK_NORTH.z - 1 }, OrderKind.MOVE, 12);
    send(south(), { x: QUIPAIPAN_FLANK_SOUTH.x - 8, z: QUIPAIPAN_FLANK_SOUTH.z + 3 }, OrderKind.MOVE, 12);
  };
  const by = (tag: string) => [...g.units.values()].find((u) => u.tag === tag && !u.dead);
  const think = () => {
    if (state('a1_qollqas') === 'activo') return send(army(), QUIPAIPAN_QOLLQA_FRONT);
    if (state('a1_camino') === 'activo') return once('camino', () => send(army(), QUIPAIPAN_ROAD, OrderKind.MOVE));
    if (state('a1_vado') === 'activo') return send(army(), { x: 98, z: 245 });
    if (state('a1_socorrer') === 'activo')
      return once('decide', () => plan.undecided || m.signal(plan.help ? 'a1_socorrer' : 'a1_formar'));
    if (state('a1_rescate') === 'activo')
      return line({ x: QUIPAIPAN_GULLY.x, z: QUIPAIPAN_GULLY.z - 6 }, { x: -14, z: -14 });
    if (state('a1_linea') === 'activo') return line(QUIPAIPAN_FIELD, { x: -18, z: 0 });
    if (state('a2_dia') === 'activo') {
      afterDay = army().length;
      const near = foes().filter((u) => !u.routed && distance2D(u.pos.x, u.pos.z, 170, 242) < 40);
      peak = Math.max(peak, near.length);
      if (state('a2_pajonal') === 'activo') {
        fallBack++;
        const fighters = army();
        gathered =
          fighters.filter((u) => distance2D(u.pos.x, u.pos.z, QUIPAIPAN_FIELD.x - 26, QUIPAIPAN_FIELD.z) <= 20).length /
          fighters.length;
      }
      // Meets whoever comes close, all together, and falls back to the line between two attacks.
      const back = state('a2_pajonal') !== 'pendiente';
      const post = { x: QUIPAIPAN_FIELD.x - (back ? 26 : 6), z: QUIPAIPAN_FIELD.z };
      const comes = foes()
        .filter((u) => u.targetable && !u.routed && distance2D(u.pos.x, u.pos.z, post.x, post.z) < 38)
        .sort((a, b) => distance2D(a.pos.x, a.pos.z, post.x, post.z) - distance2D(b.pos.x, b.pos.z, post.x, post.z))[0];
      return line(comes ? { x: comes.pos.x, z: comes.pos.z } : post, comes ? { x: -24, z: 0 } : { x: -14, z: 0 });
    }
    if (state('a2_retirada') === 'activo')
      return once('retirada', () => send(army(), QUIPAIPAN_RAVINE, OrderKind.MOVE));
    if (state('a3_espias') === 'activo')
      return once('noche', () => {
        m.signal(plan.spies ? 'a3_espias' : 'a3_descanso');
        hide();
      });
    if (state('a3_alba') === 'activo') return once('alba', () => m.signal('a3_alba'));
    if (state('a4_ahora') === 'activo') {
      const inside = plan.early ? foes('avanzada').some((u) => u.pos.x < 80) : state('a4_dentro') === 'completed';
      if (inside) once('ahora', () => m.signal('a4_ahora'));
      return;
    }
    if (state('a4_avanzada') === 'activo') return send(army(), { x: QUIPAIPAN_RAVINE.x - 8, z: QUIPAIPAN_RAVINE.z });
    if (state('a4_paso') === 'activo') {
      once('vuelven', hide);
      const lead = by('quizquiz')!;
      // His own post in the ranks is 15 m from the flank's middle: standing at it counts as hidden.
      const posted = lead.orderQueue.length === 0;
      if (
        plan.calls &&
        (posted || distance2D(lead.pos.x, lead.pos.z, QUIPAIPAN_FLANK_SOUTH.x, QUIPAIPAN_FLANK_SOUTH.z) < 14)
      )
        once('litera ya', () => m.signal('a4_listos'));
      return;
    }
    if (state('a4_cerrar') === 'activo') {
      const lord = by('huascar');
      if (lord && lord.pos.x < 84) once('cerrad', () => m.signal('a4_cerrar'));
      return;
    }
    if (state('a4_huascar') === 'activo' || state('a4_salida') === 'activo') {
      const quizquiz = south().filter((u) => u.tag === 'quizquiz');
      send(
        south().filter((u) => u.tag !== 'quizquiz'),
        { x: QUIPAIPAN_FORD.x - 14, z: QUIPAIPAN_FORD.z },
        OrderKind.ATTACK_MOVE,
        4,
      );
      send(quizquiz, { x: QUIPAIPAN_FORD.x - 7, z: QUIPAIPAN_FORD.z + 4 }, OrderKind.MOVE, 1);
      const lord = by('huascar')!;
      const held = state('a4_huascar') === 'activo';
      send(
        north().filter((u) => u.tag !== 'chalcuchimac'),
        { x: Math.min(lord.pos.x, QUIPAIPAN_LITTER.x) - 2, z: lord.pos.z },
      );
      const chalcuchimac = north().filter((u) => u.tag === 'chalcuchimac');
      return send(chalcuchimac, { x: held ? QUIPAIPAN_LITTER.x : 70, z: held ? 245 : 224 }, OrderKind.MOVE, 1);
    }
    if (state('a4_cortina') === 'activo') {
      once('litera', () => {
        const front = { x: QUIPAIPAN_FIELD.x + (plan.curtain === 'tarde' ? 18 : 6), z: QUIPAIPAN_FIELD.z + 3 };
        send(
          army().filter((u) => u.tag !== 'quizquiz'),
          front,
          OrderKind.MOVE,
        );
        send(
          army().filter((u) => u.tag === 'quizquiz'),
          { x: front.x - 16, z: front.z },
          OrderKind.MOVE,
          1,
        );
      });
      const c = by('chalcuchimac')!;
      const d = distance2D(c.pos.x, c.pos.z, QUIPAIPAN_FIELD.x + 22, QUIPAIPAN_FIELD.z + 4);
      if ((plan.curtain === 'pronto' && d < 60) || (plan.curtain === 'justo' && d < 26))
        once('cortina', () => m.signal('a4_cortina'));
      return;
    }
    if (state('a4_pelean') === 'activo') return line(QUIPAIPAN_FIELD, { x: -20, z: 0 });
    if (state('a4_puente') === 'activo') {
      {
        const guard = foes('retaguardia').some((u) => !u.routed);
        return line({ x: QUIPAIPAN_BRIDGE.x, z: QUIPAIPAN_BRIDGE.z + (guard ? 28 : 16) }, { x: 0, z: guard ? 34 : 24 });
      }
    }
    if (state('a5_quiuipay') === 'activo')
      return once('quiuipay', () =>
        send(army(), { x: QUIPAIPAN_QUIUIPAY_GATE.x, z: QUIPAIPAN_QUIUIPAY_GATE.z + 8 }, OrderKind.MOVE),
      );
    if (state('a5_yauina') === 'activo')
      return once('yauina', () => send(army().slice(-6), QUIPAIPAN_YAUINA, OrderKind.MOVE));
    if (state('a5_perdon') === 'activo')
      return once('perdon', () => {
        m.signal('a5_perdon');
        send(army(), { x: QUIPAIPAN_QUIUIPAY_GATE.x, z: QUIPAIPAN_QUIUIPAY_GATE.z + 14 }, OrderKind.MOVE, 12);
      });
  };
  /** Who fell before the day opened, and whether Huáscar ever died. */
  let tomayBeforeBattle = false;
  let huascarDied = false;
  let litterWaits = true;
  /** Every man of Tupac Atao's column who ever set foot on the map. */
  const column = new Map<number, string>();
  let next = 0;
  for (let t = 0; t < 2400 && !m.ended; t += DT) {
    if (g.getPaused()) g.togglePause();
    g.update(DT, t);
    for (const u of g.units.values())
      if (u.tag && state('a2_retirada') === 'completed' && COLUMN.includes(u.tag)) column.set(u.id, u.tag);
    huascarDied ||= [...g.units.values()].some((u) => u.tag === 'huascar' && u.dead);
    if (t >= next) {
      next = t + 1;
      if (state('a4_paso') === 'activo') litterWaits &&= by('huascar')!.pos.x > QUIPAIPAN_FORD.x + 20;
      if (state('a2_dia') === 'pendiente') tomayBeforeBattle = m.toSave().fired.includes('t_risa');

      think();
    }
  }
  return {
    g,
    m,
    state,
    left: army().length,
    seconds: m.toSave().timer,
    tomayBeforeBattle,
    huascarDied,
    litterWaits,
    column,
    peak,
    afterDay,
    fallBack,
    gathered,
  };
}

const mission = MISSIONS.find((m) => m.id === 'm6b_guerra_civil')!;
const goal = (id: string) => mission.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => mission.triggers.find((t) => t.id === id)!;

describe('La Guerra Civil: the script', () => {
  it('opens Acts II to V with a card and asks two either/or questions', () => {
    const kickers = mission.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'act' ? [e.kicker] : [])));
    for (const act of ['Acto II ·', 'Acto III ·', 'Acto IV ·', 'Acto V ·'])
      expect(
        kickers.some((k) => k?.startsWith(act)),
        act,
      ).toBe(true);
    const groups = mission.objectives.flatMap((o) => (o.group ? [`${o.group}:${o.id}`] : []));
    expect(groups).toEqual(['tomay:a1_socorrer', 'tomay:a1_formar', 'noche:a3_espias', 'noche:a3_descanso']);
    for (const o of mission.objectives.filter((o) => o.kind === 'signal')) expect(o.call?.hint, o.id).toBeTruthy();
  });

  it('is an army on the march: nothing is gathered, raised or trained', () => {
    expect([mission.allowedUnits, mission.allowedBuildings, mission.allowedTechs]).toEqual([[], [], []]);
    expect(mission.objectives.some((o) => ['deliver', 'research', 'build', 'gather'].includes(o.kind))).toBe(false);
  });

  it('takes the captains alive and names every one of them', () => {
    expect(mission.fates).toEqual({
      huascar: 'untouchable',
      tupac_atao: 'captive',
      titu_atauchi: 'captive',
      huanca_auqui: 'captive',
    });
    for (const id of mission.commanders!) expect(commanderById(id), id).toBeDefined();
    expect(goal('a4_huascar').leadTag).toBe('chalcuchimac');
    expect(goal('a4_salida').leadTag).toBe('quizquiz');
  });

  it('keeps the massacre of Huáscar’s kin out of play, and seats the ayllus among armed men', () => {
    expect(mission.victory).toContain('Cusi Yupanqui');
    expect(goal('a5_ayllus').fighters).toBe(true);
    expect(mission.layout!.assembly!.tags).toEqual(['ayllu_hanan', 'ayllu_hurin']);
  });

  it('tells the player what is invented and that the chronicles disagree', () => {
    const { context, sources } = getEducational('m6b_guerra_civil')!;
    for (const said of [
      'invención del juego',
      'socorrer a Tomay Rima',
      'mandar espías',
      'fugitivos',
      'cortina',
      'por turnos',
    ])
      expect(context, said).toContain(said);
    expect(context).toContain('Las crónicas no coinciden');
    expect(context).toContain('Utcu-pampa');
    expect(sources!.some((s) => s.text.includes('Pachacuti'))).toBe(true);
  });

  it('puts Huáscar’s three divisions on the plateau at once, most of them waiting for their word', () => {
    const waves = trigger('t_dia_socorro').effects.flatMap((e) => (e.type === 'wave' ? [e] : []));
    const tags = (w: (typeof waves)[number]) => w.units.map((u) => u.tag);
    const waiting = waves.filter((w) => w.waits);
    expect(waiting.map((w) => tags(w)[0])).toEqual(['tupac_atao', 'huanca_auqui', 'segunda', 'reserva']);
    for (const w of waiting) {
      const called = mission.triggers.some((t) =>
        t.effects.some((e) => e.type === 'advance' && tags(w).includes(e.entityTag)),
      );
      expect(called, `${tags(w)[0]} is given the word`).toBe(true);
    }
    const men = waves.flatMap((w) => w.units).reduce((n, u) => n + u.count, 0);
    expect(men).toBeGreaterThanOrEqual(75);
    // His guard is eight men who can fight, not figures.
    expect(waves.find((w) => tags(w).includes('guardia'))!.units).toEqual([
      { kind: UnitKind.INCA_WARRIOR, count: 8, tag: 'guardia' },
    ]);
    expect(goal('a2_pajonal')).toMatchObject({ optional: true, tracked: true });
  });

  it('hides the men on the crests only until each of the two words is given', () => {
    const crests = mission.covers!.filter((c) => c.pos);
    expect(new Set(crests.map((c) => `${c.from}>${c.until}`))).toEqual(
      new Set(['a3_presagio>a4_ahora', 'a4_avanzada>a4_cerrar']),
    );
    // Whoever waits up there sees the ground he has to judge.
    expect(new Set(mission.lookouts!.map((l) => `${l.opens}>${l.closes}`))).toEqual(
      new Set(['a1_linea>a2_dia', 'a3_presagio>a4_huascar']),
    );
    expect(trigger('t_fuego').effects).toContainEqual({ type: 'environment', event: 'grass_fire' });
  });
});

/** One captain and the men the script gives him. */
const expectOneColumn = (column: Map<number, string>) =>
  expect(COLUMN.map((tag) => [...column.values()].filter((t) => t === tag).length)).toEqual([1, 11, 6]);

describe('La Guerra Civil: played', { timeout: 120_000 }, () => {
  it('helps Tomay Rima, sends spies and lets the curtain fall when they come out to the litter', () => {
    const r = play({ help: true, spies: true, curtain: 'justo' });
    expect(r.m.won).toBe(true);
    expect(r.tomayBeforeBattle).toBe(true);
    expect(r.huascarDied).toBe(false);
    expectOneColumn(r.column);
    expect(r.state('a4_listos'), 'uncalled, it comes by the clock').toBe('failed');
    expect(r.litterWaits, 'the vanguard does not shove the litter into the ravine').toBe(true);
    for (const id of ['a1_rescate', 'a4_sigilo', 'a4_cerca']) expect(r.state(id), id).toBe('completed');
    for (const id of ['a1_formar', 'a3_descanso']) expect(r.state(id), id).toBe('failed');
    // The day costs a good part of the army and leaves enough for the ambush.
    expect(r.afterDay).toBeGreaterThan(15);
    expect(r.afterDay).toBeLessThan(60);
    expect(r.peak, 'two bodies in the fight at once').toBeGreaterThanOrEqual(14);
    expect(r.state('a2_pajonal')).toBe('completed');
    expect(r.fallBack, 'the order takes a while to obey').toBeGreaterThanOrEqual(8);
    expect(r.gathered, 'the army is there, not only the few who were near').toBeGreaterThan(0.55);
    expect(r.left).toBeGreaterThan(25);
    expect(r.seconds).toBeGreaterThan(700);
  });

  it('forms on the plateau, sleeps, and springs both traps too soon', () => {
    const r = play({ help: false, spies: false, early: true, curtain: 'pronto' });
    expect(r.m.won).toBe(true);
    expect(r.tomayBeforeBattle).toBe(true);
    expect(
      [...r.g.units.values()].some((u) => u.tag === 'gente_tomay' && !u.dead),
      'his company falls with him',
    ).toBe(false);
    expectOneColumn(r.column);
    expect(r.state('a2_flanco'), 'the Collas come from the side').toBe('completed');
    expect(r.state('a4_aviso'), 'some of the column got away').toBe('completed');
    expect(r.state('a4_sigilo')).toBe('failed');
    expect(r.state('a4_cerca')).not.toBe('completed');
    // Dropped from afar, the curtain leaves a rearguard to beat at the bridge: dearer than the well-timed one (64 left).
    expect(r.left).toBeLessThan(55);
  });

  it('pays dearly for a curtain that falls too late, and can still win', () => {
    const r = play({ help: false, spies: true, curtain: 'tarde' });
    expect(r.m.won).toBe(true);
    expect(r.state('a4_encima')).toBe('completed');
    expect(r.left).toBeLessThan(35);
  });

  it('forms on the plateau by itself when nobody decides in time', () => {
    const r = play({ help: false, undecided: true, spies: false, calls: true, curtain: 'justo' });
    expect(r.state('a1_formar')).toBe('completed');
    expect(r.state('a1_socorrer')).toBe('failed');
    expect(r.state('a4_listos'), 'the litter is called in').toBe('completed');
    expect(r.m.won).toBe(true);
  });

  it('loses if nobody closes the mouth of the ravine', () => {
    const g = (game = headlessMission('m6b_guerra_civil'));
    const m = g.mission!;
    const run = (seconds: number) => {
      for (let t = 0; t < seconds && !m.ended; t += DT) {
        if (g.getPaused()) g.togglePause();
        g.update(DT, t);
      }
    };
    g.spawnScriptedUnit(UnitKind.INCA_WARRIOR, 1, QUIPAIPAN_RAVINE.x, QUIPAIPAN_RAVINE.z).tag = 'huascar';
    for (const o of m.def.objectives)
      if (/^a[1-3]_/.test(o.id) || ['a4_ahora', 'a4_dentro', 'a4_avanzada', 'a4_paso'].includes(o.id))
        (m as unknown as { objState: Map<string, string> }).objState.set(o.id, 'completed');
    (m as unknown as { objState: Map<string, string> }).objState.set('a4_cerrar', 'activo');
    m.signal('a4_cerrar');
    run(200);
    expect(m.ended).toBe(true);
    expect(m.won).toBe(false);
  });
});
