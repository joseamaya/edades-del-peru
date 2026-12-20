import { CivId, Era, MapType, HistoricalPeriod, Resources } from './types';
import { DEFAULT_KEYMAP, type HotkeyMap } from './hotkeys';
import { DEFAULT_VOLUMES } from '../audio/mix';
import { t } from '../i18n';

export interface GameSettings {
  mapSize: number; // 256 | 192 | 128
  mapType: MapType;
  mapSeed: number;
  civPlayer: CivId;
  civAI: CivId;
  /** Historical period of the match (period-locked matches). */
  period: HistoricalPeriod;
  difficulty: 'easy' | 'normal' | 'hard' | 'legendary';
  startingEra: Era;
  populationCap: number;
  /** Skirmish starting bank: a low, standard or rich opening. */
  startingResources: StartingResourcePreset;
  gameSpeed: number; // multiplier (0.5x-3x)
  timeOfDay: 'morning' | 'noon' | 'dusk' | 'night';
  fogOfWar: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
  /** Mixer bus volumes, 0..1 (the toggles above mute the bus). */
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  showHints: boolean;
  /** Persistent FPS/quality overlay (also `?fps=1` for debugging). */
  showFps: boolean;
  /** Cinematic effects (bloom, vignette, aberration, grade). Off = sharp classic look. */
  cinematic: boolean;
  /** Post-processing quality preset (also auto-lowered by the quality governor). */
  quality: 'high' | 'medium' | 'low';
  /**
   * The player picked `quality` in the options. Until then the game starts at the preset its GPU suggests
   * (`suggestedQuality`) on every launch instead of the saved default.
   */
  qualityChosen?: boolean;
  /** Settings schema version, for one-time migrations of stored settings. */
  settingsVersion: number;
  /** Allow rotating the camera with Z/X (AoE2 DE style). Off = fixed camera like SC2. */
  rotateCamera: boolean;
  /** Remappable keyboard shortcuts; normalized against `DEFAULT_KEYMAP`. */
  hotkeys: HotkeyMap;
  /** Camera pan speed preset (keyboard + edge scroll). */
  cameraSpeed: 'slow' | 'normal' | 'fast';
  /** Pan the camera when the pointer reaches the edge of the play field. */
  edgeScroll: boolean;
  victoryMode: 'conquest' | 'wonder';
  /** Mod ids loaded at boot (data patches over the defs); later ones win. */
  activeMods: string[];
  /** Active campaign mission id (undefined = skirmish). */
  missionId?: string;
}

export type Difficulty = GameSettings['difficulty'];

export const STARTING_RESOURCES = ['low', 'standard', 'rich'] as const;
export type StartingResourcePreset = (typeof STARTING_RESOURCES)[number];

/** Opening banks for skirmish matches. */
export const STARTING_BANKS: Record<StartingResourcePreset, Resources> = {
  low: { food: 150, wood: 150, silver: 50, stone: 0 },
  standard: { food: 250, wood: 220, silver: 100, stone: 50 },
  rich: { food: 500, wood: 400, silver: 250, stone: 150 },
};

/** Current settings schema version; bump when stored defaults must migrate. */
export const SETTINGS_VERSION = 3;

/** Open ground kept clear around every opening base before random scatter. */
export const OPENING_BASE_CLEARANCE = 14;

export const DEFAULT_SETTINGS: GameSettings = {
  mapSize: 192,
  mapType: 'coast',
  mapSeed: Math.floor(Math.random() * 1e9),
  civPlayer: CivId.MOCHE,
  civAI: CivId.RECUAY,
  period: HistoricalPeriod.EARLY_INTERMEDIATE,
  difficulty: 'normal',
  startingEra: Era.REGIONAL_STATES,
  populationCap: 100,
  startingResources: 'standard',
  gameSpeed: 1,
  timeOfDay: 'noon',
  fogOfWar: true,
  soundEnabled: true,
  musicEnabled: true,
  masterVolume: DEFAULT_VOLUMES.master,
  sfxVolume: DEFAULT_VOLUMES.sfx,
  musicVolume: DEFAULT_VOLUMES.music,
  ambienceVolume: DEFAULT_VOLUMES.ambience,
  showHints: true,
  showFps: false,
  cinematic: true,
  quality: 'high',
  settingsVersion: SETTINGS_VERSION,
  rotateCamera: false,
  hotkeys: { ...DEFAULT_KEYMAP },
  cameraSpeed: 'normal',
  edgeScroll: true,
  victoryMode: 'conquest',
  activeMods: [],
};

export const RESOURCE_INFO = {
  food: { name: t('resource.food'), icon: '🌽', color: '#8fca7a' },
  wood: { name: t('resource.wood'), icon: '🪵', color: '#b58a5c' },
  silver: { name: t('resource.silver'), icon: '🥈', color: '#9aa7b5' },
  stone: { name: t('resource.stone'), icon: '🪨', color: '#c8a878' },
} as const;

/** Player-facing names for the map / geography types. */
export const MAP_LABEL: Record<MapType, string> = {
  coast: t('map.coast'),
  andes: t('map.andes'),
  altiplano: t('map.altiplano'),
  jungle: t('map.jungle'),
};

export const DIFFICULTY_MULT = {
  easy: { aggression: 0.5, reaction: 1.4 },
  normal: { aggression: 1.0, reaction: 1.0 },
  hard: { aggression: 1.4, reaction: 0.7 },
  legendary: { aggression: 1.8, reaction: 0.45 },
} as const;

/** Camera pan-speed presets (keyboard + edge scroll), applied to the base speed. */
export const CAMERA_SPEED_SCALE: Record<GameSettings['cameraSpeed'], number> = {
  slow: 0.7,
  normal: 1,
  fast: 1.5,
};
