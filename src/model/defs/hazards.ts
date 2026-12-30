import type { EnvironmentEventId } from '../../core/environment';

/**
 * Ground a disaster takes: flood water that stands on low fields and the silt it leaves, or a dune that
 * walks over them, or the stones a tremor brings down. A patch is data in the mission's layout; how far it has come is read from the named
 * environmental events, so a save restores it and the simulation and the drawing agree on the same metre.
 */
export interface HazardArea {
  /** Centre and half-axes, in fractions of the map. */
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export interface FloodPatch extends HazardArea {
  kind: 'flood';
  /** The water comes in through the canal and this branch, so a closed gate keeps it out; without it, it is run-off. */
  branch?: number;
  /** The water comes with this event instead of the rain (a plain flooded on purpose), as fast as the event runs. */
  event?: EnvironmentEventId;
  /** Share of its pace a horse keeps in the water once it is up; people on foot wade through. */
  mires?: number;
  /** The water leaves silt that can be sown (`silt`, `silt_dry`, `flood_crop`, `flood_harvest`). */
  silt?: boolean;
}

export interface DunePatch extends HazardArea {
  kind: 'dunes';
  /** The event that brings it on, so a mission can choose which fields it takes. */
  event: 'dunes' | 'dunes_city';
  /** Direction the sand travels, as a ground vector. */
  wind: { x: number; z: number };
}

/**
 * Ground at the foot of a monument's face: the stones that fall from it, the timbers that shore it or the wall that
 * ends up holding it.
 */
export interface StonePatch extends HazardArea {
  kind: 'stones';
  look: 'rubble' | 'props' | 'wall';
  /** What brings it, and the works that take it away. */
  event: EnvironmentEventId;
  clears?: EnvironmentEventId;
  /** Which way the face looks: one of the four axes. The face runs along the patch's inner edge. */
  out: { x: -1 | 0 | 1; z: -1 | 0 | 1 };
  /** Metres above the ground the stones fall from, or the timbers and the wall reach. */
  top: number;
  color?: number;
}

/** Standing crops on the plots painted in a rectangle of a valley: always there, or grown by an event. */
export interface FieldPatch extends HazardArea {
  kind: 'field';
  grows?: EnvironmentEventId;
}

/** Dry grass a front of fire crosses with the wind; the band alight burns whoever stands in it. */
export interface BurnPatch extends HazardArea {
  kind: 'burn';
  event: 'grass_fire';
  wind: { x: number; z: number };
  /** Health a second in the flames costs. */
  damage: number;
}

export type HazardPatch = FloodPatch | DunePatch | StonePatch | FieldPatch | BurnPatch;

/** Depth of the band alight, as a share of the patch's length along the wind. */
export const BURN_BAND = 0.13;

/** How long ago the fire reached a point, in bands: below 0 not yet, 0..1 alight, above 1 burnt black. Null off the grass. */
export function burnAt(patch: BurnPatch, mapSize: number, level: number, x: number, z: number): number | null {
  const u = (x / mapSize - patch.x) / patch.rx;
  const v = (z / mapSize - patch.z) / patch.rz;
  if (level <= 0 || Math.hypot(u, v) >= 1) return null;
  const wind = Math.hypot(patch.wind.x, patch.wind.z) || 1;
  const along = ((u * patch.wind.x + v * patch.wind.z) / wind + 1) / 2;
  return (level * (1 + BURN_BAND) - along) / BURN_BAND;
}

/** Share of a field's yield lost under a full cover of sand. */
export const SAND_YIELD_LOSS = 0.8;

type Environment = Readonly<Record<string, number>>;

/** Share of its pace a horse keeps at a point: 1 on dry ground, down to a patch's `mires` once the water is up. */
export function mireAt(
  patches: readonly HazardPatch[] | undefined,
  mapSize: number,
  environment: Environment,
  x: number,
  z: number,
): number {
  let pace = 1;
  for (const p of patches ?? []) {
    if (p.kind !== 'flood' || !p.event || p.mires === undefined) continue;
    const level = environment[p.event] ?? 0;
    if (level < 0.12 || Math.hypot((x / mapSize - p.x) / p.rx, (z / mapSize - p.z) / p.rz) >= 0.94) continue;
    pace = Math.min(pace, 1 - (1 - p.mires) * Math.min(1, level * 2));
  }
  return pace;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** How far a stone patch has come, and how much of it has been carried away. */
export function stoneLevel(environment: Environment, patch: StonePatch): { level: number; cleared: number } {
  return {
    level: clamp01(environment[patch.event] ?? 0),
    cleared: patch.clears ? clamp01(environment[patch.clears] ?? 0) : 0,
  };
}

/** How far a dune has come (0..1); `dunes_cleared` is the crews carrying it away again. */
export function duneLevel(environment: Environment, event: DunePatch['event']): number {
  return clamp01(environment[event] ?? 0) * (1 - clamp01(environment.dunes_cleared ?? 0));
}

/** The four numbers that say how the sown silt stands. */
export function siltState(environment: Environment): { mud: number; dry: number; crop: number } {
  const harvest = clamp01(environment.flood_harvest ?? 0);
  return {
    mud: clamp01(environment.silt ?? 0),
    dry: clamp01(environment.silt_dry ?? 0),
    crop: clamp01(environment.flood_crop ?? 0) * (1 - harvest),
  };
}

/** Depth of the front's slope, as a share of the patch's length along the wind. */
export const DUNE_FRONT = 0.3;

/** Sand over a point (0 bare .. 1 covered) with the dune `level` of its way across the patch. */
export function duneCover(patch: DunePatch, mapSize: number, level: number, x: number, z: number): number {
  if (level <= 0) return 0;
  const u = (x / mapSize - patch.x) / patch.rx;
  const v = (z / mapSize - patch.z) / patch.rz;
  const r = Math.hypot(u, v);
  if (r >= 1) return 0;
  const wind = Math.hypot(patch.wind.x, patch.wind.z) || 1;
  const along = ((u * patch.wind.x + v * patch.wind.z) / wind + 1) / 2;
  return smooth(0, DUNE_FRONT, level * (1 + DUNE_FRONT) - along) * (1 - smooth(0.75, 1, r));
}

/** The deepest sand over a point among a mission's patches. */
export function sandAt(
  patches: readonly HazardPatch[] | undefined,
  mapSize: number,
  environment: Environment,
  x: number,
  z: number,
): number {
  let cover = 0;
  for (const p of patches ?? [])
    if (p.kind === 'dunes') cover = Math.max(cover, duneCover(p, mapSize, duneLevel(environment, p.event), x, z));
  return cover;
}
