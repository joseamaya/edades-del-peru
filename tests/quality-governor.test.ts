import { describe, it, expect } from 'vitest';
import { QualityGovernor } from '../src/core/QualityGovernor';
import type { Game } from '../src/core/Game';

/** A game stub whose frame rate the test sets; it records every preset the governor applies. */
function stub(quality: 'high' | 'medium' | 'low') {
  const state = { fps: 60, applied: [] as string[] };
  const game = {
    settings: { quality },
    pixelRatioOverride: null as number | null,
    loop: { getFps: () => state.fps },
    applyQualityPreset: (q: string) => state.applied.push(q),
    setPixelRatioOverride(r: number | null) {
      this.pixelRatioOverride = r;
    },
  };
  return { state, game: game as unknown as Game };
}

/** Run `seconds` of evaluation windows at `fps`. */
function run(gov: QualityGovernor, state: { fps: number }, fps: number, seconds: number): void {
  state.fps = fps;
  for (let t = 0; t < seconds; t += 0.5) gov.update(0.5);
}

describe('QualityGovernor', () => {
  it('never climbs above a preset the player chose', () => {
    const { state, game } = stub('low');
    const gov = new QualityGovernor(game);
    run(gov, state, 60, 30);
    expect(gov.applied).toBe('low');
  });

  it('climbs one step above a suggested preset when the frame rate holds', () => {
    const { state, game } = stub('low');
    const gov = new QualityGovernor(game);
    gov.allowProbe();
    run(gov, state, 60, 30);
    expect(gov.applied).toBe('medium');
    expect(state.applied).toEqual(['medium']);
  });

  it('settles back on the suggested preset for good once the step up cannot hold', () => {
    const { state, game } = stub('low');
    const gov = new QualityGovernor(game);
    gov.allowProbe();
    run(gov, state, 60, 12);
    expect(gov.applied).toBe('medium');
    run(gov, state, 38, 9);
    expect(gov.applied).toBe('low');
    run(gov, state, 60, 60);
    expect(gov.applied).toBe('low');
    expect(gov.ceiling).toBe('low');
  });

  it('a preset the player picks clears the probe', () => {
    const { state, game } = stub('medium');
    const gov = new QualityGovernor(game);
    gov.allowProbe();
    expect(gov.ceiling).toBe('high');
    gov.setUserQuality('low');
    run(gov, state, 60, 30);
    expect(gov.applied).toBe('low');
  });

  it('still recovers the chosen preset after a heavy moment', () => {
    const { state, game } = stub('high');
    const gov = new QualityGovernor(game);
    run(gov, state, 38, 9);
    expect(gov.applied).toBe('medium');
    run(gov, state, 60, 12);
    expect(gov.applied).toBe('high');
  });
});
