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
  /** Chimú men's turban: a long strip of cotton wound round the head, its two ends hanging behind. */
  | 'turban'
  /** Caral: a ring of twisted fibre bundles. */
  | 'fibre'
  /** Chavín: the band with an ornament on the forehead. */
  | 'forehead'
  /** Wari high-ranking men's hat with a point at each corner. */
  | 'corners'
  /** Inca: a helmet of canes bound with wool, with a woven fret, side bands and plumes. */
  | 'cane_helmet'
  /** Chanca: woollen cords wound round the head that hang below the chin, over long hair in fine braids. */
  | 'cords'
  /** Hair out of the way: the commander's own headdress goes on top. */
  | 'cropped'
  /** Loose hair and nothing on it. */
  | 'bare';

/** Outfits painted on one picture that all the garments share (`paintedCloth.ts`). */
export type PaintedDesign = 'inca_checks' | 'inca_quilt' | 'inca_tocapu' | 'chimu_band' | 'chimu_guard' | 'chimu_lord';

export interface DressLook {
  tunic: number;
  /** The skirt or wrap; the tunic's own colour makes one long dress. */
  lower: number;
  sash: number;
  band: number;
  head?: Headwear;
  /** The headcloth's own colour. */
  cloth?: number;
  /** A turban whose ends are woven with lozenges and fringed, in this colour over the cloth. */
  turbanEnds?: number;
  /** A half-moon standing on the brow. */
  halfMoon?: boolean;
  /** Carries the square shield instead of the round one. */
  squareShield?: boolean;
  pattern?: 'wari_stripe' | 'wari_tapestry' | 'chavin_chest' | 'moche_border';
  painted?: PaintedDesign;
  /** A loincloth with a panel in front instead of the wrap (men). */
  loincloth?: boolean;
  /** Keeps the culture's metal ear spools; without it a figure dressed by rank wears none. */
  metalEars?: boolean;
  mantle?: { color: number; length: number };
  /** Ear ornaments that are not metal. */
  ears?: number;
  /** Bead colours of a necklace, alternating. */
  necklace?: readonly [number, number];
}

export type Looks = readonly DressLook[];
export type RoleDress = Looks | { m: Looks; f: Looks };

const BONE = 0xded2b8;
export const UNDYED = { cream: 0xc6b592, sand: 0xae9670, tan: 0x937a56, brown: 0x745b42, grey: 0x8d7a5b } as const;

export const plain = (
  tunic: number,
  lower: number,
  sash: number,
  band: number,
  more: Partial<DressLook> = {},
): DressLook => ({
  tunic,
  lower,
  sash,
  band,
  ...more,
});
export const dress = (color: number, sash: number, band: number, more: Partial<DressLook> = {}): DressLook =>
  plain(color, color, sash, band, more);

/** Townspeople of any of the four: undyed cloth under a mantle in the culture's colour. */
const townspeople = (mantle: number, band: number): Looks => [
  plain(UNDYED.cream, UNDYED.tan, UNDYED.brown, band, { mantle: { color: mantle, length: 0.3 } }),
  plain(UNDYED.sand, UNDYED.grey, UNDYED.brown, band, { mantle: { color: mantle, length: 0.3 } }),
  plain(UNDYED.grey, UNDYED.cream, UNDYED.brown, band, { mantle: { color: mantle, length: 0.3 } }),
];

export const PREINCA_DRESS: Partial<Record<AndeanCulture, Partial<Record<DressRole, RoleDress>>>> = {
  // Caral's cotton grew in its own colours and was worn undyed. The priest's red ochre mantle is a game abstraction;
  // the fibre headdress, ear ornaments and necklace are those of the figurines and burials of its authorities.
  caral: {
    worker: [
      plain(0xcbbb99, 0x9c8465, 0x6b533c, 0x8a3b2a),
      plain(0xae9870, 0xc4b38f, 0x6b533c, 0x8a3b2a),
      plain(0xa08763, 0xb8a47e, 0x5c4632, 0x8a3b2a),
      plain(0xbfae8a, 0x84694c, 0x5c4632, 0x8a3b2a),
    ],
    scout: [plain(0xcbbb99, 0xae9870, 0x6b533c, 0x9a5a3a, { mantle: { color: 0xa08763, length: 0.3 } })],
    priest: [
      dress(0xd2c4a6, 0x8a7355, 0xb59a6c, {
        head: 'fibre',
        ears: BONE,
        necklace: [0xe8dfcc, 0xb8573a],
        mantle: { color: 0x8c3f2c, length: 0.5 },
      }),
    ],
  },
  // Only cotton is attested for ordinary people, so they wear it undyed. The painted cloth, the ear ornaments and
  // the forehead ornament belong to the religious specialist.
  chavin: {
    worker: [
      plain(0xb39f7a, UNDYED.brown, 0x4a382a, 0x5a4030),
      plain(UNDYED.tan, 0xb39f7a, 0x4a382a, 0x5a4030),
      plain(0x86694e, UNDYED.sand, 0x3e2f24, 0xb39c78),
      plain(UNDYED.grey, 0x6b5540, 0x3e2f24, 0xb39c78),
    ],
    scout: [plain(0xb39f7a, UNDYED.tan, 0x4a382a, 0x5a4030, { mantle: { color: 0x6b4f3a, length: 0.24 } })],
    amauta: [
      plain(0xbba880, 0xb39f7a, 0x4e3526, 0x6e3527, {
        pattern: 'chavin_chest',
        head: 'forehead',
        ears: BONE,
        mantle: { color: 0x6e3527, length: 0.42 },
      }),
    ],
    soldier: [plain(UNDYED.grey, UNDYED.brown, 0x3e2f24, 0x5a4030, { mantle: { color: 0x54412f, length: 0.18 } })],
    ranged: [plain(UNDYED.tan, UNDYED.brown, 0x3e2f24, 0x5a4030, { mantle: { color: 0x54412f, length: 0.18 } })],
    villager: townspeople(0x8a7a5a, 0x5a4030),
  },
  // Commoners' cloth went without dye; red is the warriors'. Men cover the head with a tied cloth and women wear one
  // long dress, cream, brown or orange as the preserved ones, with a sash.
  moche: {
    worker: {
      m: [
        plain(0xc4b38f, 0x86694b, 0x5e4431, 0x7a4a36, { head: 'headcloth', cloth: 0xc4b38f }),
        plain(0xa88a66, 0xbca986, 0x5e4431, 0x5e4431, { head: 'headcloth', cloth: 0x937a56 }),
        plain(0x84674b, 0xbda787, 0x4c3728, 0x7a4a36, { head: 'headcloth', cloth: 0xb8a47e }),
      ],
      f: [
        dress(0xc4b38f, 0x7a4a36, 0x6b4a36),
        dress(0x86694b, 0xb8a47e, 0xb8a47e),
        dress(0x9c7150, 0x5e4431, 0x5e4431),
      ],
    },
    scout: {
      m: [
        plain(0xc4b38f, 0xbda787, 0x5e4431, 0x7a4a36, { head: 'headcloth', mantle: { color: 0x84674b, length: 0.24 } }),
      ],
      f: [dress(0xc4b38f, 0x5e4431, 0x5e4431, { mantle: { color: 0x84674b, length: 0.24 } })],
    },
    amauta: {
      m: [plain(0xcdbd9b, 0xcdbd9b, 0x8e3a30, 0x8e3a30, { head: 'headcloth', pattern: 'moche_border', ears: BONE })],
      f: [dress(0xcdbd9b, 0x8e3a30, 0x8e3a30, { pattern: 'moche_border', ears: BONE })],
    },
    soldier: [plain(0x8e3a2e, 0xbca986, 0x5e4431, 0xa9782f)],
    ranged: {
      m: [plain(0x8e3a2e, 0xbca986, 0x5e4431, 0xa9782f, { head: 'headcloth' })],
      f: [plain(0x8e3a2e, 0xbca986, 0x5e4431, 0xa9782f)],
    },
    villager: {
      m: townspeople(0x9c7236, 0x7a4a36).map((look) => ({ ...look, head: 'headcloth' as const })),
      f: townspeople(0x9c7236, 0x7a4a36).map((look) => ({ ...look, lower: look.tunic })),
    },
  },
  // Tapestry tunics were high officials' and the four-cornered hat high-ranking men's: the guardian has both. The
  // workers' plain wool with one coloured stripe is inference.
  wari: {
    worker: [
      plain(0xb39f7a, 0x7d644b, 0x54402f, 0x8e3a30, { pattern: 'wari_stripe' }),
      plain(0x8a6e52, 0xaa9670, 0x54402f, 0x8e3a30, { pattern: 'wari_stripe' }),
      plain(0x8d7a5b, 0x6b5540, 0x453527, 0x8e3a30, { pattern: 'wari_stripe' }),
    ],
    scout: [
      plain(0xb39f7a, 0x8a6e52, 0x54402f, 0x8e3a30, {
        pattern: 'wari_stripe',
        mantle: { color: 0x5d4a3a, length: 0.24 },
      }),
    ],
    amauta: [plain(0x84382e, 0xb39f7a, 0x3f3026, 0xb98f4c, { mantle: { color: 0x4a4038, length: 0.4 } })],
    soldier: {
      m: [plain(0x8e3a30, 0xa98a55, 0x3f3026, 0x3f3026, { pattern: 'wari_tapestry', head: 'corners' })],
      f: [plain(0x8e3a30, 0xa98a55, 0x3f3026, 0xb98f4c, { pattern: 'wari_tapestry' })],
    },
    ranged: [plain(0x84382e, 0xaa9670, 0x3f3026, 0xb98f4c)],
    villager: townspeople(0x4d443d, 0x54402f),
  },
};

/** The looks of a figure, or null when these missions do not dress it apart. */
export function preincaLooks(culture: AndeanCulture, role: DressRole, male: boolean): Looks | null {
  const entry = PREINCA_DRESS[culture]?.[role];
  if (!entry) return null;
  return 'm' in entry ? entry[male ? 'm' : 'f'] : entry;
}
