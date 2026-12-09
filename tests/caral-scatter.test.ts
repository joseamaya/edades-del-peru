import { afterEach, describe, expect, it } from 'vitest';
import { Game, setAutoStart } from '../src/core/Game';
import { DEFAULT_SETTINGS } from '../src/core/Config';
import { CARAL_KIT_BLOCKERS } from '../src/model/defs/caralCity';

describe('Caral scatter and the authored buildings', () => {
  let game: Game | null = null;
  afterEach(() => {
    game?.destroy();
    game = null;
  });

  it('grows no tree, outcrop or shrub inside a house, huaca, midden or hamlet', () => {
    setAutoStart(false);
    game = new Game(
      {
        ...DEFAULT_SETTINGS,
        missionId: 'm1_caral',
        fogOfWar: false,
        cinematic: false,
        showHints: false,
        soundEnabled: false,
      },
      null,
      null,
      false,
      true,
    );
    const inside = [...game.resourceNodes.values()]
      .filter((node) => node.kind !== 'fishing')
      .filter((node) =>
        CARAL_KIT_BLOCKERS.some(
          (b) => Math.abs(node.pos.x - b.x) < b.w / 2 + 1 && Math.abs(node.pos.z - b.z) < b.d / 2 + 1,
        ),
      )
      .map((node) => `${node.kind} (${node.pos.x.toFixed(1)}, ${node.pos.z.toFixed(1)})`);
    expect(inside).toEqual([]);
  });
});
