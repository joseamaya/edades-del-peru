import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAMPAIGN_PACE, GameLoop } from '../src/core/GameLoop';

const originalRaf = globalThis.requestAnimationFrame;
const originalCancel = globalThis.cancelAnimationFrame;

function harness() {
  const queue: FrameRequestCallback[] = [];
  let now = 0;
  let paused = false;
  (globalThis as unknown as { requestAnimationFrame: (cb: FrameRequestCallback) => number }).requestAnimationFrame = (
    cb,
  ) => {
    queue.push(cb);
    return queue.length;
  };
  (globalThis as unknown as { cancelAnimationFrame: (id: number) => void }).cancelAnimationFrame = () => {};
  vi.spyOn(performance, 'now').mockImplementation(() => now);

  const loop = new GameLoop();
  const times: number[] = [];
  loop.onUpdate = (_dt, time) => {
    times.push(time);
    return !paused;
  };
  loop.start();
  const advance = (ms: number): void => {
    now += ms;
    const frame = queue.shift();
    frame?.(now);
  };
  return {
    loop,
    times,
    advance,
    setPaused(value: boolean): void {
      paused = value;
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.requestAnimationFrame = originalRaf;
  globalThis.cancelAnimationFrame = originalCancel;
});

describe('GameLoop simulation clock', () => {
  it('passes stepCount * step regardless of wall-clock cadence', () => {
    const { loop, times, advance } = harness();
    advance(100);
    advance(200);
    expect(times.slice(0, 6).map((t) => t.toFixed(6))).toEqual([0, 1, 2, 3, 4, 5].map((k) => (k / 60).toFixed(6)));
    expect(times.slice(6, 12).map((t) => t.toFixed(6))).toEqual([6, 7, 8, 9, 10, 11].map((k) => (k / 60).toFixed(6)));
    loop.stop();
  });

  it('does not advance the clock for steps that did not simulate', () => {
    const { loop, times, advance, setPaused } = harness();
    setPaused(true);
    advance(100);
    expect(new Set(times)).toEqual(new Set([0]));
    setPaused(false);
    advance(100);
    expect(times.slice(-6).map((t) => t.toFixed(6))).toEqual([0, 1, 2, 3, 4, 5].map((k) => (k / 60).toFixed(6)));
    loop.stop();
  });

  it('keeps 3x speed on a slow frame instead of capping it at 8 steps', () => {
    const { loop, times, advance } = harness();
    loop.speed = 3;
    // 10 fps at 3x owes 0.3 s of game time per frame: 18 steps, all of them simulated
    advance(100);
    advance(100);
    expect(times.length).toBeGreaterThanOrEqual(35);
    loop.stop();
  });

  it('runs a campaign at its base pace and keeps it at 3x on a slow frame', () => {
    const { loop, times, advance } = harness();
    loop.pace = CAMPAIGN_PACE;
    for (let i = 0; i < 60; i++) advance(1000 / 60);
    expect(times.length).toBeGreaterThanOrEqual(89);
    expect(times.length).toBeLessThanOrEqual(90);
    loop.speed = 3;
    const before = times.length;
    advance(250);
    expect(times.length - before).toBeGreaterThanOrEqual(67);
    loop.stop();
  });

  it('presents once per frame over all the time its steps covered', () => {
    const { loop, times, advance } = harness();
    const steps: number[] = [];
    const frames: { dt: number; stepped: boolean }[] = [];
    let paused = false;
    loop.onStep = (_dt, time) => {
      steps.push(time);
      return !paused;
    };
    loop.onPresent = (dt, _time, stepped) => frames.push({ dt, stepped });
    advance(100);
    advance(200);
    expect(times).toHaveLength(0);
    expect(frames).toHaveLength(2);
    expect(frames.reduce((sum, f) => sum + f.dt, 0)).toBeCloseTo(steps.length / 60, 6);
    paused = true;
    advance(100);
    expect(frames.at(-1)!.stepped).toBe(false);
    // Nothing owed, nothing to present.
    advance(1);
    expect(frames).toHaveLength(3);
    loop.stop();
  });

  it('steps through the selectable speeds and clamps at both ends', () => {
    const loop = new GameLoop();
    loop.setSpeed(1);
    loop.changeSpeed(1);
    expect(loop.speed).toBe(2);
    loop.changeSpeed(1);
    expect(loop.speed).toBe(3);
    loop.changeSpeed(1);
    expect(loop.speed).toBe(3);
    loop.changeSpeed(-1);
    expect(loop.speed).toBe(2);
    loop.setSpeed(0.5);
    loop.changeSpeed(-1);
    expect(loop.speed).toBe(0.5);
  });
});
