import type { AndeanCulture } from './andeanCharacters';
import { UNDYED, dress, plain, type DressLook, type DressRole, type Looks, type RoleDress } from './preincaDress';

/**
 * Who wears what in Yahuar Pampa, La Guerra del Norte and La Guerra Civil (`docs/historia/atuendos.md` §2ter has the
 * sources and the six agreed licences). Like the pre-Inca dress, it is worn only under natural light.
 */

/** Garcilaso (I, 22): the vassals' braid was of one colour, black. */
const BLACK_BRAID = 0x2a2420;
/** The blue of Huáscar's side is the game's: both armies of the civil war are Inca. */
const CUSCO_BLUE = 0x3d4e60;

/** A man's uncu: one cloth from the shoulders to the knee, with nothing at the waist. */
const uncu = (color: number, more: Partial<DressLook> = {}): DressLook => dress(color, color, BLACK_BRAID, more);
/** A woman's wrapped dress to the calf, her woven belt and the shawl over her shoulders. */
const anacu = (color: number, belt: number, shawl: number, length = 0.22): DressLook =>
  dress(color, belt, belt, { mantle: { color: shawl, length } });

const WOOL = [0xb09c7a, 0x8a7052, 0x9a8a6c, 0x6f5841] as const;
const BELT = 0x7c3b30;

const INCA_WOMEN: Looks = [
  anacu(0xa8926c, BELT, 0x6f5841),
  anacu(0x7d644b, 0xa98a55, 0xb8a47e),
  anacu(0xb8a684, 0x54402f, 0x8a6e52),
];

const inca = (mantle?: number): Partial<Record<DressRole, RoleDress>> => {
  const over = (length: number): Partial<DressLook> => (mantle ? { mantle: { color: mantle, length } } : {});
  const lordly = { color: mantle ?? 0x5a4636, length: 0.46 };
  return {
    worker: { m: WOOL.map((color) => uncu(color)), f: INCA_WOMEN },
    villager: {
      m: [
        uncu(WOOL[0], { mantle: { color: 0x6f5841, length: 0.3 } }),
        uncu(WOOL[2], { mantle: { color: 0x54402f, length: 0.3 } }),
        uncu(WOOL[1], { mantle: { color: UNDYED.sand, length: 0.3 } }),
      ],
      f: INCA_WOMEN,
    },
    // Levies fight in the wool they came in.
    soldier: [uncu(0x8a7052, over(0.24)), uncu(0x755d45, over(0.24)), uncu(0x947c5c, over(0.24))],
    elite: [uncu(0x7a7060, { painted: 'inca_checks', head: 'cane_helmet', ...over(0.24) })],
    ranged: [uncu(0xc6b998, { painted: 'inca_quilt', ...over(0.16) })],
    amauta: {
      m: [uncu(0xc9bc9c, { painted: 'inca_tocapu', mantle: { color: 0x5a4636, length: 0.42 } })],
      f: [anacu(0x7c3b30, 0xb08a45, 0xc6b592, 0.3)],
    },
    // What they wear on the head and the mantle's colour come with the commander (`UnitView.dressNoble`).
    noble: {
      m: [uncu(0xc9bc9c, { painted: 'inca_tocapu', head: 'cropped', mantle: lordly })],
      f: [dress(0xb8a684, BELT, BELT, { mantle: lordly })],
    },
  };
};

const COTTON = [0xc6b998, 0xa98b64, 0xb7a27c] as const;
const SHORT = { loincloth: true, head: 'tall_cap' } as const;
/** Red of the fringes of the textiles of the coast in the Met (1979.206.596). */
const CAP_RED = 0x8f3036;
/** Men of the north coast: a short wide shirt over the loincloth and a tall cap with a flat top. */
const shirt = (color: number, cloth: number, more: Partial<DressLook> = {}): DressLook =>
  plain(color, 0xc6b998, color, 0x7a5a3c, { ...SHORT, cloth, ...more });
/** Women: one long, wide tunic, loose from the shoulders. */
const capuz = (color: number): DressLook => dress(color, color, 0x5e4431, { head: 'bare' });

/** Those who work the land tie a cloth round the head (Oviedo and Zárate). */
const CHIMU_MEN: Looks = [
  shirt(COTTON[0], 0xa98b64, { head: 'headcloth', band: 0x6f5337 }),
  shirt(COTTON[1], 0xc6b998, { head: 'headcloth', band: 0x8a6a48 }),
  shirt(COTTON[2], 0x8a6a48, { head: 'headcloth', band: 0x54402f }),
];
/** Bearers and retainers wear the cap, as the litter bearer carved in wood at Huaca Takaynamo. */
const CHIMU_BEARERS: Looks = [0x6f5337, 0x54402f, 0x7d6343].map((cap, i) =>
  shirt(COTTON[i]!, cap, { mantle: { color: 0x8a6a48, length: 0.3 } }),
);
const CHIMU_WOMEN: Looks = [capuz(0xc6b998), capuz(0x9a7a56), capuz(0xb39a72)];

/** The Chancas' cords: that they are red and ochre is the game's. */
const CORD = [0x74392f, 0x8f7447] as const;
/** Men of Andahuaylas: a woollen shirt, a mantle and cords round the braided hair (Cieza, I, ch. XC). */
const chanca = (color: number, mantle: number, length: number, cord: number = CORD[0]): DressLook =>
  dress(color, color, cord, { head: 'cords', mantle: { color: mantle, length } });
const CHANCA_MEN: Looks = [
  chanca(0x5f4636, 0x70483a, 0.3),
  chanca(0x74583f, 0x4a372b, 0.3, CORD[1]),
  chanca(0x4f3d31, 0x8a7052, 0.3),
];
/** No source describes the women apart: the highland dress and shawl, in the same wool. */
const CHANCA_WOMEN: Looks = [anacu(0x74583f, CORD[0], 0x4a372b), anacu(0x5f4636, CORD[1], 0x70483a)];

export const INCA_DRESS: Partial<Record<AndeanCulture, Partial<Record<DressRole, RoleDress>>>> = {
  inca: inca(),
  inca_cusco: inca(CUSCO_BLUE),
  chanca: {
    worker: { m: CHANCA_MEN, f: CHANCA_WOMEN },
    villager: { m: CHANCA_MEN, f: CHANCA_WOMEN },
    amauta: { m: [chanca(0x74583f, 0x70483a, 0.42)], f: CHANCA_WOMEN },
    soldier: CHANCA_MEN.map((look) => ({ ...look, mantle: { ...look.mantle!, length: 0.24 } })),
    ranged: CHANCA_MEN.map((look) => ({ ...look, mantle: { ...look.mantle!, length: 0.16 } })),
  },
  chimu: {
    worker: { m: CHIMU_MEN, f: CHIMU_WOMEN },
    scout: { m: CHIMU_MEN, f: CHIMU_WOMEN },
    villager: {
      m: CHIMU_BEARERS,
      f: CHIMU_WOMEN,
    },
    amauta: { m: [shirt(COTTON[0], COTTON[0], { mantle: { color: 0x7f3a2e, length: 0.4 } })], f: [capuz(COTTON[0])] },
    soldier: [
      shirt(0xa98b64, 0x5f4a36, { painted: 'chimu_band', band: 0xc6b998, capBand: 0x35566b, squareShield: true }),
    ],
    ranged: [shirt(0xa98b64, 0x6f5840, { painted: 'chimu_band', band: 0x46565f })],
    elite: [
      shirt(0xc6b998, 0x5a3b2b, {
        painted: 'chimu_guard',
        band: 0xc6b998,
        metalEars: true,
        capBand: CAP_RED,
        halfMoon: true,
        squareShield: true,
      }),
    ],
    noble: [
      shirt(0x7f3a2e, 0x7f3a2e, { painted: 'chimu_lord', head: 'cropped', mantle: { color: 0x5a4636, length: 0.46 } }),
    ],
  },
};

/** The looks of a figure of these missions, or null when they do not dress it. */
export function incaLooks(culture: AndeanCulture, role: DressRole, male: boolean): Looks | null {
  const entry = INCA_DRESS[culture]?.[role];
  if (!entry) return null;
  return 'm' in entry ? entry[male ? 'm' : 'f'] : entry;
}
