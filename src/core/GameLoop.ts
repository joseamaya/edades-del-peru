/**
 * Game seconds per real second at 1× in a campaign. Age of Empires IV trains a spearman in 15 s and raises a
 * house in 15 s; at 1.0 ours took 21–23 s and 20 s and every walk dragged. Scaling the clock speeds up walking,
 * works and training together, so each mission keeps its own balance.
 */
export const CAMPAIGN_PACE = 1.5;

/** Most fixed steps one frame may run: the 0.25 s frame clamp at 3x speed and the campaign pace is 68 steps. */
const MAX_STEPS = 72;
/** Simulation work one frame may spend catching up before the backlog is dropped. */
const STEP_BUDGET_MS = 40;

/** Main loop with smoothed delta time and game-speed scaling. */
export class GameLoop {
  /** Selectable game speeds, slowest to fastest. */
  static readonly SPEEDS: readonly number[] = [0.5, 1, 2, 3];

  private running = false;
  private rafId = 0;
  private lastTime = 0;
  private acc = 0;
  private lastFps = 0;
  private frames = 0;
  private fpsTimer = 0;
  private stepCount = 0;

  /** The speed the player picks (½×–3×). */
  speed = 1;
  /** Base pace under it, set once per match: what the player reads as 1×. */
  pace = 1;
  /** One step and everything drawn after it: what a script that drives the clock by hand calls. */
  onUpdate: (dt: number, time: number) => void | boolean = () => {};
  /** The rules alone. With `onPresent` it replaces `onUpdate` inside the loop. */
  onStep: ((dt: number, time: number) => void | boolean) | null = null;
  /**
   * Once per drawn frame, after its steps: `dt` is the game time they covered, or the time held when `stepped`
   * is false (paused). Posing a hundred figures at every step cost most of the simulation, and a slow frame,
   * which owes more steps, paid it several times over.
   */
  onPresent: ((dt: number, time: number, stepped: boolean) => void) | null = null;
  onRender: (alpha: number) => void = () => {};

  getFps(): number {
    return this.lastFps;
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  /** Step one place through SPEEDS, clamped at both ends. */
  changeSpeed(direction: number): void {
    const speeds = GameLoop.SPEEDS;
    const current = speeds.indexOf(this.speed);
    const next = speeds[Math.max(0, Math.min(speeds.length - 1, (current < 0 ? 1 : current) + direction))];
    if (next !== undefined) this.speed = next;
  }

  /** Whether frames are being driven: nothing that waits for the clock ends while it is stopped. */
  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    this.running = true;
    this.lastTime = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(loop);
      let dt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      dt = Math.min(dt, 0.25);
      this.acc += dt * this.speed * this.pace;

      // FPS
      this.frames++;
      this.fpsTimer += dt;
      if (this.fpsTimer >= 0.5) {
        this.lastFps = Math.round(this.frames / this.fpsTimer);
        this.frames = 0;
        this.fpsTimer = 0;
      }

      // Fixed logical step at 60Hz for determinism. A slow frame catches up with as many steps as the
      // owed game time needs (up to MAX_STEPS, which covers the 0.25 s clamp at 3x), so 2x and 3x keep
      // their speed on a modest GPU. Catching up stops at STEP_BUDGET_MS of simulation work instead of a
      // fixed count: only when the simulation itself is too slow is the rest of the backlog dropped,
      // which keeps a heavy frame from spiralling.
      const step = 1 / 60;
      const started = performance.now();
      let iterations = 0;
      let advanced = 0;
      const { onStep, onPresent } = this;
      while (this.acc >= step && iterations < MAX_STEPS) {
        const time = this.stepCount * step;
        const stepped = onStep && onPresent ? onStep(step, time) : this.onUpdate(step, time);
        if (stepped !== false) {
          this.stepCount++;
          advanced++;
        }
        this.acc -= step;
        iterations++;
        if (performance.now() - started > STEP_BUDGET_MS) break;
      }
      if (this.acc >= step) this.acc = 0;
      if (onStep && onPresent && iterations > 0) {
        onPresent((advanced || iterations) * step, Math.max(0, this.stepCount - 1) * step, advanced > 0);
      }
      this.onRender(this.acc / step);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.rafId);
  }
}
