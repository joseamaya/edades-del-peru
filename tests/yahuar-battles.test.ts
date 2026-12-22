import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart, type Game } from '../src/core/Game';
import type { Unit } from '../src/entities/Unit';
import { headlessMission } from './headless';

let game: Game | null = null;

function yahuar(): Game {
  game = headlessMission('m5_yahuar_pampa');
  // The headless terrain has no ground wear to clear when the site changes phase.
  (game.terrain as unknown as { clearWear: () => void }).clearWear = () => {};
  game.mission!.start();
  step(game, 1);
  return game;
}

function step(g: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 15); i++) g.update(1 / 15, i / 15);
}

const tagged = (g: Game, tag: string): Unit[] => [...g.units.values()].filter((u) => u.tag === tag && !u.dead);
const state = (g: Game, id: string) => g.mission!.getObjectiveState(id);
const force = (g: Game, ids: string[]) => {
  const states = (g.mission as unknown as { objState: Map<string, string> }).objState;
  for (const id of ids) states.set(id, 'completed');
};
/** Take the defenders out of the way so nothing but the rule under test decides the column. */
const clearDefenders = (g: Game) => {
  for (const u of g.units.values()) if (u.owner === 0) u.pos.set(300, u.pos.y, 300);
};

afterEach(() => {
  game?.destroy();
  game = null;
  setAutoStart(true);
});

describe('Yahuar Pampa: a column is beaten, not waited out', () => {
  it('opens the assault when the clock runs out, with nothing prepared, and does not lose the mission for it', () => {
    const g = yahuar();
    force(g, ['a1_carmenca', 'a1_plazo']);
    step(g, 1);
    expect(state(g, 'a1_pircas')).toBe('failed');
    expect(state(g, 'obj_defend')).toBe('activo');
    expect(tagged(g, 'columna_carmenca')).toHaveLength(30);
    expect(g.mission!.ended).toBe(false);
  });

  it('keeps the goal open while the column stands and closes it when its men break', () => {
    const g = yahuar();
    force(g, ['a1_carmenca', 'a1_plazo']);
    step(g, 1);
    clearDefenders(g);
    step(g, 5);
    expect(state(g, 'obj_defend')).toBe('activo');
    for (const u of tagged(g, 'columna_carmenca').slice(0, 15)) u.takeDamage(1e6, -1);
    step(g, 2);
    expect(tagged(g, 'columna_carmenca').length).toBeGreaterThan(0);
    expect(state(g, 'obj_defend')).toBe('completed');
  });

  it('does not wait for wounded men who fell back to their camp', () => {
    // Regression: the AI pulls the wounded back to the Chanca camp, 110 m away, without a rout. Counting them as
    // standing left the goal open for good with nobody at Carmenca.
    const g = yahuar();
    force(g, ['a1_carmenca', 'a1_plazo']);
    step(g, 1);
    clearDefenders(g);
    for (const u of tagged(g, 'columna_carmenca')) u.pos.set(95, u.pos.y, 124);
    step(g, 0.2);
    expect(tagged(g, 'columna_carmenca').some((u) => u.routed)).toBe(false);
    expect(state(g, 'obj_defend')).toBe('completed');
  });

  it('does not lose Asto Huaraca before his battle: he leaves the image as the men of Cusco come on', () => {
    const g = yahuar();
    force(g, ['a1_carmenca', 'a1_plazo', 'obj_defend', 'a2_oeste', 'a2_sur']);
    step(g, 1);
    const asto = tagged(g, 'asto_huaraca')[0];
    expect(asto).toBeDefined();
    expect(asto.routed).toBe(false);
    const scout = [...g.units.values()].find((u) => u.owner === 0 && u.kind !== 'worker' && !u.tag)!;
    scout.pos.set(142 + 28, scout.pos.y, 192);
    step(g, 1);
    expect(asto.routed).toBe(true);
    expect(tagged(g, 'guardia_imagen').every((u) => !u.routed)).toBe(true);
  });

  it('warns once when Cusi Yupanqui is badly hurt, before his loss ends the mission', () => {
    const g = yahuar();
    const fired = () => (g.mission as unknown as { fired: Set<string> }).fired.has('t_cusi_herido');
    expect(fired()).toBe(false);
    const cusi = tagged(g, 'cusi_yupanqui')[0];
    cusi.hp = cusi.maxHp * 0.4;
    step(g, 0.2);
    expect(fired()).toBe(true);
    expect(g.mission!.ended).toBe(false);
  });

  it('breaks the whole host when Asto Huaraca falls, even the men already at the city, and clears it after', () => {
    // Regression: only men near the field ran, so a dozen kept pulling down the seat after the battle was won, and
    // the recruits rallied on the road of the spoils.
    const g = yahuar();
    force(g, ['a1_carmenca', 'a1_plazo']);
    g.mission!.runTrigger('t_contra');
    g.mission!.runTrigger('t_refuerzo');
    clearDefenders(g);
    const tags = ['hueste_asto', 'ala_tomay', 'refuerzo_chanca'];
    for (const tag of tags) expect(tagged(g, tag).length, tag).toBeGreaterThan(0);
    for (const u of tagged(g, 'hueste_asto')) u.pos.set(210, u.pos.y, 206);
    g.mission!.runTrigger('t_kill');
    for (const tag of tags)
      expect(
        tagged(g, tag).every((u) => u.routed),
        tag,
      ).toBe(true);
    g.mission!.runTrigger('t_ruta');
    for (const tag of tags) expect(tagged(g, tag), tag).toHaveLength(0);
  });

  it('takes the beaten columns off the board between acts, without counting deaths', () => {
    const g = yahuar();
    force(g, ['a1_carmenca', 'a1_plazo']);
    step(g, 1);
    expect(tagged(g, 'columna_carmenca').length).toBeGreaterThan(0);
    const cusi = tagged(g, 'cusi_yupanqui')[0];
    cusi.hp = 10;
    g.mission!.runTrigger('t_contra');
    expect(cusi.hp, 'the wounded recover between the two battles').toBe(cusi.maxHp);
    expect(tagged(g, 'columna_carmenca')).toHaveLength(0);
    expect(tagged(g, 'ala_tomay').length).toBeGreaterThan(0);
    expect(g.mission!.ended).toBe(false);
  });
});
