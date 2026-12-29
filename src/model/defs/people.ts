/**
 * Shared human palette. The dossiers do not document skin tone or facial
 * features; this is a plausible darker Andean representation (not a portrait or
 * a reconstruction). Keep the rigid GLB and the procedural units in sync.
 */
export const HUMAN_SKIN = '#6b3f22';
export const HUMAN_HAIR = '#2a1c12';

import { Era, UnitKind } from '../../core/types';

export type PersonGender = 'female' | 'male';

/** Deterministic presentation gender for a unit id (50/50, no gameplay effect). */
export function genderForId(id: number): PersonGender {
  return id % 2 === 0 ? 'female' : 'male';
}

/** Scripted groups the sources describe as women: the slingers Tomasa Tito Condemayta led at Pilpinto. */
const WOMEN_TAGS: ReadonlySet<string> = new Set(['honderas']);

/**
 * Presentation gender of an anonymous unit. The Viceroyalty and Independence missionary is a friar or a
 * parish priest, and the Church ordained only men, so that role is always male; every other unit keeps the
 * deterministic split.
 */
export function unitGenderFor(kind: UnitKind, era: Era, id: number, tag = ''): PersonGender {
  if (WOMEN_TAGS.has(tag)) return 'female';
  if (kind === UnitKind.MISSIONARY && (era === Era.VICEROYALTY || era === Era.REPUBLIC)) return 'male';
  return genderForId(id);
}
