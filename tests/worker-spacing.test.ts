import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { Game, setAutoStart } from '../src/core/Game';
import { UnitKind } from '../src/core/types';
import type { Unit } from '../src/entities/Unit';

const STEP = 1 / 60;

describe('worker spacing', () => {
  let game: Game;
  let time = 0;

  beforeAll(() => {
    setAutoStart(false);
    game = new Game(
      {
        ...DEFAULT_SETTINGS,
        mapSeed: 777,
        showHints: false,
        soundEnabled: false,
        musicEnabled: false,
        fogOfWar: false,
      },
      null,
      null,
      false,
      true,
    );
    if (game.getPaused()) game.togglePause();
  });

  afterAll(() => {
    game.destroy();
    setAutoStart(true);
  });

  const crew = (n: number): Unit[] => {
    const base = game.playerCenter(0);
    return Array.from({ length: n }, (_, i) =>
      game.spawnScriptedUnit(UnitKind.WORKER, 0, base.x + 7 + (i % 3), base.z + 6 + Math.floor(i / 3)),
    );
  };
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds * 60; i++) {
      game.update(STEP, time);
      time += STEP;
    }
  };
  const nearest = (units: Unit[]): number =>
    Math.min(
      ...units.flatMap((u) =>
        units.filter((v) => v !== u).map((v) => Math.hypot(u.pos.x - v.pos.x, u.pos.z - v.pos.z)),
      ),
    );

  it('opens a woodcutting crew round its tree and keeps every hand at work', () => {
    const base = game.playerCenter(0);
    const tree = [...game.resourceNodes.values()]
      .filter((n) => n.resource === 'wood' && !n.dead)
      .sort(
        (a, b) => Math.hypot(a.pos.x - base.x, a.pos.z - base.z) - Math.hypot(b.pos.x - base.x, b.pos.z - base.z),
      )[0];
    tree.amount = 9999;
    const workers = crew(6);
    for (const u of workers) game.orderUnit(u, { kind: 'gather', entityId: tree.id } as never, true);
    let widest = 0;
    let cutting = 0;
    for (let s = 0; s < 60; s++) {
      run(1);
      const atTree = workers.filter((u) => u.isWorkingNow() && Math.hypot(u.vel.x, u.vel.z) < 0.1);
      if (atTree.length < workers.length) continue;
      cutting++;
      widest = Math.max(widest, nearest(atTree));
    }
    expect(cutting, 'the whole crew works at once').toBeGreaterThan(0);
    // They used to share one stand point, 0.4 m apart.
    expect(widest).toBeGreaterThan(1.1);
    // Pushed out of reach, a worker took itself for stuck and dropped the order.
    expect(workers.every((u) => u.orderQueue.length > 0)).toBe(true);
  });

  it('leaves an idle crew clear of one another', () => {
    const base = game.playerCenter(0);
    const workers = crew(6);
    for (const u of workers)
      game.orderUnit(u, { kind: 'move', target: { x: base.x + 9, z: base.z + 9 } } as never, true);
    run(14);
    expect(nearest(workers)).toBeGreaterThan(1.05);
  });
});
