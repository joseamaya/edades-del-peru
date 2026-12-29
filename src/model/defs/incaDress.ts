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
    elite: [uncu(0x7a7060, { painted: 'inca_checks', head: 'wood_helmet', ...over(0.24) })],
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
const SHORT = { loincloth: true, head: 'headcloth' } as const;
/** Men of the north coast: a short wide shirt over the loincloth and a cloth round the head. */
const shirt = (color: number, cloth: number, more: Partial<DressLook> = {}): DressLook =>
  plain(color, 0xc6b998, color, 0x7a5a3c, { ...SHORT, cloth, ...more });
/** Women: one long, wide tunic, loose from the shoulders. */
const capuz = (color: number): DressLook => dress(color, color, 0x5e4431, { head: 'bare' });

const CHIMU_MEN: Looks = [shirt(COTTON[0], 0xa98b64), shirt(COTTON[1], 0xc6b998), shirt(COTTON[2], 0x8a6a48)];
const CHIMU_WOMEN: Looks = [capuz(0xc6b998), capuz(0x9a7a56), capuz(0xb39a72)];

export const INCA_DRESS: Partial<Record<AndeanCulture, Partial<Record<DressRole, RoleDress>>>> = {
  inca: inca(),
  inca_cusco: inca(CUSCO_BLUE),
  chimu: {
    worker: { m: CHIMU_MEN, f: CHIMU_WOMEN },
    scout: { m: CHIMU_MEN, f: CHIMU_WOMEN },
    villager: {
      m: CHIMU_MEN.map((look) => ({ ...look, mantle: { color: 0x8a6a48, length: 0.3 } })),
      f: CHIMU_WOMEN,
    },
    amauta: { m: [shirt(COTTON[0], COTTON[0], { mantle: { color: 0x7f3a2e, length: 0.4 } })], f: [capuz(COTTON[0])] },
    soldier: [shirt(0xa98b64, 0x46565f, { painted: 'chimu_band', band: 0xc6b998 })],
    ranged: [shirt(0xa98b64, 0xc6b998, { painted: 'chimu_band', band: 0x46565f })],
    elite: [shirt(0xc6b998, 0x7f3a2e, { painted: 'chimu_guard', band: 0xc6b998, metalEars: true })],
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
