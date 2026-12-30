import { CivId, Era } from '../../core/types';
import { getCiv } from './civs';
import { getPeriod } from './periods';
import { hexToRgb } from '../../util/math';

export const ANDEAN_CULTURES = [
  'moche',
  'recuay',
  'chavin',
  'paracas',
  'wari',
  'tiahuanaco',
  'chanca',
  'chimu',
  'inca',
  'caral',
  'cupisnique',
  'nazca',
  'chincha',
  'collas_lupaca',
  'huanca',
  'inca_killke',
  'ayllus',
  // Mission-only: Huáscar's Cusco army in the civil war, the same Inca civ as the player's (Atahualpa's).
  'inca_cusco',
  // Mission-only: the Andean allies of the hueste (Huaylas, Cañari, Chachapoya contingents), never the Inca army.
  'aliados_andinos',
  // Mission-only: the men of the valleys of Pachacámac and Runahuánac who march with the Inca (La Guerra del Norte).
  'yungas',
  // Mission-only: the «chunchos» with bows whom the chronicle puts beside the Inca at Huayna Pucará (1572).
  'antis',
] as const;
/**
 * `villager` is never a unit: the townspeople, pilgrims and onlookers of the presentation crews (`SiteCrew`), in
 * undyed cloth under a manta of the culture's colours, so no one takes them for the player's workers.
 * `elite` and `noble` are soldiers of a higher rank, only in the missions that dress the Inca age by rank
 * (`incaDress.ts`).
 */
export const ANDEAN_ROLES = ['worker', 'scout', 'soldier', 'ranged', 'amauta', 'villager', 'elite', 'noble'] as const;
export type AndeanCulture = (typeof ANDEAN_CULTURES)[number];
export type AndeanRole = (typeof ANDEAN_ROLES)[number];
export type AndeanRigVariant = `${AndeanCulture}_${AndeanRole}_${'f' | 'm'}`;

/** Presentation-only Andean outfit profile; colours come from the civ defs. */
export interface AndeanSpec {
  /** Accessory metal (not a team/civ colour); `null` when the culture has none. */
  metal: number | null;
  helmet: boolean;
  backflap: boolean;
  ear: boolean;
  belt: boolean;
  shield: boolean;
  manta: 'none' | 'short' | 'long';
  macanaHead: 'stone' | 'accent';
  pectoral: boolean;
  facePaint: boolean;
  shoulderSash: boolean;
  /** A bow and a sheaf of arrows in place of the sling. */
  bow?: boolean;
  /** A band with upright feathers. */
  feathers?: boolean;
  /** A cotton roll wound round the head instead of the band (`woundHeadcloth`). */
  woundHeadcloth?: boolean;
  /**
   * A woven or painted pattern on the tunic instead of the plain primary colour (`garmentPatterns.ts`).
   * Wari's primary is the brown of the skin, so a plain Wari tunic read as a bare torso.
   */
  tunicPattern?: 'wari_tapestry' | 'chavin_painted';
  /**
   * Optional half-moon metal plate. It is not assigned to a culture-wide unit profile without evidence for
   * that use; Chimú identity currently comes from the documented metal ear ornaments and textile palette.
   */
  crescent?: boolean;
}

const ANDEAN_CIV: Record<AndeanCulture, CivId> = {
  moche: CivId.MOCHE,
  recuay: CivId.RECUAY,
  chavin: CivId.CHAVIN,
  paracas: CivId.PARACAS,
  wari: CivId.WARI,
  tiahuanaco: CivId.TIAHUANACO,
  chanca: CivId.CHANCA,
  chimu: CivId.CHIMU,
  inca: CivId.INCA,
  caral: CivId.CARAL,
  cupisnique: CivId.CUPISNIQUE,
  nazca: CivId.NAZCA,
  chincha: CivId.CHINCHA,
  collas_lupaca: CivId.COLLAS_LUPACA,
  huanca: CivId.HUANCA,
  inca_killke: CivId.INCA_KILLKE,
  ayllus: CivId.AYLLUS,
  inca_cusco: CivId.INCA,
  aliados_andinos: CivId.HUESTE_INDIANA,
  yungas: CivId.INCA,
  antis: CivId.INCA,
};

/**
 * Cultures that are a side of a mission rather than a civ: both armies of the Inca civil war are the Inca
 * civ, so Huáscar's Cusco troops get a palette of their own (indigo and cream with the red accent) and the
 * two sides read apart. A presentation choice, not a documented colour of either army.
 */
const ANDEAN_PALETTE_OVERRIDES: Partial<Record<AndeanCulture, { primary: string; secondary: string; accent: string }>> =
  {
    inca_cusco: { primary: '#2c3e6e', secondary: '#e0d2b0', accent: '#b03028' },
    // The hueste's allies fight beside the Spanish against the Inca army: green and cream, so neither side
    // takes them for Quizu Yupanqui's or Manco Inca's yellow-and-red troops. Not a documented colour.
    aliados_andinos: { primary: '#3f6a3a', secondary: '#e0d2b0', accent: '#8a2e1e' },
    // The coast wove cotton: undyed cloth and ochre, apart from the Inca's red and from Chimu's green
    // colours. The cotton is Cieza's (LXI); the ochre is not documented for either valley.
    yungas: { primary: '#e6dcc2', secondary: '#b5702c', accent: '#f0e8d4' },
    // The forest peoples: cotton dyed brown with bark, and macaw feathers. The colours are the game's.
    antis: { primary: '#8c6240', secondary: '#74502f', accent: '#b8402a' },
  };

/** Cultures with a civ of their own, as opposed to a mission side such as `inca_cusco`. */
export function andeanCultureHasCiv(culture: AndeanCulture): boolean {
  return !(culture in ANDEAN_PALETTE_OVERRIDES);
}

const GENERAL_ANDEAN_SPEC: AndeanSpec = {
  metal: null,
  helmet: false,
  backflap: false,
  ear: false,
  belt: true,
  shield: true,
  manta: 'none',
  macanaHead: 'stone',
  pectoral: false,
  facePaint: false,
  shoulderSash: false,
};

const FORMATIVE_ANDEAN_SPEC: AndeanSpec = {
  ...GENERAL_ANDEAN_SPEC,
  belt: false,
  shield: false,
  manta: 'short',
};

/**
 * Chavín/Paracas garments are not documented in detail, so they use the shared
 * tunic/headband plus a simple manta abstraction. The Moche warrior gear is the
 * documented set in `docs/historia/atuendos.md`.
 */
export const ANDEAN_SPECS: Record<AndeanCulture, AndeanSpec> = {
  moche: {
    metal: 0xc8a040,
    helmet: true,
    backflap: true,
    ear: true,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'accent',
    pectoral: false,
    facePaint: false,
    shoulderSash: false,
  },
  recuay: {
    metal: 0xb08a50,
    helmet: false,
    backflap: false,
    ear: true,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'accent',
    pectoral: false,
    facePaint: false,
    shoulderSash: false,
  },
  chavin: {
    metal: null,
    helmet: false,
    backflap: false,
    ear: false,
    belt: false,
    shield: false,
    manta: 'short',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: false,
    shoulderSash: false,
    tunicPattern: 'chavin_painted',
  },
  paracas: {
    metal: null,
    helmet: false,
    backflap: false,
    ear: false,
    belt: false,
    shield: false,
    manta: 'long',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: false,
    shoulderSash: false,
  },
  wari: {
    metal: 0xc8a040,
    helmet: false,
    backflap: false,
    ear: true,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'stone',
    pectoral: true,
    facePaint: false,
    shoulderSash: false,
    tunicPattern: 'wari_tapestry',
  },
  tiahuanaco: {
    metal: null,
    helmet: false,
    backflap: false,
    ear: false,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: false,
    shoulderSash: false,
  },
  chanca: {
    metal: null,
    helmet: false,
    backflap: false,
    ear: false,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: true,
    shoulderSash: false,
  },
  chimu: {
    metal: 0xd8b050,
    helmet: false,
    backflap: false,
    ear: true,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: false,
    shoulderSash: false,
  },
  inca: {
    metal: null,
    helmet: false,
    backflap: false,
    ear: false,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: false,
    shoulderSash: true,
  },
  caral: FORMATIVE_ANDEAN_SPEC,
  cupisnique: FORMATIVE_ANDEAN_SPEC,
  nazca: { ...GENERAL_ANDEAN_SPEC, manta: 'short' },
  chincha: GENERAL_ANDEAN_SPEC,
  collas_lupaca: GENERAL_ANDEAN_SPEC,
  huanca: GENERAL_ANDEAN_SPEC,
  // Killke ayllus: a plain tunic, short manta and sling; no imperial gear or metal.
  // Killke/ayllu honderos and porras (tambotoco-model-mission.md): plain tunic and the documented rodela
  // (atuendos.md); no imperial helmet, maskapaycha or metal. The dossier keeps the short manta; the runtime
  // omits it so the late scene keeps one draw per unit. Presentation abstraction.
  // The fighters wear a cloth band across the chest in the culture's second colour: without it a Killke or
  // ayllu soldier read as a worker holding a club.
  inca_killke: { ...GENERAL_ANDEAN_SPEC, shoulderSash: true },
  ayllus: { ...GENERAL_ANDEAN_SPEC, shoulderSash: true },
  // A plain tunic, the band and the rodela: the Inca army's padded helmet stays with the Inca side.
  aliados_andinos: { ...GENERAL_ANDEAN_SPEC, shoulderSash: true },
  // Cieza (LXI, LXII, LXX): coast people wore cotton shirts and long mantles, and a headdress told each valley.
  yungas: { ...GENERAL_ANDEAN_SPEC, manta: 'long', woundHeadcloth: true },
  // Murúa names bowmen of the forest and no more of their dress; the long tunic, the feathers and the bow follow what
  // Guaman Poma draws for the people of Antisuyu.
  antis: { ...GENERAL_ANDEAN_SPEC, belt: false, shield: false, bow: true, feathers: true },
  inca_cusco: {
    metal: null,
    helmet: false,
    backflap: false,
    ear: false,
    belt: true,
    shield: true,
    manta: 'none',
    macanaHead: 'stone',
    pectoral: false,
    facePaint: false,
    shoulderSash: true,
  },
};

function andeanCultureForCiv(civ: CivId): AndeanCulture | null {
  return (ANDEAN_CULTURES as readonly string[]).includes(civ) ? (civ as AndeanCulture) : null;
}

export function andeanCultureForEra(civ: CivId, era: Era): AndeanCulture | null {
  const culture = andeanCultureForCiv(civ);
  return culture && getCiv(civ).periods.some((period) => getPeriod(period).level === era) ? culture : null;
}

export function andeanCultureForVariant(variant: string): AndeanCulture | null {
  if (variant.startsWith('inca_chasqui_')) return null;
  // Longest prefix wins: `inca_killke_*` also starts with `inca_`.
  return (
    [...ANDEAN_CULTURES].sort((a, b) => b.length - a.length).find((culture) => variant.startsWith(`${culture}_`)) ??
    null
  );
}

export function andeanRoleForVariant(variant: string): AndeanRole | null {
  const culture = andeanCultureForVariant(variant);
  if (!culture) return null;
  const role = variant.slice(culture.length + 1).split('_')[0] as AndeanRole;
  return ANDEAN_ROLES.includes(role) ? role : null;
}

export function isAndeanVariant(variant: string): boolean {
  return andeanCultureForVariant(variant) !== null;
}

export interface AndeanPalette {
  primary: number;
  secondary: number;
  accent: number;
}

/** Derive the presentation palette from the civilization defs. */
export function andeanPalette(culture: AndeanCulture): AndeanPalette {
  const colors = ANDEAN_PALETTE_OVERRIDES[culture] ?? getCiv(ANDEAN_CIV[culture]).colors;
  const color = (value: string): number => {
    const { r, g, b } = hexToRgb(value);
    return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
  };
  return {
    primary: color(colors.primary),
    secondary: color(colors.secondary),
    accent: color(colors.accent),
  };
}
