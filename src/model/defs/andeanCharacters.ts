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
] as const;
/**
 * `villager` is never a unit: the townspeople, pilgrims and onlookers of the presentation crews (`SiteCrew`), in
 * undyed cloth under a manta of the culture's colours, so no one takes them for the player's workers.
 */
export const ANDEAN_ROLES = ['worker', 'scout', 'soldier', 'ranged', 'amauta', 'villager'] as const;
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
  /**
   * A woven or painted pattern on the tunic instead of the plain primary colour (`garmentPatterns.ts`).
   * Wari's primary is the brown of the skin, so a plain Wari tunic read as a bare torso.
   */
  tunicPattern?: 'wari_tapestry' | 'chavin_painted';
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
};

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
  inca_killke: GENERAL_ANDEAN_SPEC,
  ayllus: GENERAL_ANDEAN_SPEC,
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
  const colors = getCiv(ANDEAN_CIV[culture]).colors;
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
