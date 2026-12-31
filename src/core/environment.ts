/**
 * Named environmental events a mission can start. The definition is data (label and duration); the
 * visual/gameplay effect lives in Game so a loaded save can restore the state without replaying losses.
 */
import type { TranslationKey } from '../i18n';

export interface EnvironmentEventDef {
  labelKey: TranslationKey;
  /** Seconds from 0 to 1. */
  duration: number;
  /** Starts without a notice of its own: the mission's voices tell it. */
  quiet?: boolean;
}

export const ENVIRONMENT_EVENTS = {
  drought: { labelKey: 'hud.environment.drought', duration: 40 },
  /** The Supe's summer flood (sierra rains). The winter-fog lomas green is a separate visual cue. */
  wet_season: { labelKey: 'hud.environment.wetSeason', duration: 30 },
  /** The day ends: the sky runs from the mission's hour down to night (Arica, the night of 6 June 1880). */
  nightfall: { labelKey: 'hud.environment.nightfall', duration: 25 },
  /** First light after a `nightfall`: the low sun of dawn, not full day. */
  dawn: { labelKey: 'hud.environment.dawn', duration: 40 },
  /** The morning goes on after a `dawn`: the sky gets back to the mission's own hour. */
  daylight: { labelKey: 'hud.environment.daylight', duration: 120, quiet: true },
  /** Torrential rain on the desert coast (an El Niño-type episode; Huacas de Moche, c. AD 600). */
  el_nino: { labelKey: 'hud.environment.elNino', duration: 12 },
  /** A night snowfall of the puna: flakes over the field and a white ground, until `snow_ends` melts it. */
  snowfall: { labelKey: 'hud.environment.snowfall', duration: 18 },
  snow_ends: { labelKey: 'hud.environment.snowEnds', duration: 40, quiet: true },
  /** The thick morning fog of the coast desert, and the sun that burns it off. */
  camanchaca: { labelKey: 'hud.environment.camanchaca', duration: 1, quiet: true },
  camanchaca_lifts: { labelKey: 'hud.environment.camanchacaLifts', duration: 90, quiet: true },
  /** The end of an `el_nino`: the rain thins out and the river falls back to its bed. */
  clearing: { labelKey: 'hud.environment.clearing', duration: 15 },
  /** The mud the flood leaves on the low ground (`model/defs/hazards.ts`), and how it dries and cracks. */
  silt: { labelKey: 'hud.environment.silt', duration: 14, quiet: true },
  silt_dry: { labelKey: 'hud.environment.siltDry', duration: 110, quiet: true },
  /** What is sown in it: up, and then cut. */
  flood_crop: { labelKey: 'hud.environment.floodCrop', duration: 60, quiet: true },
  flood_harvest: { labelKey: 'hud.environment.floodHarvest', duration: 10, quiet: true },
  /** Dunes that walk over the community's fields, or the city's, and the crews that carry the sand away. */
  dunes: { labelKey: 'hud.environment.dunes', duration: 150 },
  dunes_city: { labelKey: 'hud.environment.dunes', duration: 150 },
  dunes_cleared: { labelKey: 'hud.environment.dunesCleared', duration: 12, quiet: true },
  /** The ground shakes while either of these runs; the stones of `model/defs/hazards.ts` come down with them. */
  earthquake: { labelKey: 'hud.environment.earthquake', duration: 9 },
  aftershock: { labelKey: 'hud.environment.aftershock', duration: 6 },
  /** What an aftershock takes from a face nobody shored, and what the crews do about it all. */
  facade_falls: { labelKey: 'hud.environment.facadeFalls', duration: 5, quiet: true },
  shored: { labelKey: 'hud.environment.shored', duration: 10, quiet: true },
  buttressed: { labelKey: 'hud.environment.buttressed', duration: 16, quiet: true },
  rubble_cleared: { labelKey: 'hud.environment.rubbleCleared', duration: 14, quiet: true },
  gallery_cleared: { labelKey: 'hud.environment.galleryCleared', duration: 14, quiet: true },
  /** The crops of new land once its acequia runs (La Guerra del Norte). */
  acequia_crop: { labelKey: 'hud.environment.acequiaCrop', duration: 20, quiet: true },
  /** A lord's litter is set down, and he bows before the one who receives him (`RoyalLitter`). */
  litter_down: { labelKey: 'hud.environment.litterDown', duration: 5, quiet: true },
  homage: { labelKey: 'hud.environment.homage', duration: 14, quiet: true },
  /** A front of fire runs over dry grass with the wind (`BurnPatch`): it burns whoever it catches. */
  grass_fire: { labelKey: 'hud.environment.grassFire', duration: 82 },
  /** A plain flooded on purpose under an army's feet (Ollantaytambo, 1537). */
  plain_flood: { labelKey: 'hud.environment.plainFlood', duration: 9, quiet: true },
  /** A litter changes hands: its lord is pulled out of it, another gets in, and then its curtain falls. */
  litter_taken: { labelKey: 'hud.environment.litterTaken', duration: 6, quiet: true },
  /** People who came to give their obedience sit down on the ground (`MissionLayout.assembly`). */
  assembly_sits: { labelKey: 'hud.environment.assemblySits', duration: 6, quiet: true },
  curtain_falls: { labelKey: 'hud.environment.curtainFalls', duration: 1.5, quiet: true },
} as const satisfies Record<string, EnvironmentEventDef>;

export type EnvironmentEventId = keyof typeof ENVIRONMENT_EVENTS;

/** How hard the ground shakes now (0..1): it swells and dies with each tremor. */
export function tremor(environment: Readonly<Record<string, number>>): number {
  const swell = (level = 0): number => (level <= 0 || level >= 1 ? 0 : Math.sqrt(Math.sin(level * Math.PI)));
  return Math.max(swell(environment.earthquake), 0.7 * swell(environment.aftershock));
}

/**
 * Sky hours (0 = midnight, 0.5 = noon) the night events run between. A playable night, not a true one:
 * below 0.25 the ground goes black and the units cannot be read.
 */
export const NIGHT_SKY = { night: 0.262, dawn: 0.33 } as const;

/** Sky hour for the night events at their current levels, from the mission's own hour; `hour` is how dark it gets. */
export function nightSkyHour(
  base: number,
  environment: Record<string, number>,
  hour: number = NIGHT_SKY.night,
): number {
  const night = Math.max(0, Math.min(1, environment.nightfall ?? 0));
  const dawn = Math.max(0, Math.min(1, environment.dawn ?? 0));
  const dark = base + (hour - base) * night;
  const early = dark + (NIGHT_SKY.dawn - dark) * dawn;
  const day = Math.max(0, Math.min(1, environment.daylight ?? 0));
  return early + (base - early) * day;
}

/** Metres the water plane moves per event at full strength (the drought overrides the flood). */
export const WATER_LEVEL_OFFSET = { drought: -0.75, wetSeason: 0.45, rain: 0.55 } as const;

/** How hard it rains now (0..1): an `el_nino` as far as its `clearing` has not ended it. */
export function rainLevel(environment: Record<string, number>): number {
  const storm = Math.max(0, Math.min(1, environment.el_nino ?? 0));
  const clear = Math.max(0, Math.min(1, environment.clearing ?? 0));
  return storm * (1 - clear);
}

/** How hard it snows now (0..1), and so how white the ground is: a `snowfall` as far as `snow_ends` has not ended it. */
export function snowLevel(environment: Record<string, number>): number {
  const fall = Math.max(0, Math.min(1, environment.snowfall ?? 0));
  return fall * (1 - Math.max(0, Math.min(1, environment.snow_ends ?? 0)));
}

/** How thick the morning fog lies now (0..1): a `camanchaca` as far as `camanchaca_lifts` has not burnt it off. */
export function mistLevel(environment: Record<string, number>): number {
  const fog = Math.max(0, Math.min(1, environment.camanchaca ?? 0));
  return fog * (1 - Math.max(0, Math.min(1, environment.camanchaca_lifts ?? 0)));
}

/** Water-plane offset for the current environment; a full drought wins over any flood still on. */
export function waterLevelOffset(environment: Record<string, number>): number {
  const drought = Math.max(0, Math.min(1, environment.drought ?? 0));
  const wet = Math.max(0, Math.min(1, environment.wet_season ?? 0));
  const flood = Math.max(WATER_LEVEL_OFFSET.wetSeason * wet, WATER_LEVEL_OFFSET.rain * rainLevel(environment));
  return WATER_LEVEL_OFFSET.drought * drought + flood * (1 - drought);
}
