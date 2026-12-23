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
