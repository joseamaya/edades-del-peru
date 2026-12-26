import type { RigVariant } from '../model/defs/modelAssets';

type Point = { x: number; z: number };

/** Somebody's way from their dwelling to a place it lives on. */
export interface CityErrand {
  kind: 'water' | 'workshop' | 'fire';
  home: Point;
  /** Where they stand, and what they look at there. */
  to: Point;
  face: Point;
}

/** The families seen about the city: presentation only, off unless the mission asks for it. */
export interface CityStreetsDef {
  /** Who they are and where they go, for the tooltip. */
  title: string;
  detail: string;
  people: readonly RigVariant[];
  /** Families behind each figure out of doors, and the most figures at once. */
  familiesEach: number;
  max: number;
  /** What they fetch water in: a gourd by default, a clay jar among potters. */
  vessel?: 'water' | 'jar';
  /** The ground that wears under them, one patch for each quarter, as fractions of the map. */
  ground: readonly { x: number; z: number; rx: number; rz: number }[];
  /** Colour of the bare earth, sand by default. */
  soil?: number;
}

export interface CityStreets {
  /** Figures out of doors now. */
  people: number;
  /** The city has been lived in for a while (a loaded match). */
  settled: boolean;
  /** The `turn`-th errand, a different dwelling each time; null when nobody has anywhere to go. */
  errand(turn: number): CityErrand | null;
  all(): CityErrand[];
}

/** One figure for every few families, half of them once the canal is dry; nobody in the rain or in a hungry city. */
export function peopleOut(
  def: Pick<CityStreetsDef, 'familiesEach' | 'max'>,
  city: { families: number; dry: boolean; indoors: boolean },
): number {
  if (city.indoors) return 0;
  const people = Math.min(def.max, Math.round(city.families / def.familiesEach));
  return city.dry ? Math.floor(people / 2) : people;
}

/** Errands taken house by house, so that neighbours do not all leave for the same place at once. */
export function pickErrand(byHome: readonly CityErrand[][], turn: number): CityErrand | null {
  const homes = byHome.filter((errands) => errands.length);
  if (!homes.length) return null;
  const errands = homes[turn % homes.length]!;
  return errands[(turn + Math.floor(turn / homes.length)) % errands.length]!;
}
