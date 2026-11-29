import { afterEach, describe, expect, it } from 'vitest';
import { setAutoStart } from '../src/core/Game';
import { headlessMission } from './headless';
import type { Game } from '../src/core/Game';

/**
 * The opening bases spawn before `Game.mission` exists, so the dressing profile must be resolved from
 * `missionDef`. Reading `mission` instead silently returned the generic household set for the campaigns whose
 * seat is a camp, so this locks the spawn path, not just `dressingProfileFor`.
 */
describe('dressing profile at base spawn', () => {
  let game: Game | null = null;
  const mission = (id: string): Game => (game = headlessMission(id));

  afterEach(() => {
    game?.destroy();
    game = null;
    setAutoStart(true);
  });

  it('gives the 1780 rebellion its provisioned camp', () => {
    // The royalist seat has no opening base: it joins the mission later.
    expect(mission('m7_tupac_amaru').dressingProfiles[0]).toBe('rebel');
  });

  it('gives the Lima 1536 besiegers a field camp, not an Inca household', () => {
    expect(mission('m_lima').dressingProfiles).toEqual(['colonial', 'camp']);
  });

  it('keeps the Inca household at Cusco 1536 and Vilcabamba, with the enemy camp set', () => {
    expect(mission('m_cusco_1536').dressingProfiles).toEqual(['inca', 'colonial']);
    mission('m_vilcabamba');
    expect(game!.dressingProfiles).toEqual(['inca', 'colonial']);
  });

  it('dresses both patriot and royalist seats of the independence campaign', () => {
    expect(mission('m8_independencia').dressingProfiles).toEqual(['republican', 'colonial']);
  });
});
