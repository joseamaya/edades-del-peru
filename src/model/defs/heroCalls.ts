/** What a named commander can do in battle, besides fight: one call, given by hand, that takes time to recover. */
export interface HeroCall {
  /** Metres around the commander within which his men hear it. */
  radius: number;
  /** Seconds the men keep heart. */
  seconds: number;
  /** Seconds until he can call again. */
  cooldown: number;
}

/** How much harder a man strikes while he keeps heart. */
export const HEARTENED_ATTACK = 1.25;

/**
 * Túpac Yupanqui has the shell trumpet sounded. The instrument is Andean and old; that this prince called his men
 * with it in this war, and that they struck harder, is the game's (`docs/historia/campanas/chimu_inca.md`).
 */
const HERO_CALLS: Readonly<Record<string, HeroCall>> = {
  tupac_yupanqui: { radius: 22, seconds: 14, cooldown: 75 },
};

export function heroCall(tag: string | null | undefined): HeroCall | undefined {
  return tag ? HERO_CALLS[tag] : undefined;
}
