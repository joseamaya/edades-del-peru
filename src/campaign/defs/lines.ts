import type { TriggerEffect } from '../types';

/**
 * A line that holds only while these goals are open: an order, advice or a warning that events may overtake before its
 * turn to be read. What tells history or the outcome of a choice is left unmarked, so it is always read.
 */
export const whileOpen = (until: readonly string[], line: TriggerEffect): TriggerEffect =>
  line.type === 'dialogue' ? { ...line, until } : line;
