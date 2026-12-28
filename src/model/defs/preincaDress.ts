import type { AndeanCulture, AndeanRole } from './andeanCharacters';

/**
 * Who wears what in the four pre-Inca missions (`docs/historia/atuendos.md` §2bis has the sources and what is
 * inference). Only missions with natural light use it; every other match keeps the outfits of `ANDEAN_SPECS`.
 * Colours are those of the finished cloth, not a tint over it.
 */
export type DressRole = AndeanRole | 'priest';
export type Headwear =
  /** A woven band at the hairline. */
  | 'band'
  /** Moche men's tied headcloth. */
  | 'headcloth'
  /** Caral: a ring of twisted fibre bundles. */
  | 'fibre'
  /** Chavín: the band with an ornament on the forehead. */
  | 'forehead'
  /** Wari high-ranking men's hat with a point at each corner. */
  | 'corners';

export interface DressLook {
  tunic: number;
  /** The skirt or wrap; the tunic's own colour makes one long dress. */
  lower: number;
  sash: number;
  band: number;
  head?: Headwear;
  /** The headcloth's own colour. */
  cloth?: number;
  pattern?: 'wari_stripe' | 'wari_tapestry' | 'chavin_chest' | 'moche_border';
  mantle?: { color: number; length: number };
  /** Ear ornaments that are not metal. */
  ears?: number;
  /** Bead colours of a necklace, alternating. */
  necklace?: readonly [number, number];
}

type Looks = readonly DressLook[];
type RoleDress = Looks | { m: Looks; f: Looks };

const BONE = 0xded2b8;
const UNDYED = { cream: 0xc6b592, sand: 0xae9670, tan: 0x937a56, brown: 0x745b42, grey: 0x8d7a5b } as const;

const plain = (tunic: number, lower: number, sash: number, band: number, more: Partial<DressLook> = {}): DressLook => ({
  tunic,
  lower,
  sash,
  band,
  ...more,
});
const dress = (color: number, sash: number, band: number, more: Partial<DressLook> = {}): DressLook =>
  plain(color, color, sash, band, more);

/** Townspeople of any of the four: undyed cloth under a mantle in the culture's colour. */
const townspeople = (mantle: number, band: number): Looks => [
  plain(UNDYED.cream, UNDYED.tan, UNDYED.brown, band, { mantle: { color: mantle, length: 0.3 } }),
  plain(UNDYED.sand, UNDYED.grey, UNDYED.brown, band, { mantle: { color: mantle, length: 0.3 } }),
  plain(UNDYED.grey, UNDYED.cream, UNDYED.brown, band, { mantle: { color: mantle, length: 0.3 } }),
];

export const PREINCA_DRESS: Partial<Record<AndeanCulture, Partial<Record<DressRole, RoleDress>>>> = {};

/** The looks of a figure, or null when these missions do not dress it apart. */
export function preincaLooks(culture: AndeanCulture, role: DressRole, male: boolean): Looks | null {
  const entry = PREINCA_DRESS[culture]?.[role];
  if (!entry) return null;
  return 'm' in entry ? entry[male ? 'm' : 'f'] : entry;
}
