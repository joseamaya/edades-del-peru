import { describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { BUILDING_DEFS } from '../src/model/defs/buildings';
import type { Resources } from '../src/core/types';

type Resource = keyof Resources;

/** The mission's real opening map: the profile alone misses the ring of nodes around the base. */
function open(missionId: string): Game {
  setAutoStart(false);
  return new Game(
    {
      ...DEFAULT_SETTINGS,
      missionId,
      fogOfWar: false,
      cinematic: false,
      showHints: false,
      soundEnabled: false,
      musicEnabled: false,
    },
    null,
    null,
    false,
    true,
  );
}

describe('every node on a mission map can be gathered to some store', () => {
  // A worker with a full load and no building that takes it stands by the node for good.
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s', (id, def) => {
    const game = open(id);
    try {
      const doors = new Set<Resource>();
      for (const b of game.buildings.values())
        if (b.owner === 0 && b.isDropsite) for (const r of b.dropTypes) doors.add(r);
      for (const b of Object.values(BUILDING_DEFS))
        if (b.isDropsite && (def.allowedBuildings?.includes(b.id) ?? true))
          for (const r of def.buildingDropTypes?.[b.id] ?? b.dropTypes ?? []) doors.add(r);
      const onMap = new Set([...game.resourceNodes.values()].map((n) => n.resource as Resource));
      expect([...onMap].filter((r) => !doors.has(r))).toEqual([]);
    } finally {
      game.destroy();
    }
  });

  it.each(['m1_caral', 'm2_chavin', 'm_tambotoco', 'm_vilcabamba'])('%s has no mine', (id) => {
    const game = open(id);
    try {
      expect([...game.resourceNodes.values()].filter((n) => n.kind === 'mine')).toEqual([]);
    } finally {
      game.destroy();
    }
  });
});
