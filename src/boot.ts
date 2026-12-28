import { Game, setAutoStart } from './core/Game';
import { CAMPAIGN_ONLY } from './core/release';
import * as THREE from 'three';
import { GameSettings, DEFAULT_SETTINGS, SETTINGS_VERSION, STARTING_RESOURCES } from './core/Config';
import { clampVolume } from './audio/mix';
import { normalizeKeymap } from './core/hotkeys';
import { BuildingKind, CivId, HistoricalPeriod } from './core/types';
import { getBuildingStats } from './model/defs/buildings';
import { CIVS, civsForPeriod, getCiv } from './model/defs/civs';
import { getPeriod } from './model/defs/periods';
import { loadFromStorage } from './game/SaveGame';
import { purgeSkirmishData } from './game/storageCleanup';
import { loadReplay } from './game/replay';
import { rememberSource, reportPlay } from './game/playStats';
import { loadMods, ModLoadResult } from './game/Mods';
import { ScriptedPlayer } from './game/ScriptedPlayer';
import { getMission } from './campaign/defs/campaign';
import { modelAssetIdsForMatch, RIG_DEMO_ASSET_ID } from './model/defs/modelAssets';
import { resolveMapProfile } from './model/defs/profiles';
import { huntModelAssetIds, wildlifeModelAssetIds } from './model/defs/wildlife';
import { modelAssetStatus, preloadModelAssets, skipModelAssets } from './rendering/ModelAssets';
import { mountRigDemo } from './rendering/RigDemo';

/** Read saved settings or use the defaults, validating each field. */
function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem('peru-settings');
    if (raw) return sanitizeSettings(JSON.parse(raw));
  } catch {
    /* noop */
  }
  return { ...DEFAULT_SETTINGS };
}

const MAP_SIZES = [128, 192, 256];
const MAP_TYPES = ['coast', 'andes', 'altiplano', 'jungle', 'continente', 'archipielago', 'lago', 'estepas'];
const CIV_IDS = CIVS.map((c) => c.id) as string[];
const PERIOD_IDS = Object.values(HistoricalPeriod).filter((v) => typeof v === 'number') as number[];
const DIFFICULTIES = ['easy', 'normal', 'hard', 'legendary'];
const TIMES_OF_DAY = ['morning', 'noon', 'dusk', 'night'];
const VICTORY_MODES = ['conquest', 'wonder'];

/** Validate and normalize an arbitrary settings object. */
function sanitizeSettings(raw: unknown): GameSettings {
  const s: GameSettings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Record<string, unknown>;
  if (MAP_SIZES.includes(r.mapSize as number)) s.mapSize = r.mapSize as number;
  if (MAP_TYPES.includes(r.mapType as string)) s.mapType = r.mapType as GameSettings['mapType'];
  if (Number.isFinite(r.mapSeed)) s.mapSeed = Math.floor(r.mapSeed as number);
  if (CIV_IDS.includes(r.civPlayer as string)) s.civPlayer = r.civPlayer as CivId;
  if (CIV_IDS.includes(r.civAI as string)) s.civAI = r.civAI as CivId;
  if (PERIOD_IDS.includes(r.period as number)) s.period = r.period as HistoricalPeriod;
  if (DIFFICULTIES.includes(r.difficulty as string)) s.difficulty = r.difficulty as GameSettings['difficulty'];
  if (Number.isFinite(r.populationCap)) s.populationCap = Math.max(1, Math.floor(r.populationCap as number));
  if (STARTING_RESOURCES.includes(r.startingResources as never)) {
    s.startingResources = r.startingResources as GameSettings['startingResources'];
  }
  if (Number.isFinite(r.gameSpeed)) s.gameSpeed = r.gameSpeed as number;
  if (TIMES_OF_DAY.includes(r.timeOfDay as string)) s.timeOfDay = r.timeOfDay as GameSettings['timeOfDay'];
  if (typeof r.fogOfWar === 'boolean') s.fogOfWar = r.fogOfWar;
  if (typeof r.soundEnabled === 'boolean') s.soundEnabled = r.soundEnabled;
  if (typeof r.musicEnabled === 'boolean') s.musicEnabled = r.musicEnabled;
  for (const bus of ['masterVolume', 'sfxVolume', 'musicVolume', 'ambienceVolume'] as const) {
    if (Number.isFinite(r[bus])) s[bus] = clampVolume(r[bus] as number);
  }
  if (typeof r.showHints === 'boolean') s.showHints = r.showHints;
  if (typeof r.cinematic === 'boolean') s.cinematic = r.cinematic;
  if (r.quality === 'high' || r.quality === 'medium' || r.quality === 'low') s.quality = r.quality;
  // Settings saved before the flag existed always stored a quality; there only a non-default one shows a choice.
  s.qualityChosen =
    typeof r.qualityChosen === 'boolean' ? r.qualityChosen : r.quality === 'medium' || r.quality === 'low';
  // v<2 stored the previous cinematic-off default; adopt the new on default once. A user who
  // explicitly toggled it off at the current version keeps it.
  const storedVersion = Number.isFinite(r.settingsVersion) ? (r.settingsVersion as number) : 0;
  if (storedVersion < 2) s.cinematic = true;
  s.settingsVersion = Math.max(storedVersion, SETTINGS_VERSION);
  if (typeof r.rotateCamera === 'boolean') s.rotateCamera = r.rotateCamera;
  if (['slow', 'normal', 'fast'].includes(r.cameraSpeed as string)) {
    s.cameraSpeed = r.cameraSpeed as GameSettings['cameraSpeed'];
  }
  if (typeof r.edgeScroll === 'boolean') s.edgeScroll = r.edgeScroll;
  if (VICTORY_MODES.includes(r.victoryMode as string)) s.victoryMode = r.victoryMode as GameSettings['victoryMode'];
  if (typeof r.missionId === 'string' && r.missionId) s.missionId = r.missionId;
  if (Array.isArray(r.activeMods)) s.activeMods = r.activeMods.filter((x): x is string => typeof x === 'string');
  // the tech level is derived from the period (period-locked matches)
  s.startingEra = getPeriod(s.period).level;
  // guarantee that the civs belong to the period and that the rival is different
  const disp = civsForPeriod(s.period);
  if (!disp.some((c) => c.id === s.civPlayer)) s.civPlayer = disp[0].id;
  if (s.civAI === s.civPlayer || !disp.some((c) => c.id === s.civAI)) {
    const rival = disp.find((c) => c.id !== s.civPlayer) ?? disp[0];
    s.civAI = rival.id;
  }
  s.hotkeys = normalizeKeymap(r.hotkeys);
  if (typeof r.showFps === 'boolean') s.showFps = r.showFps;
  return s;
}

function intParam(params: URLSearchParams, key: string, fallback: number): number {
  const raw = params.get(key);
  if (raw === null) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

function floatParam(params: URLSearchParams, key: string, fallback: number): number {
  const raw = params.get(key);
  if (raw === null) return fallback;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : fallback;
}

export async function boot(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  // Test-only blank page: exposes a fresh headless Game without booting a match.
  if (params.get('probe') === '1') {
    (window as unknown as { __createHeadlessGame: (settings: GameSettings) => Game }).__createHeadlessGame = (
      settings,
    ) => {
      setAutoStart(false);
      const game = new Game(settings, null, null, false, true);
      (window as any).game = game;
      return game;
    };
    return;
  }
  if (params.get('city') === 'caral') {
    const { mountCityDemo } = await import('./rendering/CityDemo');
    await mountCityDemo();
    return;
  }
  const scenery = params.get('scenery');
  if (scenery) {
    const { resolveSceneryAsset } = await import('./rendering/sceneryAssets');
    const assetId = resolveSceneryAsset(scenery);
    if (assetId) {
      const { mountSceneryDemo } = await import('./rendering/SceneryDemo');
      await mountSceneryDemo(assetId);
      return;
    }
  }
  const wantsLoad = params.get('load') === '1';
  const wantsReplay = params.get('replay') === '1';
  const snapshot = wantsLoad ? loadFromStorage() : null;
  const replay = wantsReplay ? loadReplay() : null;
  const settings = snapshot ? { ...snapshot.settings } : replay ? { ...replay.settings } : loadSettings();
  // Settings restored from a pre-#356 save/replay have no edgeScroll field.
  settings.edgeScroll = settings.edgeScroll !== false;
  if (!snapshot && !replay) {
    if (params.get('mission')) settings.missionId = params.get('mission')!;
    if (params.get('fog') === '0') settings.fogOfWar = false;
    if (params.get('seed') !== null) settings.mapSeed = intParam(params, 'seed', settings.mapSeed);
    // `?mapSeed=` also replaces a mission's authored seed (bug sweeps); plain `?seed=` leaves missions alone,
    // so the E2E suite's `seed=777` keeps every campaign on its authored map.
    if (params.get('mapSeed') !== null) settings.mapSeed = intParam(params, 'mapSeed', settings.mapSeed);
    if (params.get('period') !== null) {
      settings.period = intParam(params, 'period', settings.period) as HistoricalPeriod;
      Object.assign(settings, sanitizeSettings(settings));
    }
    // debug harness: force the civilization (and its geography) for visual review
    const civParam = params.get('civ');
    if (civParam && CIV_IDS.includes(civParam)) {
      settings.civPlayer = civParam as CivId;
      Object.assign(settings, sanitizeSettings(settings));
      if (params.get('map') === null) settings.mapType = getCiv(settings.civPlayer).geography;
    }
    const mapParam = params.get('map');
    if (mapParam && MAP_TYPES.includes(mapParam)) settings.mapType = mapParam as GameSettings['mapType'];
  }
  // mods are data patches over the defs: load them before building the game
  const modParam = params.get('mod');
  const activeMods = modParam
    ? modParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : (settings.activeMods ?? []);
  let modResult: ModLoadResult = { loaded: [], errors: [] };
  if (activeMods.length) {
    const result = await loadMods(activeMods);
    settings.activeMods = result.loaded;
    for (const err of result.errors) console.warn('[mods]', err);
    modResult = result;
  }
  (window as unknown as { __mods?: unknown }).__mods = modResult;
  const noloop = params.get('noloop') === '1';
  if (noloop) setAutoStart(false);
  const forceCinematic = params.get('cine') === '1';
  // Local rigged assets are loaded before entities are built; failures keep the
  // procedural fallback and never block the match.
  const mission = settings.missionId ? getMission(settings.missionId) : undefined;
  const civs = mission ? [mission.playerCiv, mission.enemyCiv] : [settings.civPlayer, settings.civAI];
  const period = mission?.period ?? settings.period;
  const modelIds = modelAssetIdsForMatch(period, civs, mission?.id);
  // Mirrors the mission overrides Game applies before `resolveMapProfile`, so
  // fauna preload and the planner resolve the same region.
  const mapType = mission?.map.type ?? settings.mapType;
  const profile = resolveMapProfile({
    period,
    civ: mission?.playerCiv ?? settings.civPlayer,
    mapType,
    region: mission?.region,
  });
  modelIds.push(...wildlifeModelAssetIds(profile.region, mission?.fauna?.weights));
  modelIds.push(...huntModelAssetIds(mapType, mission?.fauna?.hunt));
  if (params.get('rig') === '1') modelIds.push(RIG_DEMO_ASSET_ID);
  // The menu covers the world and every way out of it reloads the page: it does not wait for (or download) rigs.
  const opensMenu = params.get('menu') === '1' || (wantsLoad && !snapshot) || (wantsReplay && !replay);
  if (opensMenu) skipModelAssets();
  else if (modelIds.length) await preloadModelAssets(modelIds);
  const game = new Game(
    settings,
    snapshot,
    replay,
    forceCinematic,
    false,
    !(params.get('intro') === '0' || noloop),
    params.get('mapSeed') !== null,
  );
  (window as any).game = game;
  (window as any).THREE = THREE;
  (window as any).ScriptedPlayer = ScriptedPlayer;
  (window as any).__modelAssets = () => modelAssetStatus();
  if (params.get('rig') === '1') {
    const demo = mountRigDemo(game);
    if (demo) {
      const { onUpdate, onPresent } = game.loop;
      game.loop.onUpdate = (dt, t) => {
        const stepped = onUpdate(dt, t);
        demo.update(dt);
        return stepped;
      };
      game.loop.onPresent = (dt, t, stepped) => {
        onPresent?.(dt, t, stepped);
        demo.update(dt);
      };
      game.introEnabled = false;
      game.onDestroy(() => demo.dispose());
      const center = game.playerCenter(0);
      game.camera.flyTo(center.x, center.z + 13, 14, 0.05, false);
      (window as any).__rigDemo = demo;
    }
  }
  // Free camera for framing trailer shots (`video/README.md`): never part of a normal match.
  if (params.get('director') === '1') {
    const { mountDirector } = await import('./dev/DirectorCamera');
    mountDirector(game);
  }
  if (params.get('fps') === '1' || settings.showFps) game.hud.setShowFps(true);
  if (params.get('intro') === '0' || noloop) {
    game.introEnabled = false;
    const base = game.playerCenter(0);
    game.camera.moveTo(base.x, base.z, true);
  }
  if (replay) game.hud.showToast('🎬 Repetición', 'info');
  if (params.get('low') === '1') {
    // Through the controller: it is the call that also resizes the post-processing targets.
    game.runtime.setPixelRatioOverride(1);
    game.settings.cinematic = false;
    game.postfx.setCinematic(false);
    game.setQuality('low');
    game.postfx.vignetteEnabled = false;
  }
  if (params.get('speed') !== null) game.loop.speed = Math.max(0.25, floatParam(params, 'speed', 1));
  if (params.get('era') !== null && !settings.missionId && !snapshot) {
    const target = intParam(params, 'era', 0);
    game.players[0].resources = { food: 9999, wood: 9999, silver: 9999, stone: 9999 };
    let guard = 0;
    while (game.players[0].era < target && guard++ < 8) {
      const ok = game.advanceEra(0);
      if (!ok) {
        // build the needed advancement buildings
        const center = [...game.buildings.values()].find((b) => b.kind === BuildingKind.CENTER && b.owner === 0);
        if (center) {
          const def = game.players[0].era;
          const BuildingCtor = Object.getPrototypeOf(center).constructor as any;
          for (const kind of [BuildingKind.FORTRESS, BuildingKind.INSTITUTE, BuildingKind.MARKET]) {
            if (game.players[0].era >= (kind === BuildingKind.FORTRESS || kind === BuildingKind.INSTITUTE ? 1 : 0)) {
              const stats = getBuildingStats(kind, def);
              const spot = game.findFreeSpot(center.pos.x, center.pos.z, stats.size);
              if (spot) {
                const b = new BuildingCtor(kind, 0, def, game.makeBuildContext(0));
                b.pos.set(spot.x, game.terrain.getHeight(spot.x, spot.z), spot.z);
                b.attach(game.scene);
                b.beginConstruction();
                b.addBuildProgress(9999);
                game.addBuilding(b);
              }
            }
          }
        }
        continue;
      }
    }
  }
  rememberSource();
  if (!opensMenu && !replay && startsMatchDirectly(params)) reportPlay(game, !!snapshot);
  const openMenu = (): void => {
    if (CAMPAIGN_ONLY) purgeSkirmishData();
    game.hud.showMainMenu();
  };
  if (opensMenu) {
    openMenu();
  } else if (!startsMatchDirectly(params)) {
    if (game.hud.shouldShowTitleIntro()) game.hud.showTitleIntro(openMenu);
    else openMenu();
  }
}

/** True if the URL asks to enter the match directly (debug, ?play=1 or ?menu=0). */
function startsMatchDirectly(params: URLSearchParams): boolean {
  if (
    params.get('menu') === '0' ||
    params.get('play') === '1' ||
    params.get('load') === '1' ||
    params.get('replay') === '1'
  )
    return true;
  return ['seed', 'era', 'mission', 'low', 'speed', 'fog', 'period', 'civ', 'map'].some((k) => params.has(k));
}
