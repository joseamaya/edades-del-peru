import { RESOURCE_INFO } from '../core/Config';
import type { Resources } from '../core/types';

/** Goods a barter gives back for `ratio` steps (whole units). */
export function barterReturn(returns: Partial<Resources>, ratio: number): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const [kind, value] of Object.entries(returns) as [keyof Resources, number][]) {
    out[kind] = Math.floor(value * Math.min(1, Math.max(0, ratio)));
  }
  return out;
}

/** «40 de madera» for a barter's toast and button. */
export function barterLabel(back: Partial<Resources> | undefined): string {
  if (!back) return '';
  return (Object.entries(back) as [keyof Resources, number][])
    .map(([kind, value]) => `${value} de ${RESOURCE_INFO[kind].name.toLowerCase()}`)
    .join(' y ');
}
