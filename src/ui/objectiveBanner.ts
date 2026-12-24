/** One line waiting for the plaque under the top bar. */
export interface BannerNotice {
  kind: 'new' | 'completed' | 'failed' | 'act';
  title: string;
  kicker?: string;
  id?: string;
}

/** What the plaque shows at once: an act with the goals it opens, or every waiting goal of one kind. */
export interface Banner {
  kind: BannerNotice['kind'];
  /** The act's own lines; goals carry theirs in `goals`. */
  act?: { title: string; kicker: string };
  goals: string[];
}

/** Goals the plaque lists by name; the rest are counted. */
export const BANNER_GOALS = 5;

/** Whether a goal of `kind` belongs on a plaque of kind `on`: an act lists the goals it opens. */
export function joinsBanner(on: BannerNotice['kind'], kind: BannerNotice['kind']): boolean {
  return kind !== 'act' && (on === kind || (on === 'act' && kind === 'new'));
}

/**
 * Take the next plaque out of the queue. Goals of the same kind go together, so a burst reads as one list;
 * none crosses into the next act. A new goal that is no longer open (met or lost while it waited) is dropped.
 */
export function takeBanner(queue: BannerNotice[], isOpen: (id: string) => boolean): Banner | null {
  const waiting = queue.filter((q) => q.kind !== 'new' || q.id === undefined || isOpen(q.id));
  queue.length = 0;
  const first = waiting.shift();
  if (!first) return null;
  const nextAct = waiting.findIndex((q) => q.kind === 'act');
  const reach = nextAct < 0 ? waiting.length : nextAct;
  const joined = waiting.filter((q, i) => i < reach && joinsBanner(first.kind, q.kind));
  queue.push(...waiting.filter((q) => !joined.includes(q)));
  const goals = joined.map((q) => q.title);
  return first.kind === 'act'
    ? { kind: 'act', act: { title: first.title, kicker: first.kicker ?? '' }, goals }
    : { kind: first.kind, goals: [first.title, ...goals] };
}

/** Seconds the plaque stays up: longer for an act and for each goal listed, never so long that it goes stale. */
export function bannerSeconds(banner: Banner): number {
  const listed = Math.min(banner.goals.length, BANNER_GOALS);
  return Math.min(8, banner.act ? 5.5 + 0.8 * listed : 3.6 + 0.8 * (listed - 1));
}
