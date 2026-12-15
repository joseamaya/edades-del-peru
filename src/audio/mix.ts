import type { MapType } from '../core/types';
import { clamp } from '../util/math';

/** Volume of each mixer bus, 0..1. */
export interface VolumeSettings {
  master: number;
  sfx: number;
  music: number;
  ambience: number;
}

export const DEFAULT_VOLUMES: VolumeSettings = { master: 0.9, sfx: 0.8, music: 0.25, ambience: 0.6 };

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return clamp(value, 0, 1);
}

/** World position of a sound. */
export interface SoundAt {
  x: number;
  z: number;
}

/** Where the mix is heard from: camera target, its right axis and the audible radius. */
export interface Listener {
  x: number;
  z: number;
  rightX: number;
  rightZ: number;
  range: number;
}

/** Audible radius of a world sound at the current camera zoom; the listener and the combat clock share it. */
export function audibleRange(zoom: number): number {
  return Math.max(18, zoom * 0.9);
}

/** Listener frame from the camera: target, right axis (yaw = 0 looks down -Z) and audible range. */
export function listenerFor(target: { x: number; z: number }, yaw: number, zoom: number): Listener {
  return {
    x: target.x,
    z: target.z,
    rightX: Math.cos(yaw),
    rightZ: -Math.sin(yaw),
    range: audibleRange(zoom),
  };
}

/** Full volume at the listener, silent at `range`; the curve keeps nearby hits louder than distant ones. */
export function attenuationFor(distance: number, range: number): number {
  if (!(range > 0)) return distance <= 0 ? 1 : 0;
  return clamp01(1 - distance / range) ** 1.5;
}

/** Stereo position of a sound, -1 hard left to 1 hard right, from the camera's right axis. */
export function panFor(dx: number, dz: number, rightX: number, rightZ: number, range: number): number {
  if (!(range > 0)) return 0;
  return clamp01Signed((dx * rightX + dz * rightZ) / range);
}

export type AmbienceKind = 'none' | 'coast' | 'andes' | 'altiplano' | 'jungle';

const SITE_AMBIENCE: ReadonlyArray<[RegExp, AmbienceKind]> = [
  [/caral|aspero|lima|callao|colonial|miraflores|arica|felipe|chimu|moche|paramonga/i, 'coast'],
  [/vilcabamba|jungle|selva/i, 'jungle'],
  [/altiplano|titicaca|tarapaca/i, 'altiplano'],
];

/** Bed ambience for a campaign site; a match without a site falls back to its map type. */
export function ambienceForSite(siteId: string | undefined, map: MapType): AmbienceKind {
  if (siteId) {
    for (const [pattern, kind] of SITE_AMBIENCE) if (pattern.test(siteId)) return kind;
    return 'andes';
  }
  return ambienceForMap(map);
}

export function ambienceForMap(map: MapType): AmbienceKind {
  switch (map) {
    case 'coast':
      return 'coast';
    case 'andes':
      return 'andes';
    case 'altiplano':
      return 'altiplano';
    case 'jungle':
      return 'jungle';
  }
}

/** Recorded ambience beds (CC0 field recordings under `public/audio/ambience/`, credited in ATTRIBUTION.md). */
export type AmbienceBed = 'surf' | 'sea' | 'wind' | 'river' | 'birds' | 'insects' | 'crowd';

export const AMBIENCE_BED_FILES: Readonly<Record<AmbienceBed, string>> = {
  surf: 'audio/ambience/caral-olas.ogg',
  sea: 'audio/ambience/caral-mar-lejano.ogg',
  wind: 'audio/ambience/caral-viento-valle.ogg',
  river: 'audio/ambience/andes-rio.ogg',
  birds: 'audio/ambience/andes-aves.ogg',
  insects: 'audio/ambience/costa-insectos.ogg',
  crowd: 'audio/ambience/plaza-gente.ogg',
};

/** Gull calls cut into short random slices; they only sound near the surf. */
export const GULLS_FILE = 'audio/ambience/caral-gaviotas.ogg';

function ramp(value: number, from: number, to: number): number {
  return clamp01((value - from) / (to - from));
}

/**
 * Level of each recorded bed on the Caral transect, from the listener's distance east of the coastline
 * (metres of the 256 m transect): the surf breaks on Áspero's beach, the distant sea carries over the
 * lower valley, and the dry valley wind takes over around the Sacred City.
 */
export function caralAmbienceMix(metresInland: number): Record<'surf' | 'sea' | 'wind', number> {
  const d = Number.isFinite(metresInland) ? metresInland : 0;
  return {
    surf: 1 - ramp(d, 0, 45),
    sea: ramp(d, 10, 40) * (1 - ramp(d, 90, 140)),
    wind: ramp(d, 70, 130),
  };
}

/**
 * Recorded beds for the Andean sites: the valley wind under the synth pad. Without it the sierra was a
 * barely audible hum next to Caral's surf, even though the same CC0 wind recording serves both.
 */
export function andesAmbienceMix(): Partial<Record<AmbienceBed, number>> {
  return { wind: 0.5 };
}

/**
 * Recorded beds per authored site, over the biome default: Chavín hears its river and dawn birds,
 * Moche the coastal scrub under the shared surf, Wari the plaza murmur under the highland wind.
 */
const SITE_AMBIENCE_BEDS: Readonly<Record<string, Partial<Record<AmbienceBed, number>>>> = {
  chavin_site: { wind: 0.8, river: 0.6, birds: 0.25 },
  moche_site: { surf: 0.7, sea: 0.5, insects: 0.3 },
  wari_site: { wind: 0.6, birds: 0.3, crowd: 0.2 },
};

/** Recorded beds for a site: its authored mix, else the biome's default (the Andes keep the wind). */
export function siteAmbienceMix(siteId: string | undefined, kind: AmbienceKind): Partial<Record<AmbienceBed, number>> {
  const authored = siteId ? SITE_AMBIENCE_BEDS[siteId] : undefined;
  if (authored) return authored;
  return kind === 'andes' ? andesAmbienceMix() : {};
}

export type MusicIntensity = 'calm' | 'tension' | 'combat';

export interface MusicLayerGains {
  percussion: number;
}

/** Target gain of each music layer; the engine crossfades to these values. */
export function musicLayerGains(intensity: MusicIntensity): MusicLayerGains {
  switch (intensity) {
    case 'tension':
      return { percussion: 0.3 };
    case 'combat':
      return { percussion: 0.85 };
    default:
      return { percussion: 0 };
  }
}

/** Music intensity from the seconds since the last combat hit and the last warning alert. */
export function intensityFor(secondsSinceCombat: number, secondsSinceAlert: number): MusicIntensity {
  if (secondsSinceCombat <= 3) return 'combat';
  if (secondsSinceCombat <= 8 || secondsSinceAlert <= 6) return 'tension';
  return 'calm';
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function clamp01Signed(value: number): number {
  return clamp(value, -1, 1);
}
