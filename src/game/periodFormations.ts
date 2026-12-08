import { CivId, Era, UnitKind } from '../core/types';
import { unitClassFor } from '../model/defs/units';
import { formationSlots, type FormationSlot, type WaveOrder } from '../campaign/waveFormation';

/**
 * The player's period battle orders (plan step 5 of `docs/design/batallas-de-epoca.md`): the same templates the
 * enemy waves march in (`waveFormation.ts`), offered in the formation cycle next to the generic box, line and
 * dispersed order.
 *
 * - `host`: the Andean host, slingers in a loose screen in front and the mass behind.
 * - `firing_line`: two ranks with the shooters at the centre of both, so the ranks can fire in turn.
 * - `column`: the column of attack, four files wide.
 * - `open`: open order, one loose rank (the 1879–1881 rifle fight).
 */
export type PeriodOrder = 'host' | 'firing_line' | 'column' | 'open';

/** The player's formation cycle: the generic orders and the period ones. */
export type FormationPreset = 'box' | 'line' | 'dispersed' | PeriodOrder;

export const PERIOD_ORDERS: readonly PeriodOrder[] = ['host', 'firing_line', 'column', 'open'];

const WAVE_ORDER: Record<PeriodOrder, WaveOrder> = {
  host: 'host',
  firing_line: 'line',
  column: 'column',
  open: 'open',
};

export function isPeriodOrder(preset: string): preset is PeriodOrder {
  return (PERIOD_ORDERS as readonly string[]).includes(preset);
}

/**
 * The orders a side fought in. The Andean peoples fought as a host, even in 1536 and 1780; the conquest
 * hueste closed up in a column; the armies of the Independence formed the firing line and the column of
 * attack; the armies of 1879 fought the rifle fight in open order and still formed lines.
 */
export function periodOrders(civ: CivId, era: Era): PeriodOrder[] {
  switch (civ) {
    case CivId.HUESTE_INDIANA:
      return ['column'];
    case CivId.REALISTAS:
    case CivId.PATRIOTAS:
      return ['firing_line', 'column'];
    case CivId.REPUBLIC:
    case CivId.CHILE:
      return ['open', 'firing_line'];
    default:
      // An Andean side that reaches the firearm (a skirmish carried into the Republic) can form a line too.
      return era >= Era.REPUBLIC ? ['host', 'firing_line'] : ['host'];
  }
}

/** Riders on each wing stand in this many ranks. */
const WING_RANKS = 2;
/** Gap between the foot and the first file of riders, in intervals. */
const WING_GAP = 1.5;

/**
 * Slots for the player's men in a period order, one per man in the order given. The foot take the period
 * template; the riders form on the wings, alternately right and left, two ranks deep, as the period's
 * cavalry did. A body of riders alone forms a two-rank squadron.
 */
export function periodSlots(kinds: readonly UnitKind[], order: PeriodOrder, spacing: number): FormationSlot[] {
  const mounted = kinds.map((k) => unitClassFor(k) === 'cavalry');
  const footIdx: number[] = [];
  const riderIdx: number[] = [];
  mounted.forEach((m, i) => (m ? riderIdx : footIdx).push(i));
  const out: FormationSlot[] = new Array(kinds.length);
  if (footIdx.length === 0) {
    const slots = formationSlots(
      riderIdx.map(() => false),
      'line',
      spacing,
    );
    riderIdx.forEach((idx, k) => (out[idx] = slots[k]));
    return out;
  }
  const foot = formationSlots(
    footIdx.map((i) => unitClassFor(kinds[i]) === 'ranged'),
    WAVE_ORDER[order],
    spacing,
  );
  footIdx.forEach((idx, k) => (out[idx] = foot[k]));
  const edge = Math.max(...foot.map((s) => Math.abs(s.lateral)));
  riderIdx.forEach((idx, k) => {
    const side = k % 2 === 0 ? 1 : -1;
    const onWing = Math.floor(k / 2);
    const file = Math.floor(onWing / WING_RANKS);
    const rank = onWing % WING_RANKS;
    out[idx] = { lateral: side * (edge + spacing * (WING_GAP + file)), depth: rank * spacing };
  });
  return out;
}
