/** A figure's own fraction, the same every time for the same numbers. */
export function ownShare(id: number, salt: number): number {
  const s = Math.sin(id * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Seconds a blow is drawn after the match deals it. Lines that meet at once strike at once for the rules; drawn so,
 * everyone swung on the same beat. Of two rivals, one answers the other half a turn later.
 */
export function blowDelay(id: number, foe: number, turn: number, every: number): number {
  const pair = ownShare(Math.min(id, foe), Math.max(id, foe));
  const answer = id > foe ? 0.5 : 0;
  const slack = ownShare(id, turn) * 0.16;
  return ((pair + answer + slack) % 1) * every * 0.9;
}
