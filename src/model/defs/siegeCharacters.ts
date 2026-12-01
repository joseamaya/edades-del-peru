import { CivId, Era, UnitKind } from '../../core/types';
import {
  EARLY_SPANISH_COAT,
  EARLY_SPANISH_TROUSERS,
  POST_COLONIAL_CULTURES,
  POST_COLONIAL_SPECS,
  postColonialCultureForCiv,
  type PostColonialCulture,
  type RealistaHat,
} from './postColonialCharacters';
import { REBELDE_PALETTE } from './rebeldeCharacters';

export type SiegeWeapon = 'cannon' | 'mortar' | 'tank';

export const SIEGE_VARIANTS = [
  'siege_cannon_realistas',
  'siege_cannon_patriotas',
  'siege_cannon_republica',
  'siege_cannon_chile',
  'siege_cannon_rebelde',
  // The 1535–1572 falconete crew of the hueste: the same coleto as the morion infantry, not the Bourbon blue.
  'siege_cannon_hueste',
  'siege_mortar_realistas',
  'siege_mortar_patriotas',
  'siege_mortar_republica',
  'siege_mortar_chile',
  'siege_mortar_rebelde',
  'siege_tank_republica',
] as const;

export type SiegeRigVariant = (typeof SIEGE_VARIANTS)[number];

export interface SiegeSpec {
  coat: number;
  trim: number;
  trousers: number;
  wood: number;
  tankHull: number;
  tankTrack: number;
}

const SIEGE_SPECS: Record<PostColonialCulture | 'rebelde' | 'hueste', SiegeSpec> = {
  ...(Object.fromEntries(
    POST_COLONIAL_CULTURES.map((culture) => [culture, siegeSpec(culture, 0x5a3a1e, 0x3f4a2a, 0x151515)]),
  ) as Record<PostColonialCulture, SiegeSpec>),
  hueste: {
    coat: EARLY_SPANISH_COAT,
    trim: POST_COLONIAL_SPECS.realistas.trim,
    trousers: EARLY_SPANISH_TROUSERS,
    wood: 0x5a3a1e,
    tankHull: 0x3f4a2a,
    tankTrack: 0x151515,
  },
  rebelde: {
    coat: REBELDE_PALETTE.coat,
    trim: REBELDE_PALETTE.trim,
    trousers: REBELDE_PALETTE.trousers,
    wood: 0x4a2a14,
    tankHull: 0x3f4a2a,
    tankTrack: 0x151515,
  },
};

function siegeSpec(culture: PostColonialCulture, wood: number, tankHull: number, tankTrack: number): SiegeSpec {
  const post = POST_COLONIAL_SPECS[culture];
  return { coat: post.coat, trim: post.trim, trousers: post.trousers, wood, tankHull, tankTrack };
}

export function isSiegeVariant(variant: string): variant is SiegeRigVariant {
  return (SIEGE_VARIANTS as readonly string[]).includes(variant);
}

/** `realistaHat` is the realistas' period (`realistaHatFor`): a morion crew is the early hueste. */
export function siegeVariantFor(
  kind: UnitKind,
  era: Era,
  civ: CivId,
  realistaHat: RealistaHat | null = null,
): SiegeRigVariant | null {
  if (kind === UnitKind.TANK || (kind === UnitKind.CAVALRY && era === Era.CONTEMPORARY)) {
    if (era !== Era.CONTEMPORARY || civ !== CivId.REPUBLIC) return null;
    return 'siege_tank_republica';
  }
  if (kind !== UnitKind.ARTILLERY && kind !== UnitKind.MORTAR) return null;
  if (era !== Era.VICEROYALTY && era !== Era.REPUBLIC && era !== Era.CONTEMPORARY) return null;
  const weapon: SiegeWeapon = kind === UnitKind.MORTAR ? 'mortar' : 'cannon';
  if (civ === CivId.INCA) return `siege_${weapon}_rebelde` as SiegeRigVariant;
  const culture = postColonialCultureForCiv(civ);
  if (!culture) return null;
  // Only the light piece existed in 1532–1572; a mortar keeps the realista crew.
  if (culture === 'realistas' && realistaHat === 'morion' && weapon === 'cannon') return 'siege_cannon_hueste';
  return `siege_${weapon}_${culture}` as SiegeRigVariant;
}

export function siegeWeaponForVariant(variant: SiegeRigVariant): SiegeWeapon {
  return variant.split('_')[1] as SiegeWeapon;
}

export function siegeSpecForVariant(variant: SiegeRigVariant): SiegeSpec {
  const culture = variant.split('_')[2] as PostColonialCulture | 'rebelde' | 'hueste';
  return SIEGE_SPECS[culture];
}
