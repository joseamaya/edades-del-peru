import { describe, expect, it, vi } from 'vitest';

// The only test that sees the switch off: the gate must follow `OPEN_ALL_MISSIONS`, not a literal.
vi.mock('../src/core/release', () => ({ CAMPAIGN_ONLY: true, OPEN_ALL_MISSIONS: false }));

describe('the mission gate default follows the release switch', () => {
  it('closes the second mission when the switch is off', async () => {
    const { missionGate, parseCampaignProgress } = await import('../src/campaign/progress');
    const fresh = parseCampaignProgress(null);
    expect(missionGate(fresh, 'm2_chavin')).toEqual({ open: false, requires: 'm1_caral' });
    expect(missionGate(fresh, 'm1_caral').open).toBe(true);
  });
});
