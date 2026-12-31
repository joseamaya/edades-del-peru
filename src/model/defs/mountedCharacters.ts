import { CivId } from '../../core/types';
import {
  POST_COLONIAL_SPECS,
  REALISTA_BICORN_HAT_COLOR,
  postColonialCultureForCiv,
  type PostColonialCulture,
  type PostColonialSpec,
  type RealistaHat,
} from './postColonialCharacters';
import { REBELDE_PALETTE } from './rebeldeCharacters';

/**
 * Uniform abstractions for post-1532 mounted units; see docs/historia/atuendos.md §6.
 * The m7 rebel palette is an explicitly undocumented earth-tone abstraction.
 */
export const MOUNTED_VARIANTS = [
  'mounted_realistas',
  'mounted_realistas_tricorn',
  'mounted_realistas_bicorn',
  'mounted_patriotas',
  'mounted_republica',
  'mounted_chile',
  'mounted_rebelde',
  // The patriot montoneras (1820–1824): irregular horsemen in civilian dress, poncho and lance.
  'mounted_montonera',
  // Manco Inca at Ollantaytambo (1537), lance in hand on a horse taken from the Spaniards (Prescott).
  'mounted_inca',
  // A saddled horse nobody rides, tied at the square of Lima.
  'mounted_riderless',
  // A mule under a pack saddle; what it carries follows its tag (`PACK_LOADS`).
  'mounted_mule',
] as const;

export type MountedRigVariant = (typeof MOUNTED_VARIANTS)[number];

/** What a mission's mule carries, by the tag it takes when it is loaded (`load` effect). */
export type PackLoad = 'water' | 'cartridges' | 'wounded';
export const PACK_LOADS: Readonly<Record<string, PackLoad>> = {
  mula_agua: 'water',
  mula_cartuchos: 'cartridges',
  mula_heridos: 'wounded',
};

/** Presentation-only horse coat and points (mane, tail, lower legs). */
export interface HorsePalette {
  horseCoat: number;
  horsePoints: number;
}

export type MountedSpec = Pick<PostColonialSpec, 'coat' | 'trim' | 'trousers' | 'hat' | 'hatColor'> & HorsePalette;

/** Bay/chestnut/dark-bay variety; a presentation abstraction, not a breed claim. */
const HORSE_COATS: Record<PostColonialCulture | 'rebelde' | 'montonera', HorsePalette> = {
  realistas: { horseCoat: 0x6a4224, horsePoints: 0x1c120b },
  patriotas: { horseCoat: 0x8a5a34, horsePoints: 0x4a2c18 },
  republica: { horseCoat: 0x5a3a22, horsePoints: 0x2a1a10 },
  chile: { horseCoat: 0x7a4a28, horsePoints: 0x2a1a10 },
  rebelde: { horseCoat: 0x6b4a30, horsePoints: 0x2e1d12 },
  montonera: { horseCoat: 0x9a7a52, horsePoints: 0x3a2618 },
};

export const MOUNTED_SPECS: Record<MountedRigVariant, MountedSpec> = {
  mounted_realistas: { ...specFromCulture('realistas'), ...HORSE_COATS.realistas },
  mounted_realistas_tricorn: {
    ...specFromCulture('realistas'),
    hat: 'tricorn',
    hatColor: REALISTA_BICORN_HAT_COLOR,
    ...HORSE_COATS.realistas,
  },
  mounted_realistas_bicorn: {
    ...specFromCulture('realistas'),
    hat: 'bicorn',
    hatColor: REALISTA_BICORN_HAT_COLOR,
    ...HORSE_COATS.realistas,
  },
  mounted_patriotas: { ...specFromCulture('patriotas'), ...HORSE_COATS.patriotas },
  mounted_republica: { ...specFromCulture('republica'), ...HORSE_COATS.republica },
  mounted_chile: { ...specFromCulture('chile'), ...HORSE_COATS.chile },
  mounted_rebelde: {
    ...REBELDE_PALETTE,
    hat: 'bicorn',
    ...HORSE_COATS.rebelde,
  },
  mounted_montonera: {
    ...specFromCulture('patriotas'),
    // A plain woollen saddle cloth, not the line cavalry's trim.
    trim: 0x7a2e24,
    hat: 'none',
    ...HORSE_COATS.montonera,
  },
  // Dark bay with a pale muzzle and a sackcloth pad; a presentation abstraction, like the horses' coats.
  mounted_mule: { ...specFromCulture('republica'), trim: 0x8a7656, horseCoat: 0x4e3b2c, horsePoints: 0x1e1712 },
  mounted_riderless: { ...specFromCulture('realistas'), trim: 0x5a4030, ...HORSE_COATS.chile },
  // Red unku with a yellow band, bare legs; the horse is one of theirs.
  mounted_inca: {
    coat: 0x8e2f24,
    trim: 0xd2a43f,
    trousers: 0x8a5a3c,
    hat: 'none',
    hatColor: 0x8e2f24,
    ...HORSE_COATS.realistas,
  },
};

function specFromCulture(
  culture: PostColonialCulture,
): Pick<PostColonialSpec, 'coat' | 'trim' | 'trousers' | 'hat' | 'hatColor'> {
  const { coat, trim, trousers, hat, hatColor } = POST_COLONIAL_SPECS[culture];
  return { coat, trim, trousers, hat, hatColor };
}

export function isMountedVariant(variant: string): variant is MountedRigVariant {
  return (MOUNTED_VARIANTS as readonly string[]).includes(variant);
}

const MOUNTED_BY_CULTURE: Record<PostColonialCulture, MountedRigVariant> = {
  realistas: 'mounted_realistas',
  patriotas: 'mounted_patriotas',
  republica: 'mounted_republica',
  chile: 'mounted_chile',
};

export function mountedVariantForCiv(civ: CivId, realistaHat: RealistaHat = 'morion'): MountedRigVariant | null {
  if (civ === CivId.INCA) return 'mounted_rebelde';
  if (civ === CivId.REALISTAS && realistaHat === 'bicorn') return 'mounted_realistas_bicorn';
  if (civ === CivId.REALISTAS && realistaHat === 'tricorn') return 'mounted_realistas_tricorn';
  const culture = postColonialCultureForCiv(civ);
  return culture ? MOUNTED_BY_CULTURE[culture] : null;
}
