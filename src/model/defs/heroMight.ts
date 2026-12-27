import type { UnitStats } from './units';

/** How much stronger a named character is than the ordinary unit that carries them. */
export interface HeroMight {
  /** Multiplier on hit points. */
  hp: number;
  /** Multiplier on attack damage. */
  attack: number;
}

/**
 * Named characters the sources tell as fighters. The Ayar's strength is the legend's own (Sarmiento, ch.
 * XII–XIII): Ayar Cachi's sling brought down hills, Mama Huaco fought at the front, and Ayar Manco led the ayllus
 * to the end. The numbers are a game abstraction of that; the other siblings stay ordinary units.
 */
const HERO_MIGHT: Readonly<Record<string, HeroMight>> = {
  ayar_cachi: { hp: 1.8, attack: 2.2 },
  mama_huaco: { hp: 2, attack: 1.8 },
  manco_capac: { hp: 2.5, attack: 1.3 },
  // Copalimayta drove the Ayar back to Huanaypata at his first coming out (Sarmiento, ch. XIII).
  copalimayta: { hp: 4, attack: 1.6 },
  // Yahuar Pampa (Sarmiento, ch. XXVII–XXVIII): Cusi Yupanqui charges the image in person, Chañan Curi Coca fights
  // at Chocos-chacona, Apu Mayta and Vicaquirao attack on the two sides, and the two Chanca sinchis lead their host. They have to stand in the front to be played.
  cusi_yupanqui: { hp: 10, attack: 2 },
  apu_mayta: { hp: 3, attack: 1.5 },
  vicaquirao: { hp: 3, attack: 1.5 },
  chanan_curi_coca: { hp: 2.5, attack: 1.6 },
  asto_huaraca: { hp: 8, attack: 2 },
  tomay_huaraca: { hp: 6, attack: 1.8 },
  // La Guerra del Norte (Garcilaso, VI, 32–33): the prince leads the host through every valley, and the two yunga
  // lords fight at the head of their men.
  tupac_yupanqui: { hp: 10, attack: 2 },
  cuismancu: { hp: 4, attack: 1.5 },
  chuquimancu: { hp: 4, attack: 1.5 },
  // La Guerra Civil (Sarmiento, ch. LXV): Chalcuchímac pulls Huáscar from his litter with his own hands and Quizquiz
  // closes the ravine. The mission sends both into the thick of it.
  chalcuchimac: { hp: 6, attack: 1.8 },
  quizquiz: { hp: 6, attack: 1.8 },
};

export function heroMight(tag: string | null | undefined): HeroMight | undefined {
  return tag ? HERO_MIGHT[tag] : undefined;
}

/** The unit's stats with the named character's strength applied; the same object when the tag has none. */
export function withHeroMight(stats: UnitStats, tag: string | null | undefined): UnitStats {
  const might = heroMight(tag);
  if (!might) return stats;
  return { ...stats, hp: Math.round(stats.hp * might.hp), attack: stats.attack * might.attack };
}
