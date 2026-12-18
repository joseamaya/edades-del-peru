/** A body this small is a squad, not a formed body with ranks behind it: it gets no extras. */
export const PLAYER_BODY_MIN = 4;

/** Structurally an `ExtrasBody` (`WaveExtras.ts`), so the extras can follow it without the sim importing render. */
export interface PlayerBody {
  ids: number[];
  /** Men the body started with. */
  start: number;
  /** Seconds since it broke; null while it still stands. */
  routedFor: number | null;
}

/**
 * The player's formed bodies: men the player moved together in a period order (`periodFormations.ts`). Each
 * marches with extras behind it (`WaveExtras.ts`), as the enemy's formed waves do. A body lasts while its men
 * keep that order:
 *
 * - its losses thin the extras, as they do a wave's;
 * - a man given any other order leaves the body, and counts as gone, not fallen;
 * - a body left with fewer than `PLAYER_BODY_MIN` men, or none alive, breaks up.
 *
 * Render only, like the extras: not saved, not replayed. A loaded game starts with no bodies until the player
 * forms one again.
 */
export class PlayerBodies {
  private list: PlayerBody[] = [];

  get bodies(): readonly Readonly<PlayerBody>[] {
    return this.list;
  }

  /** The men formed in a period order: they leave any body they were in and stand as one body. */
  form(ids: readonly number[]): void {
    this.release(ids);
    if (ids.length < PLAYER_BODY_MIN) return;
    this.list.push({ ids: [...ids], start: ids.length, routedFor: null });
  }

  /** The men given another order leave their bodies, without counting as losses. */
  release(ids: readonly number[]): void {
    if (this.list.length === 0 || ids.length === 0) return;
    const gone = new Set(ids);
    this.list = this.list.filter((b) => {
      const kept = b.ids.filter((id) => !gone.has(id));
      if (kept.length === b.ids.length) return true;
      b.start -= b.ids.length - kept.length;
      b.ids = kept;
      return b.start >= PLAYER_BODY_MIN;
    });
  }

  /** Drop the bodies with no man alive. */
  prune(alive: (id: number) => boolean): void {
    if (this.list.length === 0) return;
    this.list = this.list.filter((b) => b.ids.some(alive));
  }

  clear(): void {
    this.list = [];
  }
}
