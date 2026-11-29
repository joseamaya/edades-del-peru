import { describe, expect, it } from 'vitest';
import { headlessMission } from './headless';

/**
 * The opening bases spawn before `Game.mission` exists, so the dressing profile must be resolved from
 * `missionDef`. Reading `mission` instead silently returned the generic household set for the campaigns whose
 * seat is a camp, so this locks the spawn path, not just `dressingProfileFor`.
 */
describe('dressing profile at base spawn', () => {
  it('gives the 1780 rebellion its provisioned camp', () => {
    // The royalist seat has no opening base: it joins the mission later.
    expect(headlessMission('m7_tupac_amaru').dressingProfiles[0]).toBe('rebel');
  });

  it('gives the Lima 1536 besiegers a field camp, not an Inca household', () => {
    const game = headlessMission('m_lima');
    expect(game.dressingProfiles).toEqual(['colonial', 'camp']);
  });

  it('keeps the Inca household at Cusco 1536 and Vilcabamba, with the enemy camp set', () => {
    expect(headlessMission('m_cusco_1536').dressingProfiles).toEqual(['inca', 'colonial']);
    expect(headlessMission('m_vilcabamba').dressingProfiles).toEqual(['inca', 'colonial']);
  });

  it('dresses both patriot and royalist seats of the independence campaign', () => {
    expect(headlessMission('m8_independencia').dressingProfiles).toEqual(['republican', 'colonial']);
  });
});
