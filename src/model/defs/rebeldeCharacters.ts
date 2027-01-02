import { CivId } from '../../core/types';
import { roleForVariant } from './variantHelpers';
import { POST_COLONIAL_ROLES, type PostColonialRole, type PostColonialSpec } from './postColonialCharacters';

/** Earth-tone palette shared by the m7 rebel infantry, cavalry and siege abstractions. */
export const REBELDE_PALETTE = {
  // Undyed homespun wool. The earlier red-brown (0x6a3a2a) matched the shared skin (#6b3f22), so the coat
  // read as a bare torso, and the later dark grey (0x4b4640) sank into the puna ground at the RTS zoom; the
  // palette stays an undocumented earth-tone abstraction.
  coat: 0x857c6c,
  trim: 0xd8a040,
  trousers: 0x3a2a1a,
  hatColor: 0x2a1c12,
} as const;

export type RebeldeRigVariant =
  `rebelde_${PostColonialRole | 'slinger'}_${'f' | 'm'}` | `rebelde_brena_${'soldier' | 'ranged'}_${'f' | 'm'}`;

/**
 * Late-colonial rebel abstraction for m7 (`INCA` in the Viceroyalty, 1780).
 * No specific rebel garment is documented, so this is a presentation-only
 * earth-tone outfit, not a documented uniform and not a Tahuantinsuyo one.
 * The firearm is the era abstraction for m7.
 */
export const REBELDE_SPEC: PostColonialSpec = {
  civ: CivId.INCA,
  ...REBELDE_PALETTE,
  hat: 'none',
  weapon: 'musket',
  sidearm: 'none',
};

/** The guerrillas of the Breña: the same homespun, and the red ribbon on the hat that told Cáceres's people. */
const BRENA_SPEC: PostColonialSpec = { ...REBELDE_SPEC, hat: 'felt', hatColor: 0x4a3c2e, hatBand: 0xc0322a };

export function rebeldeSpecForVariant(variant: string): PostColonialSpec {
  return variant.startsWith('rebelde_brena_') ? BRENA_SPEC : REBELDE_SPEC;
}

export function isRebeldeSlinger(variant: string): boolean {
  return variant === 'rebelde_slinger_f' || variant === 'rebelde_slinger_m';
}

export function isRebeldeVariant(variant: string): variant is RebeldeRigVariant {
  return variant.startsWith('rebelde_') && rebeldeRoleForVariant(variant) !== null;
}

export function rebeldeRoleForVariant(variant: string): PostColonialRole | null {
  // The slinger is a comunero in his poncho, dressed as the runner is; the sling in his hand is what sets him apart.
  if (isRebeldeSlinger(variant)) return 'scout';
  return roleForVariant(POST_COLONIAL_ROLES, variant);
}
