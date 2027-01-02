import { CivId, Era } from '../../core/types';
import { cultureForVariant, roleForVariant } from './variantHelpers';

export const POST_COLONIAL_CULTURES = ['realistas', 'patriotas', 'republica', 'chile'] as const;
export const POST_COLONIAL_ROLES = ['soldier', 'ranged', 'missionary', 'worker', 'scout'] as const;

export type PostColonialCulture = (typeof POST_COLONIAL_CULTURES)[number];
export type PostColonialRole = (typeof POST_COLONIAL_ROLES)[number];
/**
 * The 1532–1572 coleto: dark leather. The earlier buff (0xb39a72) and a mid brown (0x6e5236) both read as the
 * skin, so the jerkin looked like a bare torso; this brown stays clear of it (tests/uniform-palette.test.ts).
 */
export const EARLY_SPANISH_COAT = 0x4a3a2c;
/** The 1532–1572 breeches, worn under the coleto. */
export const EARLY_SPANISH_TROUSERS = 0x5a4632;

/**
 * The 1535–1572 Spanish keep the morion; the 1780 army still wears the regulation tricorn, which the bicorn
 * only replaced in the late 1790s; the 1810–1826 realistas wear the bicorn.
 */
export type RealistaHat = 'morion' | 'tricorn' | 'bicorn';
/**
 * What the Peruvian foot of 1879–1883 wears in its missions (`docs/historia/atuendos.md` §4): the line, the Reserve of
 * Lima and Cáceres's Army of the Centre. Free play and the officers keep the common blue.
 */
export const REPUBLIC_DRESSES = ['republica_linea', 'republica_reserva', 'republica_centro'] as const;
export type RepublicDress = (typeof REPUBLIC_DRESSES)[number];

export type PostColonialRigVariant =
  | `${RepublicDress}_${PostColonialRole}_${'f' | 'm'}`
  | `${PostColonialCulture}_${PostColonialRole}_${'f' | 'm'}`
  | `realistas_${RealistaHat}_${PostColonialRole}_${'f' | 'm'}`;

/** Every firearm an outfit owns; a spec never carries a blade (`postColonialWeaponFor` decides those). */
export type PostColonialFirearm = 'musket' | 'rifle';

/** What the shared dresser puts in the right hand. */
export type PostColonialWeapon = PostColonialFirearm | 'sword' | 'spear';

export interface PostColonialSpec {
  civ: CivId;
  coat: number;
  trim: number;
  trousers: number;
  hat: 'morion' | 'tricorn' | 'bicorn' | 'kepi' | 'felt' | 'none';
  hatColor: number;
  /** Band of the kepi or ribbon of the felt hat; omitted, plain leather. */
  hatBand?: number;
  weapon: PostColonialFirearm;
  sidearm: 'sword' | 'none';
  /** The worker's and scout's shirt: civilians do not wear the army's coat colour. */
  civilianCoat?: number;
  /** The civilian man's breeches and the civilian woman's skirt. */
  civilianLower?: number;
  /** Bare below the knee: neither stockings nor shoes. */
  barefoot?: boolean;
  /** Multiplies the shared body's skin; omitted, the skin as painted. */
  skin?: number;
  /** A white crossbelt pair over the coat of the armed roles. */
  crossbelts?: boolean;
  /** Cockade on the bicorn: outer ring and centre. */
  cockade?: readonly [number, number];
}

/**
 * The weapon the shared dresser puts in the hand. Melee line infantry carries a blade rather than the firearm
 * the volley clips animate, so the `ranged` role keeps the spec's gun:
 *
 * - `sword`: the royalist and patriot line (`docs/historia/atuendos.md` §3 «espada y arcabuz de mecha» for
 *   1535–1572, §6 «fusil/arcabuz + sable/lanza» for the 18th century; Chile's 1878 decree adds the «bayoneta
 *   sable»). One straight blade is a presentation abstraction of all three.
 * - `spear`: the 1780 rebels' line. The campaign dossier only records that their firearms were few and
 *   captured, so the spear is a presentation abstraction, not a documented rebel weapon.
 */
export function postColonialWeaponFor(
  role: PostColonialRole,
  weapon: PostColonialFirearm,
  rebelde: boolean,
): PostColonialWeapon {
  if (role === 'soldier') return rebelde ? 'spear' : 'sword';
  return weapon;
}

/** The 1810–1826 realista line's white breeches. */
export const REALISTA_LINE_TROUSERS = 0xd8d2c4;

/** Bicorn colour shared with the patriotas; the late realistas (and the 1780 tricorn) are the same dark felt. */
export const REALISTA_BICORN_HAT_COLOR = 0x2b2f36;

/** The 1780 campaign is the only Viceroyalty mission whose realistas are late-colonial. */
export const REALISTA_TRICORN_MISSION_ID = 'm7_tupac_amaru';

/**
 * Headwear for the Spanish/realista humanoids. The Independence missions run on `Era.REPUBLIC` and wear the
 * bicorn; the 1780 m7 campaign is still `Era.VICEROYALTY` and wears the tricorn (the regulation hat of the
 * 1780 army; the bicorn replaces it in the late 1790s). 1535, 1536 and 1572 keep the morion. A Viceroyalty
 * skirmish has no date, so it keeps the conservative early default.
 */
export function realistaHatFor(era: Era, missionId: string): RealistaHat {
  if (era === Era.REPUBLIC) return 'bicorn';
  if (missionId === REALISTA_TRICORN_MISSION_ID) return 'tricorn';
  return 'morion';
}

/** Uniform abstractions from `docs/historia/atuendos.md` §6. */
export const POST_COLONIAL_SPECS: Record<PostColonialCulture, PostColonialSpec> = {
  realistas: {
    civ: CivId.REALISTAS,
    coat: 0x2a3f6a,
    trim: 0xc8302a,
    trousers: 0x2b2f36,
    hat: 'morion',
    hatColor: 0x8a8f94,
    weapon: 'musket',
    sidearm: 'sword',
    // Civilians of the realista side: a grey-green homespun shirt over dark breeches or skirt.
    civilianCoat: 0x5e6660,
    civilianLower: 0x3a3328,
  },
  patriotas: {
    civ: CivId.PATRIOTAS,
    coat: 0x2a4a8a,
    trim: 0xe8e0d0,
    trousers: 0x2b2f36,
    hat: 'bicorn',
    hatColor: 0x2b2f36,
    weapon: 'musket',
    sidearm: 'none',
    // The red-and-white cockade of the 1820 Peruvian flag; civilians in undyed linen over dark breeches.
    cockade: [0xc8302a, 0xe8e0d0],
    civilianCoat: 0xd8ccb0,
    civilianLower: 0x3a3a46,
  },
  republica: {
    civ: CivId.REPUBLIC,
    coat: 0x2a4a8a,
    trim: 0xe8e8e8,
    trousers: 0x2b2f36,
    hat: 'kepi',
    hatColor: 0x2b2f36,
    weapon: 'rifle',
    sidearm: 'none',
    // Neighbours, dockers and sappers in shirt sleeves: undyed cloth over dark trousers or skirt, an approved licence.
    civilianCoat: 0xd8d2c6,
    civilianLower: 0x4a4038,
  },
  chile: {
    civ: CivId.CHILE,
    coat: 0x1f3a6a,
    trim: 0xc8302a,
    // «Pantalón garance» (decree of 1878, atuendos.md §4): a bright madder red, not a dark wine. Both
    // armies wear blue coats, so the trousers are what tells a Chilean column from a Peruvian one.
    trousers: 0xb0282a,
    hat: 'kepi',
    hatColor: 0x2b2f36,
    weapon: 'rifle',
    sidearm: 'none',
  },
};

const REPUBLIC_DRESS_SPECS: Record<RepublicDress, Partial<PostColonialSpec>> = {
  // White cotton jacket and trousers, seen in Lima and in the south; the infantry's light-blue facings.
  republica_linea: { coat: 0xc8c0ac, trousers: 0xbdb49f, trim: 0x6fa3cf },
  // Decree of 12 July 1880: dark blue cotton blouse and cap, blue-grey trousers. The number in white cloth on the cap
  // would not read at the game's distance, so it is a white band. The decree gives the troops no facings.
  republica_reserva: {
    coat: 0x26335a,
    trousers: 0x7688a0,
    trim: 0x26335a,
    hatColor: 0x26335a,
    hatBand: 0xe8e4d8,
  },
  // Homespun tocuyo with red facings and the red band that marked Cáceres's men; grey in one source, blue in another.
  republica_centro: { coat: 0x8b8c8a, trousers: 0x7c7d7b, trim: 0xb0302a, hatColor: 0x5c5e60, hatBand: 0xb0302a },
};

/**
 * Spec for a variant. `realistas_tricorn_*` and `realistas_bicorn_*` are the same culture and coat as
 * `realistas_*`, with the late-colonial headwear; every other culture keeps its own spec.
 */
export function postColonialSpecForVariant(variant: string): PostColonialSpec | null {
  const culture = postColonialCultureForVariant(variant);
  if (!culture) return null;
  const spec = POST_COLONIAL_SPECS[culture];
  if (variant.startsWith('realistas_bicorn_')) {
    // The 1810–1826 realista line: white breeches and white crossbelts, and the red Spanish cockade, so it
    // reads apart from the patriots' blue at the RTS zoom. Both armies wore blue coats; the white legs and
    // belts are a presentation choice from the period's line infantry, not a regimental reconstruction.
    return {
      ...spec,
      hat: 'bicorn',
      hatColor: REALISTA_BICORN_HAT_COLOR,
      trousers: REALISTA_LINE_TROUSERS,
      crossbelts: true,
      cockade: [0xc8302a, 0xc8302a],
    };
  }
  if (variant.startsWith('realistas_tricorn_')) {
    return { ...spec, hat: 'tricorn', hatColor: REALISTA_BICORN_HAT_COLOR };
  }
  const dress = REPUBLIC_DRESSES.find((name) => variant.startsWith(`${name}_`));
  return dress ? { ...spec, ...REPUBLIC_DRESS_SPECS[dress] } : spec;
}

export function postColonialCultureForVariant(variant: string): PostColonialCulture | null {
  return cultureForVariant(POST_COLONIAL_CULTURES, variant);
}

export function isPostColonialVariant(variant: string): variant is PostColonialRigVariant {
  return postColonialCultureForVariant(variant) !== null;
}

export function postColonialCultureForCiv(civ: CivId): PostColonialCulture | null {
  return POST_COLONIAL_CULTURES.find((culture) => POST_COLONIAL_SPECS[culture].civ === civ) ?? null;
}

export function postColonialRoleForVariant(variant: string): PostColonialRole {
  return roleForVariant(POST_COLONIAL_ROLES, variant) ?? 'soldier';
}

/**
 * Enslaved Africans in Lima from its founding (`docs/historia/campanas/lima.md`). No description of their dress in those
 * years was found: a plain undyed shirt, breeches or skirt and bare feet are an approved licence.
 */
export const ENSLAVED_VARIANTS = ['africano_worker_m', 'africano_worker_f'] as const;
export type EnslavedRigVariant = (typeof ENSLAVED_VARIANTS)[number];

export const ENSLAVED_SPEC: PostColonialSpec = {
  ...POST_COLONIAL_SPECS.realistas,
  hat: 'none',
  sidearm: 'none',
  civilianCoat: 0xa3977e,
  civilianLower: 0x6a5c48,
  barefoot: true,
  skin: 0x8a6856,
};

export function isEnslavedVariant(variant: string): variant is EnslavedRigVariant {
  return (ENSLAVED_VARIANTS as readonly string[]).includes(variant);
}

/**
 * Working people of the Cusco's country in 1780 and 1814: founders, porters and diggers (`tupac_amaru.md`,
 * `junta_cusco.md`). No source read describes what they wore: a plain shirt of undyed wool, brown breeches or skirt and
 * bare feet are an approved licence, with no sign of rank, army or people.
 */
export const PEASANT_VARIANTS = ['paisano_worker_m', 'paisano_worker_f'] as const;
export type PeasantRigVariant = (typeof PEASANT_VARIANTS)[number];

export const PEASANT_SPEC: PostColonialSpec = {
  ...POST_COLONIAL_SPECS.realistas,
  hat: 'none',
  sidearm: 'none',
  civilianCoat: 0xb3a88f,
  civilianLower: 0x5b4836,
  barefoot: true,
};

export function isPeasantVariant(variant: string): variant is PeasantRigVariant {
  return (PEASANT_VARIANTS as readonly string[]).includes(variant);
}
