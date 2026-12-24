import type { Mission } from '../campaign/Mission';
import type { MatchStatsCollector } from './matchStats';

/** Stable localStorage key: the anonymous player id, or `off` once the player opts out. */
const STORAGE_KEY = 'peru-stats';
const SOURCE_KEY = 'peru-source';
const OFF = 'off';
const TICK_MS = 5000;
const REPORT_MS = 60_000;
/** URL params of the debug harness: those matches are not somebody playing. */
const DEBUG_PARAMS = ['noloop', 'speed', 'era', 'rig', 'director', 'mapSeed', 'fog', 'low', 'cine', 'mod'];

const ENDPOINT = import.meta.env.VITE_STATS_URL as string | undefined;
const API_KEY = import.meta.env.VITE_STATS_KEY as string | undefined;
/** Commit of the published build, to compare releases. */
const BUILD = ((import.meta.env.VITE_STATS_BUILD as string | undefined) ?? '').slice(0, 7);

/** One match as `record_play` stores it (`supabase/play-stats.sql`). */
export interface PlayReport {
  id: string;
  player: string;
  mission: string;
  continued: boolean;
  status: 'playing' | 'won' | 'lost';
  seconds: number;
  objective: string | null;
  objectives_done: number;
  objectives_total: number;
  army: number;
  workers: number;
  buildings: number;
  kills: number;
  lost: number;
  food: number;
  wood: number;
  silver: number;
  stone: number;
  version: string;
  device: 'desktop' | 'mobile';
  source: string | null;
}

interface PlayedGame {
  readonly mission: Pick<Mission, 'def' | 'won' | 'getObjectiveState'> | null;
  readonly matchStats: Pick<MatchStatsCollector, 'samples'>;
}

type PlayProgress = Omit<PlayReport, 'id' | 'player' | 'continued' | 'seconds' | 'version' | 'device' | 'source'>;

/** Only the published site is built with an endpoint, so local builds and tests report nothing. */
export function statsConfigured(): boolean {
  return !!ENDPOINT && !!API_KEY;
}

export function statsAllowed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== OFF;
  } catch {
    return false;
  }
}

/** Opting out also forgets the id, so opting in again starts as somebody new. */
export function setStatsAllowed(allowed: boolean): void {
  try {
    if (allowed) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, OFF);
  } catch {
    /* storage unavailable: nothing is reported either */
  }
}

/** The browser's own "do not track me" signals count as an opt-out. */
function browserObjects(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
}

function playerId(): string | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === OFF) return null;
    if (stored) return stored;
    const id = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    return null;
  }
}

/** Where a visit came from: the `?ref=` tag of a shared link, else the site that linked here. */
export function visitSource(search: string, referrer: string, host: string): string | null {
  const tag = new URLSearchParams(search).get('ref');
  if (tag && /^[\w-]{1,40}$/.test(tag)) return tag.toLowerCase();
  try {
    const from = new URL(referrer).hostname;
    return from && from !== host ? from.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
}

/** Matches start by reloading the page, so the source is kept for the rest of the tab's session. */
export function rememberSource(): string | null {
  if (!statsConfigured() || !statsAllowed()) return null;
  try {
    const kept = sessionStorage.getItem(SOURCE_KEY);
    if (kept) return kept;
    const source = visitSource(location.search, document.referrer, location.hostname);
    if (source) sessionStorage.setItem(SOURCE_KEY, source);
    return source;
  } catch {
    return null;
  }
}

/** What the human player has done so far, or null outside a mission. */
export function describePlay(game: PlayedGame): PlayProgress | null {
  const mission = game.mission;
  if (!mission) return null;
  const goals = mission.def.objectives.filter((o) => !o.optional);
  const samples = game.matchStats.samples;
  const row = samples[samples.length - 1]?.players.find((p) => p.id === 0);
  return {
    mission: mission.def.id,
    status: mission.won === null ? 'playing' : mission.won ? 'won' : 'lost',
    objective: goals.find((o) => mission.getObjectiveState(o.id) === 'activo')?.id ?? null,
    objectives_done: goals.filter((o) => mission.getObjectiveState(o.id) === 'completed').length,
    objectives_total: goals.length,
    army: row?.army ?? 0,
    workers: row?.workers ?? 0,
    buildings: row?.buildings ?? 0,
    kills: row?.kills ?? 0,
    lost: row?.lost ?? 0,
    food: Math.round(row?.gathered.food ?? 0),
    wood: Math.round(row?.gathered.wood ?? 0),
    silver: Math.round(row?.gathered.silver ?? 0),
    stone: Math.round(row?.gathered.stone ?? 0),
  };
}

/** Counts the seconds a match is on screen and decides when it is worth reporting. */
export class PlayClock {
  private played = 0;
  private last: number;
  private reported = -Infinity;
  private closed = false;

  constructor(now: number) {
    this.last = now;
  }

  get seconds(): number {
    return Math.round(this.played / 1000);
  }

  /** `visible` says whether the tab was on screen since the previous call; a sleeping laptop is not play time. */
  advance(now: number, visible: boolean): void {
    if (visible) this.played += Math.min(Math.max(0, now - this.last), TICK_MS * 2);
    this.last = now;
  }

  /** True when a report is due: the first one, one a minute, the ending, and when the page is going away. */
  due(now: number, ended: boolean, leaving: boolean): boolean {
    if (this.closed) return false;
    // Closing a tab fires both `visibilitychange` and `pagehide`.
    if (!ended && now - this.reported < (leaving ? 1000 : REPORT_MS)) return false;
    this.reported = now;
    this.closed = ended;
    return true;
  }
}

function send(report: PlayReport): void {
  // `keepalive` lets the last report outlive the page. A lost report is not worth bothering the player.
  void fetch(`${ENDPOINT}/rest/v1/rpc/record_play`, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    headers: { apikey: API_KEY!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p: report }),
  }).catch(() => undefined);
}

/** Report this match while it is played. It only reads the game, from outside the simulation. */
export function reportPlay(game: PlayedGame, continued: boolean): void {
  if (!statsConfigured() || navigator.webdriver || browserObjects()) return;
  const params = new URLSearchParams(location.search);
  if (!game.mission || DEBUG_PARAMS.some((key) => params.has(key))) return;
  const player = playerId();
  if (!player) return;
  const fixed = {
    id: crypto.randomUUID(),
    player,
    continued,
    version: BUILD,
    device: matchMedia('(pointer: coarse)').matches ? ('mobile' as const) : ('desktop' as const),
    source: rememberSource(),
  };
  const clock = new PlayClock(performance.now());
  let visible = !document.hidden;
  const check = (leaving: boolean): void => {
    const now = performance.now();
    clock.advance(now, visible);
    visible = !document.hidden;
    const progress = describePlay(game);
    if (!progress || !statsAllowed()) return;
    if (clock.due(now, progress.status !== 'playing', leaving)) send({ ...fixed, ...progress, seconds: clock.seconds });
  };
  check(false);
  window.setInterval(() => check(false), TICK_MS);
  document.addEventListener('visibilitychange', () => check(document.hidden));
  window.addEventListener('pagehide', () => check(true));
}
