import type { ObjState } from '../campaign/types';
import { t } from '../i18n';

/** The act a title opens with. */
export const ACT_TITLE = /^(Acto [IVXL]+) ·/;

/** An objective's title without its act, split at the first colon: the goal, and how to reach it. */
export function splitGoalTitle(title: string): { goal: string; how: string } {
  const text = title.replace(ACT_TITLE, '').trim();
  const at = text.indexOf(': ');
  if (at < 0) return { goal: text, how: '' };
  const how = text.slice(at + 2);
  return { goal: text.slice(0, at), how: how.charAt(0).toUpperCase() + how.slice(1) };
}

/**
 * Titles with a leading "o" for alternatives and a suffix for bonus objectives. The "o" joins a goal to another
 * road still open above it: once that road is closed, the one left is no alternative and reads alone.
 */
export function objectiveTitles(
  objs: { title: string; group?: string; optional?: boolean; state?: ObjState }[],
): string[] {
  const seen = new Set<string>();
  return objs.map((o) => {
    let title = o.title;
    const open = o.state === undefined || o.state === 'activo' || o.state === 'pendiente';
    if (o.group && open) {
      if (seen.has(o.group)) title = title.replace(/^(Acto [IVXL]+ · )?/, `$1${t('hud.objectives.alternative')}`);
      seen.add(o.group);
    }
    if (o.optional) title += t('hud.objectives.optionalSuffix');
    return title;
  });
}

const ACT_ORDER = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'].map((n) => `Acto ${n}`);

/** The latest act named by these titles, whatever their order: an Act I visit may be listed after Act II's rain. */
export function latestAct(titles: string[]): string | undefined {
  return titles
    .map((title) => ACT_TITLE.exec(title)?.[1])
    .filter((act): act is string => act !== undefined)
    .reduce<string | undefined>((a, b) => (a && ACT_ORDER.indexOf(a) > ACT_ORDER.indexOf(b) ? a : b), undefined);
}

/**
 * Whether a `wait` beat is named among the goals. Always when it asks for its clock (`countdown`: unless a goal is
 * being worked on, `always` even then). A plain beat of the story, only while there is nothing to go and do: with no
 * main goal open, or with none but «keep him alive», which stands all mission long. In that last case the optional
 * ones stay unsaid: they are the script's own timers.
 */
export function namesWait(
  wait: { countdown?: boolean | 'always'; optional?: boolean },
  open: readonly { kind: string }[],
): boolean {
  if (wait.countdown === 'always') return true;
  const working = open.some((goal) => goal.kind !== 'protect');
  if (working) return false;
  return !!wait.countdown || !open.length || !wait.optional;
}

/**
 * The bonus goal the player can work on now, for when the main ones only say «keep him alive». One left open in an
 * earlier act does not count: it is old news, not what to do next.
 */
export function bonusOfTheAct<T extends { def: { title: string }; state: ObjState }>(
  bonus: readonly T[],
  goals: readonly { def: { title: string }; state: ObjState }[],
): T | undefined {
  const act = latestAct(goals.filter((goal) => goal.state !== 'pendiente').map((goal) => goal.def.title));
  return bonus.find((row) => row.state === 'activo' && ACT_TITLE.exec(row.def.title)?.[1] === act);
}
