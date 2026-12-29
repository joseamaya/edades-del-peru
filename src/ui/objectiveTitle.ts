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
