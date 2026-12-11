import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/AudioEngine';

/** A minimal AudioContext: enough nodes for init(), and a state that suspend/resume flip. */
class FakeContext {
  state: 'running' | 'suspended' = 'running';
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  suspend = vi.fn(async () => {
    this.state = 'suspended';
  });
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  private node() {
    const param = () => ({
      value: 0,
      setValueAtTime: () => {},
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
      setTargetAtTime: () => {},
      cancelScheduledValues: () => {},
    });
    return { gain: param(), frequency: param(), Q: param(), connect: () => {}, disconnect: () => {} };
  }
  createGain() {
    return this.node();
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
}

describe('AudioEngine hold', () => {
  const previous = (globalThis as { AudioContext?: unknown }).AudioContext;
  afterEach(() => {
    (globalThis as { AudioContext?: unknown }).AudioContext = previous;
  });

  function engine(): { audio: AudioEngine; ctx: FakeContext } {
    let ctx: FakeContext | null = null;
    (globalThis as { AudioContext?: unknown }).AudioContext = function () {
      ctx = new FakeContext();
      return ctx;
    };
    const audio = new AudioEngine();
    audio.init();
    return { audio, ctx: ctx! };
  }

  it('suspends the sound while the tab is hidden or the game paused, and resumes once both end', () => {
    const { audio, ctx } = engine();
    audio.hold('hidden', true);
    expect(ctx.state).toBe('suspended');
    audio.hold('paused', true);
    audio.hold('hidden', false);
    expect(ctx.state, 'still paused').toBe('suspended');
    audio.resume();
    expect(ctx.state, 'a click does not wake a paused game').toBe('suspended');
    audio.hold('paused', false);
    expect(ctx.state).toBe('running');
    expect(audio.held).toBe(false);
  });

  it('a context created while held starts suspended', () => {
    const audio = new AudioEngine();
    audio.hold('hidden', true);
    let ctx: FakeContext | null = null;
    (globalThis as { AudioContext?: unknown }).AudioContext = function () {
      ctx = new FakeContext();
      return ctx;
    };
    audio.init();
    expect(ctx!.state).toBe('suspended');
  });
});
