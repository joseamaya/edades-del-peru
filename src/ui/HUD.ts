import type { CanalGateState, Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import {
  Era,
  BuildingKind,
  UnitKind,
  OrderKind,
  RESOURCE_KEYS,
  Resources,
  ERA_COLORS,
  HistoricalPeriod,
  AlertReason,
  CombatStance,
  MapType,
} from '../core/types';
import { BUILDING_DEFS, FARM_REPLANT_COST } from '../model/defs/buildings';
import { droughtYieldFactor } from '../model/defs/farmYield';
import { getBuildingCard } from '../model/defs/buildingCards';
import {
  UNIT_ARCHETYPES,
  UNIT_CLASS_LABEL,
  isCivilianKind,
  unitClassFor,
  unitAvailableToCiv,
  unitDisplayIcon,
  unitAvailableInPeriod,
  hasRequiredTechs,
} from '../model/defs/units';
import { TECHS, getTech, techAvailable } from '../model/defs/techs';
import { uniqueTechsForCiv, uniqueUnitGapForCiv, uniqueUnitsForCiv } from '../model/defs/unique';
import { ERA_DEFS } from '../model/defs/eras';
import { PERIODS, getPeriod } from '../model/defs/periods';
import { civsForPeriod, getCiv } from '../model/defs/civs';
import { MAP_LABEL, GameSettings, CAMERA_SPEED_SCALE, STARTING_RESOURCES } from '../core/Config';
import { formatNumber, formatStat } from '../util/math';
import { LABEL_COLORS, LABEL_OPACITY } from '../rendering/MapLabels';
import { t } from '../i18n';
import { artIntroForMission } from '../art/manifest';
import { artFigureHtml, includeUnreviewedArt } from './ArtFigure';
import { getEducational } from '../campaign/defs/educational';
import {
  CAMPAIGNS,
  CAMPAIGN_SERIES_TITLE,
  getCampaignForMission,
  campaignRoman,
  nextReleasedMission,
  missionPosition,
  romanNumeral,
  type CampaignId,
} from '../campaign/defs/campaigns';
import { SERIES_ENDING, SERIES_INTRO, type CinematicBeat } from '../campaign/defs/cinematics';
import { briefingMapFor } from '../campaign/defs/briefingMaps';
import { CAMPAIGN_ONLY } from '../core/release';
import { markMissionComplete, parseCampaignProgress } from '../campaign/progress';
import { barterLabel, barterReturn } from '../campaign/barter';
import { CinematicPlayer } from './CinematicPlayer';
import { CinemaIntro } from './CinemaIntro';
import { CAMPAIGN_ART, MENU_BACKDROP, MISSION_ART, OUTDATED_INTRO_RENDERS } from './menuArt';
import { renderBriefing } from './MissionBriefing';
import { decorateTitleScreen, renderCampaignPath, renderMainMenu, renderSeriesFinale } from './SeriesMenu';
import { publicAsset } from '../util/publicAsset';
import type { CityWorkshopState } from '../campaign/City';
import type { HomeBuiltNeed, HomeNeed, HomeProvider } from '../campaign/CityHomes';
import { CITY_PANEL_CSS, CityPanel } from './CityPanel';
import { FAREWELL_CSS, FarewellTour } from './FarewellTour';
import type {
  FarewellShot,
  MissionDef,
  ObjectiveDef,
  ObjectiveKind,
  ObjectiveProgress,
  ObjState,
  TutorialAdvisor,
  ActClosing,
} from '../campaign/types';
import { isGoodShort, seatStartsWithBase } from '../campaign/types';
import {
  COMMANDERS,
  commanderById,
  commanderAccent,
  commanderLabel,
  commanderShortName,
  type PortraitId,
} from '../model/defs/commanders';
import type { HeritageBuildingDef, HeritageBuildingId } from '../model/defs/heritage';
import { getHeritageBuilding } from '../model/defs/heritage';
import { heroCall } from '../model/defs/heroCalls';
import { portraitSvg } from './Portrait';
import { MINIMAP_SIDE_STYLE, minimapGroundColor, minimapSide, type MinimapSide } from './minimapPalette';
import type { Fow } from '../game/Fow';
import { setStatsAllowed, statsAllowed, statsConfigured } from '../game/playStats';
import { textOverlap } from './textOverlap';
import { DamageNumbers } from './DamageNumbers';
import { openCodex } from './Codex';
import { openTechTree } from './TechTree';
import { bus } from '../core/EventBus';
import { hasSave, saveIncompatible } from '../game/SaveGame';
import { hasReplay, saveReplay } from '../game/replay';
import { mountMatchStats } from './MatchStatsPanel';
import { escapeHtml } from '../util/escapeHtml';
import { tutorialTarget } from '../campaign/tutorialTargets';
import { GameLoop } from '../core/GameLoop';
import {
  COMMAND_SLOT_COUNT,
  HOTKEYS,
  formatHotkeys,
  keyFor,
  isReservedKey,
  keymapConflicts,
  normalizeKeymap,
  type HotkeyAction,
} from '../core/hotkeys';
import { DialogueQueue } from './dialogueQueue';
import { bonusOfTheAct, ACT_TITLE, latestAct, namesWait, objectiveTitles, splitGoalTitle } from './objectiveTitle';
import { isStoryBeat } from '../campaign/storyBeat';
import {
  BANNER_GOALS,
  bannerSeconds,
  closeAct,
  joinsBanner,
  takeBanner,
  type Banner,
  type BannerNotice,
} from './objectiveBanner';

/** A stable named action, a preferred generic slot, or no hotkey at all. */
type HotkeyBinding = HotkeyAction | { slot: number } | null;
/** Preferred slot for a card with no natural position: the first free one. */
const NEXT_SLOT = { slot: 0 } as const;
/** Preferred heritage slots, so one action appearing or completing never moves the others. */
const HERITAGE_SLOT = { gate: 0, branch: 1, exchange: 3, delivery: 4, call: 5, assembly: 6, visit: 9 } as const;

/** How long a met goal stays ticked in the current list before it moves to the archive. */
const OBJ_LINGER_MS = 4000;
/**
 * Goals announced within this many steps of the match (half a second) after a plaque came up belong to the same moment
 * and join its list. Counted in steps, not on the clock: a slow machine takes longer to draw the plaque.
 */
const BANNER_JOIN_STEPS = 30;

const svg = (body: string): string =>
  `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** One line icon per kind of goal, as a campaign quest log shows them. */
const OBJECTIVE_ICONS = {
  flag: svg('<path d="M4 14V2"/><path d="M4 3h8l-2 3 2 3H4"/>'),
  build: svg('<path d="M2 14h12"/><path d="M3 14V9h4v5M9 14V6h4v8"/><path d="M5 9V7M11 6V4"/>'),
  basket: svg('<path d="M2 7h12l-1.5 7h-9z"/><path d="M5 7l3-4 3 4"/>'),
  sword: svg('<path d="M3 13l7-7M10 6l3-3 .5 2.5L11 8M2 14l2-2M5 12l-2-2"/>'),
  shield: svg('<path d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z"/>'),
  time: svg('<circle cx="8" cy="8" r="6"/><path d="M8 5v3l2 2"/>'),
  eye: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),
  water: svg('<path d="M8 2c2.5 3.5 4 5.5 4 7.5a4 4 0 0 1-8 0C4 7.5 5.5 5.5 8 2z"/>'),
} as const;

function objectiveIcon(kind: ObjectiveKind): string {
  switch (kind) {
    case 'reach':
    case 'hold':
    case 'defend':
      return OBJECTIVE_ICONS.flag;
    case 'build':
    case 'network':
    case 'city':
      return OBJECTIVE_ICONS.build;
    case 'gather':
    case 'deliver':
    case 'supply':
      return OBJECTIVE_ICONS.basket;
    case 'destroy':
    case 'eliminate_all':
      return OBJECTIVE_ICONS.sword;
    case 'protect':
      return OBJECTIVE_ICONS.shield;
    case 'survive':
    case 'starve':
    case 'wait':
      return OBJECTIVE_ICONS.time;
    case 'signal':
    case 'sway':
      return OBJECTIVE_ICONS.flag;
    case 'canal_open':
    case 'canal_closed':
      return OBJECTIVE_ICONS.water;
    default:
      return OBJECTIVE_ICONS.eye;
  }
}

/** The medallion of an advisor that is a voice, not a commander (Chavín's «Voz de la comunidad»). */
const SUN_MEDALLION = svg(
  '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>',
).replace('<svg', '<svg class="sun"');

/** The medallion of the panel that explains the controls: a pointer, not a voice. */
const GUIDE_MEDALLION = svg('<path d="M4 1.8v11l2.9-2.7 1.9 4.1 2-.9-1.9-4h4z"/>').replace('<svg', '<svg class="sun"');

/** Briefings with this many named characters switch to the compact cast grid. */
const CAST_LAYOUT_MIN = 5;

const STANCE_TOOLTIP: Record<CombatStance, string> = {
  agresivo: t('hud.stance.agresivo'),
  defensivo: t('hud.stance.defensivo'),
  pasivo: t('hud.stance.pasivo'),
};

const STANCE_LABEL: Record<CombatStance, string> = {
  agresivo: t('hud.stance.agresivoLabel'),
  defensivo: t('hud.stance.defensivoLabel'),
  pasivo: t('hud.stance.pasivoLabel'),
};

const ORDINAL_KEYS = [
  'hud.ordinal.first',
  'hud.ordinal.second',
  'hud.ordinal.third',
  'hud.ordinal.fourth',
  'hud.ordinal.fifth',
] as const;

/** Player-buildable buildings (single list for all panels). */
const BUILDABLE_KINDS: BuildingKind[] = [
  BuildingKind.HOUSE,
  BuildingKind.FARM,
  BuildingKind.MILL,
  BuildingKind.FIRE_ALTAR,
  BuildingKind.MARKET,
  BuildingKind.BARRACKS,
  BuildingKind.ARSENAL,
  BuildingKind.STABLE,
  BuildingKind.FACTORY,
  BuildingKind.SAWMILL,
  BuildingKind.SMELTER,
  BuildingKind.REFINERY,
  BuildingKind.FORTRESS,
  BuildingKind.WALL,
  BuildingKind.GATE,
  BuildingKind.TOWER,
  BuildingKind.INSTITUTE,
  BuildingKind.WONDER,
];

const CSS = /* css */ `${CITY_PANEL_CSS}${FAREWELL_CSS}
  .ed-place-hint { position: absolute; top: 0; left: 0; z-index: 5; padding: 6px 9px; border-radius: 3px; background: rgba(10,9,7,.9); border: 1px solid rgba(232,195,106,.45); color: #eae2cc; font-size: 12px; line-height: 1.5; white-space: nowrap; pointer-events: none; }
  .ed-place-hint .ok { color: var(--green); }
  .ed-place-hint .no { color: var(--gold); }
  .ed-place-hint .later { color: #cdbf9c; }
  :root {
    --gold: #e8c36a;
    --gold-dim: #a8883f;
    --panel: rgba(20, 22, 26, 0.92);
    --panel-2: rgba(30, 33, 40, 0.9);
    --line: rgba(232, 195, 106, 0.28);
    --text: #e8e6e1;
    --text-dim: #a8a49a;
    --green: #5fd08a;
    --red: #e05a5a;
    --blue: #5aa8e8;
    /* Woven diamond band (inline SVG) used by the HUD textiles. */
    --stats-food: #e8c36a;
    --stats-wood: #5fd08a;
    --stats-silver: #9fb4d8;
    --stats-stone: #c49a6c;
    --weave: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8' viewBox='0 0 16 8'%3E%3Cpath d='M0 8L8 0l8 8' fill='none' stroke='%23e8c36a' stroke-opacity='0.18'/%3E%3C/svg%3E");
  }
  #ui-root { position: fixed; inset: 0; pointer-events: none; z-index: 20; font-family: "Bahnschrift", "Arial Narrow", "Segoe UI", sans-serif; color: var(--text); user-select: none; }
  #ui-root h1, #ui-root h2, #ui-root h3, .ed-logo { font-family: Georgia, "Times New Roman", serif; letter-spacing: 1px; }
  #ui-root * { box-sizing: border-box; }
  .ed-btn { pointer-events: auto; }
  /* The bar's content swallows clicks (a click on a resource counter used to reach the map and deselect
     the army), while its top 10 px stay transparent so the physical top edge still pans the camera. */
  .ed-topbar::before { content: ''; position: absolute; inset: 10px 0 0; pointer-events: auto; }
  .ed-topbar > * { position: relative; z-index: 1; }
  .ed-topbar > :not(.ed-spacer) { pointer-events: auto; }
  .ed-topbar { position: absolute; top: 0; left: 0; right: 0; height: 46px; display: flex; align-items: center; gap: 8px; padding: 6px 12px; background: linear-gradient(180deg, rgba(12,14,18,0.96), rgba(12,14,18,0.82)); border-bottom: 1px solid var(--line); overflow: hidden; }
  .ed-logo { font-weight: 700; font-size: 15px; letter-spacing: 2px; color: var(--gold); text-transform: uppercase; display: flex; align-items: center; gap: 8px; white-space: nowrap; flex-shrink: 0; }
  .ed-logo svg { width: 22px; height: 22px; }
  .ed-res.res-unavailable { opacity: .42; }
  .ed-idle { display: flex; align-items: center; gap: 3px; font-size: 12px; color: var(--text); cursor: pointer; padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(232,195,106,.2); }
  .ed-idle:hover { border-color: var(--gold); }
  .ed-idle.none { opacity: .45; }
  .ed-res { display: flex; align-items: center; gap: 5px; background: var(--panel-2); border: 1px solid var(--line); border-radius: 4px; padding: 3px 10px; font-size: 13px; font-weight: 600; min-width: 86px; flex-shrink: 0; }
  .ed-res .res-icon { font-size: 14px; }
  .ed-res .res-val { color: var(--text); }
  .ed-res.res-low .res-val { color: var(--red); }
  #ed-pop { display: flex; align-items: center; gap: 5px; font-size: 13px; white-space: nowrap; flex-shrink: 0; }
  #ed-pop.near { color: var(--gold); }
  #ed-pop.full { color: var(--red); }
  #ed-era { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--gold); font-weight: 600; letter-spacing: 0.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 320px; flex-shrink: 1; }
  #ed-era .era-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .ed-spacer { flex: 1 1 auto; min-width: 0; }
  .ed-topbtn { pointer-events: auto; background: var(--panel-2); border: 1px solid var(--line); color: var(--text); border-radius: 4px; padding: 5px 10px; font-size: 12px; cursor: pointer; font-weight: 600; }
  .ed-topbtn:hover { border-color: var(--gold); color: var(--gold); }
  .ed-topbtn.active { border-color: var(--gold); color: var(--gold); background: rgba(232,195,106,0.12); }
  #ed-speed { display: flex; align-items: center; gap: 2px; }
  .speed-btn { pointer-events: auto; width: 26px; height: 26px; border-radius: 4px; border: 1px solid var(--line); background: var(--panel-2); color: var(--text); cursor: pointer; font-size: 12px; font-weight: 700; }
  .speed-btn.active { background: var(--gold); color: #14161a; border-color: var(--gold); }

  /* Minimapa */
  #ed-minimap-wrap { position: absolute; left: var(--bar-gap); bottom: var(--bar-gap); width: var(--minimap-size); height: var(--minimap-size); border: 1px solid var(--line); border-radius: 4px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.5); }
  #ed-minimap { width: 100%; height: 100%; display: block; cursor: crosshair; pointer-events: auto; }
  #ed-compass { position: absolute; inset: 0; pointer-events: none; font-size: 10px; font-weight: 700; letter-spacing: 0.5px; color: rgba(255,255,255,0.9); text-shadow: 0 1px 2px rgba(0,0,0,0.9); }
  #ed-compass span { position: absolute; padding: 1px 3px; border-radius: 2px; background: rgba(6,8,12,0.55); }
  #ed-compass .n { top: 3px; left: 50%; transform: translateX(-50%); color: var(--gold); }
  #ed-compass .e { top: 50%; right: 3px; transform: translateY(-50%); }
  #ed-compass .s { bottom: 3px; left: 50%; transform: translateX(-50%); }
  #ed-compass .w { top: 50%; left: 3px; transform: translateY(-50%); }

  /* Command bar: one low horizontal strip right of the minimap (AoE/SC2 layout). Selection info on the
     left, actions in a row in the middle, orders on the right; it only grows when the actions wrap. */
  #ui-root { --minimap-size: 190px; --bar-gap: 18px; }
  #ed-bottom { position: absolute; left: calc(var(--minimap-size) + 2 * var(--bar-gap)); right: var(--bar-gap); bottom: var(--bar-gap); max-width: 1180px; margin: 0 auto; background: var(--panel); border: 1px solid var(--line); border-radius: 6px; pointer-events: auto; display: flex; flex-direction: column; box-shadow: 0 6px 30px rgba(0,0,0,0.55); overflow: hidden; }
  #ed-bottom-header { padding: 3px 12px; font-size: 12px; font-weight: 700; border-bottom: 1px solid var(--line); display: flex; align-items: center; gap: 8px; background: rgba(232,195,106,0.06); background-image: var(--weave); background-repeat: repeat-x; background-position: bottom; }
  #ed-bottom-header:empty { display: none; }
  #ed-bottom-body { padding: 6px 8px; display: flex; flex-direction: row; align-items: flex-start; gap: 10px; }
  #ed-desc { flex: 0 0 250px; max-height: 140px; overflow-y: auto; font-size: 12px; color: var(--text-dim); line-height: 1.35; padding-right: 10px; border-right: 1px solid var(--line); }
  #ed-desc:empty { display: none; }
  #ed-desc h3 { margin: 0; font-size: 14px; color: var(--text); font-family: Georgia, 'Times New Roman', serif; line-height: 1.15; }
  #ed-desc .ed-desc-head { display: flex; align-items: center; gap: 8px; margin: 0 0 3px; }
  #ed-desc .ed-desc-id { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  #ed-desc .ed-vitals { display: flex; align-items: center; gap: 6px; }
  #ed-desc .ed-vitals .ed-hp { flex: 1; margin: 0; }
  #ed-desc .ed-desc-portrait { flex: none; width: 35px; height: 35px; display: flex; align-items: center; justify-content: center; font-size: 24px; line-height: 1; border: 1px solid rgba(232,195,106,.55); border-radius: 2px;
    background: radial-gradient(circle at 50% 35%, rgba(232,195,106,.18), rgba(10,9,7,.9) 70%); box-shadow: inset 0 0 0 2px rgba(8,7,5,.85), 0 0 0 1px rgba(0,0,0,.6); overflow: hidden; }
  #ed-desc .ed-desc-portrait .ed-portrait, #ed-desc .ed-desc-portrait svg { width: 31px; height: 31px; }
  #ed-desc .ed-hp { position: relative; height: 14px; margin: 2px 0 5px; border-radius: 2px; background: rgba(8,7,5,.9); box-shadow: 0 0 0 1px rgba(232,195,106,.25); overflow: hidden; }
  #ed-desc .ed-hp i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(180deg, #7fd36f, #3f8f37); }
  #ed-desc .ed-hp--mid i { background: linear-gradient(180deg, #f0c85a, #b08422); }
  #ed-desc .ed-hp--low i { background: linear-gradient(180deg, #e8735a, #a3301f); }
  #ed-desc .ed-hp span { position: relative; display: block; text-align: center; font-size: 10px; font-weight: 700; line-height: 14px; color: #fff; text-shadow: 0 1px 2px #000; }
  #ed-desc .ed-stat-row { display: flex; flex-wrap: wrap; gap: 3px; margin: 4px 0 3px; }
  #ed-desc .ed-stat { display: inline-flex; align-items: center; gap: 3px; padding: 1px 5px; border: 1px solid rgba(232,195,106,.22); border-radius: 2px; background: rgba(232,195,106,.06); font-size: 11px; color: var(--text-dim); }
  #ed-desc .ed-stat b { color: var(--text); font-weight: 700; }
  #ed-desc .ed-stance { flex: none; color: var(--gold); font-size: 10px; letter-spacing: .4px; text-transform: uppercase; }
  #ed-desc .ed-counters { font-size: 11px; color: var(--text-dim); }
  #ed-desc .ed-hero-chips { display: flex; flex-wrap: wrap; gap: 3px; margin: 0 0 5px; }
  #ed-desc .ed-hero-chip { display: inline-flex; align-items: center; gap: 3px; padding: 1px 5px 1px 2px; border: 1px solid var(--line); border-left: 2px solid var(--accent, var(--gold)); border-radius: 3px; background: var(--panel-2); color: var(--text); font-size: 11px; line-height: 1.2; }
  #ed-desc .ed-hero-chip .ed-portrait { width: 18px; height: 18px; }
  .ed-grid { flex: 1 1 auto; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 5px; min-width: 0; }
  /* A monument's card is mostly reading: the text takes the width the empty card grid would leave blank. */
  #ed-bottom.is-heritage #ed-desc { flex: 1 1 auto; max-width: 760px; }
  #ed-bottom.is-heritage .ed-grid { display: none; }
  #ed-desc .ed-certainty { display: block; margin-top: 4px; padding: 2px 6px; border-left: 2px solid #5a9ad0; background: rgba(90,154,208,.08); color: var(--text-dim); font-size: 11px; line-height: 1.3; }
  #ed-desc .ed-certainty b { color: var(--text); font-weight: 600; }
  #ed-commands { flex: 0 1 260px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 4px; padding-left: 10px; border-left: 1px solid var(--line); }
  #ed-commands:empty { display: none; }
  #ed-commands .ed-command { padding: 4px 8px; }
  .ed-card { pointer-events: auto; width: 60px; height: 60px; border-radius: 4px; border: 1px solid var(--line); background: var(--panel-2); display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; font-size: 10px; text-align: center; position: relative; transition: border-color 0.12s, transform 0.06s; }
  .ed-card:hover { border-color: var(--gold); transform: translateY(-1px); }
  .ed-card .ic { font-size: 21px; line-height: 1; }
  .ed-card .nm { color: var(--text); margin-top: 3px; font-weight: 600; }
  .ed-card .cost { color: var(--text-dim); font-size: 9px; }
  .ed-card.disabled { opacity: 0.35; cursor: not-allowed; }
  .ed-card.afford { border-color: rgba(95,208,138,0.5); }
  .ed-card .cost .miss { color: #f0a070; }
  .ed-card.cat-econ { border-left: 3px solid #6aa85a; }
  .ed-card.cat-mil { border-left: 3px solid #a85a5a; }
  .ed-card.cat-avance { border-left: 3px solid var(--gold); }
  .ed-card.cat-sel { border-left: 3px solid #5a9ad0; }
  /* «22× Guerrero Inca» takes three lines: they have to fit under the icon. */
  .ed-card.cat-sel .nm { line-height: 1.05; }
  .ed-card.progress { border-color: var(--gold); }
  .ed-card .progbar { position: absolute; bottom: 0; left: 0; height: 3px; background: var(--gold); width: 0%; }
  .ed-hotkey { position: absolute; top: 2px; right: 3px; min-width: 12px; padding: 0 2px; border-radius: 2px; background: rgba(232,195,106,.18); color: var(--gold); font-size: 8px; font-weight: 800; line-height: 12px; text-align: center; pointer-events: none; }
  .ed-command .ed-hotkey { position: static; margin-left: 6px; background: rgba(0,0,0,.2); }

  .ed-group { display: flex; gap: 6px; margin-top: 6px; }
  .ed-command { pointer-events: auto; border: 1px solid var(--line); background: var(--panel-2); color: var(--text); border-radius: 4px; padding: 5px 9px; font-size: 11px; cursor: pointer; font-weight: 600; }
  .ed-command:hover { border-color: var(--gold); color: var(--gold); }
  .ed-command.disabled { opacity: 0.55; cursor: not-allowed; border-style: dashed; }
  .ed-command.disabled:hover { border-color: var(--line); color: var(--text); }

  /* Toast */
  #ed-toasts { position: absolute; top: 56px; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; gap: 6px; align-items: center; z-index: 41; transition: top .18s ease; }
  /* The objective banner owns the slot under the top bar while it shows; toasts drop below its measured
     height instead of being covered. */
  #ed-toasts.below-banner { top: var(--toasts-below-banner, 172px); }
  .ed-toast { padding: 8px 18px; border-radius: 4px; font-size: 13px; font-weight: 600; border: 1px solid; animation: toast-in 0.25s ease; box-shadow: 0 4px 18px rgba(0,0,0,0.4); }
  .ed-toast.info { background: rgba(20,30,60,0.95); border-color: var(--blue); color: var(--text); }
  .ed-toast.success { background: rgba(16,44,28,0.95); border-color: var(--green); color: var(--green); }
  .ed-toast.warning { background: rgba(60,44,10,0.95); border-color: var(--gold); color: var(--gold); }
  .ed-toast.error { background: rgba(60,16,16,0.95); border-color: var(--red); color: #ff9a9a; }
  .ed-toast.danger { background: rgba(60,10,10,0.97); border-color: var(--red); color: #ffb0b0; }
  @keyframes toast-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }

  /* Era banner */
  #ed-era-banner { position: absolute; top: 38%; left: 50%; transform: translate(-50%,-50%); text-align: center; opacity: 0; pointer-events: none; }
  #ed-era-banner.show { animation: banner 3.2s ease; }
  #ed-era-banner .years { font-size: 15px; letter-spacing: 4px; color: var(--gold-dim); text-transform: uppercase; }
  #ed-era-banner .name { font-size: 42px; font-weight: 800; color: var(--gold); text-shadow: 0 2px 20px rgba(232,195,106,0.5); letter-spacing: 2px; }
  @keyframes banner { 0% { opacity: 0; transform: translate(-50%,-50%) scale(1.08); } 12% { opacity: 1; transform: translate(-50%,-50%) scale(1); } 80% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%,-50%) scale(0.98); } }

  /* Overlays */
  /* Above every in-game HUD layer (alerts, damage numbers, tooltip and cursor): a positioned child
     with z-index used to paint over the veil despite coming earlier in the DOM (issue 415). */
  .ed-overlay { position: absolute; inset: 0; z-index: 70; display: flex; align-items: center; justify-content: center; background: rgba(6,8,12,0.82); backdrop-filter: blur(3px); pointer-events: auto; }
  .ed-overlay.hidden { display: none; }
  /* The main menu's bronze plaque: inset gilt rule, corner studs (::after keeps the weave band). */
  .ed-panel { width: min(520px, 92vw); box-sizing: border-box; border: 1px solid rgba(232,195,106,.6); border-radius: 3px; padding: 26px; text-align: center;
    background: radial-gradient(ellipse at 50% 0%, rgba(232,195,106,.12), transparent 60%), repeating-linear-gradient(135deg, rgba(255,255,255,.012) 0 2px, transparent 2px 5px), linear-gradient(180deg, rgba(33,26,16,.97) 0%, rgba(17,14,10,.97) 55%, rgba(10,9,7,.98) 100%);
    box-shadow: inset 0 0 0 4px rgba(8,7,5,.92), inset 0 0 0 5px rgba(232,195,106,.3), 0 0 0 1px rgba(0,0,0,.7), 0 30px 80px rgba(0,0,0,.7); }
  .ed-panel h2 { color: var(--gold); font-family: Georgia, 'Times New Roman', serif; font-size: 26px; margin: 0 0 6px; letter-spacing: 3px; text-transform: uppercase; text-shadow: 0 2px 12px rgba(0,0,0,.8); }
  .ed-panel .sub { color: #cdbf9c; font-family: Georgia, 'Times New Roman', serif; font-style: italic; font-size: 13px; margin-bottom: 18px; }
  .ed-panel .row { display: flex; gap: 10px; justify-content: center; margin: 8px 0; flex-wrap: wrap; }
  /* Andean identity: chakana divider and stepped-fret edge (inline SVG, no assets) */
  .ed-panel { position: relative; }
  .ed-options-panel { max-height: calc(100vh - 32px); overflow-y: auto; }
  .ed-panel::before { content: ''; display: block; width: 46px; height: 20px; margin: -6px auto 10px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 1h4v5h5v4h4v4h-4v4h-5v5h-4v-5H5v-4H1v-4h4V6h5z' fill='%23e8c36a' fill-opacity='0.55'/%3E%3C/svg%3E") center/contain no-repeat; }
  .ed-panel::after { content: ''; display: block; height: 6px; margin-top: 14px; background: var(--weave) repeat-x center; opacity: 0.8; }
  .ed-topbar::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 5px; pointer-events: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='6' viewBox='0 0 24 6'%3E%3Cpath d='M0 5h4V3h4v2h4V1h4v4h4V3h4' fill='none' stroke='%23e8c36a' stroke-opacity='0.28'/%3E%3C/svg%3E"); background-repeat: repeat-x; }
  .ed-commanders { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin: 4px 0 12px; }
  .ed-cmd-card { display: flex; align-items: center; gap: 8px; text-align: left; background: rgba(232,195,106,0.06); border: 1px solid var(--line); border-radius: 6px; padding: 7px 10px; min-width: 190px; max-width: 240px; }
  .ed-cmd-card .ed-portrait { flex: none; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.5)); }
  .ed-cmd-info b { display: block; color: var(--gold); font-size: 13px; }
  .ed-cmd-info span { display: block; color: var(--text-dim); font-size: 11px; }
  .ed-cmd-info em { display: block; color: var(--gold-dim); font-size: 9px; font-style: normal; letter-spacing: .4px; margin-top: 2px; }
  .ed-field { display: flex; flex-direction: column; align-items: flex-start; font-size: 12px; color: var(--text-dim); gap: 3px; }
  .ed-field select, .ed-field input { pointer-events: auto; background: #0a0c10; border: 1px solid var(--line); color: var(--text); padding: 6px 8px; border-radius: 4px; font-size: 13px; min-width: 150px; }
  .ed-field select { appearance: none; -webkit-appearance: none; cursor: pointer; padding: 7px 30px 7px 10px; border-radius: 2px; border-color: rgba(232,195,106,.34); color: #e9dcb8; font-family: Georgia, 'Times New Roman', serif;
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23e8c36a' stroke-width='1.5'/%3E%3C/svg%3E") right 10px center / 10px 6px no-repeat, linear-gradient(180deg, rgba(44,34,20,.95), rgba(20,16,10,.97));
    box-shadow: inset 0 1px 0 rgba(255,232,170,.12), 0 0 0 1px rgba(0,0,0,.6); }
  .ed-field select:hover, .ed-field select:focus-visible { border-color: rgba(243,216,143,.85); outline: none; }
  .ed-field select option { background: #15110b; color: #e9dcb8; }
  .ed-volume { display: flex; align-items: center; gap: 8px; }
  .ed-volume input[type='range'] { -webkit-appearance: none; appearance: none; background: transparent; border: 0; padding: 0; min-width: 0; width: 150px; height: 18px; cursor: pointer; }
  .ed-volume input[type='range']::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, #a9782f, #ebc66c) 0 0 / var(--fill, 50%) 100% no-repeat, rgba(8,7,5,.9); box-shadow: 0 0 0 1px rgba(232,195,106,.3); }
  .ed-volume input[type='range']::-moz-range-track { height: 4px; border-radius: 2px; background: rgba(8,7,5,.9); box-shadow: 0 0 0 1px rgba(232,195,106,.3); }
  .ed-volume input[type='range']::-moz-range-progress { height: 4px; border-radius: 2px; background: linear-gradient(90deg, #a9782f, #ebc66c); }
  .ed-volume input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; margin-top: -4px; transform: rotate(45deg); border: 1px solid #2a1d0b; background: linear-gradient(135deg, #fff0bf, #e8c36a 50%, #9c6f2a); box-shadow: 0 0 6px rgba(232,195,106,.5); }
  .ed-volume input[type='range']::-moz-range-thumb { width: 11px; height: 11px; border-radius: 0; transform: rotate(45deg); border: 1px solid #2a1d0b; background: linear-gradient(135deg, #fff0bf, #e8c36a 50%, #9c6f2a); }
  .ed-volume-value { min-width: 34px; text-align: right; font-size: 12px; color: var(--text-dim); }
  /* Gilt primary and engraved bronze slabs, as on the main menu. */
  .ed-primary { pointer-events: auto; cursor: pointer; padding: 10px 28px; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; font-weight: 700; letter-spacing: 2px; color: #1c1408; text-shadow: 0 1px 0 rgba(255,244,210,.55);
    border: 1px solid #fff0bf; border-radius: 3px; background: linear-gradient(180deg, #fbe5a3 0%, #ebc66c 42%, #cf9f48 78%, #a9782f 100%);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.65), inset 0 -3px 0 rgba(96,64,16,.45), 0 0 0 1px rgba(0,0,0,.7), 0 0 0 4px rgba(232,195,106,.14); }
  .ed-primary:hover, .ed-primary:focus-visible { filter: brightness(1.08); outline: none; }
  .ed-ghostbtn { pointer-events: auto; cursor: pointer; margin: 4px; padding: 8px 18px; font-family: Georgia, 'Times New Roman', serif; font-size: 13px; letter-spacing: .6px; color: #e9dcb8; text-shadow: 0 1px 0 rgba(0,0,0,.9);
    border: 1px solid rgba(232,195,106,.34); border-radius: 2px; background: linear-gradient(180deg, rgba(74,58,34,.92) 0%, rgba(44,34,20,.95) 48%, rgba(26,20,12,.97) 100%);
    box-shadow: inset 0 1px 0 rgba(255,232,170,.16), inset 0 -2px 0 rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.65); transition: color .15s, border-color .15s, box-shadow .15s; }
  .ed-ghostbtn:hover, .ed-ghostbtn:focus-visible { color: #fff3cf; border-color: rgba(243,216,143,.85); outline: none; box-shadow: inset 0 1px 0 rgba(255,232,170,.25), inset 0 -2px 0 rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.65), 0 0 14px rgba(232,195,106,.22); }
  .ed-ghostbtn[disabled] { opacity: .42; cursor: default; box-shadow: none; }
  /* Pause: a column of slabs; options: titled sections of label-left, control-right rows. */
  .ed-pause-panel { width: min(360px, 92vw); }
  .ed-pause-actions { display: flex; flex-direction: column; align-items: stretch; gap: 7px; }
  .ed-pause-actions button { margin: 0; padding: 11px 18px; font-size: 14px; letter-spacing: 2px; text-transform: uppercase; }
  .ed-pause-actions .ed-primary { padding: 13px 18px; font-size: 16px; margin-bottom: 6px; }
  .ed-pause-actions .ed-pause-quit { margin-top: 6px; color: #e3b0a0; border-color: rgba(200,90,70,.45); }
  .ed-pause-actions .ed-pause-quit:hover, .ed-pause-actions .ed-pause-quit:focus-visible { color: #ffd6c8; border-color: rgba(230,120,95,.9); }
  .ed-options-panel { width: min(760px, 94vw); }
  .ed-opt-section { margin: 4px 0 12px; text-align: left; }
  .ed-opt-section .sub { margin: 4px 0 6px; font-size: 12px; text-align: left; }
  .ed-options-panel > .ed-primary { margin-top: 6px; }
  .ed-opt-section h3 { margin: 0 0 6px; padding-bottom: 4px; border-bottom: 1px solid rgba(232,195,106,.22); color: var(--gold); font-family: Georgia, 'Times New Roman', serif; font-size: 12px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; }
  .ed-opt-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 22px; }
  .ed-opt-grid .ed-field { flex-direction: row; align-items: center; justify-content: space-between; gap: 10px; min-height: 36px; font-size: 13px; color: #d8cdb0; }
  .ed-opt-grid .ed-field .ed-ghostbtn { margin: 0; min-width: 150px; }
  .ed-opt-grid .ed-volume { width: 150px; }
  .ed-opt-grid .ed-volume input[type='range'] { flex: 1; width: auto; }
  @media (max-width: 640px) { .ed-opt-grid { grid-template-columns: 1fr; } }

  /* Onboarding: title, main menu, campaign hub and cinematics */
  .ed-title-card { position: relative; z-index: 1; text-align: center; padding: 32px; max-width: 720px; }
  .ed-title-ornament { width: 78px; height: 34px; margin: 0 auto 18px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 1h4v5h5v4h4v4h-4v4h-5v5h-4v-5H5v-4H1v-4h4V6h5z' fill='%23e8c36a' fill-opacity='0.82'/%3E%3C/svg%3E") center/contain no-repeat; filter: drop-shadow(0 0 14px rgba(232,195,106,.35)); }
  .ed-title-card .kicker { font-size: 11px; letter-spacing: 5px; color: var(--gold-dim); text-transform: uppercase; }
  .ed-title-card h1 { margin: 12px 0 8px; font-size: clamp(42px, 8vw, 92px); line-height: .96; color: #f3e5bb; text-shadow: 0 4px 30px rgba(0,0,0,.8); letter-spacing: 3px; }
  .ed-title-card .sub { color: var(--text-dim); font-size: 14px; line-height: 1.6; max-width: 460px; margin: 0 auto 26px; }
  .ed-title-card .ed-primary { padding: 12px 42px; font-size: 15px; letter-spacing: 2px; box-shadow: 0 8px 30px rgba(232,195,106,.18); }
  .ed-title-card .hint { margin-top: 14px; color: var(--text-dim); font-size: 10px; letter-spacing: 2px; text-transform: uppercase; }

  .ed-menu-shell { position: relative; z-index: 1; display: flex; flex-direction: column; justify-content: space-between; width: min(620px, 54vw); min-height: 100%; padding: clamp(28px, 5vw, 70px) clamp(24px, 4vw, 68px) 28px; }
  .ed-menu-kicker { color: var(--gold-dim); font-size: 11px; letter-spacing: 4px; text-transform: uppercase; margin-bottom: 12px; }
  .ed-menu-title { margin: 0; font-size: clamp(40px, 5.2vw, 74px); line-height: .92; color: #f3e5bb; letter-spacing: 2px; text-shadow: 0 4px 28px rgba(0,0,0,.72); }
  .ed-menu-sub { margin: 14px 0 26px; max-width: 430px; color: var(--text-dim); font-size: 13px; line-height: 1.6; }
  .ed-menu-actions { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; max-width: 390px; }
  .ed-menu-btn { pointer-events: auto; width: 100%; display: flex; align-items: center; gap: 14px; text-align: left; background: linear-gradient(90deg, rgba(16,20,25,.84), rgba(16,20,25,.22)); border: 0; border-left: 3px solid rgba(232,195,106,.28); color: var(--text); padding: 12px 16px; border-radius: 3px; cursor: pointer; font-size: 16px; font-weight: 700; letter-spacing: .4px; transition: border-color .18s, background .18s, transform .18s; }
  .ed-menu-btn .ic { width: 22px; text-align: center; color: var(--gold); font-size: 16px; }
  .ed-menu-btn small { display: block; color: var(--text-dim); font-size: 10px; font-weight: 500; letter-spacing: .3px; margin-top: 2px; }
  .ed-menu-btn:hover { border-left-color: var(--gold); background: linear-gradient(90deg, rgba(232,195,106,.15), rgba(16,20,25,.28)); transform: translateX(3px); }
  .ed-menu-btn.primary { border-left-color: var(--gold); background: linear-gradient(90deg, rgba(232,195,106,.22), rgba(16,20,25,.3)); }
  .ed-menu-btn[disabled] { opacity: .42; cursor: default; transform: none; }
  .ed-menu-footer { position: relative; z-index: 1; margin-top: 22px; display: flex; gap: 14px; align-items: center; flex-wrap: wrap; color: var(--text-dim); font-size: 10px; letter-spacing: .6px; }
  .ed-menu-footer button { background: none; border: 0; color: var(--gold-dim); font: inherit; cursor: pointer; padding: 0; text-decoration: underline; text-underline-offset: 3px; }
  .ed-menu-footer button:hover { color: var(--gold); }

  .ed-cinematic { align-items: flex-end; justify-content: flex-start; background-size: 108%; background-position: 56% 50%; background-repeat: no-repeat; padding: clamp(26px, 6vw, 72px); animation: menu-drift 30s ease-in-out infinite alternate; }
  .ed-cinematic::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 70% 35%, transparent 0%, rgba(3,5,8,.18) 48%, rgba(3,5,8,.82) 100%); pointer-events: none; }
  .ed-cinematic-copy { position: relative; z-index: 1; max-width: 680px; margin-bottom: clamp(84px, 12vh, 130px); }
  .ed-cinematic.is-active .ed-cinematic-copy { animation: cinematic-in .8s ease; }
  .ed-cinematic-series { color: var(--gold-dim); font-size: 10px; letter-spacing: 4px; text-transform: uppercase; margin-bottom: 16px; }
  .ed-cinematic-kicker { color: var(--gold); font-size: 11px; letter-spacing: 3px; text-transform: uppercase; margin-bottom: 8px; }
  .ed-cinematic-title { margin: 0 0 12px; color: #f4e7c2; font-size: clamp(34px, 5vw, 58px); line-height: 1.02; text-shadow: 0 4px 22px rgba(0,0,0,.72); }
  .ed-cinematic-text { margin: 0; color: #d9d4c8; font-size: clamp(14px, 1.35vw, 18px); line-height: 1.65; max-width: 640px; text-shadow: 0 2px 12px rgba(0,0,0,.72); }
  .ed-cinematic-footer { position: absolute; z-index: 2; left: clamp(26px, 6vw, 72px); right: clamp(26px, 6vw, 72px); bottom: clamp(22px, 4vw, 46px); display: flex; align-items: center; justify-content: space-between; gap: 18px; }
  .ed-cinematic-progress { display: flex; gap: 6px; align-items: center; }
  .ed-cinematic-progress span { width: 26px; height: 2px; background: rgba(232,195,106,.25); transition: background .2s, width .2s; }
  .ed-cinematic-progress span.active { width: 44px; background: var(--gold); }
  .ed-cinematic-actions { display: flex; align-items: center; gap: 4px; }
  .ed-cinematic-skip { opacity: .7; }
  .ed-cinematic-skip:hover { opacity: 1; }
  @keyframes cinematic-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

  .ed-campaign-panel { width: min(1020px, 94vw); max-height: 90vh; overflow: auto; text-align: left; background: linear-gradient(180deg, rgba(12,16,21,.96), rgba(8,11,15,.94)); border: 1px solid var(--line); border-radius: 8px; padding: clamp(22px, 3vw, 38px); box-shadow: 0 24px 70px rgba(0,0,0,.72); }
  .ed-campaign-head { display: flex; justify-content: space-between; gap: 20px; align-items: flex-end; margin-bottom: 20px; }
  .ed-campaign-head h2 { margin: 4px 0 4px; font-size: clamp(28px, 4vw, 44px); }
  .ed-campaign-head .sub { margin: 0; }
  .ed-skirmish-info { text-align: left; font-size: 12px; line-height: 1.55; color: var(--text-dim); background: rgba(232,195,106,0.06); border-left: 3px solid var(--gold-dim); border-radius: 4px; padding: 8px 12px; margin: 8px 0; }
  .ed-skirmish-info b { color: var(--gold); }
  .ed-map-preview { display: block; width: 100%; max-width: 640px; height: auto; margin: 0 auto 8px; border: 1px solid var(--line); border-radius: 4px; image-rendering: auto; }


  .ed-epilogue { width: min(780px, 94vw); max-height: 90vh; overflow: auto; background: linear-gradient(180deg, rgba(15,18,22,.97), rgba(7,10,14,.97)); border-color: rgba(232,195,106,.34); }
  .epilogue-title { font-size: clamp(36px, 6vw, 62px); letter-spacing: 3px; }
  .epilogue-title.win { color: var(--gold); }
  .epilogue-title.lose { color: var(--red); }


  .ed-hotkey-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; margin: 8px 0; text-align: left; max-height: 180px; overflow: auto; }
  .ed-hotkey-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--text-dim); }
  .ed-hotkey-row button { margin: 0; padding: 3px 8px; min-width: 70px; font-size: 11px; }
  .ed-stats { text-align: left; margin: 10px 0 14px; border-top: 1px solid var(--line); padding-top: 10px; }
  .ed-stats-tabs { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 10px; }
  .ed-stats-tabs button { pointer-events: auto; background: transparent; border: 1px solid var(--line); color: var(--text-dim); border-radius: 4px; padding: 5px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
  .ed-stats-tabs button.active { background: rgba(232,195,106,.16); border-color: var(--gold); color: var(--gold); }
  .ed-stats-body { background: rgba(10,12,16,.55); border: 1px solid var(--line); border-radius: 6px; padding: 10px; }
  .ed-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 7px; margin-bottom: 10px; }
  .ed-stats-card { background: var(--panel-2); border: 1px solid var(--line); border-left: 3px solid var(--player-color, var(--line)); border-radius: 5px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: var(--text-dim); }
  .ed-stats-card b { font-size: 12px; color: var(--text); }
  .ed-stats-card strong { color: var(--text); font-size: 21px; line-height: 1.1; }
  .ed-stats-card span { font-size: 10px; }
  .ed-stats-table { width: 100%; border-collapse: collapse; font-size: 11px; margin: 4px 0 10px; }
  .ed-stats-table th, .ed-stats-table td { border-bottom: 1px solid rgba(232,195,106,.12); padding: 4px 6px; text-align: right; }
  .ed-stats-table th:first-child { text-align: left; color: var(--text-dim); font-weight: 600; }
  .ed-stats-table thead th { color: var(--gold); font-size: 11px; border-bottom: 2px solid var(--player-color, transparent); }
  .ed-stats-table thead small { display: block; color: var(--text-dim); font-size: 9px; font-weight: 400; }
  .ed-stats-chart { color: var(--text); }
  .ed-stats-chart svg { width: 100%; height: auto; display: block; overflow: visible; }
  .ed-stats-chart .grid { stroke: rgba(232,195,106,.14); stroke-width: 1; }
  .ed-stats-chart .axis-line { stroke: rgba(232,195,106,.3); stroke-width: 1; }
  .ed-stats-chart .axis { fill: currentColor; opacity: .62; font-size: 9px; }
  .ed-stats-legends { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 10px; color: var(--text-dim); margin-top: 2px; }
  .ed-stats-legend { display: inline-flex; align-items: center; gap: 4px; }
  .ed-stats-legend i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
  .ed-stats-empty { color: var(--text-dim); font-size: 11px; padding: 6px 0; }
  .ed-stats-tech ul { margin: 4px 0 0; padding-left: 16px; color: var(--text); font-size: 10px; }
  @media (prefers-color-scheme: light) {
    .ed-stats-body { background: #f7f2e5; border-color: #c9b98f; color: #1d1a14; }
    .ed-stats-card { background: #fffaf0; border-color: #d8c9a6; color: #5c513b; }
    .ed-stats-card b, .ed-stats-card strong, .ed-stats-tech ul { color: #1d1a14; }
    .ed-stats-chart { color: #1d1a14; }
    .ed-stats-chart .grid { stroke: rgba(90,70,30,.2); }
    .ed-stats-table thead th { color: #6b4f13; }
    .ed-stats-tabs button.active { background: rgba(120,90,20,.15); border-color: #8a6a1f; color: #6b4f13; }
    :root {
      --stats-food: #9a6b0f;
      --stats-wood: #2f7a4a;
      --stats-silver: #4a6485;
      --stats-stone: #7a5530;
    }
    .ed-stats-table th, .ed-stats-table td { border-bottom-color: rgba(90,70,30,.2); }
    .ed-stats-table th:first-child, .ed-stats-legends { color: #5c513b; }
  }

  .ed-tree-panel { width: min(1080px, 96vw); max-height: 90vh; overflow: auto; text-align: left; }
  .ed-tree { display: flex; flex-direction: column; gap: 14px; margin: 10px 0; }
  .ed-tree-era { border-top: 1px solid var(--line); padding-top: 8px; }
  .ed-tree-era h3 { margin: 0 0 6px; color: var(--gold); font-size: 15px; }
  .ed-tree-cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .ed-tree-col h4 { margin: 0 0 4px; color: var(--text-dim); font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
  .ed-tree-item { display: flex; align-items: center; gap: 6px; font-size: 11px; padding: 2px 0; }
  .ed-tree-unique { color: var(--gold); font-size: 10px; margin-left: 4px; }
  .ed-tree-empty { color: var(--text-dim); font-size: 11px; }
  @media (max-width: 700px) { .ed-tree-cols { grid-template-columns: 1fr; } }
  .ed-mission-card { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(3,6,9,.56); pointer-events: auto; animation: mission-card-in .7s ease; }
  .ed-mission-card.with-art { align-items: flex-end; background-size: cover; background-position: center; }
  .ed-mission-card .inner { text-align: center; padding: 30px; max-width: 820px; }
  .ed-mission-card.with-art .inner { width: 100%; max-width: none; padding: 36px max(40px, 12vw) 44px; background: linear-gradient(180deg, rgba(3,6,9,0), rgba(3,6,9,.78) 28%, rgba(3,6,9,.92)); }
  .ed-mission-card.with-art h2 { font-size: clamp(34px, 5vw, 60px); }
  .ed-mission-card .year { color: var(--gold); font-size: 14px; letter-spacing: 4px; text-transform: uppercase; text-shadow: 0 2px 10px rgba(0,0,0,.8); }
  .ed-mission-card h2 { margin: 10px 0 10px; color: #f4e7c2; font-size: clamp(38px, 7vw, 76px); line-height: .98; text-shadow: 0 4px 30px rgba(0,0,0,.7); }
  .ed-mission-card .place { color: #e6dcc0; font-family: Georgia, 'Times New Roman', serif; font-size: clamp(16px, 1.5vw, 20px); line-height: 1.55; max-width: 720px; margin: 0 auto; text-shadow: 0 2px 12px rgba(0,0,0,.85); }
  .ed-mission-card .closing { max-width: 640px; margin: 0 auto 20px; padding-bottom: 18px; border-bottom: 1px solid rgba(232,195,106,.35); text-shadow: 0 2px 12px rgba(0,0,0,.85); }
  .ed-mission-card .closing b { color: var(--gold); font: 700 11px Georgia, serif; letter-spacing: 3px; text-transform: uppercase; }
  .ed-mission-card .closing p { margin: 6px 0; color: #f4e7c2; font: italic 19px/1.45 Georgia, serif; }
  .ed-mission-card .closing i { color: #cdbf9c; font: 12px Georgia, serif; }
  .ed-mission-card .hint { margin-top: 22px; color: var(--gold-dim); font-size: 12px; letter-spacing: 2px; text-transform: uppercase; }
  @keyframes mission-card-in { from { opacity: 0; } to { opacity: 1; } }

  @keyframes menu-drift { from { background-position: 54% 48%; background-size: 106%; } to { background-position: 60% 54%; background-size: 110%; } }

  @media (max-width: 1100px) {
    #ui-root { --minimap-size: 160px; }
    #ed-desc { flex-basis: 190px; }
    #ed-commands { flex-basis: 190px; }
    /* 1024 px: the top bar used to clip the era to «Intermedi» and wrap «☰ Menú» onto two lines. */
    .ed-topbar { gap: 5px; padding: 6px 8px; }
    .ed-logo { font-size: 0; gap: 0; }
    .ed-logo svg { width: 20px; height: 20px; }
    .ed-res { min-width: 62px; padding: 3px 6px; font-size: 12px; }
    .ed-res .res-icon { font-size: 12px; }
    #ed-pop, .ed-idle, #ed-era { font-size: 11px; }
    #ed-era { max-width: 160px; }
    #ed-era .era-dates { display: none; }
    .ed-topbtn { padding: 5px 7px; white-space: nowrap; flex-shrink: 0; }
    .speed-btn { width: 22px; height: 24px; }
  }
  @media (max-width: 820px) {
    .ed-menu-shell { width: 100%; padding: 30px 22px 24px; }
    .ed-menu-title { font-size: clamp(38px, 11vw, 62px); }
    .ed-menu-actions { max-width: none; }
    .ed-campaign-head { display: block; }
    .ed-cinematic { padding: 24px; }
    .ed-cinematic-footer { left: 24px; right: 24px; bottom: 20px; }
    .ed-cinematic-progress { display: none; }
    .ed-title-card h1 { letter-spacing: 1px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ed-cinematic { background-position: center; }
    .ed-cinematic { animation: none !important; background-size: cover; }
    .ed-cinematic-copy, .ed-menu-btn, .ed-mission-card { animation: none !important; transition: none !important; opacity: 1; transform: none; }
  }

  /* Briefing / historical content */
  .ed-panel .ed-hist { text-align: left; font-size: 13px; line-height: 1.55; color: var(--text); white-space: pre-line; margin: 8px 0 10px; }
  .ed-meta { display: flex; flex-wrap: wrap; gap: 4px 16px; justify-content: center; margin: 6px 0 10px; font-size: 11px; color: var(--text-dim); }
  .ed-meta b { color: var(--gold); }
  .ed-sabias { text-align: left; font-size: 12px; line-height: 1.5; background: rgba(232,195,106,0.08); border-left: 3px solid var(--gold); padding: 8px 12px; border-radius: 4px; margin: 10px 0; }
  .ed-fuentes { text-align: left; margin: 10px 0 4px; }
  .ed-fuentes summary { cursor: pointer; color: var(--gold-dim); font-size: 12px; letter-spacing: 1px; text-transform: uppercase; }
  .ed-fuentes ul { margin: 8px 0 0; padding-left: 18px; }
  .ed-fuentes li { font-size: 12px; color: var(--text-dim); line-height: 1.5; margin: 3px 0; }
  .ed-fuentes a { color: var(--blue); }
  .ed-art { margin: 10px 0 12px; }
  .ed-art img { width: 100%; max-height: min(300px, 30vh); object-fit: cover; display: block; border: 1px solid var(--line); border-radius: 6px; background: #0b0d11; }
  .ed-art figcaption { text-align: left; font-size: 11px; line-height: 1.45; color: var(--text-dim); margin-top: 5px; }
  .ed-art-draft { color: var(--gold); }

  /* Codex */
  #ed-codex .ed-panel { width: min(780px, 94vw); max-height: 88vh; display: flex; flex-direction: column; }
  .ed-codex-tabs { display: flex; gap: 6px; justify-content: center; margin: 2px 0 12px; flex-wrap: wrap; }
  .ed-codex-tabs button { background: transparent; border: 1px solid var(--line); color: var(--text-dim); padding: 5px 12px; border-radius: 4px; cursor: pointer; font-size: 12px; }
  .ed-codex-tabs button.active { color: #14161a; background: var(--gold); border-color: var(--gold); font-weight: 700; }
  .ed-codex-body { display: flex; gap: 14px; text-align: left; min-height: 300px; flex: 1; overflow: hidden; }
  .ed-codex-nav { width: 190px; flex-shrink: 0; overflow-y: auto; border-right: 1px solid var(--line); padding-right: 10px; }
  .ed-codex-nav button { display: block; width: 100%; text-align: left; background: transparent; border: none; color: var(--text-dim); padding: 6px 8px; border-radius: 4px; cursor: pointer; font-size: 12px; }
  .ed-codex-nav button:hover { color: var(--gold); background: rgba(232,195,106,0.07); }
  .ed-codex-nav button.active { color: var(--gold); background: rgba(232,195,106,0.12); }
  .ed-codex-content { flex: 1; overflow-y: auto; padding-right: 4px; font-size: 13px; line-height: 1.6; color: var(--text); }
  .ed-codex-content h3 { color: var(--gold); font-size: 17px; margin: 0 0 4px; }
  .ed-codex-content h4 { color: var(--gold-dim); font-size: 13px; margin: 14px 0 4px; }
  .ed-codex-content p { margin: 6px 0; }
  .ed-codex-content ul { margin: 6px 0; padding-left: 18px; }
  .ed-codex-content a { color: var(--blue); }
  .ed-codex-content .md-h1 { font-size: 16px; color: var(--gold); margin: 10px 0 6px; }
  .ed-codex-content .md-h2 { font-size: 14px; color: var(--gold-dim); margin: 12px 0 4px; }
  .ed-codex-content .md-h3 { font-size: 13px; color: var(--text); margin: 10px 0 3px; }

  /* Tutorial */
  /* The tip is read in one glance: it takes the height its text needs (the objectives panel above shrinks and
     scrolls instead) and the column widens while it shows, so a long step stays a few short lines. Scrolling
     is only the fallback for a very short window. */
  #ed-right-column:has(#ed-tutorial.show) { width: 290px; }
  #ed-tutorial { position: static; order: 1; flex: 0 0 auto; max-height: calc(100% - 112px); overflow-y: auto; width: 100%; background: rgba(12,16,24,0.95); border: 1px solid var(--gold); border-radius: 6px; padding: 12px 16px; box-shadow: 0 8px 30px rgba(0,0,0,0.6); display: none; pointer-events: auto; }
  #ed-tutorial.show { display: block; animation: tutorial-in 0.3s ease; }
  @keyframes tutorial-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
  #ed-tutorial .tut-head { display: flex; justify-content: space-between; align-items: center; font-size: 11px; letter-spacing: 2px; color: var(--gold-dim); text-transform: uppercase; }
  #ed-tutorial .tut-step { font-size: 14px; color: var(--text); line-height: 1.5; margin: 8px 0 6px; }
  #ed-tutorial .tut-actions { text-align: right; }
  .ed-hint-pulse { animation: hint-pulse 1.1s ease-in-out infinite; outline: 2px solid var(--gold) !important; outline-offset: 2px; border-radius: 4px; }
  @keyframes hint-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(232,195,106,0.55); } 50% { box-shadow: 0 0 0 9px rgba(232,195,106,0); } }

  #ed-help { position: relative; order: 2; flex: 0 1 auto; min-height: 0; margin-top: auto; width: 100%; max-height: 35%; overflow-y: auto; font-size: 11px; color: var(--text-dim); background: rgba(10,12,16,0.7); padding: 8px 12px; border-radius: 4px; border: 1px solid rgba(232,195,106,0.15); line-height: 1.5; }
  #ui-root.help-collapsed #ed-help { display: none; }
  .ed-help-close { position: absolute; top: 2px; right: 4px; background: none; border: 0; color: var(--text-dim); font-size: 14px; cursor: pointer; padding: 0 3px; }
  #ed-help-open { position: static; order: 3; align-self: flex-end; margin-top: auto; width: 28px; height: 28px; border-radius: 50%; border: 1px solid rgba(232,195,106,0.35); background: rgba(10,12,16,0.8); color: var(--gold); font-weight: 700; cursor: pointer; display: none; }
  #ui-root.help-collapsed #ed-help-open { display: block; }
  #ed-cursor { position: absolute; width: 20px; height: 20px; pointer-events: none; }
  .ed-error { color: var(--red); font-size: 12px; margin-top: 8px; min-height: 16px; }
  #ed-fps { position: absolute; top: 52px; right: var(--bar-gap); font-size: 11px; color: var(--text-dim); background: rgba(0,0,0,0.4); padding: 2px 8px; border-radius: 3px; }
  /* Hide the in-game HUD while a modal menu is open */
  #ui-root.menu-open .ed-topbar,
  #ui-root.menu-open #ed-bottom,
  #ui-root.menu-open #ed-minimap-wrap,
  #ui-root.menu-open #ed-right-column,
  #ui-root.menu-open #ed-fps { display: none; }
  #ui-root.farewell > :not(.ed-farewell) { visibility: hidden !important; }
  .ed-keys { display: grid; grid-template-columns: auto 1fr; gap: 4px 16px; font-size: 13px; color: var(--text-dim); text-align: left; }
  .ed-keys b { color: var(--gold); font-weight: 700; }

  /* Objectives panel (campaign) */
  /* Right-hand column: objectives, tutorial and shortcuts share one stack, so they never cover each
     other nor reach the command bar (issues 401 and 402). */
  #ed-right-column { position: absolute; top: 56px; right: var(--bar-gap); width: 240px; bottom: calc(var(--ed-command-bar-h, 0px) + 2 * var(--bar-gap)); display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
  #ed-right-column > * { pointer-events: auto; }
  /* Final screens, the pause menu and every other modal own the screen: the objectives column
     must not show through the veil, not even its sticky archive summary (issue 415). */
  #ui-root:has(> .ed-overlay:not(.hidden)) #ed-right-column { display: none; }
  /* The mission's goals: a modal at the start and on demand; the column only keeps the tracker. */
  #ed-objectives-modal { position: absolute; inset: 0; z-index: 70; display: none; align-items: center; justify-content: center; padding: 16px; background: rgba(6,8,12,.6); pointer-events: auto; }
  #ed-objectives-modal.open { display: flex; }
  #ed-obj-tracker { order: 0; flex: 0 0 auto; display: block; width: 100%; padding: 8px 11px 9px; text-align: left; font: inherit; color: #eae2cc; cursor: pointer; border: 1px solid rgba(232,195,106,.45); border-radius: 3px; background: linear-gradient(180deg, rgba(33,26,16,.92), rgba(12,10,7,.92)); box-shadow: 0 4px 16px rgba(0,0,0,.45); }
  #ed-obj-tracker:hover, #ed-obj-tracker:focus-visible { border-color: var(--gold); outline: none; }
  #ed-obj-tracker.fresh { box-shadow: 0 0 0 1px var(--gold), 0 0 14px rgba(232,195,106,.45); }
  #ed-obj-tracker .head { display: flex; align-items: center; gap: 8px; font: 700 11px Georgia, serif; letter-spacing: 2px; text-transform: uppercase; color: var(--gold); }
  #ed-obj-tracker .head .act { font-size: 10px; letter-spacing: 1px; color: #cdbf9c; }
  #ed-obj-tracker kbd { margin-left: auto; padding: 0 5px; border: 1px solid rgba(232,195,106,.4); border-radius: 3px; font: 600 10px system-ui, sans-serif; letter-spacing: 0; color: #cdbf9c; }
  #ed-obj-tracker .line { display: flex; gap: 8px; margin-top: 5px; font-size: 12px; line-height: 1.35; }
  #ed-obj-tracker .line .ttl { flex: 1; min-width: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
  #ed-obj-tracker .line em { flex: 0 0 auto; font-style: normal; color: var(--gold); font-variant-numeric: tabular-nums; }
  #ed-obj-tracker .needs { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 10.5px; color: #f0a070; }
  #ed-obj-tracker .others { margin-top: 3px; font-size: 10.5px; color: #a89c80; }
  #ed-signals { order: 0; flex: 0 0 auto; display: flex; flex-direction: column; gap: 6px; width: 100%; }
  #ed-signals:empty { display: none; }
  #ed-signals button { width: 100%; padding: 9px 12px; text-align: left; cursor: pointer; pointer-events: auto; border: 1px solid var(--gold); border-radius: 3px; color: #2a1d0b; background: linear-gradient(180deg, #f6dc96, #c9983f); box-shadow: 0 0 14px rgba(232,195,106,.45), 0 4px 14px rgba(0,0,0,.5); }
  #ed-signals button:hover, #ed-signals button:focus-visible { background: linear-gradient(180deg, #fff0bf, #dcaa4c); outline: none; }
  #ed-signals b { display: block; font: 700 14px Georgia, serif; }
  #ed-signals span { display: block; margin-top: 2px; font-size: 11.5px; line-height: 1.3; }
  #ed-objectives { flex: 0 1 auto; max-height: min(100%, 640px); min-height: 104px; box-sizing: border-box; display: flex; flex-direction: column; width: min(560px, 100%); overflow: hidden; background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 10px 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
  #ed-objectives .obj-list { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow: hidden; padding-right: 2px; }
  /* Active goals size to their content: the panel grows into the column's free space and the archive
     yields first. A percentage cap here cut the list through a line (issue 421). */
  #ed-objectives .obj-current { flex: 1 1 auto; max-height: none; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--gold-dim) rgba(0,0,0,0.25); }
  #ed-objectives .obj-current::-webkit-scrollbar { width: 6px; }
  #ed-objectives .obj-current::-webkit-scrollbar-track { background: rgba(0,0,0,0.25); border-radius: 3px; }
  #ed-objectives .obj-current::-webkit-scrollbar-thumb { background: var(--gold-dim); border-radius: 3px; }
  /* When the column is too short even for the active goals, fade the cut edge so the player sees the
     list continues; the thumb above stays visible. */
  #ed-objectives .obj-current.is-scrollable:not(.is-at-end) { -webkit-mask-image: linear-gradient(180deg, #000 calc(100% - 14px), transparent); mask-image: linear-gradient(180deg, #000 calc(100% - 14px), transparent); }
  #ed-objectives .obj-current:focus-visible { outline: 1px solid var(--gold); outline-offset: 2px; }
  #ed-objectives .obj-current:empty { display: none; }
  /* The <details> itself is the scroll container: Chromium does not lay out its slotted children as
     flex items, so a nested flex scroller would overflow the panel instead of scrolling. */
  #ed-objectives details.obj-archive { display: block; flex: 0 1 auto; max-height: 40%; min-height: 1.4em; overflow-y: auto; margin-top: 4px; border-top: 1px solid var(--line); padding-top: 4px; }
  #ed-objectives details.obj-archive > summary { position: sticky; top: 0; z-index: 1; background: var(--panel); cursor: pointer; font-size: 11px; color: var(--text-dim); list-style: none; line-height: 1.4; }
  #ed-objectives details.obj-archive > summary::-webkit-details-marker { display: none; }
  #ed-objectives details.obj-archive > summary:focus-visible { outline: 1px solid var(--gold); outline-offset: 2px; }
  #ed-objectives details.obj-archive[open] > summary { color: var(--green); }
  #ed-objectives h4 { margin: 0 0 8px; font-size: 12px; letter-spacing: 2px; color: var(--gold); text-transform: uppercase; }
  #ed-objectives .obj { display: flex; gap: 8px; align-items: flex-start; font-size: 12px; color: var(--text-dim); padding: 3px 0; line-height: 1.35; }
  #ed-objectives .obj .mark { min-width: 16px; text-align: center; color: var(--text-dim); }
  #ed-objectives .obj.done { color: var(--green); }
  #ed-objectives .obj.done .mark { color: var(--green); }
  #ed-objectives .obj.failed { color: var(--red); }
  #ed-objectives .obj.failed .mark { color: var(--red); }

  /* Classic RTS quest log: the briefing's bronze plaque, the act as a heading, main and secondary goals
     apart, one icon per kind of goal and a progress bar instead of "(0/300)". */
  #ed-objectives { border: 1px solid rgba(232,195,106,.55); border-radius: 3px; padding: 12px 12px 10px;
    background: radial-gradient(ellipse at 50% 0%, rgba(232,195,106,.1), transparent 60%), linear-gradient(180deg, rgba(33,26,16,.95) 0%, rgba(17,14,10,.95) 60%, rgba(10,9,7,.96) 100%);
    box-shadow: inset 0 0 0 3px rgba(8,7,5,.9), inset 0 0 0 4px rgba(232,195,106,.24), 0 10px 30px rgba(0,0,0,.55); }
  #ed-objectives h4 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 6px; font: 700 12px Georgia, serif; letter-spacing: 3px; color: var(--gold); text-shadow: 0 1px 0 rgba(0,0,0,.8); }
  #ed-objectives h4 .act { margin-left: auto; font-size: 10px; letter-spacing: 2px; color: #cdbf9c; }
  #ed-objectives .obj-sec { display: flex; align-items: center; gap: 8px; margin: 6px 0 2px; font-size: 9.5px; letter-spacing: 2px; text-transform: uppercase; color: var(--gold-dim); }
  #ed-objectives .obj-sec::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(232,195,106,.35), transparent); }
  #ed-objectives .obj { gap: 9px; padding: 4px 0; color: #eae2cc; }
  #ed-objectives .obj[data-obj] { cursor: pointer; }
  #ed-objectives .obj[data-obj]:hover .ttl { text-decoration: underline dotted rgba(232,195,106,.6); }
  #ed-objectives .obj.focused .mark { box-shadow: 0 0 0 1px var(--gold), 0 0 8px rgba(232,195,106,.5); }
  #ed-objectives details.obj-more { margin-top: 2px; }
  #ed-objectives details.obj-more > summary { cursor: pointer; list-style: none; padding: 3px 0; font-size: 10px; letter-spacing: 1.6px; text-transform: uppercase; color: var(--gold-dim); }
  #ed-objectives details.obj-more > summary::-webkit-details-marker { display: none; }
  #ed-objectives details.obj-more[open] > summary { color: var(--gold); }
  #ed-objectives .obj .mark { display: grid; place-items: center; min-width: 20px; width: 20px; height: 20px; margin-top: -1px; border-radius: 50%; color: var(--gold);
    background: radial-gradient(circle, rgba(232,195,106,.18), rgba(8,7,5,.6) 70%); box-shadow: 0 0 0 1px rgba(232,195,106,.45); }
  #ed-objectives .obj .mark svg { width: 12px; height: 12px; }
  #ed-objectives .obj.optional { color: #bdb39c; }
  #ed-objectives .obj.optional .mark { color: var(--gold-dim); box-shadow: 0 0 0 1px rgba(232,195,106,.25); background: transparent; }
  #ed-objectives .obj .txt { flex: 1; min-width: 0; }
  #ed-objectives .obj .how, #ed-objectives .obj .reward { display: block; margin-top: 2px; font-size: 11px; line-height: 1.35; color: #cdbf9c; }
  #ed-objectives .obj .reward { color: var(--gold); }
  #ed-objectives .obj .bar { position: relative; display: flex; align-items: center; gap: 6px; margin-top: 4px; }
  #ed-objectives .obj .bar i { flex: 1; height: 4px; border-radius: 2px; background: rgba(232,195,106,.14); overflow: hidden; }
  #ed-objectives .obj .bar i b { display: block; height: 100%; background: linear-gradient(90deg, #b9873a, #f3d88f); transition: width .4s ease; }
  #ed-objectives .obj .needs { display: flex; flex-wrap: wrap; gap: 2px 10px; margin-top: 3px; font-size: 10.5px; color: #cdbf9c; font-variant-numeric: tabular-nums; }
  #ed-objectives .obj .needs .short { color: #f0a070; }
  #ed-objectives .obj .bar em { font-style: normal; font-size: 10.5px; color: #cdbf9c; font-variant-numeric: tabular-nums; }
  #ed-objectives .obj.done, #ed-objectives .obj.done .mark { color: #f3d88f; }
  #ed-objectives .obj.done .mark { background: linear-gradient(135deg, #fff0bf, #e8c36a 55%, #a7782f); color: #2a1d0b; box-shadow: 0 0 10px rgba(232,195,106,.5); }
  #ed-objectives .obj-current .obj.done { animation: obj-done 1.2s ease-out both; }
  #ed-objectives .obj-current .obj.done .ttl { text-decoration: line-through; text-decoration-color: rgba(243,216,143,.7); }
  @keyframes obj-done { 0% { background: rgba(232,195,106,.28); } 100% { background: transparent; } }
  #ed-objectives .obj.failed .mark { background: rgba(120,20,20,.5); color: #ffb4a8; box-shadow: 0 0 0 1px rgba(224,90,70,.6); }
  #ed-objectives details.obj-archive > summary { background: rgba(14,12,8,.96); }
  #ed-objectives { padding: 20px 22px 18px; }
  #ed-objectives h4 { font-size: 17px; }
  #ed-objectives h4 .act { font-size: 12px; }
  #ed-objectives .obj { font-size: 14px; }
  #ed-objectives .obj .how, #ed-objectives .obj .reward { font-size: 12.5px; }
  #ed-objectives .obj .needs, #ed-objectives .obj .bar em { font-size: 12px; }
  #ed-objectives .obj-mission { margin: 0 0 8px; font: italic 13px Georgia, serif; color: #cdbf9c; }
  /* The finished goals give way first: opening them must not squeeze the goals in hand. */
  #ed-objectives details.obj-archive { flex: 0 999 auto; max-height: none; scrollbar-width: thin; scrollbar-color: var(--gold-dim) rgba(0,0,0,.25); }
  #ed-objectives details.obj-archive[open] { min-height: 110px; }
  #ed-objectives .obj-foot { flex: 0 0 auto; display: flex; align-items: center; gap: 14px; margin-top: 12px; padding-top: 12px; border-top: 1px solid rgba(232,195,106,.25); }
  #ed-objectives .obj-foot p { flex: 1; margin: 0; font-size: 12px; line-height: 1.4; color: #a89c80; }
  #ed-objectives .obj-foot .ed-primary { flex: 0 0 auto; margin: 0; }

  /* The announcement banner: a plaque under the top bar, one moment at a time. */
  #ed-obj-banner { position: absolute; top: 74px; left: 50%; z-index: 40; transform: translateX(-50%); min-width: min(420px, 80vw); max-width: min(620px, 90vw); padding: 12px 34px 14px; text-align: center; pointer-events: none; opacity: 0;
    border: 1px solid rgba(232,195,106,.7); border-radius: 3px; background: linear-gradient(180deg, rgba(36,28,16,.96), rgba(12,10,7,.96));
    box-shadow: inset 0 0 0 3px rgba(8,7,5,.92), inset 0 0 0 4px rgba(232,195,106,.3), 0 18px 50px rgba(0,0,0,.65); }
  #ed-obj-banner::before { content: ''; position: absolute; top: -8px; left: 50%; width: 14px; height: 14px; transform: translateX(-50%) rotate(45deg); background: linear-gradient(135deg, #fff0bf, #e8c36a 50%, #9c6f2a); border: 1px solid #2a1d0b; box-shadow: 0 0 0 3px rgba(8,7,5,.9), 0 0 14px rgba(232,195,106,.55); }
  #ed-obj-banner .k { font: 700 11px Georgia, serif; letter-spacing: 4px; text-transform: uppercase; color: var(--gold); }
  #ed-obj-banner .t { margin-top: 5px; font: 700 18px/1.3 Georgia, serif; color: #f6ecd2; text-shadow: 0 2px 8px rgba(0,0,0,.9); }
  #ed-obj-banner .n { margin-top: 10px; font: 700 11px Georgia, serif; letter-spacing: 2px; text-transform: uppercase; color: #cdbf9c; }
  #ed-obj-banner .l { margin: 7px 0 0; padding: 0; list-style: none; font: 600 15px/1.45 Georgia, serif; color: #f6ecd2; text-shadow: 0 2px 8px rgba(0,0,0,.9); }
  #ed-obj-banner .l .more { font-size: 12.5px; color: #a89c80; }
  #ed-obj-banner :empty { display: none; }
  #ed-obj-banner.completed .k { color: #f3d88f; }
  #ed-obj-banner.completed { border-color: #f3d88f; box-shadow: inset 0 0 0 3px rgba(8,7,5,.92), inset 0 0 0 4px rgba(243,216,143,.45), 0 0 40px rgba(232,195,106,.3), 0 18px 50px rgba(0,0,0,.65); }
  #ed-obj-banner.failed { border-color: rgba(224,90,70,.8); }
  #ed-obj-banner.failed .k { color: #ff9c8a; }
  #ed-obj-banner.show { animation: obj-banner 3.6s ease both; }
  @keyframes obj-banner { 0% { opacity: 0; transform: translate(-50%, -12px) scale(.96); } 9% { opacity: 1; transform: translate(-50%, 0) scale(1); } 85% { opacity: 1; transform: translate(-50%, 0); } 100% { opacity: 0; transform: translate(-50%, -6px); } }
  /* A new act: the same plaque, larger and up for longer. */
  #ed-obj-banner.act { padding: 16px 44px 18px; border-color: #f3d88f; }
  #ed-obj-banner.act .k { font-size: 12.5px; color: #f3d88f; }
  #ed-obj-banner.act .t { font-size: clamp(24px, 2.4vw, 32px); }
  /* The leave of an act: a sentence to read, with what it rests on in small under it. */
  #ed-obj-banner.close { padding: 15px 40px 16px; border-color: #f3d88f; }
  #ed-obj-banner.close .k { color: #f3d88f; }
  #ed-obj-banner.close .t { font: italic 600 19px/1.45 Georgia, serif; text-wrap: balance; }
  #ed-obj-banner.close .n { margin-top: 8px; font: 12px Georgia, serif; letter-spacing: .3px; text-transform: none; }
  @media (prefers-reduced-motion: reduce) { #ed-obj-banner.show { animation: obj-banner-still 3.6s step-end both; } }
  @keyframes obj-banner-still { 0% { opacity: 1; transform: translateX(-50%); } 100% { opacity: 0; } }

  /* The tutorial as an advisor: a bronze plaque with the advisor's medallion and the step's pips. */
  #ed-tutorial { border: 1px solid rgba(232,195,106,.6); border-radius: 3px; padding: 12px 14px 10px;
    background: radial-gradient(ellipse at 0% 0%, rgba(232,195,106,.12), transparent 55%), linear-gradient(180deg, rgba(36,28,16,.96), rgba(14,12,8,.96));
    box-shadow: inset 0 0 0 3px rgba(8,7,5,.9), inset 0 0 0 4px rgba(232,195,106,.26), 0 12px 32px rgba(0,0,0,.6); }
  #ed-tutorial .tut-who { display: flex; align-items: center; gap: 9px; }
  #ed-tutorial .tut-pic { flex: 0 0 auto; display: grid; place-items: center; width: 34px; height: 34px; overflow: hidden; border-radius: 50%; color: var(--gold);
    background: radial-gradient(circle, rgba(232,195,106,.2), rgba(5,7,10,.7) 70%); box-shadow: 0 0 0 2px rgba(232,195,106,.6), 0 0 0 4px rgba(5,7,10,.85), 0 0 0 5px rgba(232,195,106,.25); }
  #ed-tutorial .tut-pic svg { width: 100%; height: 100%; }
  #ed-tutorial .tut-pic svg.sun { width: 22px; height: 22px; }
  #ed-tutorial .tut-head { flex: 1; min-width: 0; flex-direction: column; align-items: flex-start; gap: 2px; font-size: 10px; letter-spacing: 2px; }
  #ed-tutorial .tut-name { font: 700 13px Georgia, serif; letter-spacing: .5px; text-transform: none; color: #f2dfae; }
  #ed-tutorial .tut-count { font-size: 9.5px; color: var(--gold-dim); }
  #ed-tutorial .tut-pips { display: flex; gap: 4px; margin-top: 3px; }
  #ed-tutorial .tut-pips i { width: 6px; height: 6px; transform: rotate(45deg); background: rgba(232,195,106,.2); }
  #ed-tutorial .tut-pips i.on { background: var(--gold); }
  #ed-tutorial .tut-pips i.now { background: #fff0bf; box-shadow: 0 0 6px rgba(255,240,191,.8); }
  #ed-tutorial .tut-step { margin: 8px 0 0; padding-top: 8px; border-top: 1px solid rgba(232,195,106,.2); color: #efe6cf; }
  /* «Omitir» sits in the header, beside the advisor: no extra row under the text. */
  #ed-tutorial .tut-actions { flex: 0 0 auto; align-self: flex-start; }
  #ed-tutorial .tut-actions:empty { display: none; }
  #ed-tutorial .tut-actions { display: flex; flex-direction: column; align-items: stretch; gap: 4px; }
  /* Read: the header stays, with the button that opens the hint again. */
  #ed-tutorial.folded { padding: 7px 14px; }
  #ed-tutorial.folded :is(.tut-step, .tut-pips, .tut-label, .tut-skip) { display: none; }
  #ed-tutorial .tut-actions .ed-ghostbtn { padding: 3px 8px; font-size: 10.5px; border-color: rgba(232,195,106,.3); color: #cdbf9c; background: transparent; }

  /* Dialogue: bottom centre, above the command bar, clear of the minimap and the right-hand column. */
  #ed-dialogue { position: absolute; left: 50%; transform: translate(-50%, 8px); z-index: 42; bottom: calc(var(--ed-command-bar-h, 0px) + 2 * var(--bar-gap)); width: max(280px, min(600px, calc(100vw - 660px))); padding: 12px 16px; border: 1px solid rgba(232,195,106,.6); border-radius: 3px; visibility: hidden; opacity: 0; cursor: pointer; transition: opacity .25s ease, transform .25s ease, visibility 0s .25s;
    background: linear-gradient(180deg, rgba(36,28,16,.96), rgba(12,10,7,.96)); box-shadow: inset 0 0 0 3px rgba(8,7,5,.9), inset 0 0 0 4px rgba(232,195,106,.26), 0 14px 40px rgba(0,0,0,.6); }
  #ed-dialogue.show { visibility: visible; opacity: 1; transform: translate(-50%, 0); pointer-events: auto; transition-delay: 0s; }
  #ed-dialogue .who { font: 700 14px Georgia, serif; letter-spacing: .5px; color: var(--gold); margin-bottom: 4px; }
  #ed-dialogue .txt { font-size: 14.5px; color: #f2ead6; line-height: 1.45; }
  #ed-dialogue { display: flex; align-items: center; gap: 12px; }
  #ed-dialogue .body { flex: 1; min-width: 0; }
  #ed-dialogue .next { flex: 0 0 auto; align-self: flex-end; margin: 0; padding: 4px 10px; font-size: 11.5px; }
  #ed-dialogue .pic:empty { display: none; }
  /* A phone held sideways: the act's plaque and the line that tells it share the height, neither over the other. */
  @media (max-height: 480px) {
    #ed-obj-banner.act { top: 48px; min-width: 0; padding: 5px 22px 6px; }
    #ed-obj-banner.act .k { font-size: 10px; letter-spacing: 1.5px; white-space: nowrap; }
    #ed-obj-banner.act .t { margin-top: 2px; font-size: 17px; line-height: 1.15; }
    #ed-obj-banner .n { margin-top: 3px; font-size: 9.5px; letter-spacing: 1px; }
    #ed-obj-banner .l { margin-top: 3px; font-size: 12px; line-height: 1.25; }
    #ed-obj-banner.act .l { display: none; }
    #ed-obj-banner.close { top: 48px; min-width: 0; padding: 6px 22px 7px; }
    #ed-obj-banner.close .t { margin-top: 2px; font-size: 14.5px; line-height: 1.3; }
    #ed-obj-banner.close .n { margin-top: 3px; font-size: 10.5px; }
    .ed-mission-card.with-art .inner { padding: 12px max(24px, 6vw); }
    .ed-mission-card.with-art h2 { margin: 4px 0; font-size: 28px; }
    .ed-mission-card.with-art .place { font-size: 14px; line-height: 1.4; }
    .ed-mission-card.with-art .hint { margin-top: 10px; }
    .ed-mission-card .closing { margin-bottom: 8px; padding-bottom: 8px; }
    .ed-mission-card .closing p { margin: 3px 0; font-size: 15px; line-height: 1.3; }
    /* Low and wide, from the minimap to the help button: in a narrow column a long line climbs over the plaque. */
    #ed-dialogue { left: calc(var(--minimap-size) + 2 * var(--bar-gap)); right: calc(28px + 2 * var(--bar-gap)); width: auto; padding: 8px 14px;
      /* Over a tall command bar if it must (--line-h, its height): the plaque ends at 108px. */
      bottom: max(var(--bar-gap), min(var(--ed-command-bar-h, 0px) + 2 * var(--bar-gap), 100vh - 112px - var(--line-h, 90px))); transform: translateY(8px); }
    #ed-dialogue.show { transform: none; }
    #ed-dialogue .who { margin: 0 84px 2px 0; }
    #ed-dialogue .txt { font-size: 13px; line-height: 1.35; }
    #ed-dialogue .next { position: absolute; top: 6px; right: 12px; padding: 2px 10px; }
    /* A hint or the buttons of a decision reach down beside it: it stops short of their column. */
    #ui-root:has(#ed-signals:not(:empty)) #ed-dialogue { right: calc(240px + 2 * var(--bar-gap)); }
    #ui-root:has(#ed-tutorial.show) #ed-dialogue { right: calc(290px + 2 * var(--bar-gap)); }
  }
  /* Narrower still, what that column takes comes back from the minimap, covered while the line is told. */
  @media (max-height: 480px) and (max-width: 820px) {
    #ui-root:has(#ed-signals:not(:empty), #ed-tutorial.show) #ed-dialogue { left: var(--bar-gap); }
  }

  /* Hover tooltip and selection rectangle */
  #ed-hover { position: absolute; pointer-events: none; z-index: 60; background: rgba(10,12,16,0.94); border: 1px solid var(--line); border-left: 3px solid var(--gold); border-radius: 4px; padding: 6px 9px; font-size: 12px; color: var(--text); display: none; max-width: 240px; box-shadow: 0 4px 16px rgba(0,0,0,0.5); }
  #ed-hover .h-title { font-weight: 700; color: var(--gold); }
  #ed-hover .h-sub { color: var(--text-dim); margin-top: 2px; }
  #ed-selbox { position: absolute; pointer-events: none; z-index: 55; border: 1px solid rgba(106,208,106,0.9); background: rgba(106,208,106,0.12); display: none; }

  /* Damage numbers belong to the world: over the map, under every panel, banner and act card. */
  #ed-dmg-layer { position: absolute; inset: 0; pointer-events: none; z-index: -1; overflow: hidden; }
  .ed-dmg { position: absolute; left: 0; top: 0; font-weight: 800; text-shadow: 0 1px 3px rgba(0,0,0,0.95); pointer-events: none; white-space: nowrap; will-change: transform, opacity; }
  /* Contextual cursor and alerts */
  #ed-cursor { position: absolute; pointer-events: none; z-index: 62; display: none; font-size: 22px; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.85)); }
  /* Top-left, clear of the objectives/tutorial column: a burst of alerts used to cover the goals. */
  #ed-alerts { position: absolute; top: 56px; left: var(--bar-gap); width: 244px; display: flex; flex-direction: column; gap: 6px; z-index: 57; pointer-events: none; }
  .ed-alert { pointer-events: auto; cursor: pointer; background: rgba(12,14,18,0.92); border: 1px solid var(--line); border-left: 3px solid var(--gold); border-radius: 4px; padding: 6px 9px; font-size: 12px; color: var(--text); box-shadow: 0 4px 16px rgba(0,0,0,0.5); animation: alert-in 0.2s ease; }
  .ed-alert.warn { border-left-color: var(--red); }
  @keyframes alert-in { from { opacity: 0; transform: translateX(12px); } to { opacity: 1; transform: none; } }
  /* Large screens: the same HUD at a readable size instead of 12 px labels on a 1920 panel. */
  @media (min-width: 1700px) {
    #ui-root { --minimap-size: 228px; --bar-gap: 18px; }
    .ed-topbar { height: 54px; padding: 8px 16px; }
    .ed-logo { font-size: 18px; }
    .ed-logo svg { width: 26px; height: 26px; }
    .ed-res { font-size: 15px; min-width: 104px; padding: 4px 12px; }
    .ed-idle, #ed-pop, #ed-era { font-size: 14px; }
    #ed-era { max-width: 360px; }
    .ed-topbtn, .speed-btn { font-size: 14px; }
    .speed-btn { width: 30px; height: 30px; }
    #ed-alerts { top: 66px; width: 290px; }
    #ed-right-column { top: 66px; right: var(--bar-gap); width: 300px; gap: 10px; }
    #ed-objectives { width: min(660px, 100%); max-height: min(100%, 780px); }
    #ed-objectives .obj { font-size: 16px; }
    #ed-objectives .obj .how, #ed-objectives .obj .reward { font-size: 14px; }
    #ed-objectives details.obj-archive > summary { font-size: 13px; }
    #ed-obj-tracker .line { font-size: 14px; }
    #ed-right-column:has(#ed-tutorial.show) { width: 360px; }
    #ed-tutorial { padding: 14px 18px; }
    #ed-tutorial .tut-head { font-size: 12px; }
    #ed-tutorial .tut-step { font-size: 16px; }
    #ed-dialogue { width: min(720px, calc(100vw - 800px)); padding: 14px 20px; }
    #ed-dialogue .who { font-size: 16px; }
    #ed-dialogue .txt { font-size: 17px; }
    #ed-bottom { max-width: 1500px; }
    #ed-bottom-header { font-size: 14px; padding: 4px 14px; }
    #ed-desc { flex-basis: 320px; max-height: 160px; font-size: 14px; }
    #ed-desc h3 { font-size: 16px; }
    #ed-desc .ed-hero-chip { font-size: 12px; }
    #ed-desc .ed-hero-chip .ed-portrait { width: 20px; height: 20px; }
    .ed-card { width: 70px; height: 70px; font-size: 12px; }
    #ed-commands { flex-basis: 310px; }
    #ed-commands .ed-command { padding: 6px 10px; font-size: 13px; }
  }

`;

/**
 * Persistent HUD panels that must stop edge scrolling even though the HUD root is
 * `pointer-events:none`: `elementFromPoint` only sees controls whose own `pointer-events` is `auto`.
 * Add any new always-on panel here. The top bar is deliberately absent: its top edge is the physical
 * screen edge, and its widgets keep `pointer-events:auto`, so hovering them still blocks the pan.
 */
const EDGE_GUARD_SELECTOR =
  '#ed-bottom, #ed-minimap-wrap, #ed-obj-tracker, #ed-signals, #ed-city, #ed-tutorial, #ed-help, #ed-help-open, #ed-fps, #ed-toasts, #ed-alerts, #ed-dialogue';

/** Visible toast stack cap: repeated events refresh one toast instead of flooding the screen. */
const MAX_TOASTS = 4;
/** Unit alerts kept on screen at once; older ones stay on the minimap as pings. */
const MAX_ALERTS = 3;
/** How long an idle toast stays before fading (ms). */
const TOAST_LIFETIME = 2600;

/** Small gilt glyphs for the selection card's stat chips (inline SVG, no assets). */
const statSvg = (body: string): string =>
  `<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="#e8c36a" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const STAT_ICON = {
  attack: statSvg('<path d="M3 13L12 4M12 4h-3M12 4v3M5 9l2 2M2.5 13.5l1-1"/>'),
  melee: statSvg('<path d="M3 3l10 10M13 3L3 13M3 5.5V3h2.5M13 5.5V3h-2.5"/>'),
  range: statSvg(
    '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2"/>',
  ),
  armor: statSvg('<path d="M8 1.8l5 1.8v4c0 3.2-2.2 5.4-5 6.6-2.8-1.2-5-3.4-5-6.6v-4z"/>'),
};

export class HUD {
  game: Game;
  private root: HTMLDivElement;
  private resEls: Record<string, HTMLElement> = {};
  private popEl!: HTMLElement;
  private idleEl!: HTMLElement;
  private eraEl!: HTMLElement;
  private eraDot!: HTMLElement;
  private pauseBtn!: HTMLButtonElement;
  /** Speed last painted on the top bar; the loop can change it from outside the buttons (`?speed=`). */
  private shownSpeed = -1;
  private bottomEl!: HTMLElement;
  private bottomHeader!: HTMLElement;
  /** Persistent HUD panels that swallow edge scrolling even when they are pointer-events:none. */
  private edgeGuardEls: HTMLElement[] = [];
  private descEl!: HTMLElement;
  private gridEl!: HTMLElement;
  private commandsEl!: HTMLElement;
  private toastsEl!: HTMLElement;
  /** Live toasts keyed by type + message: repeats refresh the timer and show ×N. */
  private toasts = new Map<string, { el: HTMLElement; count: number; timer: number }>();
  private minimapCanvas!: HTMLCanvasElement;
  private minimapCtx!: CanvasRenderingContext2D;
  private bannerEl!: HTMLElement;
  private updateAcc = 0;
  private bottomKey = '';
  /** Generic command slots claimed by the cards of the current panel. */
  private commandSlots = new Set<number>();
  private rightColumnEl!: HTMLElement;
  private cityPanel!: CityPanel;
  private objPanelEl!: HTMLElement;
  private objModalEl!: HTMLElement;
  private objTrackerEl!: HTMLButtonElement;
  private signalsEl!: HTMLElement;
  private signalKey = '';
  /** The briefing was just closed: the goals open once the title card and the opening flight are over. */
  private objectivesAtStart = false;
  private objBannerEl!: HTMLElement;
  private objBannerQueue: BannerNotice[] = [];
  /** The plaque on screen: goals of the same moment still join it. */
  private objBanner: Banner | null = null;
  /** Step of the match at which the plaque came up. */
  private objBannerStep = 0;
  /** When each goal was first seen met, so it lingers ticked in the current list before archiving. */
  private objDoneAt = new Map<string, number>();
  private objListEl!: HTMLElement;
  /** Objective state last rendered, so the archive `<details>` survives the 0.15 s refresh. */
  private objSignature = '';
  /** The open row the player clicked: it shows its details until it is met. */
  private objPicked: string | null = null;
  /** The campaign-only folded-shortcuts default is applied when the mission first exists. */
  private helpDefaultApplied = false;
  private dialogueEl!: HTMLElement;
  private dialogue = new DialogueQueue();
  private hoverEl!: HTMLElement;
  private selBoxEl!: HTMLElement;
  private damage!: DamageNumbers;
  private cursorEl!: HTMLElement;
  private alertsEl!: HTMLElement;
  private alertPings: { x: number; z: number; until: number; discovery?: boolean }[] = [];
  /** Last time each unit/reason alert was shown, to avoid notification spam. */
  private alertLastAt = new Map<string, number>();
  private tutorialEl!: HTMLElement;
  private tutorialFoldEl!: HTMLButtonElement;
  private tutorialPinned = false;
  private tutorialStepEl!: HTMLElement;
  private tutorialCountEl!: HTMLElement;
  /** Selector the tutorial asks to pulse; re-applied after every command-panel rebuild. */
  private hudHint: string | null = null;
  private missionCard: HTMLElement | null = null;
  private commandBarObserver!: ResizeObserver;
  /** Re-evaluates the objectives scroll affordance when the column, tutorial or list changes size. */
  private objectivesObserver!: ResizeObserver;

  constructor(game: Game) {
    this.game = game;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    this.root = document.getElementById('ui-root') as HTMLDivElement;
    this.root.innerHTML = '';
    this.buildTopBar();
    this.buildBottom();
    this.buildMinimap();
    this.buildToasts();
    this.buildObjectiveBanner();
    this.buildEraBanner();
    // The objective tracker, the hints and the shortcuts share one right-hand column (they must never overlap).
    this.rightColumnEl = this.el('div', '', this.root);
    this.rightColumnEl.id = 'ed-right-column';
    this.buildHelp();
    this.buildFps();
    this.buildObjectivesPanel();
    this.cityPanel = new CityPanel(this.root);
    this.buildDialogue();
    this.buildTutorial();
    this.buildHover();
    this.buildDamageCursor();
    this.buildAlerts();
    this.commandBarObserver = new ResizeObserver(() => this.syncCommandBarHeight());
    this.commandBarObserver.observe(this.bottomEl);
    this.syncCommandBarHeight();
    this.objectivesObserver = new ResizeObserver(() => this.syncObjectivesScroll());
    this.objectivesObserver.observe(this.objListEl);
    this.syncObjectivesScroll();
    this.edgeGuardEls = Array.from(this.root.querySelectorAll<HTMLElement>(EDGE_GUARD_SELECTOR));
    bus.on('alert', (info) => this.pushAlert(info));
    game.onDestroy(() => this.dispose());
  }

  dispose(): void {
    this.farewell?.dispose();
    this.commandBarObserver.disconnect();
    this.objectivesObserver.disconnect();
    window.removeEventListener('resize', this.onMinimapResize);
    for (const entry of this.toasts.values()) window.clearTimeout(entry.timer);
    this.toasts.clear();
    this.toastsEl?.replaceChildren();
  }

  /** Publish the command bar height so the dialogue can sit above it. */
  private syncCommandBarHeight(): void {
    const visible = this.bottomEl.style.display !== 'none';
    const height = visible ? Math.ceil(this.bottomEl.getBoundingClientRect().height) : 0;
    this.root.style.setProperty('--ed-command-bar-h', `${height}px`);
  }

  private buildHover(): void {
    this.selBoxEl = document.createElement('div');
    this.selBoxEl.id = 'ed-selbox';
    this.root.appendChild(this.selBoxEl);
    this.hoverEl = document.createElement('div');
    this.hoverEl.id = 'ed-hover';
    this.root.appendChild(this.hoverEl);
  }

  private buildDamageCursor(): void {
    const layer = document.createElement('div');
    layer.id = 'ed-dmg-layer';
    this.root.appendChild(layer);
    this.damage = new DamageNumbers(layer);
    this.cursorEl = document.createElement('div');
    this.cursorEl.id = 'ed-cursor';
    this.root.appendChild(this.cursorEl);
  }

  private buildAlerts(): void {
    this.alertsEl = document.createElement('div');
    this.alertsEl.id = 'ed-alerts';
    this.root.appendChild(this.alertsEl);
  }

  /** Floating damage/heal number at a world point. */
  addDamageNumber(x: number, y: number, z: number, amount: number, kind: 'normal' | 'big' | 'heal' = 'normal'): void {
    this.damage.spawn(x, y, z, amount, kind);
  }

  /** Contextual cursor: icon next to the mouse (null = normal cursor). */
  setCursor(icon: string | null, x: number, y: number): void {
    if (!icon) {
      this.cursorEl.style.display = 'none';
      return;
    }
    this.cursorEl.style.display = 'block';
    this.cursorEl.textContent = icon;
    this.cursorEl.style.left = x + 12 + 'px';
    this.cursorEl.style.top = y + 10 + 'px';
  }

  /** Clickable alert that centers and (for unit alerts) selects the subject. */
  pushAlert(info: {
    icon: string;
    text: string;
    x: number;
    z: number;
    warn?: boolean;
    unitId?: number;
    reason?: AlertReason;
  }): void {
    const now = performance.now();
    if (info.unitId !== undefined) {
      const key = `${info.unitId}:${info.reason ?? info.text}`;
      const last = this.alertLastAt.get(key);
      if (last !== undefined && now - last < 6000) return;
      this.alertLastAt.set(key, now);
      if (this.alertLastAt.size > 100) {
        for (const [k, t] of this.alertLastAt) if (now - t > 120000) this.alertLastAt.delete(k);
      }
    }
    const el = document.createElement('div');
    el.className = 'ed-alert' + (info.warn ? ' warn' : '');
    el.textContent = `${info.icon} ${info.text}`;
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    if (info.unitId !== undefined) el.dataset.unitId = String(info.unitId);
    let timer = 0;
    const dismiss = (): void => {
      window.clearTimeout(timer);
      el.remove();
    };
    el.addEventListener('click', () => {
      if (info.unitId !== undefined) this.game.focusUnit(info.unitId);
      else this.game.camera.focusOn(info.x, info.z);
      dismiss();
    });
    this.activateOnKey(el, () => el.click());
    this.alertsEl.prepend(el);
    while (this.alertsEl.children.length > MAX_ALERTS) this.alertsEl.lastChild?.remove();
    this.pingMap(info.x, info.z);
    // The 9 s lifetime stops while the pointer or the focus is on the alert.
    let remaining = 9000;
    let startedAt = performance.now();
    const pause = (): void => {
      if (!timer) return;
      window.clearTimeout(timer);
      timer = 0;
      remaining = Math.max(0, remaining - (performance.now() - startedAt));
    };
    const resume = (): void => {
      if (timer || !el.isConnected) return;
      if (remaining <= 0) {
        dismiss();
        return;
      }
      startedAt = performance.now();
      timer = window.setTimeout(dismiss, remaining);
    };
    timer = window.setTimeout(dismiss, remaining);
    el.addEventListener('mouseenter', pause);
    el.addEventListener('mouseleave', resume);
    el.addEventListener('focus', pause);
    el.addEventListener('blur', resume);
  }

  private pingMap(x: number, z: number, discovery = false): void {
    this.alertPings.push({ x, z, until: performance.now() + 6000, discovery });
  }

  /** Announce a newly revealed site and ping it on the minimap without covering the objectives. */
  showDiscovery(name: string, x: number, z: number): void {
    this.showToast(t('hud.discovery', { name }), 'info');
    this.pingMap(x, z, true);
  }

  /** Show/hide the tooltip of the entity or resource under the cursor. */
  setHover(info: { icon: string; title: string; detalle: string } | null, x: number, y: number): void {
    if (!info) {
      this.hoverEl.style.display = 'none';
      return;
    }
    this.hoverEl.style.display = 'block';
    const title = document.createElement('div');
    title.className = 'h-title';
    title.textContent = `${info.icon} ${info.title}`;
    const sub = document.createElement('div');
    sub.className = 'h-sub';
    sub.textContent = info.detalle;
    this.hoverEl.replaceChildren(title, sub);
    const off = 16;
    this.hoverEl.style.left = Math.min(x + off, window.innerWidth - 250) + 'px';
    this.hoverEl.style.top = Math.min(y + off, window.innerHeight - 74) + 'px';
  }

  showSelectionBox(x1: number, y1: number, x2: number, y2: number): void {
    this.selBoxEl.style.display = 'block';
    this.selBoxEl.style.left = Math.min(x1, x2) + 'px';
    this.selBoxEl.style.top = Math.min(y1, y2) + 'px';
    this.selBoxEl.style.width = Math.abs(x2 - x1) + 'px';
    this.selBoxEl.style.height = Math.abs(y2 - y1) + 'px';
  }

  hideSelectionBox(): void {
    this.selBoxEl.style.display = 'none';
  }

  private el(tag: string, cls: string, parent?: HTMLElement): HTMLElement {
    const e = document.createElement(tag);
    e.className = cls;
    (parent ?? this.root).appendChild(e);
    return e;
  }

  /** Enter/Space activate a role=button element, the keyboard equivalent of a click. */
  private activateOnKey(el: HTMLElement, onActivate: () => void): void {
    el.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onActivate();
    });
  }

  private buildTopBar(): void {
    const top = this.el('div', 'ed-topbar');
    const logo = this.el('div', 'ed-logo');
    logo.innerHTML = `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3l2.6 7.8L26 13l-7.4 2.2L16 23l-2.6-7.8L6 13l7.4-2.2z" fill="#e8c36a"/><path d="M16 18v9M12 27h8" stroke="#e8c36a" stroke-width="1.6"/></svg> ${t('app.title')}`;
    top.appendChild(logo);
    for (const k of RESOURCE_KEYS) {
      const info = this.game.resourceInfo(k);
      const res = this.el('div', 'ed-res');
      res.id = 'ed-res-' + k;
      res.title = info.name;
      res.setAttribute('role', 'img');
      res.setAttribute('aria-label', info.name);
      res.innerHTML = `<span class="res-icon">${info.icon}</span><span class="res-val">0</span>`;
      top.appendChild(res);
      this.resEls[k] = res;
    }
    this.popEl = this.el('div', '');
    this.popEl.id = 'ed-pop';
    this.popEl.setAttribute('role', 'img');
    this.popEl.setAttribute('aria-label', t('hud.topbar.popTip', { used: 0, cap: 0 }));
    this.popEl.innerHTML = `👥 <span>0/0</span>`;
    top.appendChild(this.popEl);
    this.idleEl = this.el('div', 'ed-idle', top);
    this.idleEl.id = 'ed-idle';
    this.idleEl.title = t('hud.topbar.idle');
    this.idleEl.tabIndex = 0;
    this.idleEl.setAttribute('role', 'button');
    this.idleEl.setAttribute('aria-label', t('hud.topbar.idleAria', { count: 0 }));
    this.idleEl.innerHTML = `👷 <span class="idle-val">0</span>`;
    this.idleEl.addEventListener('click', () => this.game.cycleIdleWorker());
    this.activateOnKey(this.idleEl, () => this.game.cycleIdleWorker());
    this.eraEl = this.el('div', '');
    this.eraEl.id = 'ed-era';
    this.eraDot = this.el('span', 'era-dot');
    this.eraEl.appendChild(this.eraDot);
    this.eraEl.appendChild(this.el('span', 'era-name'));
    this.eraEl.appendChild(this.el('span', 'era-dates'));
    top.appendChild(this.eraEl);
    top.appendChild(this.el('div', 'ed-spacer'));
    const speed = this.el('div', '');
    speed.id = 'ed-speed';
    speed.setAttribute('role', 'group');
    speed.setAttribute('aria-label', t('hud.topbar.speedGroup'));
    for (const s of GameLoop.SPEEDS) {
      const btn = this.el('button', 'speed-btn') as HTMLButtonElement;
      const label = this.speedLabel(s);
      btn.dataset.speed = String(s);
      btn.textContent = label;
      btn.title = t('hud.topbar.speedAria', { speed: label });
      btn.setAttribute('aria-label', t('hud.topbar.speedAria', { speed: label }));
      btn.addEventListener('click', () => this.setSpeed(s));
      speed.appendChild(btn);
    }
    top.appendChild(speed);
    this.pauseBtn = this.el('button', 'ed-topbtn') as HTMLButtonElement;
    this.pauseBtn.id = 'ed-pause-btn';
    this.pauseBtn.textContent = '⏸';
    this.pauseBtn.title = t('hud.topbar.pauseTitle');
    this.pauseBtn.setAttribute('aria-label', t('hud.topbar.pauseTitle'));
    this.pauseBtn.setAttribute('aria-pressed', 'false');
    this.pauseBtn.addEventListener('click', () => this.game.togglePause());
    top.appendChild(this.pauseBtn);
    const menuBtn = this.el('button', 'ed-topbtn') as HTMLButtonElement;
    menuBtn.textContent = t('hud.topbar.menu');
    menuBtn.addEventListener('click', () => this.showPauseMenu());
    top.appendChild(menuBtn);
    this.syncSpeed();
  }

  private speedLabel(speed: number): string {
    return speed === 0.5 ? '½' : `${speed}×`;
  }

  setSpeed(speed: number): void {
    this.game.loop.setSpeed(speed);
    this.syncSpeed();
  }

  /** Paint the loop's current speed on the buttons (also after a keyboard or `?speed=` change). */
  syncSpeed(): void {
    this.shownSpeed = this.game.loop.speed;
    const btns = this.root.querySelectorAll<HTMLButtonElement>('#ed-speed .speed-btn');
    btns.forEach((b) => {
      const active = Number(b.dataset.speed) === this.game.loop.speed;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  private buildBottom(): void {
    const bottom = this.el('div', '');
    bottom.id = 'ed-bottom';
    // the command panel only appears with a selection (0 A.D.-style)
    bottom.style.display = 'none';
    this.bottomEl = bottom;
    this.bottomHeader = this.el('div', '');
    this.bottomHeader.id = 'ed-bottom-header';
    bottom.appendChild(this.bottomHeader);
    const body = this.el('div', '');
    body.id = 'ed-bottom-body';
    this.descEl = this.el('div', '');
    this.descEl.id = 'ed-desc';
    body.appendChild(this.descEl);
    this.gridEl = this.el('div', 'ed-grid');
    body.appendChild(this.gridEl);
    this.commandsEl = this.el('div', '');
    this.commandsEl.id = 'ed-commands';
    body.appendChild(this.commandsEl);
    bottom.appendChild(body);
  }

  private buildMinimap(): void {
    const wrap = this.el('div', '');
    wrap.id = 'ed-minimap-wrap';
    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.id = 'ed-minimap';
    wrap.appendChild(this.minimapCanvas);
    const compass = this.el('div', '');
    compass.id = 'ed-compass';
    compass.setAttribute('aria-hidden', 'true');
    compass.innerHTML =
      '<span class="n">N</span><span class="e">E</span><span class="s">S</span><span class="w">O</span>';
    wrap.appendChild(compass);
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.resizeMinimap();
    window.addEventListener('resize', this.onMinimapResize);
    const toWorld = (cx: number, cy: number): { x: number; z: number } => {
      const rect = this.minimapCanvas.getBoundingClientRect();
      const nx = (cx - rect.left) / rect.width;
      const ny = (cy - rect.top) / rect.height;
      const s = this.game.settings.mapSize;
      return { x: nx * s, z: ny * s };
    };
    this.minimapCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // left click/drag = move the viewport; right click = move order
    this.minimapCanvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) {
        const w = toWorld(e.clientX, e.clientY);
        this.game.commandMoveToWorld(w.x, w.z, e.ctrlKey || e.altKey);
        return;
      }
      if (e.button !== 0) return;
      const w = toWorld(e.clientX, e.clientY);
      this.game.camera.moveTo(w.x, w.z, true);
      const onMove = (ev: MouseEvent) => {
        const p = toWorld(ev.clientX, ev.clientY);
        this.game.camera.moveTo(p.x, p.z, true);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  private buildObjectiveBanner(): void {
    this.objBannerEl = this.el('div', '');
    this.objBannerEl.id = 'ed-obj-banner';
    this.objBannerEl.setAttribute('role', 'status');
    this.objBannerEl.innerHTML = `<div class="k"></div><div class="t"></div><div class="n"></div><ul class="l"></ul>`;
    this.objBannerEl.addEventListener('animationend', () => {
      this.hideObjectiveBanner();
      this.nextObjectiveBanner();
    });
  }

  private hideObjectiveBanner(): void {
    this.objBannerEl.classList.remove('show');
    this.objBanner = null;
    this.toastsEl.classList.remove('below-banner');
    this.toastsEl.style.removeProperty('--toasts-below-banner');
    this.renderDialogue();
  }

  /**
   * Announce a goal as a campaign RTS does: a banner under the top bar, a sound and a ping on the minimap
   * where the goal is. A burst of goals reads as one list (`takeBanner`).
   */
  announceObjective(
    kind: 'new' | 'completed' | 'failed',
    title: string,
    at?: { x: number; z: number } | null,
    id?: string,
  ): void {
    if (kind === 'completed' && id) this.objDoneAt.set(id, performance.now());
    if (at && kind !== 'failed') this.pingMap(at.x, at.z, kind === 'new');
    if (kind === 'new') this.objTrackerEl.classList.add('fresh');
    // A loss is heard at once; the other sounds come with their plaque, one for the whole list.
    if (kind === 'failed') this.game.audio?.objectiveFailed?.();
    const up = this.objBanner;
    if (up && joinsBanner(up.kind, kind) && this.game.stepCount - this.objBannerStep < BANNER_JOIN_STEPS) {
      up.goals.push(title);
      if (up.act && up.goals.length === 1) this.game.audio?.objectiveNew?.();
      this.renderObjectiveBanner(up);
      return;
    }
    this.objBannerQueue.push({ kind, title, id });
    this.nextObjectiveBanner();
  }

  private nextObjectiveBanner(): void {
    if (this.objBanner) return;
    const mis = this.game.mission;
    const next = takeBanner(this.objBannerQueue, (id) => !mis || mis.getObjectiveState(id) === 'activo');
    if (!next) return;
    this.objBanner = next;
    this.objBannerStep = this.game.stepCount;
    if (next.kind === 'completed') this.game.audio?.objectiveDone?.();
    else if (next.kind !== 'failed' && next.goals.length) this.game.audio?.objectiveNew?.();
    this.objBannerEl.className = next.kind;
    this.renderObjectiveBanner(next);
    void this.objBannerEl.offsetWidth;
    this.objBannerEl.classList.add('show');
  }

  private renderObjectiveBanner({ kind, act, goals }: Banner): void {
    const part = (cls: string): HTMLElement => this.objBannerEl.querySelector(`.${cls}`) as HTMLElement;
    const count = goals.length;
    const goalKind = kind === 'act' || kind === 'close' ? 'new' : kind;
    const label = t(`hud.objective.banner.${goalKind}${count > 1 ? 'Many' : ''}`, { count });
    const acts = new Set(goals.map((title) => ACT_TITLE.exec(title)?.[1]));
    const [goalAct] = acts.size === 1 ? acts : [];
    const names = goals.map((title) => splitGoalTitle(title).goal);
    // One goal alone is the plaque's own title; several, or those of an act, are listed under it.
    const listed = act || count > 1 ? names : [];
    part('k').textContent = act ? act.kicker : goalAct ? `${label} · ${goalAct}` : label;
    part('t').textContent = act ? act.title : count > 1 ? '' : (names[0] ?? '');
    part('n').textContent = act?.basis ?? (act && count ? label : '');
    part('l').innerHTML =
      listed
        .slice(0, BANNER_GOALS)
        .map((name) => `<li>${escapeHtml(name)}</li>`)
        .join('') +
      (count > BANNER_GOALS && listed.length
        ? `<li class="more">${t('hud.objectives.others', { count: count - BANNER_GOALS })}</li>`
        : '');
    this.objBannerEl.style.animationDuration = `${bannerSeconds({ kind, act, goals })}s`;
    this.toastsEl.classList.add('below-banner');
    this.toastsEl.style.setProperty(
      '--toasts-below-banner',
      `${this.objBannerEl.offsetTop + this.objBannerEl.offsetHeight + 10}px`,
    );
  }

  private buildToasts(): void {
    this.toastsEl = this.el('div', '');
    this.toastsEl.id = 'ed-toasts';
  }

  private buildObjectivesPanel(): void {
    this.objTrackerEl = this.el('button', '', this.rightColumnEl) as HTMLButtonElement;
    this.objTrackerEl.id = 'ed-obj-tracker';
    this.objTrackerEl.type = 'button';
    this.objTrackerEl.style.display = 'none';
    this.objTrackerEl.addEventListener('click', () => this.openObjectives());
    this.signalsEl = this.el('div', '', this.rightColumnEl);
    this.signalsEl.id = 'ed-signals';
    this.objModalEl = this.el('div', '');
    this.objModalEl.id = 'ed-objectives-modal';
    this.objModalEl.addEventListener('click', (e) => {
      if (e.target === this.objModalEl) this.closeObjectives();
    });
    this.objModalEl.addEventListener('keydown', (e) => this.trapObjectivesFocus(e));
    this.objPanelEl = this.el('div', '', this.objModalEl);
    this.objPanelEl.id = 'ed-objectives';
    this.objPanelEl.setAttribute('role', 'dialog');
    this.objPanelEl.setAttribute('aria-modal', 'true');
    this.objPanelEl.setAttribute('aria-label', t('hud.objectives.title'));
    this.objPanelEl.innerHTML = `<h4><span>${t('hud.objectives.title')}</span><span class="act"></span></h4><div class="obj-mission"></div>`;
    this.objListEl = this.el('div', 'obj-list', this.objPanelEl);
    // The active list is rebuilt on every refresh, so listen on the stable container (capture).
    this.objListEl.addEventListener('scroll', () => this.syncObjectivesFade(), true);
    // Opening a fold changes how much the list holds: it must show that it scrolls.
    this.objListEl.addEventListener('toggle', () => this.syncObjectivesScroll(), true);
    const foot = this.el('div', 'obj-foot', this.objPanelEl);
    this.el('p', '', foot);
    const close = this.el('button', 'ed-primary', foot) as HTMLButtonElement;
    close.type = 'button';
    close.addEventListener('click', () => this.closeObjectives());
    // A row click brightens the goal's ring, returns to the match and takes the camera there.
    const focusRow = (row: HTMLElement): void => {
      const mis = this.game.mission;
      const id = row.dataset.obj;
      if (!mis || !id) return;
      mis.setFocusedObjective(id);
      this.objPicked = id;
      this.objSignature = '';
      const at = mis.hasGroundMarker(id) ? mis.focusedGoal() : mis.getObjectiveAnchor(id);
      this.closeObjectives();
      if (at) this.game.camera.focusOn(at.x, at.z);
    };
    this.objListEl.addEventListener('click', (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>('.obj[data-obj]');
      if (row) focusRow(row);
    });
    this.objListEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = (e.target as HTMLElement).closest<HTMLElement>('.obj[data-obj]');
      if (!row) return;
      e.preventDefault();
      // The modal closes here: the same key must not reach the match behind it.
      e.stopPropagation();
      focusRow(row);
    });
  }

  isObjectivesOpen(): boolean {
    return this.objModalEl.classList.contains('open');
  }

  /** The mission's goals in a modal, with the match stopped behind it. */
  openObjectives(atStart = false): void {
    if (!this.game.mission || this.game.getPaused() || this.hasBlockingOverlay()) return;
    this.objTrackerEl.classList.remove('fresh');
    // The list says it all: nothing read here is announced again afterwards.
    this.objBannerQueue.length = 0;
    this.hideObjectiveBanner();
    (this.objPanelEl.querySelector('.obj-mission') as HTMLElement).textContent = this.game.mission.def.title;
    (this.objPanelEl.querySelector('.obj-foot p') as HTMLElement).textContent = t('hud.objectives.hint', {
      key: this.objectivesKey(),
    });
    const close = this.objPanelEl.querySelector('.obj-foot button') as HTMLButtonElement;
    close.textContent = t(atStart ? 'hud.objectives.start' : 'hud.objectives.close');
    this.objModalEl.classList.add('open');
    this.game.audio.hold('paused', true);
    this.refreshObjectives();
    close.focus({ preventScroll: true });
  }

  closeObjectives(): void {
    if (!this.isObjectivesOpen()) return;
    this.objModalEl.classList.remove('open');
    this.game.audio.hold('paused', false);
    // A hidden button keeps the focus in some browsers, and Enter would press it.
    (document.activeElement as HTMLElement | null)?.blur();
  }

  private objectivesKey(): string {
    return keyFor('objectives', this.game.settings.hotkeys).toUpperCase();
  }

  /** Tab stays inside the modal: the HUD behind it is covered. */
  private trapObjectivesFocus(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const stops = [...this.objPanelEl.querySelectorAll<HTMLElement>('[tabindex="0"], summary, button')].filter(
      (el) => el.offsetParent !== null,
    );
    const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
    if (document.activeElement !== edge) return;
    e.preventDefault();
    (e.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
  }

  private buildDialogue(): void {
    this.dialogueEl = this.el('div', '');
    this.dialogueEl.id = 'ed-dialogue';
    this.dialogueEl.innerHTML = `<div class="pic"></div><div class="body"><div class="who"></div><div class="txt"></div></div><button type="button" class="ed-ghostbtn next"></button>`;
    this.dialogueEl.setAttribute('role', 'status');
    // The whole plaque skips, not only its button: one click anywhere on it reads the next line.
    this.dialogueEl.addEventListener('click', () => {
      this.dialogue.next();
      this.renderDialogue();
    });
  }

  /** Character dialogue (commander/narrator): lines wait their turn, stay long enough to read and can be skipped. */
  showDialogue(
    name: string,
    text: string,
    duration = 5,
    portrait?: PortraitId,
    urgent = false,
    stale?: () => boolean,
  ): void {
    this.dialogue.push({ name, text, duration, portrait, stale }, urgent);
    this.renderDialogue();
  }

  private isActClosing(): boolean {
    return this.objBanner?.kind === 'close' || this.objBannerQueue.some((q) => q.kind === 'close');
  }

  private renderDialogue(): void {
    const line = this.dialogue.current;
    // The chapter card has the screen to itself: the lines wait behind it, and behind the leave of an act.
    const visible = !!line && !this.isMissionCardOpen() && !this.isActClosing();
    this.dialogueEl.classList.toggle('show', visible);
    if (!visible) return;
    const pic = this.dialogueEl.querySelector('.pic') as HTMLElement;
    pic.innerHTML = line.portrait ? portraitSvg(COMMANDERS[line.portrait as PortraitId], 44) : '';
    this.dialogueEl.querySelector('.who')!.textContent = line.name;
    this.dialogueEl.querySelector('.txt')!.textContent = line.text;
    this.dialogueEl.querySelector('.next')!.textContent = t(
      this.dialogue.waiting ? 'hud.dialogue.next' : 'hud.dialogue.close',
    );
    // On a phone the line keeps under the act's plaque, which takes knowing how tall it is.
    this.dialogueEl.style.setProperty('--line-h', `${this.dialogueEl.offsetHeight}px`);
  }

  private buildTutorial(): void {
    this.tutorialEl = this.el('div', '', this.rightColumnEl);
    this.tutorialEl.id = 'ed-tutorial';
    this.tutorialEl.innerHTML = `<div class="tut-who"><div class="tut-pic" aria-hidden="true"></div><div class="tut-head"><span class="tut-label">${t('hud.tutorial.title')}</span><span class="tut-name"></span><span class="tut-count"></span><span class="tut-pips" aria-hidden="true"></span></div><div class="tut-actions"></div></div><div class="tut-step"></div>`;
    this.tutorialStepEl = this.tutorialEl.querySelector('.tut-step') as HTMLElement;
    this.tutorialCountEl = this.tutorialEl.querySelector('.tut-count') as HTMLElement;
  }

  /** Show/update the tutorial panel. `onSkip` adds the skip button. */
  showTutorialStep(text: string, index: number, total: number, onSkip?: () => void, advisor?: TutorialAdvisor): void {
    // The same hint back after a scene stays as the player left it; a new one opens.
    const folded = this.tutorialStepEl.textContent === text && this.tutorialEl.classList.contains('folded');
    this.tutorialStepEl.textContent = text;
    this.tutorialCountEl.textContent = t('hud.tutorial.step', { current: index + 1, total });
    // The advisor who speaks the steps: a commander's portrait, or the sun medallion for a voice.
    const pic = this.tutorialEl.querySelector('.tut-pic') as HTMLElement;
    pic.innerHTML = advisor?.portrait
      ? portraitSvg(COMMANDERS[advisor.portrait], 34)
      : advisor?.guide
        ? GUIDE_MEDALLION
        : SUN_MEDALLION;
    (this.tutorialEl.querySelector('.tut-name') as HTMLElement).textContent = advisor?.name ?? '';
    (this.tutorialEl.querySelector('.tut-pips') as HTMLElement).innerHTML = Array.from(
      { length: total },
      (_, i) => `<i class="${i < index ? 'on' : i === index ? 'now' : ''}"></i>`,
    ).join('');
    const actions = this.tutorialEl.querySelector('.tut-actions') as HTMLElement;
    actions.innerHTML = '';
    this.tutorialFoldEl = document.createElement('button');
    this.tutorialFoldEl.className = 'ed-ghostbtn tut-fold';
    this.tutorialFoldEl.style.margin = '0';
    this.tutorialFoldEl.addEventListener('click', () => {
      // Opened by hand, it waits for the player to close it.
      this.tutorialPinned = this.tutorialEl.classList.contains('folded');
      this.setTutorialFolded(!this.tutorialPinned);
    });
    actions.appendChild(this.tutorialFoldEl);
    this.tutorialPinned = false;
    this.setTutorialFolded(folded);
    if (onSkip) {
      const skip = document.createElement('button');
      skip.className = 'ed-ghostbtn tut-skip';
      skip.style.margin = '0';
      skip.textContent = t('hud.tutorial.skip');
      skip.addEventListener('click', onSkip);
      actions.appendChild(skip);
    }
    this.tutorialEl.classList.add('show');
  }

  /** The hint has been read: fold it, unless the player opened it by hand. */
  foldTutorial(): void {
    if (!this.tutorialPinned) this.setTutorialFolded(true);
  }

  private setTutorialFolded(folded: boolean): void {
    this.tutorialEl.classList.toggle('folded', folded);
    this.tutorialFoldEl.textContent = t(folded ? 'hud.tutorial.unfold' : 'hud.tutorial.fold');
    this.tutorialFoldEl.setAttribute('aria-expanded', String(!folded));
  }

  hideTutorial(): void {
    this.tutorialEl.classList.remove('show');
    this.clearHudHighlight();
  }

  /** Highlight (with a pulse) a HUD element during the tutorial. */
  highlightHud(selector: string): void {
    this.hudHint = selector;
    this.applyHudHint();
  }

  clearHudHighlight(): void {
    this.hudHint = null;
    this.root.querySelectorAll('.ed-hint-pulse').forEach((el) => el.classList.remove('ed-hint-pulse'));
  }

  /**
   * The command panel is rebuilt as the selection changes, so the tutorial's pulse must be
   * re-applied after each render. Nothing pulses while the target card is not mounted: a pulse
   * on the whole bar would not say which button the step is talking about.
   */
  private applyHudHint(): void {
    this.root.querySelectorAll('.ed-hint-pulse').forEach((el) => el.classList.remove('ed-hint-pulse'));
    if (!this.hudHint) return;
    this.root.querySelector(this.hudHint)?.classList.add('ed-hint-pulse');
  }

  /** The words the player can give now (`signal` goals), one button each under the tracker. */
  private refreshSignals(): void {
    const mis = this.game.mission;
    const open = mis && !this.isMissionCardOpen() ? mis.openSignals() : [];
    const key = open.map((o) => o.id).join('|');
    if (key === this.signalKey) return;
    this.signalKey = key;
    this.signalsEl.replaceChildren(
      ...open.map((o) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.signal = o.id;
        button.innerHTML =
          `<b>${escapeHtml(o.call?.label ?? o.title)}</b>` +
          (o.call?.hint ? `<span>${escapeHtml(o.call.hint)}</span>` : '');
        button.addEventListener('click', () => {
          mis!.signal(o.id);
          this.refreshSignals();
          // Space and Enter belong to the match again.
          button.blur();
        });
        return button;
      }),
    );
  }

  private refreshObjectives(): void {
    const mis = this.game.mission;
    if (!mis || this.isMissionCardOpen()) return;
    // `wait` beats (Caral's prosperity) are narrative: they are named only while no main goal is open, so the
    // tracker never falls back to an old bonus goal, and without a clock unless the def asks for one.
    const all = mis.activeObjectives;
    // Keeping the hero alive stands for the whole mission: it does not hide the clock of a fight to come.
    const open = all
      .filter(({ def, state }) => def.kind !== 'wait' && !def.optional && state === 'activo')
      .map(({ def }) => def);
    const items = all.filter(({ def, state }) => def.kind !== 'wait' || (state === 'activo' && namesWait(def, open)));
    const titles = objectiveTitles(items.map(({ def, state }) => ({ ...def, state })));
    const rows = items.map((item, i) => ({
      def: item.def,
      state: item.state,
      title: titles[i],
      progress:
        item.state === 'activo' && (item.def.kind !== 'wait' || item.def.countdown)
          ? mis.getObjectiveProgress(item.def.id)
          : null,
    }));
    const now = performance.now();
    const focusedId = mis.focusedObjectiveId();
    // Re-render only when something visible changes, so the archive's open state is not lost.
    const signature =
      `${focusedId}#${this.objPicked}#` +
      rows
        .map((row) => {
          const p = row.progress;
          // Time goals rebuild once per displayed second, not on every tick.
          const value = p ? (p.format === 'time' ? Math.ceil(p.current) : Math.floor(p.current)) : '';
          return `${row.def.id}:${row.state}:${p ? `${p.format}:${value}/${p.target}:${p.crew?.current ?? ''}:${p.lead?.present ?? ''}:${p.enemies ?? ''}:${(p.parts ?? []).map((part) => part.have).join(',')}:${p.wellbeing?.current ?? ''}:${p.secondsLeft === undefined ? '' : Math.ceil(p.secondsLeft)}` : ''}`;
        })
        .join('|');
    const lingering = rows.filter(
      (row) => row.state === 'completed' && now - (this.objDoneAt.get(row.def.id) ?? -Infinity) < OBJ_LINGER_MS,
    );
    if (`${signature}#${lingering.map((row) => row.def.id).join(',')}` === this.objSignature) return;
    this.objSignature = `${signature}#${lingering.map((row) => row.def.id).join(',')}`;
    const archiveDetails = this.objListEl.querySelector<HTMLDetailsElement>('details.obj-archive');
    const archiveWasOpen = archiveDetails?.open ?? false;
    const archiveScroll = archiveDetails?.scrollTop ?? 0;
    const moreOpen = new Map<string, boolean>();
    this.objListEl.querySelectorAll<HTMLDetailsElement>('details.obj-more').forEach((d) => {
      moreOpen.set(d.dataset.more ?? '', d.open);
    });
    const currentScroll = (this.objListEl.querySelector('.obj-current') as HTMLElement | null)?.scrollTop ?? 0;
    // Only a goal announced as met during play lingers; one loaded or set already met goes straight to
    // the archive.
    const fresh = (row: (typeof rows)[number]): boolean =>
      row.state === 'completed' && now - (this.objDoneAt.get(row.def.id) ?? -Infinity) < OBJ_LINGER_MS;
    const current = rows.filter((row) => row.state === 'activo' || row.state === 'pendiente' || fresh(row));
    const done = rows.filter((row) => !current.includes(row));
    const rowHtml = (row: (typeof rows)[number]): string => {
      const open = row.state === 'activo' || row.state === 'pendiente';
      const cls = [
        row.state === 'completed' ? 'done' : row.state === 'failed' ? 'failed' : '',
        row.def.optional ? 'optional' : '',
        row === focusRow ? 'focused' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const mark = row.state === 'completed' ? '✔' : row.state === 'failed' ? '✖' : objectiveIcon(row.def.kind);
      // The act heads the panel and the section says a goal is secondary: neither repeats on the line.
      const { goal, how } = splitGoalTitle(row.title.replace(t('hud.objectives.optionalSuffix'), ''));
      // An open row can be clicked; a finished one only stays in the archive.
      const focus = open
        ? ` data-obj="${row.def.id}" tabindex="0" role="button" title="${t('hud.objectives.goTo')}"`
        : '';
      const extra =
        (open && how ? `<span class="how">${escapeHtml(how)}</span>` : '') +
        (open && row.def.reward ? `<span class="reward">★ ${escapeHtml(row.def.reward)}</span>` : '');
      return `<div class="obj ${cls}"${focus}><span class="mark">${mark}</span><div class="txt"><span class="ttl">${escapeHtml(goal)}</span>${extra}${row.progress && (row.progress.format === 'time' || row.progress.target > 1) ? this.objectiveBar(row.progress) : ''}${row.state === 'activo' && row.progress ? this.objectiveNeeds(row.progress) : ''}</div></div>`;
    };
    const isBonus = (row: (typeof rows)[number]): boolean => !!row.def.optional && row.def.kind !== 'wait';
    // A beat named only because nothing but «keep him alive» is open.
    const isBeat = (row: (typeof rows)[number]): boolean => isStoryBeat(row.def) && open.length > 0;
    const main = current.filter((row) => !isBonus(row));
    const bonus = current.filter(isBonus);
    // One goal always shows its details: the player's pick, else the main one with the ring, else the first main
    // one. A bonus goal leads only when no main goal is left to work on, though it may own the ring.
    const picked = current.find((row) => row.def.id === this.objPicked && !fresh(row));
    if (!picked) this.objPicked = null;
    const ringed = current.find((row) => row.def.id === focusedId);
    const focusRow =
      picked ??
      (ringed && !isBonus(ringed) ? ringed : undefined) ??
      // «Keep him alive» stands all mission long: it leads only while there is nothing to go and do.
      // Nor does a beat of the story without a clock cover a bonus goal there is still time for.
      main.find((row) => row.state === 'activo' && row.def.kind !== 'protect' && !isBeat(row)) ??
      bonusOfTheAct(bonus, rows) ??
      main.find((row) => row.state === 'activo' && isBeat(row)) ??
      (main.some((row) => row.state === 'activo') ? ringed : undefined) ??
      main.find((row) => row.state === 'activo') ??
      main[0] ??
      ringed ??
      bonus[0] ??
      null;
    const openChoice = (row: (typeof rows)[number]): boolean =>
      row.def.group !== undefined && current.some((other) => other !== row && other.def.group === row.def.group);
    // Never folded away: a running clock (Yahuar Pampa's assault opens when it ends), a goal with a deadline
    // (both countdowns have to be read), an order given in the middle of a fight (`tracked`) and the roads of an open
    // choice.
    const ticking = (row: (typeof rows)[number]): boolean =>
      row.state === 'activo' &&
      row.progress !== null &&
      (row.def.kind === 'defend' ||
        row.def.kind === 'survive' ||
        row.def.kind === 'starve' ||
        row.def.countdown === 'always' ||
        row.def.tracked === true ||
        row.progress.secondsLeft !== undefined);
    // Every main goal the player can work on now is in sight, in mission order so a click never shuffles the
    // list; the standing «keep him alive» ones close it. Later goals and the optional ones wait under a fold.
    const inSight = (row: (typeof rows)[number]): boolean =>
      row === focusRow || fresh(row) || ticking(row) || openChoice(row) || (row.state === 'activo' && !isBonus(row));
    const shown = [...main, ...bonus]
      .filter(inSight)
      .sort((a, b) => Number(a.def.kind === 'protect') - Number(b.def.kind === 'protect'));
    const rest = current.filter((row) => !shown.includes(row));
    const more = (key: string, label: string, list: typeof current): string =>
      list.length
        ? `<details class="obj-more" data-more="${key}"${(moreOpen.get(key) ?? key === 'bonus') ? ' open' : ''}><summary>${label} · ${list.length}</summary>${list.map(rowHtml).join('')}</details>`
        : '';
    // The heading names the current act: the latest one among the main goals (an earlier act's bonus goal may
    // still be open). Between acts no main goal names one: the act just played stands, not that old bonus goal's.
    const act = latestAct(main.map((row) => row.def.title)) ?? latestAct(rows.map((row) => row.def.title));
    (this.objPanelEl.querySelector('h4 .act') as HTMLElement).textContent = act ?? '';
    // The tracker keeps the goal in hand and every running clock: a deadline must be read while playing.
    const tracked = [...new Set([focusRow, ...shown.filter(ticking)])].filter(
      (row): row is (typeof rows)[number] => row !== null,
    );
    const others = current.filter((row) => row.state === 'activo' && !tracked.includes(row)).length;
    const line = (row: (typeof rows)[number]): string => {
      const p = row.progress;
      const count = p && (p.format === 'time' || p.target > 1) ? `<em>${this.objectiveProgressText(p)}</em>` : '';
      const { goal } = splitGoalTitle(row.title.replace(t('hud.objectives.optionalSuffix'), ''));
      return `<div class="line"><span class="ttl">${escapeHtml(goal)}</span>${count}</div>${p ? this.objectiveNeeds(p, true) : ''}`;
    };
    const key = this.objectivesKey();
    this.objTrackerEl.title = t('hud.objectives.openTitle', { key });
    this.objTrackerEl.innerHTML =
      `<div class="head"><span>${t('hud.objectives.title')}</span><span class="act">${act ?? ''}</span><kbd>${escapeHtml(key)}</kbd></div>` +
      (tracked.map(line).join('') || `<div class="line">${t('hud.objectives.allDone')}</div>`) +
      (others ? `<div class="others">${t('hud.objectives.others', { count: others })}</div>` : '');
    const archive = done.length
      ? `<details class="obj-archive"${archiveWasOpen ? ' open' : ''}><summary>${this.archiveSummary(rows, done.length)}</summary>${done
          .map(rowHtml)
          .join('')}</details>`
      : '';
    // The current goals live in their own region: expanding the archive never scrolls them away.
    this.objListEl.innerHTML =
      `<div class="obj-current" role="region" tabindex="0" aria-label="${t('hud.objectives.active')}">${shown
        .map(rowHtml)
        .join('')}${more(
        'main',
        t('hud.objectives.later'),
        rest.filter((row) => !isBonus(row)),
      )}${more('bonus', t('hud.objectives.bonus'), rest.filter(isBonus))}</div>` + archive;
    // Size the active list first: its whole-row max-height changes how much room the archive gets, so a
    // scroll restored before it lands on a different row once the archive is long enough to scroll.
    this.syncObjectivesScroll();
    const details = this.objListEl.querySelector<HTMLDetailsElement>('details.obj-archive');
    if (details) {
      // Force layout before restoring: Chromium clamps scrollTop on a node that has not received its
      // max-height yet, which silently reset the archive to the top on every objective refresh.
      void details.offsetHeight;
      details.scrollTop = archiveScroll;
    }
    const currentEl = this.objListEl.querySelector('.obj-current') as HTMLElement | null;
    if (currentEl) {
      void currentEl.offsetHeight;
      currentEl.scrollTop = currentScroll;
      this.syncObjectivesFade();
    }
  }

  /**
   * Flag the active list when it really scrolls (thin thumb + faded cut edge) and end the visible area
   * on a whole row, so a long list never shows half a line at rest (issue 421).
   */
  private syncObjectivesScroll(): void {
    const current = this.objListEl.querySelector('.obj-current') as HTMLElement | null;
    if (!current) return;
    current.style.removeProperty('max-height');
    const available = current.clientHeight;
    const overflowing = current.scrollHeight > available + 1;
    if (!overflowing) {
      current.classList.remove('is-scrollable', 'is-at-end');
      return;
    }
    const top = current.getBoundingClientRect().top;
    let whole = 0;
    let cut = false;
    for (const row of current.querySelectorAll<HTMLElement>('.obj')) {
      const rect = row.getBoundingClientRect();
      const bottom = rect.bottom - top + current.scrollTop;
      if (bottom <= available + 0.5) whole = Math.max(whole, bottom);
      else cut = true;
    }
    // Stop half a pixel short of the next row so its padding cannot peek under the fade. With every row whole
    // only the space after the last one overflows: shortening the list would clip that row.
    if (whole > 0 && cut) current.style.maxHeight = `${Math.max(0, whole - 0.5)}px`;
    current.classList.add('is-scrollable');
    this.syncObjectivesFade();
  }

  /** The bottom fade disappears once the list is scrolled to its end, so the last row is not dimmed. */
  private syncObjectivesFade(): void {
    const current = this.objListEl.querySelector('.obj-current') as HTMLElement | null;
    if (!current) return;
    const atEnd = current.scrollTop + current.clientHeight >= current.scrollHeight - 1;
    current.classList.toggle('is-at-end', atEnd);
    current.classList.toggle('is-scrollable', current.scrollHeight > current.clientHeight + 1);
  }

  /**
   * One line for the finished goals, grouped by act: "Finalizados (7) · Acto I ✔ 2/2 · Acto II ✔ 3/5".
   * Only acts that appear in the titles are grouped; a failure is marked, never counted as a success.
   */
  private archiveSummary(rows: { def: { title: string }; state: ObjState }[], finished: number): string {
    const acts = new Map<string, { done: number; failed: number; total: number }>();
    for (const row of rows) {
      const act = ACT_TITLE.exec(row.def.title)?.[1];
      if (!act) continue;
      const counts = acts.get(act) ?? { done: 0, failed: 0, total: 0 };
      counts.total++;
      if (row.state === 'completed') counts.done++;
      else if (row.state === 'failed') counts.failed++;
      acts.set(act, counts);
    }
    const parts = [...acts]
      .filter(([, counts]) => counts.done + counts.failed > 0)
      .map(([act, counts]) => `${act} ✔ ${counts.done}/${counts.total}${counts.failed ? ` · ✖ ${counts.failed}` : ''}`);
    if (!parts.length) return t('hud.objectives.archive', { count: finished });
    const others = rows.filter((row) => !ACT_TITLE.test(row.def.title));
    const otherDone = others.filter((row) => row.state === 'completed').length;
    if (otherDone > 0) parts.push(`${t('hud.objectives.archiveOther')} ✔ ${otherDone}/${others.length}`);
    return `${t('hud.objectives.archive', { count: finished })} · ${parts.join(' · ')}`;
  }

  /** The goal's progress as a bar with its count (or clock) beside it. */
  private objectiveBar(p: ObjectiveProgress): string {
    const share = p.target > 0 ? Math.max(0, Math.min(1, p.current / p.target)) : 0;
    return `<span class="bar"><i><b style="width:${(share * 100).toFixed(1)}%"></b></i><em>${this.objectiveProgressText(p)}</em></span>`;
  }

  /**
   * What a hold asks beyond the timer: the units it needs in the circle (flagged while short, since the
   * timer stops there) and the resource it burns while it runs. A row that is not open passes `onlyShort`: it
   * says just what is still missing.
   */
  private objectiveNeeds(p: ObjectiveProgress, onlyShort = false): string {
    const parts: string[] = [];
    const resourceName = (key: keyof Resources, lower = false): string => {
      const name = this.game.resourceInfo(key).name;
      return lower ? name.toLowerCase() : name;
    };
    if (p.secondsLeft !== undefined)
      parts.push(
        `<span class="crew short">${t('hud.objective.deadline', { seconds: Math.ceil(p.secondsLeft) })}</span>`,
      );
    if (p.crew) {
      const { current, need, unitKind } = p.crew;
      const text = unitKind
        ? t('hud.objective.crewOf', { current, need, unit: this.game.unitName(unitKind) })
        : t('hud.objective.crew', { current, need });
      parts.push(`<span class="crew${current < need ? ' short' : ''}">${text}</span>`);
    }
    if (p.lead) {
      const unit = this.game.unitName(p.lead.unitKind);
      const text = t(p.lead.present ? 'hud.objective.leadHere' : 'hud.objective.leadMissing', { unit });
      parts.push(`<span class="crew${p.lead.present ? '' : ' short'}">${text}</span>`);
    }
    if (p.enemies !== undefined)
      parts.push(
        `<span class="enemies${p.enemies > 0 ? ' short' : ''}">${t('hud.objective.enemies', { count: p.enemies })}</span>`,
      );
    if (p.upkeep)
      parts.push(
        `<span class="upkeep">${t('hud.objective.upkeep', {
          amount: String(p.upkeep.perSecond).replace('.', ','),
          resource: resourceName(p.upkeep.resource, true),
        })}</span>`,
      );
    for (const s of p.stock ?? [])
      parts.push(
        `<span class="upkeep${s.have < s.need ? ' short' : ''}">${t('hud.objective.stock', {
          have: s.have,
          need: s.need,
          resource: resourceName(s.resource),
        })}</span>`,
      );
    for (const m of p.materials ?? [])
      parts.push(
        `<span class="upkeep">${t('hud.objective.material', {
          left: m.left,
          total: m.total,
          resource: resourceName(m.resource, true),
        })}</span>`,
      );
    for (const g of p.goods ?? [])
      parts.push(
        `<span class="upkeep${isGoodShort(g) ? ' short' : ''}">${t('hud.objective.goods', {
          good: this.goodName(g.good),
          have: g.have,
          need: g.need,
        })}</span>`,
      );
    if (p.wellbeing)
      parts.push(
        `<span class="upkeep${p.wellbeing.current < p.wellbeing.need ? ' short' : ''}">${t('hud.objective.wellbeing', p.wellbeing)}</span>`,
      );
    for (const part of p.parts ?? [])
      parts.push(
        `<span class="upkeep${part.have < part.need ? ' short' : ''}">${t(`hud.objective.part.${part.id}`, { have: part.have, need: part.need })}</span>`,
      );
    const shown = onlyShort ? parts.filter((part) => /^<span class="[^"]*\bshort\b/.test(part)) : parts;
    return shown.length ? `<span class="needs">${shown.join('')}</span>` : '';
  }

  /** Player-facing name of a workshop good, from the running mission's `goodNames`. */
  private goodName(good: string): string {
    return this.game.mission?.def.goodNames?.[good] ?? good;
  }

  private objectiveProgressText(p: ObjectiveProgress): string {
    if (p.stores) return t('hud.objective.stores', { time: this.clockText(p.current) });
    if (p.format === 'time') return `${this.clockText(p.current)} / ${this.clockText(p.target)}`;
    const current = Math.max(0, Math.min(p.current, p.target));
    return `${Math.floor(current)}/${p.target}`;
  }

  private clockText(seconds: number): string {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  private buildEraBanner(): void {
    this.bannerEl = this.el('div', '');
    this.bannerEl.id = 'ed-era-banner';
    this.bannerEl.innerHTML = `<div class="years"></div><div class="name"></div>`;
  }

  private buildHelp(): void {
    const help = this.el('div', '', this.rightColumnEl);
    help.id = 'ed-help';
    help.innerHTML = `<button class="ed-help-close" type="button" aria-label="${t('hud.help.closeAria')}" title="${t('hud.help.closeTitle')}">×</button>${t(
      'hud.help.body',
      {
        keys: `${formatHotkeys('game', this.game.settings.hotkeys)} · ${formatHotkeys('camera', this.game.settings.hotkeys)}`,
      },
    )}`;
    help.querySelector('.ed-help-close')?.addEventListener('click', () => this.toggleHelp());
    const open = this.el('button', '', this.rightColumnEl) as HTMLButtonElement;
    open.id = 'ed-help-open';
    open.type = 'button';
    open.textContent = '?';
    open.title = t('hud.help.openTitle');
    open.setAttribute('aria-label', t('hud.help.openTitle'));
    open.addEventListener('click', () => this.toggleHelp());
  }

  private refreshHelp(): void {
    const keys = this.root.querySelector('.ed-help-keys');
    if (keys) {
      keys.textContent = `${formatHotkeys('game', this.game.settings.hotkeys)} · ${formatHotkeys('camera', this.game.settings.hotkeys)}`;
    }
  }

  showTechTree(): void {
    const p = this.game.players[0];
    const civ = p?.civ;
    const allowedUnits = this.game.mission?.def.allowedUnits;
    openTechTree(
      this.root,
      () => {},
      civ
        ? {
            civ,
            period: this.game.settings.period,
            era: p.era,
            // The civic center is never placed but stands unless the mission opens base-less.
            canBuild: (kind) =>
              kind === BuildingKind.CENTER
                ? seatStartsWithBase(this.game.mission?.def.start, 0)
                : this.game.canBuildKind(kind),
            canTrain: (kind) => !allowedUnits || allowedUnits.includes(kind),
            canResearch: (techId) => this.game.canResearchTech(techId),
            buildingName: (kind) => this.game.buildingName(kind),
            buildingIcon: (kind) => this.game.buildingIcon(kind),
            unitName: (kind) => this.game.unitName(kind),
          }
        : undefined,
    );
  }

  /** Show/hide the in-match shortcut panel (?). */
  toggleHelp(): void {
    this.root.classList.toggle('help-collapsed');
  }

  private buildFps(): void {
    const fps = this.el('div', '');
    fps.id = 'ed-fps';
    fps.textContent = '60 FPS';
    fps.style.display = 'none';
    this.fpsEl = fps;
  }
  private fpsEl!: HTMLElement;
  private showFps = false;

  /** Debug performance overlay (enabled with `?fps=1`; see `main.ts`). */
  setShowFps(on: boolean): void {
    this.showFps = on;
    this.fpsEl.style.display = on ? '' : 'none';
  }

  showToast(msg: string, type: 'info' | 'success' | 'warning' | 'error' | 'danger' = 'info'): void {
    const key = type + '|' + msg;
    const existing = this.toasts.get(key);
    const entry =
      existing && existing.el.isConnected ? existing : { el: this.el('div', 'ed-toast ' + type), count: 0, timer: 0 };
    entry.count++;
    entry.el.textContent = entry.count > 1 ? `${msg} ×${entry.count}` : msg;
    window.clearTimeout(entry.timer);
    entry.timer = window.setTimeout(() => {
      // A newer toast may have reused this key while the old one was being replaced.
      if (this.toasts.get(key) === entry) this.dismissToast(key);
    }, TOAST_LIFETIME);
    // The most recently refreshed toast sits at the bottom, so the cap drops the least recent one.
    this.toasts.delete(key);
    this.toasts.set(key, entry);
    this.toastsEl.appendChild(entry.el);
    while (this.toasts.size > MAX_TOASTS) {
      const oldest = this.toasts.keys().next().value;
      if (oldest === undefined) break;
      this.dismissToast(oldest, true);
    }
    this.trimToasts();
  }

  /** Keep the DOM stack at `MAX_TOASTS`, dropping faded nodes that are no longer tracked. */
  private trimToasts(): void {
    const live = new Set([...this.toasts.values()].map((entry) => entry.el));
    for (const el of [...this.toastsEl.children]) {
      if (this.toastsEl.children.length <= MAX_TOASTS) break;
      if (!live.has(el as HTMLElement)) el.remove();
    }
  }

  /** Remove a toast now (`immediate`) or after its fade. */
  private dismissToast(key: string, immediate = false): void {
    const entry = this.toasts.get(key);
    if (!entry) return;
    this.toasts.delete(key);
    window.clearTimeout(entry.timer);
    if (immediate) {
      entry.el.remove();
      return;
    }
    entry.el.style.transition = 'opacity 0.4s';
    entry.el.style.opacity = '0';
    window.setTimeout(() => {
      entry.el.remove();
      this.trimToasts();
    }, 400);
  }

  showEraBanner(era: Era): void {
    const def = ERA_DEFS[era];
    this.bannerEl.querySelector('.years')!.textContent = def.years;
    this.bannerEl.querySelector('.name')!.textContent = def.name;
    this.bannerEl.classList.remove('show');
    void (this.bannerEl as HTMLElement).offsetWidth;
    this.bannerEl.classList.add('show');
  }

  setPaused(p: boolean): void {
    if (this.pauseBtn) {
      this.pauseBtn.textContent = p ? '▶' : '⏸';
      this.pauseBtn.setAttribute('aria-pressed', String(p));
      this.pauseBtn.title = t(p ? 'hud.topbar.resumeTitle' : 'hud.topbar.pauseTitle');
      this.pauseBtn.setAttribute('aria-label', this.pauseBtn.title);
    }
    const existing = document.getElementById('ed-paused');
    if (existing) existing.remove();
    if (!p) return;
    const ov = this.el('div', 'ed-overlay');
    ov.id = 'ed-paused';
    const panel = this.el('div', 'ed-panel ed-pause-panel', ov);
    panel.innerHTML = `<h2>${t('hud.pause.title')}</h2><div class="sub">${t('hud.pause.sub')}</div>`;
    const list = this.el('div', 'ed-pause-actions', panel);
    const add = (cls: string, label: string, onClick: () => void): HTMLButtonElement => {
      const btn = this.el('button', cls, list) as HTMLButtonElement;
      btn.type = 'button';
      btn.textContent = label;
      btn.addEventListener('click', onClick);
      return btn;
    };
    add('ed-primary', t('hud.pause.resume'), () => this.game.togglePause());
    // Anything that drops the match in progress asks first: the first click only arms the button.
    const confirmable = (
      cls: string,
      label: string,
      confirmLabel: string,
      onConfirm: () => void,
    ): HTMLButtonElement => {
      let armed = false;
      const btn = add(cls, label, () => {
        if (!armed) {
          armed = true;
          btn.textContent = confirmLabel;
          return;
        }
        onConfirm();
      });
      return btn;
    };
    const load = confirmable('ed-ghostbtn', t('hud.pause.load'), t('hud.pause.loadConfirm'), () =>
      this.game.loadMatch(),
    );
    load.disabled = !hasSave();
    const save = add('ed-ghostbtn', t('hud.pause.save'), () => {
      if (this.game.saveMatch()) {
        this.showToast(t('hud.toast.saved'), 'success');
        load.disabled = false;
      } else this.showToast(t('hud.toast.saveFailed'), 'error');
    });
    list.insertBefore(save, load);
    add('ed-ghostbtn', t('hud.techTree.title'), () => this.showTechTree());
    add('ed-ghostbtn', t('hud.pause.options'), () => this.showOptions());
    confirmable('ed-ghostbtn ed-pause-mainmenu', t('hud.pause.mainMenu'), t('hud.pause.mainMenuConfirm'), () => {
      this.game.saveRecording();
      location.href = location.pathname;
    });
    add('ed-ghostbtn ed-pause-quit', t('hud.pause.quit'), () => this.abandonMatch());
  }

  /** True if a modal menu is open (other than the pause panel). */
  hasBlockingOverlay(): boolean {
    if (this.farewell?.isOpen()) return true;
    if (this.isMissionCardOpen() || this.isObjectivesOpen()) return true;
    return [...this.root.querySelectorAll('.ed-overlay')].some(
      (o) => o.id !== 'ed-paused' && !o.classList.contains('hidden'),
    );
  }

  /**
   * An opaque full-screen overlay (`ed-epic`: the title and campaign menus, the mission briefing) covers the
   * whole world, so the frame need not draw it.
   */
  isWorldCovered(): boolean {
    for (const o of this.root.querySelectorAll('.ed-overlay.ed-epic')) {
      if (!o.classList.contains('hidden')) return true;
    }
    return false;
  }

  isPauseMenuOpen(): boolean {
    return !!document.getElementById('ed-paused');
  }

  /**
   * True if the pointer is over a HUD panel or control (not the game view). `#ui-root` is
   * `pointer-events:none`, so `elementFromPoint` only sees real controls; the persistent panels
   * are hit-tested by their rects because their backgrounds and gaps would otherwise leak through.
   */
  isPointerOverUi(x: number, y: number): boolean {
    for (const panel of this.edgeGuardEls) {
      const r = panel.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    const el = document.elementFromPoint(x, y);
    return !!el && this.root.contains(el);
  }

  private farewell: FarewellTour | null = null;
  /** What waits for the narrator to finish (the farewell), or null. */
  private afterDialogue: (() => void) | null = null;

  /** Go over what the player raised, at the reader's pace whatever speed the match runs at, then `done`. */
  playFarewell(shots: readonly FarewellShot[], done: () => void): void {
    // The line that closes the story is read before the camera leaves.
    if (this.game.loop.isRunning && this.dialogue.keepClosing()) {
      this.renderDialogue();
      this.afterDialogue = () => this.playFarewell(shots, done);
      return;
    }
    const { loop, camera, runtime, settings } = this.game;
    const { speed } = loop;
    const fog = settings.fogOfWar;
    loop.setSpeed(1);
    // There is nothing left to scout: the whole valley is seen clear.
    if (fog) runtime.setFogOfWar(false);
    this.clearOverlays();
    this.setMenuOpen(true);
    this.root.classList.add('farewell');
    const fly = (shot: FarewellShot, seconds: number): void => camera.flyTo(shot.x, shot.z, shot.zoom, seconds, false);
    this.farewell = new FarewellTour(this.root, shots, fly, () => {
      this.farewell = null;
      loop.setSpeed(speed);
      if (fog) runtime.setFogOfWar(true);
      this.root.classList.remove('farewell');
      this.setMenuOpen(false);
      done();
    });
  }

  showVictory(victory: boolean, winText?: string, loseText?: string): void {
    this.game.loop.stop();
    this.clearOverlays();
    const ov = this.el('div', 'ed-overlay');
    const panel = this.el('div', 'ed-panel ed-epilogue', ov);
    const p = this.game.players[0];
    const mis = this.game.mission?.def;
    const edu = mis ? getEducational(mis.id) : undefined;
    const campaign = mis ? getCampaignForMission(mis.id) : undefined;
    if (victory && mis?.epilogueImage) {
      ov.style.background = `linear-gradient(180deg, rgba(6,8,12,.55), rgba(6,8,12,.86)), url("${publicAsset(mis.epilogueImage)}") center / cover`;
    }
    const outcomeTitle =
      victory && mis?.outcome === 'resistencia'
        ? t('hud.victory.resistance')
        : victory && mis?.outcome === 'retirada'
          ? t('hud.victory.retreat')
          : null;
    const title = outcomeTitle ?? (victory ? t('hud.victory.title') : t('hud.victory.defeat'));
    const hasEpilogue = victory && !!edu?.epilogue;
    // The mission's `victory` line and the educational epilogue often say the same thing; keep the
    // result sentence when it adds information, and drop it only when the epilogue already carries it.
    const duplicateResult = hasEpilogue && !!winText && textOverlap(winText, edu!.epilogue!) >= 0.5;
    const sub = duplicateResult
      ? ''
      : winText && loseText
        ? victory
          ? winText
          : loseText
        : victory
          ? t('hud.victory.win')
          : t('hud.victory.lose');
    const epilogue = hasEpilogue
      ? `<div class="ed-hist"><b style="color:var(--gold)">${t('hud.victory.epilogue')}</b> ${edu.epilogue}</div>
           <div class="ed-note" style="font-size:12px;color:var(--text-dim);margin-bottom:12px">
             ${t('hud.victory.epilogueHint')}
           </div>`
      : '';
    const after = victory ? (this.game.mission?.aftermath() ?? []) : [];
    const aftermath = after.length
      ? `<div class="ed-hist" data-testid="aftermath"><b style="color:var(--gold)">${t('hud.victory.aftermath')}</b> ${after
          .map(escapeHtml)
          .join(' ')}</div>`
      : '';
    const optional = victory
      ? (this.game.mission?.activeObjectives ?? []).filter(
          // A quake or a rain that ran its course is not something the player achieved.
          ({ def, state }) => def.optional && !def.unlisted && def.kind !== 'wait' && state !== 'pendiente',
        )
      : [];
    const optionalSummary = optional.length
      ? `<div class="ed-hist" style="padding:8px 0"><b style="color:var(--gold)">${t('hud.victory.optional')}</b><br>${optional
          .map(
            ({ def, state }) =>
              `${state === 'completed' ? '✔' : state === 'failed' ? '✖' : '○'} ${escapeHtml(def.title)}`,
          )
          .join('<br>')}</div>`
      : '';
    this.game.matchStats.captureNow(this.game.players, this.game.units.values(), this.game.buildings.values());
    const peaceful = mis?.enemy.active === false;
    const commonStats = `${t('hud.victory.created', { count: p?.stats.created ?? 0 })}<br>
         ${t('hud.victory.period', { period: getPeriod(this.game.settings.period).name })}`;
    const documentedEnding = victory && !!mis?.outcome;
    const stats = documentedEnding
      ? commonStats
      : peaceful
        ? `${t('hud.victory.heritage', { count: this.game.getVisitedHeritage().length })}<br>${commonStats}`
        : `${t('hud.victory.kills', { count: p?.kills ?? 0 })}<br>${commonStats}`;
    if (victory && mis) this.saveCampaignProgress(mis.id);
    const next = victory ? nextReleasedMission(mis?.id ?? '') : undefined;
    const chapterEnd = victory && campaign && campaign.releasedMissionIds.includes(mis?.id ?? '') && !next;
    const chapterIndex = campaign ? CAMPAIGNS.findIndex((c) => c.id === campaign.id) : -1;
    const ordinalKey = chapterIndex >= 0 && chapterIndex < ORDINAL_KEYS.length ? ORDINAL_KEYS[chapterIndex] : null;
    const chapterEndText = ordinalKey
      ? t('hud.victory.chapterEnd', { ordinal: t(ordinalKey) })
      : t('hud.victory.chapterEndGeneric');
    panel.innerHTML = `
      <div class="ed-menu-kicker">${campaign ? campaign.title.toUpperCase() : t('app.series')}${mis ? ` · ${mis.subtitle}` : ''}</div>
      <h2 class="epilogue-title ${victory ? 'win' : 'lose'}">${title}</h2>
      ${sub ? `<div class="sub" style="white-space:pre-line;line-height:1.6">${sub}</div>` : ''}
      ${epilogue}
      ${aftermath}
      ${optionalSummary}
      <div style="font-size:12px;color:var(--text-dim);line-height:1.7;margin-bottom:14px">${stats}</div>
      <div id="ed-stats-panel" class="ed-stats"></div>
      ${chapterEnd ? `<div class="ed-hist" style="border-left:3px solid var(--gold);padding-left:12px"><b style="color:var(--gold)">${chapterEndText}</b> ${t('hud.victory.chapterEndHint')}</div>` : ''}
    `;
    const statsRoot = panel.querySelector<HTMLElement>('#ed-stats-panel');
    if (statsRoot) {
      // A mission without an active enemy has no rival to compare against: the empty "(IA)" column
      // only made it look like a player who did nothing (issue 403).
      const compared = peaceful ? this.game.players.filter((player) => player.id === 0) : this.game.players;
      mountMatchStats(
        statsRoot,
        this.game.matchStats.samples,
        compared.map((player) => ({
          id: player.id,
          name: player.name,
          civ: player.civ,
          colorHex: player.colorHex,
        })),
        {
          playerId: 0,
          combat: !peaceful && !documentedEnding,
          eraLabel: mis?.statsPeriod ? getPeriod(mis.period)?.name : undefined,
        },
      );
    }
    const row = this.el('div', 'row', panel);
    if (next) {
      const nextButton = this.el('button', 'ed-primary', row);
      nextButton.textContent = t('hud.victory.continue', { title: next.title });
      nextButton.addEventListener('click', () => {
        this.game.settings.missionId = next.id;
        this.game.resetGame();
      });
    } else if (victory && campaign) {
      if (chapterEnd && campaign.ending) {
        const ending = this.el('button', 'ed-primary', row);
        ending.textContent = t('hud.victory.ending');
        ending.dataset.ending = campaign.id;
        ending.addEventListener('click', () => this.playCampaignEnding(campaign.id));
      }
      const hub = this.el('button', chapterEnd && campaign.ending ? 'ed-ghostbtn' : 'ed-primary', row);
      hub.textContent = t('hud.victory.backCampaigns');
      hub.addEventListener('click', () => {
        this.setMenuOpen(true);
        this.showCampaignHub();
      });
    }
    if (victory && this.game.mission?.city?.active && !this.game.mission.city.def.abandoned) {
      const stay = this.el('button', 'ed-ghostbtn', row);
      stay.textContent = t('hud.victory.stay');
      stay.dataset.stay = '';
      stay.addEventListener('click', () => {
        this.clearOverlays();
        this.game.runtime.stayInCity();
      });
    }
    const again = this.el('button', next || (victory && campaign) ? 'ed-ghostbtn' : 'ed-primary', row);
    again.textContent = t('hud.victory.playAgain');
    again.addEventListener('click', () => this.game.resetGame());
    const menu = this.el('button', 'ed-ghostbtn', row);
    menu.textContent = t('hud.victory.mainMenu');
    menu.addEventListener('click', () => {
      location.href = location.pathname + '?menu=1';
    });
    const replay = this.game.lastReplay;
    if (replay) {
      const replayRow = this.el('div', 'row', panel);
      const watch = this.el('button', 'ed-ghostbtn', replayRow);
      watch.textContent = t('hud.victory.watchReplay');
      watch.dataset.statsReplay = 'watch';
      watch.addEventListener('click', () => {
        if (!saveReplay(replay)) {
          this.showToast(t('hud.victory.replayOpenFailed'), 'error');
          return;
        }
        location.href = location.pathname + '?replay=1';
      });
      const save = this.el('button', 'ed-ghostbtn', replayRow);
      save.textContent = t('hud.victory.saveReplay');
      save.dataset.statsReplay = 'save';
      save.addEventListener('click', () => {
        const saved = saveReplay(replay);
        this.showToast(
          saved ? t('hud.victory.replaySaved') : t('hud.victory.replaySaveFailed'),
          saved ? 'success' : 'error',
        );
      });
    }
  }

  private deliverySignature(heritageId: HeritageBuildingId): string {
    // The barter button follows how many merchants there are and how many already trade.
    const merchants = this.game.mission?.barterFor(heritageId) ? this.game.merchantCount(heritageId) : null;
    const barter = merchants ? `:m${merchants.total}/${merchants.trading}` : '';
    const delivery = this.game.mission?.activeDeliveryFor(heritageId);
    if (!delivery) return barter;
    // The gate includes the worker proximity and the shortfall, so the button re-enables as soon
    // as a worker arrives or the stock is topped up (issue 387).
    const gate = this.game.deliveryGate(heritageId);
    const state = gate.ok ? 'ok' : `${gate.reason}:${gate.missing}`;
    // A craft basket changes as each workshop good appears, even when the missing total repeats.
    const goods = gate.goods?.length ? `:${gate.goods.map((g) => `${g.good}${g.have}/${g.need}`).join(',')}` : '';
    return `:d${delivery.def.id}=${delivery.delivered}:g${state}${goods}${barter}`;
  }

  /** Chapter card between the acts of one mission; the mission clock waits while it is open. */
  showActCard(kicker: string, title: string, text: string, image?: string, closing?: ActClosing): void {
    this.dialogue.startAct();
    this.showChapterCard(kicker, title, text, false, image, closing);
  }

  /** Take leave of an act and name the next on the plaque under the top bar while play goes on; the narrator tells it. */
  showActPlaque(kicker: string, title: string, closing?: ActClosing): void {
    this.dialogue.startAct();
    if (closing) {
      closeAct(this.objBannerQueue, {
        kind: 'close',
        title: closing.text,
        kicker: t('hud.act.closed', { act: closing.act }),
        basis: closing.basis,
      });
      // The goal that ended the act has just sounded: its line would only hold this one back.
      if (this.objBanner && this.objBanner.kind !== 'failed') this.hideObjectiveBanner();
    }
    this.renderDialogue();
    this.objBannerQueue.push({ kind: 'act', title, kicker });
    this.nextObjectiveBanner();
  }

  /** A mission's narrated intro (per-beat backdrops), then `done` (the briefing). */
  playMissionIntro(mis: MissionDef, done: () => void): void {
    const beats = mis.intro ?? [];
    if (!beats.length) {
      done();
      return;
    }
    // The world waits behind the intro, as it does behind the briefing (the mission clock must not run).
    if (!this.game.getPaused()) this.game.togglePause();
    this.game.audio.cinematicSting?.();
    if (mis.introStyle === 'cinema') {
      const terrain = this.game.terrain;
      new CinemaIntro(this.root, {
        beats,
        series: mis.title,
        finalLabel: t('hud.cinematic.toBriefing'),
        terrain: {
          size: terrain.size,
          heightAt: (x, z) => terrain.getHeight(x, z),
          waterLevel: terrain.data.waterLevel,
        },
        onDone: done,
      });
      return;
    }
    new CinematicPlayer(this.root, {
      beats,
      background: MENU_BACKDROP,
      kicker: mis.title.toUpperCase(),
      finalLabel: t('hud.cinematic.toBriefing'),
      onDone: done,
    });
  }

  /** Whether the map has a node of this kind (cached per match: nodes never appear later). */
  private resourceOnMap(kind: string): boolean {
    let cached = this.resourceKinds;
    if (!cached || cached.match !== this.game) {
      const kinds = new Set<string>();
      for (const n of this.game.resourceNodes.values()) kinds.add(n.kind);
      cached = this.resourceKinds = { match: this.game, kinds };
    }
    return cached.kinds.has(kind);
  }

  private resourceKinds: { match: unknown; kinds: Set<string> } | null = null;

  /** True while the chapter card is on screen (its absence means the mission may advance). */
  isMissionCardOpen(): boolean {
    return this.missionCard !== null && this.missionCard.isConnected;
  }

  /** Chapter title card shown over the opening camera flight. */
  private showMissionTitle(mis: MissionDef): void {
    const [year, place] = mis.subtitle.split('·').map((part) => part.trim());
    this.showChapterCard(
      `${year ?? ''}${place ? ` · ${place}` : ''}`,
      mis.title,
      mis.history.split('\n')[0] ?? '',
      true,
    );
  }

  private showChapterCard(
    kicker: string,
    title: string,
    text: string,
    autoDismiss: boolean,
    image?: string,
    closing?: ActClosing,
  ): void {
    this.missionCard?.remove();
    const card = this.el('div', 'ed-mission-card');
    if (image) {
      card.classList.add('with-art');
      card.style.backgroundImage = `linear-gradient(180deg, rgba(3,6,9,.18), rgba(3,6,9,.08) 45%, rgba(3,6,9,.35)), url("${publicAsset(image)}")`;
    }
    card.innerHTML = `
      <div class="inner">
        ${closing ? `<div class="closing"><b>${t('hud.act.closed', { act: closing.act })}</b><p>${closing.text}</p><i>${closing.basis}</i></div>` : ''}
        <div class="year">${kicker}</div>
        <h2>${title}</h2>
        <div class="place">${text}</div>
        <div class="hint">${t('hud.missionCard.hint')}</div>
      </div>
    `;
    this.missionCard = card;
    this.renderDialogue();
    const dismiss = () => {
      card.remove();
      if (this.missionCard === card) this.missionCard = null;
      this.renderDialogue();
    };
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', t('hud.missionCard.aria'));
    card.addEventListener('click', dismiss);
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }
    });
    card.focus();
    if (autoDismiss && new URLSearchParams(location.search).get('cardhold') !== '1') window.setTimeout(dismiss, 15000);
  }

  /** Leave the match (respects the active campaign). */
  abandonMatch(): void {
    // The mission is already won: leaving the city is no defeat.
    if (this.game.mission?.staying) {
      location.href = location.pathname + '?menu=1';
      return;
    }
    this.game.saveRecording();
    if (this.game.mission) {
      this.game.missionEnd(false);
    } else {
      this.game.loop.stop();
      this.showVictory(false);
    }
  }

  // --- panels ---

  /** The selection card: framed portrait, title (with `vitals`, e.g. a health bar, under it) and body. */
  private setDesc(icon: string, title: string, subtitle: string, vitals = ''): void {
    this.descEl.innerHTML = `<div class="ed-desc-head"><span class="ed-desc-portrait">${icon}</span><div class="ed-desc-id"><h3>${title}</h3>${vitals}</div></div><div class="ed-desc-text">${subtitle}</div>`;
  }

  private clearGrid(): void {
    this.gridEl.innerHTML = '';
  }

  private applyHotkey(el: HTMLElement, binding: HotkeyBinding): void {
    // Decorative chips opt out with `null` so they neither take a slot nor show a key (the
    // heritage «Certeza» card used to eat Q). Real commands keep their slot when disabled,
    // so keys stay stable as stock changes (issue 387).
    if (!binding) return;
    const action = typeof binding === 'string' ? binding : this.claimCommandSlot(binding.slot);
    if (!action) return;
    if (typeof binding === 'string') el.dataset.command = action;
    const key = keyFor(action, this.game.settings.hotkeys);
    if (!key) return;
    el.dataset.hotkey = key;
    const label = document.createElement('span');
    label.className = 'ed-hotkey';
    label.textContent = key === ' ' ? '␣' : key.toUpperCase();
    el.appendChild(label);
  }

  /** First free generic slot at or after `preferred`, so a new card never moves the others. */
  private claimCommandSlot(preferred: number): HotkeyAction | null {
    for (let i = 0; i < COMMAND_SLOT_COUNT; i++) {
      const slot = (preferred + i) % COMMAND_SLOT_COUNT;
      if (this.commandSlots.has(slot)) continue;
      this.commandSlots.add(slot);
      return `command${slot + 1}` as HotkeyAction;
    }
    return null;
  }

  /** Run the visible command card/button bound to a key. */
  triggerHotkey(key: string): boolean {
    if (!key) return false;
    const el = this.root.querySelector<HTMLElement>(`[data-hotkey="${window.CSS.escape(key)}"]`);
    if (!el || el.classList.contains('disabled')) return false;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    return true;
  }

  /** The card's accent: economic for civilians, military for combatants (a worker is not a soldier). */
  private cardCategory(kind: UnitKind): string {
    return isCivilianKind(kind) ? 'econ' : 'mil';
  }

  /** The same key and tutorial token for a build card wherever it is drawn (worker menu or centre). */
  private buildCardBinding(kind: BuildingKind): { hotkey: HotkeyBinding; tutorial: string } {
    return {
      hotkey:
        kind === BuildingKind.HOUSE
          ? 'buildHouse'
          : kind === BuildingKind.FARM
            ? 'buildFarm'
            : { slot: BUILDABLE_KINDS.indexOf(kind) },
      tutorial: tutorialTarget.build(kind),
    };
  }

  private addCard(
    icon: string,
    name: string,
    costText: string,
    onClick: () => void,
    opts: {
      disabled?: boolean;
      afford?: boolean;
      cat?: string;
      progress?: number;
      hotkey?: HotkeyBinding;
      title?: string;
      tutorial?: string;
    } = {},
  ): HTMLElement {
    const card = this.el(
      'div',
      'ed-card' +
        (opts.disabled ? ' disabled' : '') +
        (opts.afford ? ' afford' : '') +
        (opts.cat ? ' cat-' + opts.cat : ''),
    );
    if (opts.title) card.title = opts.title;
    if (opts.tutorial) card.dataset.tutorial = opts.tutorial;
    card.innerHTML = `<span class="ic">${icon}</span><span class="nm">${name}</span><span class="cost">${costText}</span>`;
    if (opts.progress !== undefined) {
      card.classList.add('progress');
      card.innerHTML += `<div class="progbar" style="width:${Math.round(opts.progress * 100)}%"></div>`;
    }
    // pointerdown (not click): the panel may rebuild and would lose the click
    if (!opts.disabled) {
      card.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        this.game.audio.uiClick();
        onClick();
      });
    }
    this.applyHotkey(card, opts.hotkey ?? null);
    this.gridEl.appendChild(card);
    return card;
  }

  private addCommand(
    label: string,
    onClick: () => void,
    title = '',
    opts: { disabled?: boolean; hotkey?: HotkeyBinding; tutorial?: string } = {},
  ): void {
    const btn = this.el('button', 'ed-command') as HTMLButtonElement;
    btn.textContent = label;
    btn.title = title;
    if (opts.tutorial) btn.dataset.tutorial = opts.tutorial;
    if (opts.disabled) {
      btn.classList.add('disabled');
      btn.disabled = true;
    } else {
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        onClick();
      });
    }
    this.applyHotkey(btn, opts.hotkey ?? null);
    // No authored hint: show the key that was actually assigned instead of a stale literal.
    if (!title && btn.dataset.hotkey) btn.title = btn.dataset.hotkey.toUpperCase();
    this.commandsEl.appendChild(btn);
  }

  private costText(cost: Partial<Resources>, markMissing = false): string {
    const missing = new Set(
      markMissing ? this.game.missingResources(0, cost).map((m) => m.resource) : ([] as (keyof Resources)[]),
    );
    const parts: string[] = [];
    for (const k of RESOURCE_KEYS) {
      if (!cost[k] || cost[k]! <= 0) continue;
      const text = `${this.game.resourceInfo(k).icon}${cost[k]}`;
      parts.push(missing.has(k) ? `<span class="miss">${text}</span>` : text);
    }
    return parts.join(' ');
  }

  private canAfford(cost: Partial<Resources>): boolean {
    return this.game.canAfford(0, cost);
  }

  /** What a cost is missing from the player's stock, named for the card's tooltip. */
  private missingText(cost: Partial<Resources>): string {
    const missing = this.game
      .missingResources(0, cost)
      .map((m) => `${m.missing} ${this.game.resourceInfo(m.resource).name.toLowerCase()}`);
    return missing.length ? t('hud.build.missing', { list: missing.join(', ') }) : '';
  }

  private renderBottom(): void {
    const units = this.game.getSelectedUnits();
    const building = this.game.getSelectedBuilding();
    const heritage = this.game.getSelectedHeritage();
    // the command panel only appears with a selection (0 A.D.-style)
    if (units.length === 0 && !building && !heritage) {
      this.bottomEl.style.display = 'none';
      this.applyHudHint();
      return;
    }
    this.bottomEl.style.display = '';
    this.bottomEl.classList.toggle('is-heritage', units.length === 0 && !building && !!heritage);
    this.commandsEl.innerHTML = '';
    this.commandSlots.clear();

    if (units.length > 0) {
      this.renderUnitPanel(units);
    } else if (building && building.owner === 0) {
      this.renderBuildingPanel(building);
    } else if (building && building.owner !== 0) {
      this.setDesc(
        '🏰',
        this.game.buildingName(building.kind, building.owner),
        t('hud.heritage.enemyBase', { hp: Math.ceil(building.hp), maxHp: Math.ceil(building.maxHp) }),
      );
      this.clearGrid();
      this.addCommand(t('hud.heritage.attack'), () => this.orderAttackBuilding(building.id), '', {
        hotkey: NEXT_SLOT,
      });
    } else if (heritage) {
      this.renderHeritagePanel(heritage);
    }
    this.applyHudHint();
  }

  /** Water left for the fields of a canal network: connected plots, capacity and the resulting share. */
  private canalStatusLine(): string {
    const capacity = this.game.missionLayout?.canal?.capacity;
    if (!capacity) return '';
    const demand = this.game.runtime.canalDemand();
    const share = this.game.runtime.canalShare();
    return `<span class="ed-certainty">💧 ${t('hud.heritage.waterStatus', {
      demand,
      capacity,
      percent: Math.round(share * 100),
    })}</span>`;
  }

  /** Live state of the canal card: each gate, and whether it answers (the button label follows). */
  private canalCardKey(): string {
    const gate = this.game.canalGateState();
    const branches = (this.game.missionLayout?.canal?.branches ?? []).map((_, i) => {
      const s = this.game.branchGateState(i);
      return `${Number(s.open)}${s.blocked ?? ''}`;
    });
    return `:c${Number(gate.open)}${gate.blocked ?? ''}|${branches.join(',')}`;
  }

  /** A canal gate command: disabled with its reason when the gate would not answer. */
  private addGateCommand(
    state: CanalGateState,
    label: string,
    onToggle: () => void,
    lockedHint: string,
    slot: number,
    tutorial?: string,
  ): void {
    if (!state.blocked) {
      this.addCommand(label, onToggle, '', { hotkey: { slot }, tutorial });
      return;
    }
    const reason = state.blocked === 'crew' ? t('hud.heritage.gateNeedsUnit') : t('hud.heritage.gateLocked');
    const title = state.blocked === 'crew' ? t('hud.toast.gateNeedsUnit') : lockedHint;
    // A blocked action keeps its slot: the ones after it must not move when it becomes available.
    this.addCommand(`${label} · ${reason}`, () => {}, title, { disabled: true, hotkey: { slot }, tutorial });
  }

  private renderHeritagePanel(heritage: HeritageBuildingDef): void {
    const visited = this.game.isHeritageVisited(heritage.id);
    this.setDesc(
      '🏛️',
      heritage.name,
      `${heritage.sector} · ${heritage.role}<br><span style="color:var(--text-dim)">${heritage.summary}</span><br><span style="color:var(--text-dim);font-size:11px">${t('hud.heritage.source', { source: heritage.citation })}</span>` +
        // How sure the reconstruction is: a line of the card, not a command tile (long texts overflowed it).
        `<span class="ed-certainty">📚 <b>${t('hud.heritage.certainty', { confidence: heritage.confidence })}</b> · ${
          visited ? t('hud.heritage.fieldRecord') : t('hud.heritage.fieldCard')
        }</span>` +
        (heritage.operation === 'toggle-canal' ? this.canalStatusLine() : ''),
    );
    this.clearGrid();
    if (heritage.operation === 'toggle-canal') {
      const canal = this.game.missionLayout?.canal;
      this.addGateCommand(
        this.game.canalGateState(),
        this.game.isCanalOpen() ? t('hud.heritage.closeGate') : t('hud.heritage.openGate'),
        () => this.game.toggleCanal(),
        canal?.lockedHint ?? t('hud.toast.canalLocked'),
        HERITAGE_SLOT.gate,
        tutorialTarget.canal('gate'),
      );
      (canal?.branches ?? []).forEach((branch, i) => {
        const state = this.game.branchGateState(i);
        this.addGateCommand(
          state,
          t(state.open ? 'hud.heritage.closeBranch' : 'hud.heritage.openBranch', { name: branch.name }),
          () => this.game.toggleCanalBranch(i),
          branch.lockedHint ?? canal?.lockedHint ?? t('hud.toast.canalLocked'),
          HERITAGE_SLOT.branch + i,
        );
      });
    }
    // When the mission has an active hand-over at this monument, that button is the action: the
    // generic offer/trade button would repeat the same material with a different label.
    const delivery = this.game.mission?.activeDeliveryFor(heritage.id);
    if (heritage.operation === 'offer' && !delivery) {
      const amount = heritage.operationAmount ?? 50;
      const resource = heritage.operationResource ?? 'silver';
      this.addCommand(
        t('hud.heritage.offering', { amount, resource: this.game.resourceInfo(resource).name.toLowerCase() }),
        () => this.game.makeOffering(heritage.id),
        '',
        { hotkey: { slot: HERITAGE_SLOT.exchange } },
      );
    }
    if (heritage.operation === 'trade' && !delivery) {
      const amount = heritage.operationAmount ?? 50;
      const resource = heritage.operationResource ?? 'silver';
      this.addCommand(
        t('hud.heritage.trade', { amount, resource: this.game.resourceInfo(resource).name.toLowerCase() }),
        () => this.game.makeTrade(heritage.id),
        '',
        { hotkey: { slot: HERITAGE_SLOT.exchange } },
      );
    }
    // A barter partner (Lurihuasi): the store's merchants make the trips, the card only sends them.
    const barter = this.game.mission?.barterFor(heritage.id);
    if (barter?.resource && barter.returns) {
      const step = barter.step ?? 50;
      const merchants = this.game.merchantCount(heritage.id);
      const label = t('hud.heritage.barterButton', {
        amount: step,
        resource: this.game.resourceInfo(barter.resource).name.toLowerCase(),
        back: barterLabel(barterReturn(barter.returns, 1), barter.returnsName),
        trading: merchants.trading,
      });
      const progress = delivery ? ` · ${delivery.delivered}/${delivery.def.count ?? 0}` : '';
      if (merchants.total > merchants.trading) {
        this.addCommand(`${label}${progress}`, () => this.game.sendMerchants(heritage.id), '', {
          hotkey: { slot: HERITAGE_SLOT.exchange },
        });
      } else {
        const reason =
          merchants.total > 0
            ? t('hud.heritage.barterAllTrading')
            : hasRequiredTechs(UnitKind.MERCHANT, this.game.settings.period, this.game.players[0].techs)
              ? t('hud.heritage.barterNoMerchant')
              : t('hud.heritage.barterNoTech');
        this.addCommand(`${label}${progress} · ${reason}`, () => {}, '', {
          disabled: true,
          hotkey: { slot: HERITAGE_SLOT.exchange },
        });
      }
    }
    if (delivery && !delivery.def.returns) {
      const gate = this.game.deliveryGate(heritage.id);
      if (delivery.def.goods) {
        const goods = gate.goods ?? [];
        const label = t('hud.heritage.deliverGoods', {
          goods: goods.map((g) => this.goodName(g.good)).join(', '),
          done: delivery.delivered,
          total: 1,
        });
        if (gate.ok)
          this.addCommand(label, () => this.game.deliverToHeritage(heritage.id), '', {
            hotkey: { slot: HERITAGE_SLOT.delivery },
          });
        else {
          const short = goods.filter(isGoodShort).map((g) => this.goodName(g.good));
          const reason =
            gate.reason === 'away'
              ? t('hud.heritage.deliverAway')
              : t('hud.heritage.deliverGoodsMissing', { goods: short.join(', ') });
          this.addCommand(`${label} · ${reason}`, () => {}, '', {
            disabled: true,
            hotkey: { slot: HERITAGE_SLOT.delivery },
          });
        }
      } else if (delivery.def.resource) {
        const resource = delivery.def.resource;
        const label = t('hud.heritage.deliver', {
          amount: gate.amount,
          resource: this.game.resourceInfo(resource).name.toLowerCase(),
          done: delivery.delivered,
          total: delivery.def.count ?? 0,
        });
        if (gate.ok) {
          this.addCommand(label, () => this.game.deliverToHeritage(heritage.id), '', {
            hotkey: { slot: HERITAGE_SLOT.delivery },
          });
        } else {
          // Keep the amount/progress visible and append why the button cannot run.
          const reason =
            gate.reason === 'away'
              ? t('hud.heritage.deliverAway')
              : t('hud.heritage.deliverShort', {
                  amount: gate.missing,
                  resource: this.game.resourceInfo(resource).name.toLowerCase(),
                });
          this.addCommand(`${label} · ${reason}`, () => {}, '', {
            disabled: true,
            hotkey: { slot: HERITAGE_SLOT.delivery },
          });
        }
      }
    }
    // A project started from this card (Caral's works on the Pyramid Mayor): enabled once its
    // prerequisite (the materials in store) is met.
    for (const call of this.game.mission?.callableAt(heritage.id) ?? []) {
      const start = call.def.startsAt!;
      if (call.ready)
        this.addCommand(start.label, () => this.game.mission?.activateObjective(call.def.id), '', {
          hotkey: { slot: HERITAGE_SLOT.call },
          tutorial: tutorialTarget.heritage('start'),
        });
      else {
        // A technique still pending says which one; otherwise the work waits for the store's materials.
        const mission = this.game.mission;
        const before = mission?.def.objectives.find((o) => o.id === call.def.requires);
        const tech =
          before?.kind === 'research' && before.tech && mission?.getObjectiveState(before.id) !== 'completed'
            ? getTech(before.tech)
            : undefined;
        const reason = tech ? t('hud.heritage.startNeedsTech', { tech: tech.name }) : t('hud.heritage.startNotReady');
        this.addCommand(`${start.label} · ${reason}`, () => {}, '', {
          disabled: true,
          hotkey: { slot: HERITAGE_SLOT.call },
          tutorial: tutorialTarget.heritage('start'),
        });
      }
    }
    if (heritage.operation === 'assembly') {
      const state = this.game.getAssemblyState();
      if (state === 'pendiente' && this.game.canStartAssembly()) {
        this.addCommand(t('hud.heritage.assemblyCall'), () => this.game.startAssembly(), '', {
          hotkey: { slot: HERITAGE_SLOT.assembly },
        });
      } else if (state === 'activo') {
        this.addCommand(t('hud.heritage.assemblyActive'), () => {}, '', { hotkey: null });
      } else if (state === 'completed') {
        this.addCommand(t('hud.heritage.assemblyDone'), () => {}, '', { hotkey: null });
      }
    }
    this.addCommand(
      visited ? t('hud.heritage.visited') : t('hud.heritage.visit'),
      () => this.game.visitHeritage(heritage.id),
      '',
      { hotkey: { slot: HERITAGE_SLOT.visit } },
    );
  }

  /**
   * Rebuild the bottom panel only if its structure changed. Avoids recreating the nodes on
   * every tick (which used to lose card clicks) and the flicker.
   */
  private renderBottomIfChanged(): void {
    const key = this.bottomSignature();
    if (key === this.bottomKey) return;
    this.bottomKey = key;
    this.renderBottom();
  }

  /** Cheap signature of the state affecting the bottom panel (selection, queue, era, resources). */
  private bottomSignature(): string {
    const units = this.game.getSelectedUnits();
    const building = this.game.getSelectedBuilding();
    const heritage = this.game.getSelectedHeritage();
    const p = this.game.players[0];
    // resource bucket to refresh availability (afford) without recreating each frame
    const res = p ? RESOURCE_KEYS.map((k) => Math.floor(p.resources[k] / 25)).join(',') : '';
    const marketKey =
      building?.kind === BuildingKind.MARKET
        ? ['food', 'wood', 'stone']
            .map((r) => this.game.marketQuote(building.owner, r as keyof Resources, 'buy').silver)
            .join(',')
        : '';
    const farmKey = building?.isFarm
      ? (building.foodAmount <= 0 ? 'empty' : 'full') + (this.game.players[0]?.autoReplant === false ? '-' : '+')
      : '';
    const marketSilver = building?.kind === BuildingKind.MARKET ? Math.floor(p?.resources.silver ?? 0) : '';
    const unlocks = this.game.mission?.unlockedBuildingsKey() ?? '';
    const tail =
      '|e:' +
      (p?.era ?? 0) +
      '|ul:' +
      unlocks +
      '|res:' +
      res +
      '|af:' +
      this.affordSignature() +
      '|m:' +
      marketKey +
      '|f:' +
      farmKey +
      '|sv:' +
      marketSilver;
    if (units.length > 0) {
      const ids = units
        .map((u) => u.id)
        .sort((a, b) => a - b)
        .join(',');
      const one = units.length === 1 ? units[0]! : null;
      const live = one
        ? `|t:${one.orderQueue[0]?.kind ?? ''}:${one.orderQueue[0]?.entityId ?? ''}:${Math.floor(one.carryCountNow())}|hp:${Math.ceil(one.hp)}/${Math.ceil(one.maxHp)}|st:${one.combatStance}`
        : `|hp:${Math.ceil(units.reduce((sum, u) => sum + u.hp, 0))}/${Math.ceil(units.reduce((sum, u) => sum + u.maxHp, 0))}|st:${[...new Set(units.map((u) => u.combatStance))].sort().join('+')}`;
      const caller = units.find((u) => u.owner === 0 && heroCall(u.tag));
      return 'u:' + ids + live + (caller ? `|call:${Math.ceil(caller.callCooldown)}` : '') + tail;
    }
    if (building) {
      const hp = `${Math.ceil(building.hp)}/${Math.ceil(building.maxHp)}`;
      if (building.owner !== 0) return 'enemy:' + building.id + ':hp' + hp + tail;
      const workTurns =
        this.game.mission
          ?.workTurnsAt(building.kind)
          .map(({ def, state, ready }) => `${def.id}:${state}:${Number(ready)}`)
          .join(',') ?? '';
      const shop = this.game.mission?.city?.workshopAt(building.kind);
      return (
        'b:' +
        building.id +
        ':' +
        (building.constructionComplete ? 1 : 0) +
        ':hp' +
        hp +
        ':w' +
        workTurns +
        (shop ? `:c${shop.stock}${shop.idle ?? ''}${shop.pace}` : '') +
        this.homeSignature(building) +
        ':q' +
        building.productionQueue.map((q) => q.unit).join(',') +
        ':r' +
        building.researchQueue.map((q) => q.tech).join(',') +
        tail
      );
    }
    if (heritage)
      return (
        'h:' +
        heritage.id +
        (this.game.isHeritageVisited(heritage.id) ? ':v' : '') +
        (heritage.operation === 'toggle-canal' ? this.canalCardKey() : '') +
        // The call also waits for its prerequisite (Caral's walls), so its readiness redraws the card.
        (heritage.operation === 'assembly'
          ? ':a' + this.game.getAssemblyState() + Number(this.game.canStartAssembly())
          : '') +
        this.deliverySignature(heritage.id) +
        (this.game.mission?.callableAt(heritage.id) ?? []).map((c) => `:s${c.def.id}${Number(c.ready)}`).join('') +
        tail
      );
    return 'idle' + tail;
  }

  /** Worker build cards the panel draws (the affordability signature follows the same list). */
  private workerBuildKinds(): BuildingKind[] {
    return BUILDABLE_KINDS.filter((kind) => this.game.canBuildKind(kind));
  }

  /** The centre's quick-build cards. */
  private centreBuildKinds(): BuildingKind[] {
    return [BuildingKind.HOUSE, BuildingKind.FARM].filter((kind) => this.game.canBuildKind(kind));
  }

  /**
   * Affordability bits of the cards the bottom panel draws: the resource bucket alone is too coarse
   * to flip a card exactly when the stock crosses its cost.
   */
  private affordSignature(): string {
    const units = this.game.getSelectedUnits();
    const building = this.game.getSelectedBuilding();
    const bit = (cost: Partial<Resources>): string => (this.canAfford(cost) ? '1' : '0');
    let key = '';
    if (units.length > 0 && units.every((u) => u.kind === UnitKind.WORKER)) {
      key +=
        'w' +
        this.workerBuildKinds()
          .map((kind) => bit(this.game.playerBuildingStats(kind).cost))
          .join('');
    }
    if (building && building.owner === 0) {
      if (building.kind === BuildingKind.CENTER) {
        key +=
          'c' +
          this.centreBuildKinds()
            .map((kind) => bit(this.game.playerBuildingStats(kind).cost))
            .join('');
      }
      if (building.isFarm && building.foodAmount <= 0) key += 'r' + bit(FARM_REPLANT_COST);
    }
    return key;
  }

  /** A workshop turn's price line: duration, stored materials and the upkeep while it runs. */
  private workTurnCost(o: ObjectiveDef): string {
    const parts: string[] = [];
    if (o.time) parts.push(`${o.time} s`);
    for (const [resource, amount] of Object.entries(o.consume?.materials ?? {}) as [keyof Resources, number][]) {
      parts.push(`${amount} ${this.game.resourceInfo(resource).name}`);
    }
    if (o.consume) {
      parts.push(`${o.consume.perSecond} ${this.game.resourceInfo(o.consume.resource).name}/s`);
    }
    return parts.join(' · ');
  }

  /** Redraws a dwelling's card when its level, its needs or a tenth of its progress changes. */
  private homeSignature(b: Building): string {
    const home = this.game.mission?.city?.homes.stateOf(b);
    if (!home) return '';
    return `:h${home.level}${Math.floor(home.progress * 10)}${Number(home.failing)}${Number(home.empty)}${home.checks.map((c) => (c.later ? 2 : Number(c.ok))).join('')}`;
  }

  /** A living city's dwelling: who lives in it, and what the next level still asks for. */
  private homeDesc(b: Building): string {
    const home = this.game.mission?.city?.homes.stateOf(b);
    if (!home) return '';
    if (home.empty)
      return `<br><b>${home.def.icon} ${home.def.name}</b><br><span style="color:var(--red)">${t('city.home.empty')}</span>`;
    const needs = home.checks
      .map((c) => {
        const text = this.homeNeedText(c.need);
        return c.later ? `○ ${t('city.home.need.later', { need: text })}` : `${c.ok ? '✓' : '✗'} ${text}`;
      })
      .join(' · ');
    const goal = home.next
      ? `${t('city.home.next', { name: home.next.name, count: home.next.families })} ${t('city.home.progress', { percent: Math.floor(home.progress * 10) * 10 })}`
      : t('city.home.finest');
    return (
      `<br><b>${home.def.icon} ${home.def.name}</b> · ${t('city.home.lodges', { count: home.def.families })}` +
      `<br>${goal}<br>${needs}${home.failing ? `<br><span style="color:var(--red)">${t('city.home.failing')}</span>` : ''}`
    );
  }

  private homeNeedText(need: HomeNeed): string {
    const words = need === 'household' ? this.game.mission?.city?.def.words?.household : undefined;
    return words ? words.label.toLowerCase() : t(`city.home.need.${need}`);
  }

  private placementHint: HTMLElement | null = null;

  /** Beside the cursor while a dwelling is placed: what that spot has around it. */
  showPlacementHint(kind: BuildingKind, x: number, z: number, at: { x: number; y: number }): void {
    const homes = kind === BuildingKind.HOUSE ? this.game.mission?.city?.homes : undefined;
    if (!homes) return;
    this.placementHint ??= this.el('div', 'ed-place-hint', this.root);
    const line = (ok: boolean, text: string) => `<div class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${text}</div>`;
    const water = homes.nearWater(x, z);
    const dry = homes.def.waterReach === undefined ? 'city.home.site.noRiver' : 'city.home.site.noWater';
    // A building that opens later in the mission is told as news to come, not as a fault of the spot.
    const built = (
      need: HomeBuiltNeed,
      near: boolean,
      texts: Record<HomeProvider | 'near', Parameters<typeof t>[0]>,
    ) => {
      if (near) return line(true, t(texts.near));
      const provider = homes.provider(need);
      return provider === 'locked' ? `<div class="later">○ ${t(texts.locked)}</div>` : line(false, t(texts[provider]));
    };
    const html =
      line(water, t(water ? 'city.home.site.water' : dry)) +
      built('workshop', homes.nearWorkshop(x, z), {
        near: 'city.home.site.workshop',
        locked: 'city.home.site.workshopLater',
        unbuilt: 'city.home.site.workshopUnbuilt',
        standing: 'city.home.site.noWorkshop',
      }) +
      (homes.def.fireReach
        ? built('fire', homes.nearFire(x, z), {
            near: 'city.home.site.fire',
            locked: 'city.home.site.fireLater',
            unbuilt: 'city.home.site.fireUnbuilt',
            standing: 'city.home.site.noFire',
          })
        : '');
    if (this.placementHint.innerHTML !== html) this.placementHint.innerHTML = html;
    // On the other side of the cursor near the right and bottom edges.
    const { offsetWidth: w, offsetHeight: h } = this.placementHint;
    const left = at.x + 22 + w > window.innerWidth ? at.x - 22 - w : at.x + 22;
    const top = at.y + 18 + h > window.innerHeight ? at.y - 18 - h : at.y + 18;
    this.placementHint.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  hidePlacementHint(): void {
    this.placementHint?.remove();
    this.placementHint = null;
  }

  /** What keeps a living city's workshop idle. */
  private workshopStatus(idle: NonNullable<CityWorkshopState['idle']>): string {
    if (idle === 'paused' || idle === 'full' || idle === 'hungry') return t(`city.workshop.${idle}`);
    if (typeof idle === 'object') return t('city.workshop.short', { resource: this.goodName(idle.good).toLowerCase() });
    return t('city.workshop.short', { resource: this.game.resourceInfo(idle).name.toLowerCase() });
  }

  /** What a piece takes: other workshops' pieces first, then materials. */
  private workshopCost(work: CityWorkshopState['def']): string {
    const pieces = Object.entries(work.uses ?? {}).map(([good, n]) => `${n} ${this.goodName(good).toLowerCase()}`);
    return [...pieces, ...(Object.keys(work.cost).length ? [this.costText(work.cost)] : [])].join(' · ');
  }

  /** Update the bottom panel progress bars in place (without recreating nodes). */
  private updateBottomProgress(): void {
    const b = this.game.getSelectedBuilding();
    if (!b || b.owner !== 0) return;
    const buildBar = this.gridEl.querySelector('[data-build-card] .progbar') as HTMLElement | null;
    if (buildBar) {
      const pct = Math.round(b.buildRatio * 100);
      buildBar.style.width = pct + '%';
      const cost = buildBar.parentElement?.querySelector('.cost');
      if (cost) cost.textContent = `${pct}%`;
    }
    this.gridEl.querySelectorAll('[data-prod-idx]').forEach((el) => {
      const idx = Number((el as HTMLElement).dataset.prodIdx);
      const item = b.productionQueue[idx];
      if (!item) return;
      const pct = Math.round(item.progress * 100);
      const bar = el.querySelector('.progbar') as HTMLElement | null;
      if (bar) bar.style.width = pct + '%';
      const cost = el.querySelector('.cost');
      if (cost) cost.textContent = `${pct}% ✖`;
    });
    this.gridEl.querySelectorAll('[data-research-idx]').forEach((el) => {
      const item = b.researchQueue[Number((el as HTMLElement).dataset.researchIdx)];
      if (!item) return;
      const pct = Math.round(item.progress * 100);
      const bar = el.querySelector('.progbar') as HTMLElement | null;
      if (bar) bar.style.width = pct + '%';
      const cost = el.querySelector('.cost');
      if (cost) cost.textContent = `${pct}%`;
    });
    const shop = this.game.mission?.city?.workshopAt(b.kind);
    const shopBar = shop && (this.gridEl.querySelector('[data-city-good] .progbar') as HTMLElement | null);
    if (shopBar) shopBar.style.width = `${Math.round(shop.progress * 100)}%`;
    this.gridEl.querySelectorAll('[data-work-id]').forEach((el) => {
      const progress = this.game.mission?.getObjectiveProgress((el as HTMLElement).dataset.workId ?? '');
      if (!progress || progress.target <= 0) return;
      const pct = Math.round(Math.min(1, progress.current / progress.target) * 100);
      const bar = el.querySelector('.progbar') as HTMLElement | null;
      if (bar) bar.style.width = pct + '%';
      const cost = el.querySelector('.cost');
      if (cost) cost.textContent = `${pct}%`;
    });
  }

  /** Mission-scoped role line for a commander card (Tarapacá's Cáceres is not only La Breña). */
  private commanderRole(id: PortraitId, fallback: string): string {
    return this.game.missionDef?.commanderRoles?.[id] ?? fallback;
  }

  private renderUnitPanel(units: Unit[]): void {
    const first = units[0];
    const commander = units.length === 1 ? commanderById(first.tag) : undefined;
    const cast = units.flatMap((u) => {
      const c = commanderById(u.tag);
      return c ? [c] : [];
    });
    // One chip per named character: a portrait, a short name and the commander's accent, instead of a
    // paragraph of eight names that wrapped over the unit stats.
    const chips =
      cast.length === 0
        ? ''
        : `<div class="ed-hero-chips">${cast
            .map((c) => {
              const accent = commanderAccent(c);
              const name = escapeHtml(c.name);
              return `<span class="ed-hero-chip" style="--accent:${accent}" title="${name}" aria-label="${name}">${portraitSvg(c, 18)}<span>${escapeHtml(commanderShortName(c))}</span></span>`;
            })
            .join('')}</div>`;
    const mixed = new Set(units.map((u) => u.kind)).size > 1;
    const group = units.length > 1;
    // The filter cards beside the panel already count the group by kind. Under the portraits the same
    // line overflows the panel (eight Ayar of four kinds), so the portraits replace it.
    const groupText = chips || this.groupDesc(units);
    const title = commander
      ? commanderLabel(commander)
      : mixed
        ? `${t('hud.unit.group')} ×${units.length}`
        : `${this.game.unitName(first.kind, first.owner)} ×${units.length}`;
    this.setDesc(
      commander ? portraitSvg(commander, 30) : mixed ? '👥' : unitDisplayIcon(first.kind, first.era),
      title,
      commander
        ? `${commander.hero ? `${t('hud.unit.hero')} · ` : ''}${this.commanderRole(commander.id, commander.role)}<br>${this.unitDesc(first)}`
        : group
          ? groupText
          : `${chips}${this.unitDesc(first)}`,
      group ? this.groupVitals(units) : this.unitVitals(first),
    );
    this.clearGrid();
    // summary by type (click = select only that type) — AoE2 style
    if (units.length > 1) {
      const groups = new Map<UnitKind, number>();
      for (const u of units) groups.set(u.kind, (groups.get(u.kind) ?? 0) + 1);
      for (const [kind, count] of groups) {
        this.addCard(
          unitDisplayIcon(kind, first.era),
          `${count}× ${this.game.unitName(kind, first.owner)}`,
          '',
          () => this.game.selectUnits(units.filter((u) => u.kind === kind).map((u) => u.id)),
          { cat: 'sel', title: t('hud.unit.filter') },
        );
      }
    }
    if (units.length > 0 && units.every((u) => u.kind === UnitKind.WORKER)) {
      for (const kind of this.workerBuildKinds()) {
        const stats = this.game.playerBuildingStats(kind);
        const afford = this.canAfford(stats.cost);
        this.addCard(
          this.game.buildingIcon(kind),
          this.game.buildingName(kind),
          this.costText(stats.cost, !afford),
          () => this.game.startPlacement(kind),
          {
            afford,
            disabled: !afford,
            title: afford ? '' : this.missingText(stats.cost),
            cat: 'econ',
            ...this.buildCardBinding(kind),
          },
        );
      }
    }
    this.addCommand(t('hud.unit.stop'), () => this.orderStop(), '', { hotkey: 'orderStop' });
    this.addHeroCall(units);
    // Merchants: send them on the barter route of each open partner (Caral → Lurihuasi).
    const merchantIds = units.filter((u) => u.kind === UnitKind.MERCHANT).map((u) => u.id);
    if (merchantIds.length > 0) {
      for (const partner of this.game.mission?.barterPartners() ?? []) {
        const name = getHeritageBuilding(partner)?.name ?? partner;
        this.addCommand(
          t('hud.unit.barterTo', { place: name }),
          () => this.game.sendMerchants(partner as HeritageBuildingId, merchantIds),
          '',
          { hotkey: NEXT_SLOT },
        );
      }
    }
    // A peaceful mission (no active enemy) shows no military orders to its workers, scouts and merchants.
    const civilians = units.every((u) => isCivilianKind(u.kind));
    const mission = this.game.mission;
    if (civilians && mission && !mission.def.enemy.active) return;
    // Workers and merchants have no military orders even in a skirmish: formation, stances and patrol
    // are for soldiers (they stay when the group mixes civilians and combatants).
    if (units.every((u) => u.kind === UnitKind.WORKER || u.kind === UnitKind.MERCHANT)) return;
    this.addCommand(t('hud.unit.formation'), () => this.game.cycleFormation(), '', { hotkey: 'orderFormation' });
    this.addCommand(t('hud.unit.attackMove'), () => this.orderAttackMove(), t('hud.unit.attackMoveHint'), {
      hotkey: 'orderAttackMove',
    });
    this.addCommand(t('hud.unit.aggressive'), () => this.orderStance('agresivo'), '', {
      hotkey: 'stanceAggressive',
    });
    this.addCommand(t('hud.unit.defensive'), () => this.orderStance('defensivo'), '', {
      hotkey: 'stanceDefensive',
    });
    this.addCommand(t('hud.unit.passive'), () => this.orderStance('pasivo'), '', {
      hotkey: 'stancePassive',
    });
    this.addCommand(t('hud.unit.patrol'), () => this.orderPatrol(), '', { hotkey: 'orderPatrol' });
    if (units.some((u) => unitClassFor(u.kind) === 'ranged')) {
      this.addCommand(t('hud.unit.volley'), () => this.orderVolley(), '', { hotkey: 'orderVolley' });
    }
  }

  /** The selected commander's call: first among the orders of war, with the seconds left while he recovers. */
  private addHeroCall(units: Unit[]): void {
    const hero = units.find((u) => u.owner === 0 && heroCall(u.tag));
    if (!hero) return;
    const wait = Math.ceil(hero.callCooldown);
    const label = wait > 0 ? t('hud.unit.pututuWait', { seconds: wait }) : t('hud.unit.pututu');
    this.addCommand(label, () => this.callMen(hero.id), t('hud.unit.pututuHint'), {
      disabled: wait > 0,
      hotkey: NEXT_SLOT,
    });
  }

  private callMen(id: number): void {
    const before = [...this.game.units.values()].filter((u) => u.owner === 0 && u.heartened > 0).length;
    if (!this.game.executeCommand({ kind: 'heroCall', unitId: id })) return;
    const count = [...this.game.units.values()].filter((u) => u.owner === 0 && u.heartened > 0).length;
    this.showToast(t('hud.toast.pututu', { count: Math.max(count, before) }), 'success');
  }

  /** What a worker or scout is doing, for the peaceful missions' selection card. */
  private civilianTask(u: Unit): string {
    const order = u.orderQueue[0];
    if (!order) return t('hud.unit.task.idle');
    if (order.kind === 'barter') {
      const place = getHeritageBuilding(order.barter?.heritageId)?.name ?? '';
      return t(`hud.unit.task.barter.${order.barter?.stage ?? 'go'}`, { place });
    }
    if (order.kind === 'build') {
      const target = this.game.buildings.get(order.entityId ?? -1);
      return t(target?.isFarm ? 'hud.unit.task.tilling' : 'hud.unit.task.building');
    }
    if (order.kind === 'deliver') return t('hud.unit.task.delivering');
    if (order.kind === 'gather') {
      if (this.game.buildings.get(order.entityId ?? -1)?.isFarm) return t('hud.unit.task.farming');
      const node = this.game.resourceNodes.get(order.entityId ?? -1);
      const kind = node?.kind;
      if (kind === 'fishing') return t('hud.unit.task.fishing');
      if (node?.reed) return t(node.reed === 'totora' ? 'hud.unit.task.totora' : 'hud.unit.task.cane');
      if (kind === 'tree') return t('hud.unit.task.wood');
      if (kind === 'well') return t('hud.unit.task.stone');
      return t('hud.unit.task.food');
    }
    return t('hud.unit.task.walking');
  }

  /** The name of a civilian's load; a merchant on the way back carries what the partner gave. */
  private carriedName(u: Unit): string {
    const barter = u.orderQueue[0]?.barter;
    const goods = barter?.stage === 'back' ? this.game.mission?.barterFor(barter.heritageId)?.returnsName : undefined;
    return goods ?? this.game.resourceInfo(u.carriedResource()).name.toLowerCase();
  }

  private unitDesc(u: Unit): string {
    const mission = this.game.mission;
    if (mission && !mission.def.enemy.active && isCivilianKind(u.kind)) {
      const carry = u.carryCountNow();
      return t('hud.unit.civilian', {
        hp: Math.ceil(u.hp),
        maxHp: Math.ceil(u.maxHp),
        task: this.civilianTask(u),
        carry:
          carry > 0
            ? t(u.kind === UnitKind.MERCHANT ? 'hud.unit.carryingLoad' : 'hud.unit.carrying', {
                amount: Math.floor(carry),
                max: u.maxCarry,
                resource: this.carriedName(u),
              })
            : '',
      });
    }
    const stats = u.stats;
    const bonuses = Object.entries(stats.bonusVs ?? {}).map(([cls, value]) => ({
      label: UNIT_CLASS_LABEL[cls as keyof typeof UNIT_CLASS_LABEL],
      value: value ?? 0,
    }));
    const strong = bonuses.filter((b) => b.value > 0).map((b) => `${b.label} (+${Math.round(b.value * 100)}%)`);
    const weak = bonuses.filter((b) => b.value < 0).map((b) => `${b.label} (${Math.round(b.value * 100)}%)`);
    const myClass = unitClassFor(u.kind);
    for (const [kind, archetype] of Object.entries(UNIT_ARCHETYPES)) {
      if ((archetype.bonusVs?.[myClass] ?? 0) <= 0) continue;
      const label = UNIT_CLASS_LABEL[unitClassFor(kind as keyof typeof UNIT_ARCHETYPES)];
      if (!weak.some((w) => w.startsWith(label))) weak.push(label);
    }
    const counters = [
      strong.length ? t('hud.unit.strong', { targets: strong.join(', ') }) : '',
      weak.length ? t('hud.unit.weak', { targets: weak.join(', ') }) : '',
    ]
      .filter(Boolean)
      .join('<br>');
    const chip = (icon: string, label: string, value: string): string =>
      `<span class="ed-stat" title="${label}" aria-label="${label}: ${value}">${icon}<b>${value}</b></span>`;
    const ranged = myClass === 'ranged';
    return `<div class="ed-stat-row">${chip(STAT_ICON.attack, t('hud.unit.stat.attack'), formatStat(stats.attack))}${chip(
      ranged ? STAT_ICON.range : STAT_ICON.melee,
      t('hud.unit.stat.range'),
      ranged ? formatStat(stats.range) : t('hud.unit.stat.melee'),
    )}${chip(
      STAT_ICON.armor,
      t('hud.unit.stat.armor'),
      `${formatStat(stats.lightArmor)} / ${formatStat(stats.heavyArmor)}`,
    )}</div>${counters ? `<div class="ed-counters">${counters}</div>` : ''}`;
  }

  /** Health bar and combat stance under the card's title (the peaceful missions' civilians have neither). */
  private unitVitals(u: Unit): string {
    const mission = this.game.mission;
    if (mission && !mission.def.enemy.active && isCivilianKind(u.kind)) return '';
    return this.vitalsHtml(u.hp, u.maxHp, u.combatStance);
  }

  /** A group's vitals are the sum of its health, never the first unit's bar passed off as everyone's. */
  private groupVitals(units: Unit[]): string {
    const mission = this.game.mission;
    // The peaceful missions' civilians have no health bar at all, as on the single-unit card.
    if (mission && !mission.def.enemy.active && units.every((u) => isCivilianKind(u.kind))) return '';
    const hp = units.reduce((sum, u) => sum + u.hp, 0);
    const maxHp = units.reduce((sum, u) => sum + u.maxHp, 0);
    const uniform = units.every((u) => u.combatStance === units[0]!.combatStance);
    // Civilians have no combat stance to report, and a mixed group has no single one.
    const stance = uniform && units.every((u) => !isCivilianKind(u.kind)) ? units[0]!.combatStance : null;
    return this.vitalsHtml(hp, maxHp, stance);
  }

  private vitalsHtml(hp: number, maxHp: number, stance: keyof typeof STANCE_LABEL | null): string {
    const hpPct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
    const hpTone = hpPct > 60 ? 'ok' : hpPct > 30 ? 'mid' : 'low';
    const hpText = t('hud.unit.hp', { hp: Math.ceil(hp), maxHp: Math.ceil(maxHp) });
    const stanceHtml = stance
      ? `<span class="ed-stance" title="${STANCE_TOOLTIP[stance]}">${STANCE_LABEL[stance]}</span>`
      : '';
    return `<div class="ed-vitals"><div class="ed-hp ed-hp--${hpTone}"><i style="width:${hpPct.toFixed(1)}%"></i><span>${hpText}</span></div>${stanceHtml}</div>`;
  }

  /** What a multi-unit selection is made of, instead of one member's task read as the group's. */
  private groupDesc(units: Unit[]): string {
    const counts = new Map<UnitKind, number>();
    for (const u of units) counts.set(u.kind, (counts.get(u.kind) ?? 0) + 1);
    return [...counts].map(([kind, count]) => `${count}× ${this.game.unitName(kind, units[0]!.owner)}`).join(' · ');
  }

  private renderBuildingPanel(b: Building): void {
    const def = BUILDING_DEFS[b.kind];
    this.setDesc(this.game.buildingIcon(b.kind), this.game.buildingName(b.kind), this.buildingDesc(b));
    this.clearGrid();

    if (!b.constructionComplete) {
      const buildCard = this.addCard(
        '🔨',
        t('hud.building.underConstruction'),
        `${Math.round(b.buildRatio * 100)}%`,
        () => {},
        {
          disabled: true,
          progress: b.buildRatio,
          hotkey: null,
        },
      );
      buildCard.dataset.buildCard = '1';
      return;
    }

    // production queue (click the card to cancel)
    for (let i = 0; i < b.productionQueue.length; i++) {
      const item = b.productionQueue[i];
      const card = this.addCard(
        unitDisplayIcon(item.unit, b.era),
        this.game.unitName(item.unit, b.owner),
        `${Math.round(item.progress * 100)}% ✖`,
        () => this.game.executeCommand({ kind: 'cancel', buildingId: b.id, index: i }),
        {
          progress: item.progress,
          cat: this.cardCategory(item.unit),
          hotkey: null,
        },
      );
      card.dataset.prodIdx = String(i);
    }

    // train units
    const allowedUnits = this.game.mission?.def.allowedUnits;
    const authored = this.game.mission?.unitsTrainedAt(b.kind) ?? [];
    for (const unitKind of [...(def.trainable ?? []), ...authored]) {
      const ownerCiv = this.game.players[b.owner]?.civ;
      if (!authored.includes(unitKind)) {
        if (allowedUnits && !allowedUnits.includes(unitKind)) continue;
        if (!unitAvailableToCiv(unitKind, ownerCiv)) continue;
      }
      const stats = this.game.playerUnitStats(unitKind, b.era);
      const unitName = this.game.unitName(unitKind, b.owner);
      const techOk = hasRequiredTechs(unitKind, this.game.settings.period, this.game.players[0].techs);
      const periodOk = unitAvailableInPeriod(unitKind, this.game.settings.period);
      const fortOk = !UNIT_ARCHETYPES[unitKind].requiresFortress || b.kind === BuildingKind.FORTRESS;
      const disabled = !techOk || !periodOk || !fortOk || !this.canAfford(stats.cost);
      this.addCard(
        unitDisplayIcon(unitKind, b.era),
        unitName,
        this.costText(stats.cost),
        () => this.trainUnit(b.id, unitKind),
        {
          disabled,
          afford: !disabled && this.canAfford(stats.cost),
          cat: this.cardCategory(unitKind),
          hotkey: authored.includes(unitKind) ? null : { slot: (def.trainable ?? []).indexOf(unitKind) },
          tutorial: `train:${unitKind}`,
        },
      );
    }

    // research in progress (Caral's cotton nets at the communal store): a card with its progress bar
    for (let i = 0; i < b.researchQueue.length; i++) {
      const item = b.researchQueue[i];
      const tech = getTech(item.tech);
      if (!tech) continue;
      const card = this.addCard(tech.icon ?? '📚', tech.name, `${Math.round(item.progress * 100)}%`, () => {}, {
        disabled: true,
        progress: item.progress,
        hotkey: null,
        cat: 'advance',
      });
      card.dataset.researchIdx = String(i);
    }

    // Workshop turns: the action and its progress live in the workshop's own panel, not a crew ring.
    for (const { def, state, ready } of this.game.mission?.workTurnsAt(b.kind) ?? []) {
      const work = def.workAt!;
      const icon = work.icon ?? this.game.buildingIcon(b.kind);
      if (state === 'activo') {
        const progress = this.game.mission?.getObjectiveProgress(def.id);
        const ratio = progress && progress.target > 0 ? Math.min(1, progress.current / progress.target) : 0;
        const card = this.addCard(icon, work.label, `${Math.round(ratio * 100)}%`, () => {}, {
          disabled: true,
          progress: ratio,
          hotkey: null,
          cat: 'econ',
        });
        card.dataset.workId = def.id;
      } else {
        this.addCard(icon, work.label, this.workTurnCost(def), () => this.game.mission?.activateObjective(def.id), {
          disabled: !ready,
          afford: ready,
          hotkey: null,
          cat: 'econ',
          title: ready ? '' : t('hud.building.workTurnLocked'),
        });
      }
    }

    // A living city's workshop never closes: its card shows the piece in hand and stops or resumes it.
    const shop = this.game.mission?.city?.workshopAt(b.kind);
    if (shop && b.constructionComplete) {
      const { def: work } = shop;
      const card = this.addCard(
        work.icon,
        `${this.goodName(work.good)} · ${shop.stock}/${work.cap}`,
        shop.idle ? this.workshopStatus(shop.idle) : this.workshopCost(work),
        () => this.game.mission?.city?.toggleWorkshop(work.good),
        { progress: shop.progress, hotkey: null, cat: 'econ', title: t('city.workshop.tip') },
      );
      card.dataset.cityGood = work.good;
    }

    // technologies (institute)
    const techs = TECHS.filter(
      (t) =>
        t.building === b.kind &&
        !b.researchQueue.some((q) => q.tech === t.id) &&
        techAvailable(t, this.game.settings.period, this.game.players[b.owner]?.civ) &&
        this.game.canResearchTech(t.id) &&
        !this.game.players[0].techs.has(t.id) &&
        (!t.requirements || t.requirements.every((r) => this.game.players[0].techs.has(r))),
    );
    for (const tech of techs) {
      const disabled = !this.canAfford(tech.cost);
      this.addCard(tech.icon ?? '📚', tech.name, this.costText(tech.cost), () => this.researchTech(b.id, tech.id), {
        disabled,
        afford: !disabled,
        cat: 'advance',
        hotkey: { slot: (def.trainable?.length ?? 0) + techs.indexOf(tech) },
      });
    }

    if (b.kind === BuildingKind.MARKET) {
      for (const resource of ['food', 'wood', 'stone'] as const) {
        const info = this.game.resourceInfo(resource);
        const buy = this.game.marketQuote(b.owner, resource, 'buy');
        const sell = this.game.marketQuote(b.owner, resource, 'sell');
        const silver = this.game.players[b.owner]?.resources.silver ?? 0;
        const have = this.game.players[b.owner]?.resources[resource] ?? 0;
        const marketIndex = (['food', 'wood', 'stone'] as const).indexOf(resource);
        this.addCard(
          info.icon,
          t('hud.building.buy', { resource: info.name }),
          t('hud.building.silver', { amount: buy.silver }),
          () => this.game.executeCommand({ kind: 'market', action: 'buy', resource, amount: buy.amount }),
          {
            cat: 'econ',
            disabled: silver < buy.silver,
            afford: silver >= buy.silver,
            hotkey: { slot: 4 + marketIndex },
          },
        );
        this.addCard(
          info.icon,
          t('hud.building.sell', { resource: info.name }),
          t('hud.building.silver', { amount: sell.silver }),
          () => this.game.executeCommand({ kind: 'market', action: 'sell', resource, amount: sell.amount }),
          {
            cat: 'econ',
            disabled: have < sell.amount,
            afford: have >= sell.amount,
            hotkey: { slot: 7 + marketIndex },
          },
        );
      }
    }
    if (b.kind === BuildingKind.FARM) {
      const on = this.game.players[0]!.autoReplant !== false;
      this.addCard(
        '🔁',
        t(on ? 'hud.building.autoReplantOn' : 'hud.building.autoReplantOff'),
        '',
        () => this.game.executeCommand({ kind: 'autoReplant', on: !on }),
        { cat: 'econ', title: t('hud.building.autoReplantHint') },
      );
    }
    if (b.kind === BuildingKind.FARM && b.foodAmount <= 0) {
      const afford = this.canAfford(FARM_REPLANT_COST);
      this.addCard(
        '🌱',
        t('hud.building.replant'),
        this.costText(FARM_REPLANT_COST, !afford),
        () => this.game.executeCommand({ kind: 'replant', buildingId: b.id }),
        {
          cat: 'econ',
          afford,
          disabled: !afford,
          title: afford ? '' : this.missingText(FARM_REPLANT_COST),
          hotkey: NEXT_SLOT,
        },
      );
    }

    // build more (if center, house, etc.)
    if (b.kind === BuildingKind.CENTER) {
      // Same names as the worker's build menu, and only what this match allows.
      for (const kind of this.centreBuildKinds()) {
        const stats = this.game.playerBuildingStats(kind);
        const afford = this.canAfford(stats.cost);
        this.addCard(
          this.game.buildingIcon(kind),
          this.game.buildingName(kind),
          this.costText(stats.cost, !afford),
          () => this.game.startPlacement(kind),
          {
            cat: 'econ',
            afford,
            disabled: !afford,
            title: afford ? '' : this.missingText(stats.cost),
            ...this.buildCardBinding(kind),
          },
        );
      }
    }

    this.addCommand(t('hud.techTree.title'), () => this.showTechTree(), '', { hotkey: 'techTree' });
    this.addCommand(t('hud.building.rally'), () => this.game.input.beginRallyTargeting(b.id), '', {
      hotkey: 'orderRally',
    });
    if (b.garrisonedIds.length > 0) {
      this.addCommand(
        t('hud.building.ungarrison', { count: b.garrisonedIds.length }),
        () => this.ungarrison(b.id),
        '',
        { hotkey: NEXT_SLOT },
      );
    }
  }

  private buildingDesc(b: Building): string {
    const stats = b.stats;
    let s = t('hud.building.armor', {
      hp: Math.ceil(b.hp),
      maxHp: Math.ceil(b.maxHp),
      armor: formatStat(stats.armor),
    });
    if (b.constructionComplete && b.productionQueue.length > 0) {
      s += t('hud.building.training', {
        unit: this.game.unitName(b.productionQueue[0].unit, b.owner),
      });
    }
    if (b.isFarm && b.constructionComplete) {
      const mult = this.game.farmYieldAt(b.pos.x, b.pos.z);
      s += t('hud.building.foodReserve', { amount: Math.ceil(b.foodAmount) });
      if (mult > 1.001) s += t('hud.building.terrainBonus', { percent: Math.round((mult - 1) * 100) });
      const drought = this.game.environment.drought ?? 0;
      if (drought > 0.01) {
        s += t('hud.building.droughtPenalty', { percent: Math.round((1 - droughtYieldFactor(drought)) * 100) });
      }
    }
    s += this.homeDesc(b);
    const pace = this.game.mission?.city?.workshopAt(b.kind)?.pace ?? 1;
    if (pace > 1) s += `<br>${t('city.workshop.hands', { percent: Math.round((pace - 1) * 100) })}`;
    const card = getBuildingCard(this.game.mission?.def.id, b.kind);
    if (card) {
      s += `<br><span style="color:var(--text-dim)">${t('hud.building.role', { role: card.role, summary: card.summary })}</span><br><span style="color:var(--text-dim);font-size:11px">${t('hud.building.source', { citation: card.citation, confidence: card.confidence })}</span>`;
    }
    return s;
  }

  private trainUnit(buildingId: number, unit: UnitKind): void {
    const b = this.game.buildings.get(buildingId);
    if (!b) return;
    const stats = this.game.playerUnitStats(unit, b.era);
    const p = this.game.players[0];
    if (p.populationUsed + stats.population > p.populationCap) {
      this.showToast(t('hud.toast.maxPopulation'), 'warning');
      return;
    }
    if (!this.game.executeCommand({ kind: 'train', buildingId, unit })) {
      this.showToast(t('hud.toast.insufficientResources'), 'error');
    }
  }

  private researchTech(buildingId: number, techId: string): void {
    if (!this.game.executeCommand({ kind: 'research', buildingId, tech: techId })) {
      this.showToast(t('hud.toast.insufficientResources'), 'error');
    }
  }

  private ungarrison(buildingId: number): void {
    this.game.executeCommand({ kind: 'ungarrison', buildingId });
  }

  // --- commands ---

  private orderStop(): void {
    const ids = this.game.getSelectedUnits().map((u) => u.id);
    if (ids.length) this.game.executeCommand({ kind: 'stop', unitIds: ids });
  }

  private orderAttackMove(): void {
    const units = this.game.getSelectedUnits();
    if (units.length === 0) return;
    const u = units[0];
    const target = { x: u.pos.x + Math.cos(u.yaw) * 10, z: u.pos.z + Math.sin(u.yaw) * 10 };
    this.game.executeCommand({
      kind: 'order',
      unitIds: units.map((s) => s.id),
      order: { kind: OrderKind.ATTACK_MOVE, target },
      clear: true,
    });
  }

  /** Fire by ranks: the selected men halt in a defensive stance and the shooters' ranks fire in turn. */
  private orderVolley(): void {
    const ids = this.game.getSelectedUnits().map((u) => u.id);
    if (ids.length === 0) return;
    const count = ids.filter((id) => unitClassFor(this.game.units.get(id)!.kind) === 'ranged').length;
    this.game.executeCommand({ kind: 'volley', unitIds: ids });
    this.showToast(count > 0 ? t('hud.toast.volley', { count }) : t('hud.toast.volleyNone'), 'info');
  }

  private orderStance(stance: 'agresivo' | 'defensivo' | 'pasivo'): void {
    const ids = this.game.getSelectedUnits().map((u) => u.id);
    if (ids.length) this.game.executeCommand({ kind: 'stance', unitIds: ids, stance });
    this.showToast(t('hud.toast.stance', { stance: t(`hud.stance.${stance}Label`) }), 'info');
  }

  private orderPatrol(): void {
    const units = this.game.getSelectedUnits();
    if (units.length === 0) return;
    for (const u of units) {
      const target = { x: u.pos.x + Math.cos(u.yaw) * 14, z: u.pos.z + Math.sin(u.yaw) * 14 };
      this.game.executeCommand({
        kind: 'order',
        unitIds: [u.id],
        order: { kind: OrderKind.PATROL, target },
        clear: true,
      });
    }
  }

  private orderAttackBuilding(id: number): void {
    const ids = this.game.getSelectedUnits().map((u) => u.id);
    if (ids.length) {
      this.game.executeCommand({
        kind: 'order',
        unitIds: ids,
        order: { kind: OrderKind.ATTACK, entityId: id },
        clear: true,
      });
    }
  }

  // --- minimap ---

  private minimapBg: HTMLCanvasElement | null = null;
  private minimapSeed = -1;
  private minimapPalette: string | null = null;
  /** Unexplored mask, rebuilt at most once a second when the fog's explored version changes. */
  private minimapFog: { fow: Fow; version: number; builtAt: number; canvas: HTMLCanvasElement } | null = null;

  private onMinimapResize = (): void => this.resizeMinimap();

  private sideOf(owner: number): MinimapSide {
    return minimapSide(owner, 0, this.game.players[owner]?.team, this.game.players[0]?.team);
  }

  /** Own and enemy are squares (size differs); allies are circles, so hue is not the only channel. */
  private drawMinimapMarker(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: MinimapSide,
    size: number,
    color: string = MINIMAP_SIDE_STYLE[side].color,
  ): void {
    ctx.fillStyle = color;
    if (side === 'ally') {
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }

  /** Back the canvas with CSS size × DPR: the fixed 210 px buffer was blurry on HiDPI and at 190 px wide. */
  private resizeMinimap(): void {
    const rect = this.minimapCanvas.getBoundingClientRect();
    // Hidden (a menu) means no layout yet: the next render measures again instead of caching a guess.
    if (rect.width <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    const size = Math.max(1, Math.round(rect.width * dpr));
    if (this.minimapCanvas.width === size && this.minimapCanvas.height === size) return;
    this.minimapCanvas.width = size;
    this.minimapCanvas.height = size;
  }

  private renderMinimap(): void {
    // A breakpoint or a late HUD mount changes the CSS size after build time.
    this.resizeMinimap();
    const ctx = this.minimapCtx;
    const s = this.game.settings.mapSize;
    const w = 210;
    // Everything below draws in the old 210-unit logical space; the transform maps it to the
    // device-pixel buffer so text and dots stay crisp.
    ctx.setTransform(this.minimapCanvas.width / w, 0, 0, this.minimapCanvas.height / w, 0, 0);
    ctx.clearRect(0, 0, w, w);
    const terrain = this.game.terrain;
    const fow = this.game.fow;
    const fogOn = this.game.settings.fogOfWar;
    // The site palette wins over the regional one (Tarapacá's atacama), exactly as the terrain does.
    const palette = this.game.siteDef?.terrain.palette ?? this.game.mapProfile.region;

    // cached terrain background (seed or palette changes)
    if (!this.minimapBg || this.minimapSeed !== this.game.settings.mapSeed || this.minimapPalette !== palette) {
      this.minimapSeed = this.game.settings.mapSeed;
      this.minimapPalette = palette;
      this.minimapBg = document.createElement('canvas');
      this.minimapBg.width = this.minimapBg.height = w;
      const bctx = this.minimapBg.getContext('2d')!;
      for (let y = 0; y < w; y++) {
        for (let x = 0; x < w; x++) {
          const wx = (x / w) * s;
          const wz = (y / w) * s;
          const h = terrain.getHeight(wx, wz);
          const c = minimapGroundColor(palette, h, terrain.isWater(wx, wz), terrain.isBeach(wx, wz));
          bctx.fillStyle = c;
          bctx.fillRect(x, y, 1, 1);
        }
      }
    }
    ctx.drawImage(this.minimapBg, 0, 0);

    // Fog on the minimap (unexplored areas in black), cached at the fog grid's resolution. The
    // old loop issued ~11 000 fillRects every 0.15 s; now the mask is rebuilt at most once a
    // second while exploration changes it (the version bumps on every newly explored cell).
    if (fogOn) {
      const version = fow.getExploredVersion();
      const now = performance.now();
      let mask = this.minimapFog;
      if (!mask || mask.fow !== fow || (mask.version !== version && now - mask.builtAt >= 1000)) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = fow.cells;
        const fctx = canvas.getContext('2d')!;
        const img = fctx.createImageData(fow.cells, fow.cells);
        for (let y = 0; y < fow.cells; y++) {
          for (let x = 0; x < fow.cells; x++) {
            const explored = fow.isExplored((x + 0.5) * fow.cell, (y + 0.5) * fow.cell);
            const o = (y * fow.cells + x) * 4;
            img.data[o] = 4;
            img.data[o + 1] = 4;
            img.data[o + 2] = 8;
            img.data[o + 3] = explored ? 0 : 235;
          }
        }
        fctx.putImageData(img, 0, 0);
        mask = { fow, version, builtAt: now, canvas };
        this.minimapFog = mask;
      }
      ctx.drawImage(mask.canvas, 0, 0, w, w);
    }

    // place names, under the resource/unit dots so they never hide the board state
    for (const label of this.game.placeNames) {
      const wx = label.x * s;
      const wz = label.z * s;
      if (fogOn && !fow.isExplored(wx, wz)) continue;
      const kind = label.kind ?? 'region';
      ctx.save();
      ctx.font = 'italic 9px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(4, 6, 8, 0.8)';
      ctx.strokeText(label.text, label.x * w, label.z * w);
      // The minimap is a dense 190 px board: keep a legibility floor even for dim region names.
      ctx.globalAlpha = Math.max(LABEL_OPACITY[kind], 0.72);
      ctx.fillStyle = LABEL_COLORS[kind];
      ctx.fillText(label.text, label.x * w, label.z * w);
      ctx.restore();
    }

    // resources
    for (const n of this.game.resourceNodes.values()) {
      if (n.dead) continue;
      if (fogOn && !fow.isExplored(n.pos.x, n.pos.z)) continue;
      ctx.fillStyle =
        n.resource === 'wood'
          ? '#3a7a2a'
          : n.resource === 'silver'
            ? '#b0b8c4'
            : n.resource === 'stone'
              ? '#e8b54a'
              : '#7a5a3a';
      ctx.fillRect((n.pos.x / s) * w, (n.pos.z / s) * w, 2, 2);
    }
    // buildings
    for (const b of this.game.buildings.values()) {
      if (b.dead) continue;
      const side = this.sideOf(b.owner);
      const explored = !fogOn || fow.isExplored(b.pos.x, b.pos.z);
      const visibleNow = !fogOn || fow.isVisible(b.pos.x, b.pos.z);
      let color: string = MINIMAP_SIDE_STYLE[side].color;
      if (side !== 'own' && !visibleNow) {
        if (!explored) continue;
        color = 'rgba(110,110,110,0.6)';
      }
      this.drawMinimapMarker(ctx, (b.pos.x / s) * w, (b.pos.z / s) * w, side, MINIMAP_SIDE_STYLE[side].size + 1, color);
    }
    // active objectives: a small gold diamond gives the player a destination
    // without revealing hidden objectives or unexplored resources
    const mission = this.game.mission;
    if (mission) {
      for (const { def, state } of mission.activeObjectives) {
        if (state !== 'activo') continue;
        const anchor = mission.getObjectiveAnchor(def.id);
        if (!anchor) continue;
        const x = (anchor.x / s) * w;
        const y = (anchor.z / s) * w;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = 'rgba(232,195,106,0.28)';
        ctx.strokeStyle = '#e8c36a';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-3, -3, 6, 6);
        ctx.strokeRect(-3, -3, 6, 6);
        ctx.restore();
      }
    }
    // units: own always, everyone else only while visible (as before, now with their own colour)
    for (const u of this.game.units.values()) {
      if (u.dead) continue;
      const side = this.sideOf(u.owner);
      if (fogOn && side !== 'own' && !fow.isVisible(u.pos.x, u.pos.z)) continue;
      this.drawMinimapMarker(ctx, (u.pos.x / s) * w, (u.pos.z / s) * w, side, MINIMAP_SIDE_STYLE[side].size);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(0, 0, w, w);
    // Camera footprint: rotate with the camera, but keep the minimap north-up.
    const quad = this.game.camera.getGroundQuad();
    const points = quad.map((p) => ({ x: (p.x / s) * w, y: (p.y / s) * w }));
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Small forward line: target -> midpoint of the top edge.
    const target = this.game.camera.getTarget();
    const topMid = { x: (points[2].x + points[3].x) / 2, y: (points[2].y + points[3].y) / 2 };
    ctx.beginPath();
    ctx.moveTo((target.x / s) * w, (target.z / s) * w);
    ctx.lineTo(topMid.x, topMid.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc((target.x / s) * w, (target.z / s) * w, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    // alert pulses (blink)
    if (this.alertPings.length) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.012);
      for (const p of this.alertPings) {
        const ax = (p.x / s) * w;
        const az = (p.z / s) * w;
        ctx.strokeStyle = p.discovery
          ? `rgba(232,195,106,${0.35 + pulse * 0.55})`
          : `rgba(255,70,70,${0.35 + pulse * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, az, 5 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
  }

  // --- menus ---

  showMainMenu(): void {
    this.game.loop.stop();
    this.clearOverlays();
    this.setMenuOpen(true);
    const ov = this.el('div', 'ed-overlay ed-menu-screen');
    renderMainMenu(ov, {
      progress: this.readCampaignProgress(),
      hasSave: hasSave(),
      saveIncompatible: saveIncompatible(),
      hasReplay: hasReplay(),
      skirmish: !CAMPAIGN_ONLY,
      onContinue: () => {
        this.setMenuOpen(false);
        this.clearOverlays();
        this.game.loadMatch();
      },
      onCampaigns: (id) => this.showCampaignHub(id),
      onPlay: (id) => this.launchMission(id),
      onSkirmish: () => this.showSkirmishSetup(),
      onCodex: () => this.showCodex(),
      onControls: () => this.showControls(),
      onOptions: () => this.showOptions('main'),
      onCredits: () => this.showCredits(),
      onIntro: () => this.showSeriesIntro(),
      onReplay: () => {
        this.setMenuOpen(false);
        this.clearOverlays();
        this.game.loadReplayMatch();
      },
    });
  }

  /** First-launch title gate; the click is also the audio gesture. */
  showTitleIntro(done: () => void): void {
    this.game.loop.stop();
    this.clearOverlays();
    this.setMenuOpen(true);
    const ov = this.el('div', 'ed-overlay ed-title-screen');
    ov.innerHTML = `
      <div class="ed-title-card">
        <div class="ed-title-ornament"></div>
        <div class="kicker">${t('app.series')}</div>
        <h1>${t('app.title')}</h1>
        <div class="sub">${t('hud.menu.titleIntro.sub')}</div>
        <button class="ed-primary" type="button">${t('hud.menu.titleIntro.enter')}</button>
        <div class="hint">${t('hud.menu.titleIntro.hint')}</div>
      </div>
    `;
    decorateTitleScreen(ov);
    const enter = ov.querySelector('button') as HTMLButtonElement;
    enter.addEventListener('click', () => {
      this.markTitleIntroSeen();
      this.game.audio.init();
      this.game.audio.resume();
      if (this.game.settings.musicEnabled) this.game.audio.startMusic();
      this.game.audio.cinematicSting();
      done();
    });
    enter.focus();
  }

  /** Replayable saga prologue. */
  showSeriesIntro(done: () => void = () => this.showMainMenu()): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    new CinematicPlayer(this.root, {
      beats: SERIES_INTRO,
      background: MENU_BACKDROP,
      kicker: t('app.series'),
      finalLabel: t('hud.menu.seriesIntro.final'),
      onDone: done,
    });
  }

  private titleIntroSeen(): boolean {
    try {
      return localStorage.getItem('peru-title-intro') === '1';
    } catch {
      return false;
    }
  }

  private markTitleIntroSeen(): void {
    try {
      localStorage.setItem('peru-title-intro', '1');
    } catch {
      /* noop */
    }
  }

  /** Whether the first boot should show the title movie. */
  shouldShowTitleIntro(): boolean {
    return !this.titleIntroSeen();
  }

  /** Skirmish setup, separated from the main menu. */
  showSkirmishSetup(): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    const ov = this.el('div', 'ed-overlay');
    const panel = this.el('div', 'ed-panel', ov);
    panel.style.maxWidth = '700px';
    panel.innerHTML = `
      <div style="font-size:12px;letter-spacing:4px;color:#a8883f">${t('hud.menu.skirmish.kicker')}</div>
      <h2>${t('hud.menu.skirmish.title')}</h2>
      <div class="sub">${t('hud.menu.skirmish.sub')}</div>
    `;
    const civ = getCiv(this.game.settings.civPlayer);
    const civInfo = this.el('div', 'ed-skirmish-info', panel);
    const uniqueUnits = uniqueUnitsForCiv(civ.id);
    const uniqueTechs = uniqueTechsForCiv(civ.id);
    const gap = uniqueUnitGapForCiv(civ.id);
    const uniqueUnitText = uniqueUnits.length
      ? uniqueUnits.map((u) => u.name).join(', ')
      : gap
        ? `${t('hud.codex.noUniqueUnit')} (${gap.reason})`
        : t('hud.codex.noUniqueUnit');
    const uniqueTechText = uniqueTechs.length
      ? uniqueTechs.map((tech) => tech.name).join(', ')
      : t('hud.codex.noUniqueTech');
    civInfo.innerHTML = `<b>${civ.name}</b> · ${civ.description}<br><span>${civ.bonuses.join(' · ')}</span><br><span>${t('hud.codex.uniqueUnit')}: ${uniqueUnitText} · ${t('hud.codex.uniqueTech')}: ${uniqueTechText}</span>`;
    const preview = document.createElement('canvas');
    preview.className = 'ed-map-preview';
    preview.width = 260;
    preview.height = 84;
    panel.appendChild(preview);
    this.drawMapPreview(preview, this.game.settings.mapType);
    const rows = this.el('div', 'row', panel);
    const periodLabels: Record<string, string> = {};
    for (const p of PERIODS) periodLabels[String(p.id)] = `${p.name} · ${p.dates}`;
    rows.appendChild(
      this.field(
        t('hud.menu.skirmish.period'),
        this.select(
          PERIODS.map((p) => String(p.id)),
          periodLabels,
          String(this.game.settings.period),
          (v) => {
            this.game.settings.period = Number(v) as HistoricalPeriod;
            const disp = civsForPeriod(this.game.settings.period);
            if (!disp.some((c) => c.id === this.game.settings.civPlayer)) this.game.settings.civPlayer = disp[0].id;
            let rival = disp.find((c) => c.id === this.game.settings.civAI && c.id !== this.game.settings.civPlayer);
            if (!rival) rival = disp.find((c) => c.id !== this.game.settings.civPlayer) ?? disp[0];
            this.game.settings.civAI = rival.id;
            this.game.settings.mapType = getCiv(this.game.settings.civPlayer).geography;
            this.showSkirmishSetup();
          },
        ),
      ),
    );
    rows.appendChild(
      this.field(
        t('hud.menu.skirmish.difficulty'),
        this.select(
          ['easy', 'normal', 'hard', 'legendary'] as const,
          {
            easy: t('difficulty.easy'),
            normal: t('difficulty.normal'),
            hard: t('difficulty.hard'),
            legendary: t('difficulty.legendary'),
          },
          this.game.settings.difficulty,
          (v) => (this.game.settings.difficulty = v),
        ),
      ),
    );
    const disponibles = civsForPeriod(this.game.settings.period);
    const civLabels: Record<string, string> = {};
    for (const c of disponibles) civLabels[c.id] = `${c.name} (${MAP_LABEL[c.geography]})`;
    rows.appendChild(
      this.field(
        t('hud.menu.skirmish.civ'),
        this.select(
          disponibles.map((c) => c.id),
          civLabels,
          this.game.settings.civPlayer,
          (v) => {
            this.game.settings.civPlayer = v;
            if (this.game.settings.civAI === this.game.settings.civPlayer) {
              const alt = disponibles.find((c) => c.id !== v) ?? disponibles[0];
              this.game.settings.civAI = alt.id;
            }
            this.game.settings.mapType = getCiv(v).geography;
            this.showSkirmishSetup();
          },
        ),
      ),
    );
    rows.appendChild(
      this.field(
        t('hud.menu.skirmish.rival'),
        this.select(
          disponibles.map((c) => c.id),
          civLabels,
          this.game.settings.civAI,
          (v) => {
            this.game.settings.civAI = v;
            this.showSkirmishSetup();
          },
        ),
      ),
    );
    const rows2 = this.el('div', 'row', panel);
    rows2.appendChild(
      this.field(
        t('hud.menu.skirmish.map'),
        this.select(['coast', 'andes', 'altiplano', 'jungle'] as const, MAP_LABEL, this.game.settings.mapType, (v) => {
          this.game.settings.mapType = v;
          this.showSkirmishSetup();
        }),
      ),
    );
    rows2.appendChild(
      this.field(
        t('hud.menu.skirmish.time'),
        this.select(
          ['morning', 'noon', 'dusk', 'night'] as const,
          { morning: t('time.morning'), noon: t('time.noon'), dusk: t('time.dusk'), night: t('time.night') },
          this.game.settings.timeOfDay,
          (v) => this.setTimeOfDay(v),
        ),
      ),
    );
    rows2.appendChild(
      this.field(
        t('hud.menu.skirmish.victory'),
        this.select(
          ['conquest', 'wonder'] as const,
          { conquest: t('victory.conquest'), wonder: t('victory.wonder') },
          this.game.settings.victoryMode,
          (v) => (this.game.settings.victoryMode = v),
        ),
      ),
    );
    rows2.appendChild(
      this.field(
        t('hud.menu.skirmish.population'),
        this.select(
          ['50', '100', '150', '200'],
          { '50': '50', '100': '100', '150': '150', '200': '200' },
          String(this.game.settings.populationCap),
          (v) => (this.game.settings.populationCap = Number(v)),
        ),
      ),
    );
    rows2.appendChild(
      this.field(
        t('hud.menu.skirmish.resources'),
        this.select(
          STARTING_RESOURCES,
          { low: t('starting.low'), standard: t('starting.standard'), rich: t('starting.rich') },
          this.game.settings.startingResources,
          (v) => (this.game.settings.startingResources = v),
        ),
      ),
    );
    const startRow = this.el('div', 'row', panel);
    const back = this.el('button', 'ed-ghostbtn', startRow);
    back.textContent = t('hud.menu.skirmish.back');
    back.addEventListener('click', () => this.showMainMenu());
    const startBtn = this.el('button', 'ed-primary', startRow);
    startBtn.textContent = t('hud.menu.skirmish.start');
    startBtn.addEventListener('click', () => {
      this.game.settings.missionId = undefined;
      this.setMenuOpen(false);
      this.clearOverlays();
      this.game.resetGame();
    });
  }

  private drawMapPreview(canvas: HTMLCanvasElement, mapType: MapType): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const palette: Record<MapType, [string, string, string]> = {
      coast: ['#2f5d73', '#b7a06a', '#6e8a4a'],
      andes: ['#6b5136', '#9a7b4f', '#5f7a45'],
      altiplano: ['#8a7b63', '#c2b07a', '#6f7b58'],
      jungle: ['#1f4a35', '#3f6b3a', '#7a8a4a'],
    };
    const [water, land, accent] = palette[mapType] ?? palette.coast;
    const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    g.addColorStop(0, water);
    g.addColorStop(0.35, land);
    g.addColorStop(1, accent);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 70; i++) {
      const x = (i * 97) % canvas.width;
      const y = (i * 53) % canvas.height;
      ctx.fillStyle = i % 2 ? '#000' : '#fff';
      ctx.fillRect(x, y, 3, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(6,9,12,.55)';
    ctx.fillRect(8, canvas.height - 24, 132, 18);
    ctx.fillStyle = '#f0dfb7';
    ctx.font = '11px sans-serif';
    ctx.fillText(MAP_LABEL[mapType], 14, canvas.height - 11);
  }

  /** Open the educational codex/encyclopedia (periods, civilizations, campaigns and dossiers). */
  showCodex(): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    openCodex(this.root, () => this.showMainMenu());
  }

  /** Controls and basic concepts panel. */
  showControls(): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    const ov = this.el('div', 'ed-overlay');
    const panel = this.el('div', 'ed-panel', ov);
    panel.style.maxWidth = '620px';
    panel.innerHTML = `<h2>${t('hud.menu.controls.title')}</h2><div class="sub">${t('hud.menu.controls.sub')}</div>`;
    const keys = this.el('div', 'ed-keys', panel);
    keys.innerHTML = t('hud.menu.controls.keys');
    const back = this.el('button', 'ed-primary', panel);
    back.textContent = t('hud.menu.controls.back');
    back.addEventListener('click', () => this.showMainMenu());
  }

  /** Licences, attribution and the no-photograph disclaimer. */
  showCredits(): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    const ov = this.el('div', 'ed-overlay');
    const panel = this.el('div', 'ed-panel', ov);
    panel.style.maxWidth = '680px';
    panel.innerHTML = `<h2>${t('hud.menu.credits.title')}</h2><div class="sub">${t('hud.menu.credits.sub')}</div>`;
    const body = this.el('div', 'ed-hist', panel);
    body.innerHTML = t('hud.menu.credits.body');
    const full = this.el('a', 'ed-ghostbtn', panel) as HTMLAnchorElement;
    full.href = publicAsset('ATTRIBUTION.md');
    full.target = '_blank';
    full.rel = 'noreferrer';
    full.textContent = t('hud.menu.credits.full');
    const back = this.el('button', 'ed-primary', panel);
    back.textContent = t('hud.menu.credits.back');
    back.addEventListener('click', () => this.showMainMenu());
  }

  /** Mission briefing before starting (historical context + objectives + sources). */
  showBriefing(mis: MissionDef, onStart: () => void): void {
    this.game.loop.stop();
    this.game.runtime.prepareShaders();
    if (!this.game.getPaused()) this.game.togglePause();
    this.clearOverlays();
    const ov = this.el('div', 'ed-overlay');
    const period = getPeriod(mis.period);
    const player = getCiv(mis.playerCiv);
    const enemy = getCiv(mis.enemyCiv);
    const edu = getEducational(mis.id);
    // A hidden objective is a discovery; the briefing must not spoil it.
    const briefingObjectives = mis.objectives.filter((o) => !o.hidden);
    const context = edu?.briefing
      ? `<div class="ed-hist"><b style="color:var(--gold)">${t('hud.menu.briefing.historicalContext')}</b> ${edu.briefing}</div>`
      : edu?.context
        ? `<div class="ed-hist">${mis.history}</div><div class="ed-hist"><b style="color:var(--gold)">${t('hud.menu.briefing.historicalContext')}</b> ${edu.context}</div>`
        : `<div class="ed-hist">${mis.history}</div>`;
    const funFact = edu
      ? `<div class="ed-sabias"><b>${t('hud.menu.briefing.didYouKnow')}</b> ${edu.didYouKnow}</div>`
      : '';
    const playerName = mis.playerName ?? player.name;
    const enemyName = mis.enemyName ?? enemy.name;
    const sides = mis.enemy.active
      ? t('hud.menu.briefing.sidesVs', { player: escapeHtml(playerName), enemy: escapeHtml(enemyName) })
      : t('hud.menu.briefing.sidesAlone', { player: escapeHtml(playerName) });
    const sources =
      edu && edu.sources.length
        ? `<details class="ed-fuentes"><summary>${t('hud.menu.briefing.sources')}</summary><ul>${edu.sources
            .map(
              (f) => `<li>${f.url ? `<a href="${f.url}" target="_blank" rel="noopener">${f.text}</a>` : f.text}</li>`,
            )
            .join('')}</ul></details>`
        : '';
    const commanders = (mis.commanders ?? [])
      .flatMap((id) => {
        const c = COMMANDERS[id];
        return c ? [c] : [];
      })
      .map(
        (c) =>
          `<div class="ed-cmd-card">${portraitSvg(c, 56)}<div class="ed-cmd-info"><b>${escapeHtml(c.name)}</b><span>${escapeHtml(this.commanderRole(c.id, c.role))}</span>${
            mis.commanderNotes?.[c.id]
              ? `<em class="ed-commander-note">${escapeHtml(mis.commanderNotes[c.id]!)}</em>`
              : ''
          }${c.status === 'abstraction' ? `<em class="ed-stylized">${t('hud.menu.briefing.stylized')}</em>` : ''}</div></div>`,
      )
      .join('');
    const mapData = briefingMapFor(mis.id);
    const introArt = OUTDATED_INTRO_RENDERS.has(mis.id)
      ? undefined
      : artIntroForMission(mis.id, { includeUnreviewed: includeUnreviewedArt() });
    const campaign = getCampaignForMission(mis.id);
    // Numbered on the chapter's full path, as in the campaign menu (planned missions count).
    const position = missionPosition(mis.id);
    const kicker =
      campaign && position
        ? t('hud.menu.briefing.kicker', {
            n: campaignRoman(campaign.id),
            campaign: campaign.title,
            mission: position.n,
            total: position.total,
          })
        : t('hud.menu.briefing.mission');
    // The objective titles carry the "alternative" prefix; the optional ones get a tag instead of a suffix.
    const titles = objectiveTitles(briefingObjectives.map((o) => ({ ...o, optional: false })));
    renderBriefing(ov, {
      kicker,
      title: mis.title,
      subtitle: mis.subtitle,
      backdrop: MISSION_ART[mis.id],
      accent: campaign?.accent ?? '#c99a55',
      map: mapData
        ? { data: mapData, sides: { player: playerName, enemy: mis.enemy.active ? enemyName : undefined } }
        : undefined,
      art: introArt
        ? artFigureHtml(introArt, '(max-width: 900px) 100vw, 300px')
        : MISSION_ART[mis.id]
          ? `<figure class="ed-art"><img src="${MISSION_ART[mis.id]}" alt="${escapeHtml(mis.title)}" decoding="async"><figcaption>${t('hud.menu.briefing.captureCaption')}</figcaption></figure>`
          : '',
      story: context,
      didYouKnow: funFact,
      commanders: commanders
        ? `<div class="ed-commanders${(mis.commanders?.length ?? 0) >= CAST_LAYOUT_MIN ? ' ed-commanders--cast' : ''}">${commanders}</div>`
        : '',
      sources,
      facts: [
        {
          label: t('hud.menu.briefing.factPeriod'),
          value: `${period.name}${mis.periodNote ? ` · ${mis.periodNote}` : ` · ${period.dates}`}`,
        },
        { label: t('hud.menu.briefing.factMap'), value: MAP_LABEL[mis.map.type] },
        { label: t('hud.menu.briefing.factSides'), value: sides },
      ],
      objectives: briefingObjectives.map((o, i) => ({ title: titles[i], optional: !!o.optional })),
      onStart: () => {
        this.clearOverlays();
        onStart();
        if (this.game.introEnabled) this.showMissionTitle(mis);
        // `goals=0` and the trailer director film the opening: a modal would stop the match on them.
        const params = new URLSearchParams(location.search);
        const filming = params.get('goals') === '0' || params.get('director') === '1';
        this.objectivesAtStart = this.game.introEnabled && !filming;
      },
      onBack: () => this.showCampaignHub(campaign?.id),
    });
  }

  /** The campaign path of La Senda del Sol: every released mission is open. */
  showCampaignHub(selected?: CampaignId): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    const ov = this.el('div', 'ed-overlay ed-campaign-hub');
    renderCampaignPath(ov, {
      progress: this.readCampaignProgress(),
      selected,
      onPlay: (id) => this.launchMission(id),
      onPrologue: (id) => this.showCampaignIntroReplay(id),
      onEnding: (id) => this.playCampaignEnding(id),
      onSeriesEnding: () => this.playSeriesEnding(),
      onBack: () => this.showMainMenu(),
    });
  }

  /** Backwards-compatible name used by older callers. */
  showCampaignMenu(): void {
    this.showCampaignHub();
  }

  private showCampaignIntroReplay(id: CampaignId): void {
    const campaign = CAMPAIGNS.find((c) => c.id === id) ?? CAMPAIGNS[0]!;
    this.clearOverlays();
    this.setMenuOpen(true);
    this.game.audio.cinematicSting();
    new CinematicPlayer(this.root, {
      beats: campaign.prologue,
      // Each campaign's own art only: Caral's capture is not a backdrop for the Viceroyalty.
      background: CAMPAIGN_ART[campaign.id],
      kicker: t('hud.menu.campaignIntro.kicker', {
        number: t('hud.menu.campaignHub.campaignNumber', {
          n: campaignRoman(campaign.id),
          total: romanNumeral(CAMPAIGNS.length),
        }),
        campaign: campaign.title.toUpperCase(),
      }),
      finalLabel: t('hud.menu.campaignHub.introReplay'),
      onDone: () => this.showCampaignHub(campaign.id),
    });
  }

  /** The closing scenes of a campaign; the last campaign's lead into the farewell of the game. */
  private playCampaignEnding(id: CampaignId): void {
    const campaign = CAMPAIGNS.find((c) => c.id === id);
    if (!campaign?.ending) {
      this.showCampaignHub(id);
      return;
    }
    const last = campaign === CAMPAIGNS.at(-1);
    this.playScenes(
      campaign.ending,
      campaign.title,
      t(last ? 'hud.menu.finale.continue' : 'hud.menu.campaignHub.introReplay'),
      () => (last ? this.playSeriesEnding() : this.showCampaignHub(id)),
    );
  }

  private playSeriesEnding(): void {
    this.playScenes(SERIES_ENDING, CAMPAIGN_SERIES_TITLE, t('hud.menu.finale.open'), () => this.showSeriesFinale());
  }

  private playScenes(beats: CinematicBeat[], series: string, finalLabel: string, onDone: () => void): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    this.game.audio.cinematicSting();
    new CinemaIntro(this.root, { beats, series, finalLabel, onDone });
  }

  private showSeriesFinale(): void {
    this.clearOverlays();
    this.setMenuOpen(true);
    renderSeriesFinale(this.el('div', 'ed-overlay'), {
      progress: this.readCampaignProgress(),
      onPlay: (id) => this.launchMission(id),
      onBack: () => this.showCampaignHub(CAMPAIGNS.at(-1)!.id),
    });
  }

  private launchMission(id: string): void {
    this.game.settings.missionId = id;
    this.setMenuOpen(false);
    this.clearOverlays();
    this.game.resetGame();
  }

  private readCampaignProgress() {
    try {
      return parseCampaignProgress(localStorage.getItem('peru-campaign'));
    } catch {
      return parseCampaignProgress(null);
    }
  }

  /** Register a released mission as completed, preserving the legacy numeric value. */
  saveCampaignProgress(id: string): void {
    const campaign = getCampaignForMission(id);
    if (!campaign || !campaign.releasedMissionIds.includes(id)) return;
    try {
      const next = markMissionComplete(this.readCampaignProgress(), campaign.id, id);
      localStorage.setItem('peru-campaign', JSON.stringify(next));
    } catch {
      /* noop */
    }
  }

  private setTimeOfDay(v: GameSettings['timeOfDay']): void {
    this.game.settings.timeOfDay = v;
    const map: Record<string, number> = { morning: 0.62, noon: 0.5, dusk: 0.28, night: 0.05 };
    this.game.sky.setTimeOfDay(map[v] ?? 0.5);
  }

  private showPauseMenu(): void {
    if (!this.game.getPaused()) this.game.togglePause();
    else this.setPaused(true);
  }

  private showOptions(from: 'main' | 'pause' = 'pause'): void {
    this.clearOverlays();
    const ov = this.el('div', 'ed-overlay');
    const panel = this.el('div', 'ed-panel ed-options-panel', ov);
    panel.innerHTML = `<h2>${t('hud.menu.options.title')}</h2><div class="sub">${t('hud.menu.options.sub')}</div>`;
    const section = (title: string): HTMLElement => {
      const box = this.el('section', 'ed-opt-section', panel);
      this.el('h3', '', box).textContent = title;
      return this.el('div', 'ed-opt-grid', box);
    };
    let row = section(t('hud.menu.options.section.image'));
    const q = this.field(
      t('hud.menu.options.quality'),
      this.select(
        ['high', 'medium', 'low'] as const,
        { high: t('quality.high'), medium: t('quality.medium'), low: t('quality.low') },
        this.game.settings.quality,
        (v) => {
          this.game.settings.qualityChosen = true;
          this.game.setQuality(v);
        },
      ),
    );
    row.appendChild(q);
    this.toggle(
      row,
      t('hud.menu.options.cinematic'),
      [t('toggle.on'), t('toggle.off')],
      () => this.game.settings.cinematic,
      (v) => {
        this.game.settings.cinematic = v;
        this.game.postfx.setCinematic(v);
      },
    );
    row = section(t('hud.menu.options.section.camera'));
    this.toggle(
      row,
      t('hud.menu.options.rotate'),
      [t('toggle.onF'), t('toggle.offF')],
      () => this.game.settings.rotateCamera,
      (v) => {
        this.game.settings.rotateCamera = v;
        this.game.camera.setRotationEnabled(v);
      },
    );
    row.appendChild(
      this.field(
        t('hud.menu.options.cameraSpeed'),
        this.select(
          ['slow', 'normal', 'fast'] as const,
          { slow: t('cameraSpeed.slow'), normal: t('cameraSpeed.normal'), fast: t('cameraSpeed.fast') },
          this.game.settings.cameraSpeed,
          (v) => {
            this.game.settings.cameraSpeed = v;
            this.game.camera.setSpeedScale(CAMERA_SPEED_SCALE[v]);
          },
        ),
      ),
    );
    this.toggle(
      row,
      t('hud.menu.options.edgeScroll'),
      [t('toggle.onM'), t('toggle.offM')],
      () => this.game.settings.edgeScroll,
      (v) => {
        this.game.settings.edgeScroll = v;
        this.game.camera.setEdgeScroll(v);
        this.game.saveSettings();
      },
    );
    row = section(t('hud.menu.options.section.audio'));
    this.toggle(
      row,
      t('hud.menu.options.sound'),
      [t('toggle.onM'), t('toggle.offM')],
      () => this.game.settings.soundEnabled,
      (v) => {
        this.game.settings.soundEnabled = v;
        this.game.audio.setEnabled(v);
        this.game.saveSettings();
      },
    );
    this.toggle(
      row,
      t('hud.menu.options.music'),
      [t('toggle.onF'), t('toggle.offF')],
      () => this.game.settings.musicEnabled,
      (v) => {
        this.game.settings.musicEnabled = v;
        this.game.audio.setMusicEnabled(v);
        this.game.saveSettings();
      },
    );
    this.slider(
      row,
      t('hud.menu.options.masterVolume'),
      () => this.game.settings.masterVolume,
      (v) => this.game.setAudioVolumes({ master: v }),
      () => this.game.saveSettings(),
    );
    this.slider(
      row,
      t('hud.menu.options.sfxVolume'),
      () => this.game.settings.sfxVolume,
      (v) => this.game.setAudioVolumes({ sfx: v }),
      () => this.game.saveSettings(),
    );
    this.slider(
      row,
      t('hud.menu.options.musicVolume'),
      () => this.game.settings.musicVolume,
      (v) => this.game.setAudioVolumes({ music: v }),
      () => this.game.saveSettings(),
    );
    this.slider(
      row,
      t('hud.menu.options.ambienceVolume'),
      () => this.game.settings.ambienceVolume,
      (v) => this.game.setAudioVolumes({ ambience: v }),
      () => this.game.saveSettings(),
    );
    row = section(t('hud.menu.options.section.game'));
    this.toggle(
      row,
      t('hud.menu.options.fog'),
      [t('toggle.onF'), t('toggle.offF')],
      () => this.game.settings.fogOfWar,
      (v) => this.game.setFogOfWar(v),
    );
    this.toggle(
      row,
      t('hud.menu.options.hints'),
      [t('toggle.on'), t('toggle.off')],
      () => this.game.settings.showHints,
      (v) => (this.game.settings.showHints = v),
    );
    this.toggle(
      row,
      t('hud.menu.options.showFps'),
      [t('toggle.onM'), t('toggle.offM')],
      () => this.game.settings.showFps,
      (v) => {
        this.game.settings.showFps = v;
        this.game.hud.setShowFps(v);
        this.game.saveSettings();
      },
    );
    if (statsConfigured()) {
      this.toggle(
        row,
        t('hud.menu.options.playStats'),
        [t('toggle.onF'), t('toggle.offF')],
        statsAllowed,
        setStatsAllowed,
      );
    }
    const hotkeys = this.el('section', 'ed-opt-section', panel);
    this.el('h3', '', hotkeys).textContent = t('hud.menu.options.hotkeys');
    const hotkeyHint = this.el('div', 'sub', hotkeys);
    hotkeyHint.textContent = t('hud.menu.options.hotkeysHint');
    this.renderHotkeyEditor(hotkeys);
    const back = this.el('button', 'ed-primary', panel);
    back.textContent = t('hud.menu.options.back');
    back.addEventListener('click', () => (from === 'main' ? this.showMainMenu() : this.showPauseMenu()));
  }

  private renderHotkeyEditor(parent: HTMLElement): void {
    const grid = this.el('div', 'ed-hotkey-grid', parent);
    for (const hotkey of HOTKEYS) {
      const row = this.el('div', 'ed-hotkey-row', grid);
      const label = this.el('span', '', row);
      label.textContent = hotkey.label;
      const button = this.el('button', 'ed-ghostbtn', row) as HTMLButtonElement;
      const render = (): void => {
        const key = keyFor(hotkey.action, this.game.settings.hotkeys);
        button.textContent = key === ' ' ? t('hud.menu.options.space') : key.toUpperCase();
      };
      render();
      button.addEventListener('click', () => {
        button.textContent = t('hud.menu.options.pressKey');
        const onKey = (event: KeyboardEvent): void => {
          event.preventDefault();
          event.stopImmediatePropagation();
          window.removeEventListener('keydown', onKey, true);
          if (event.key === 'Escape') {
            render();
            return;
          }
          const key = event.key.toLowerCase();
          if (['shift', 'control', 'alt', 'meta'].includes(key)) {
            render();
            return;
          }
          const next = { ...this.game.settings.hotkeys, [hotkey.action]: key };
          if (isReservedKey(key) || keymapConflicts(next).length > 0) {
            this.showToast(t('hud.toast.hotkeyConflict'), 'warning');
            render();
            return;
          }
          this.game.settings.hotkeys = normalizeKeymap(next);
          this.game.camera.setKeymap(this.game.settings.hotkeys);
          this.game.saveSettings();
          this.refreshHelp();
          this.bottomKey = '';
          this.showToast(t('hud.toast.hotkeyUpdated'), 'success');
          render();
        };
        window.addEventListener('keydown', onKey, true);
      });
    }
  }

  private field(label: string, input: HTMLElement): HTMLElement {
    const f = this.el('div', 'ed-field');
    f.appendChild(this.el('label', '')).textContent = label;
    f.appendChild(input);
    return f;
  }

  /** A labelled on/off button for a settings panel (`words` = [on, off]). */
  private toggle(
    parent: HTMLElement,
    label: string,
    words: [string, string],
    get: () => boolean,
    set: (v: boolean) => void,
  ): void {
    const btn = document.createElement('button');
    btn.className = 'ed-ghostbtn';
    const render = () => (btn.textContent = get() ? words[0] : words[1]);
    render();
    btn.addEventListener('click', () => {
      set(!get());
      render();
    });
    parent.appendChild(this.field(label, btn));
  }

  /** A 0–100 volume slider for a mixer bus; the value is shown next to the track. */
  private slider(
    parent: HTMLElement,
    label: string,
    get: () => number,
    set: (v: number) => void,
    commit: () => void,
  ): void {
    const wrap = document.createElement('div');
    wrap.className = 'ed-volume';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.step = '5';
    input.value = String(Math.round(get() * 100));
    const value = this.el('span', 'ed-volume-value');
    const paint = (): void => {
      value.textContent = `${input.value}%`;
      input.style.setProperty('--fill', `${input.value}%`);
    };
    paint();
    input.addEventListener('input', () => {
      paint();
      set(Number(input.value) / 100);
    });
    input.addEventListener('change', () => {
      set(Number(input.value) / 100);
      commit();
    });
    wrap.append(input, value);
    parent.appendChild(this.field(label, wrap));
  }

  private select<T extends string>(
    values: readonly T[],
    labels: Record<string, string>,
    value: T,
    onChange: (v: T) => void,
  ): HTMLSelectElement {
    const sel = document.createElement('select');
    for (const v of values) {
      const opt = document.createElement('option');
      opt.value = v;
      opt.textContent = labels[v] ?? v;
      sel.appendChild(opt);
    }
    sel.value = value;
    sel.addEventListener('change', () => onChange(sel.value as T));
    return sel;
  }

  private clearOverlays(): void {
    this.root.querySelectorAll('.ed-overlay, .ed-mission-card').forEach((e) => e.remove());
  }

  /** Hide the in-game HUD while a modal menu is open. */
  private setMenuOpen(v: boolean): void {
    this.root.classList.toggle('menu-open', v);
  }

  // --- update ---

  /** One snapshot per second of the player's stock, for the per-minute estimate in the tooltip. */
  private resourceHistory: { at: number; values: Resources }[] = [];
  private eraKey = '';

  /**
   * Top bar: resources with their income estimate, the population warning and the era.
   * Called from the 0.15 s tick instead of rewriting the DOM on every frame.
   */
  private refreshTopBar(): void {
    const p = this.game.players[0];
    if (!p) return;
    const now = performance.now();
    const last = this.resourceHistory[this.resourceHistory.length - 1];
    if (!last || now - last.at >= 1000) {
      this.resourceHistory.push({ at: now, values: { ...p.resources } });
      if (this.resourceHistory.length > 61) this.resourceHistory.shift();
    }
    const first = this.resourceHistory[0];
    const seconds = first ? (now - first.at) / 1000 : 0;
    // Resources unavailable in the match (e.g. Stone without a Quarry or quarry nodes, Silver in Caral).
    const stoneOff = !this.game.canBuildKind(BuildingKind.REFINERY) && !this.resourceOnMap('well');
    const counted = this.game.missionDef?.ammunition?.resource;
    // An army that fights with the men it has: nothing to buy, build or train.
    const def = this.game.missionDef;
    const battle = !!counted || (def?.allowedUnits?.length === 0 && def.allowedBuildings?.length === 0);
    const silverOff = counted !== 'silver' && !this.resourceOnMap('mine') && Math.floor(p.resources.silver) === 0;
    for (const k of RESOURCE_KEYS) {
      const el = this.resEls[k];
      const val = Math.floor(p.resources[k]);
      const span = el.querySelector('.res-val')!;
      const text = formatNumber(val);
      if (span.textContent !== text) span.textContent = text;
      // A battle fought with counted cartridges has no other store: the rest is not a shortage either.
      const idle = battle && k !== counted && val === 0;
      const unavailable = idle || (k === 'stone' && stoneOff) || (k === 'silver' && silverOff);
      el.classList.toggle('res-unavailable', unavailable);
      // A resource the map does not have is dimmed, never red: zero silver in Caral is not a shortage.
      el.classList.toggle('res-low', !unavailable && val < 30);
      // Gross income: only increases between samples, so spending does not read as a negative rate.
      let gained = 0;
      if (seconds > 5) {
        for (let i = 1; i < this.resourceHistory.length; i++) {
          const previous = this.resourceHistory[i - 1]!.values[k];
          const current = this.resourceHistory[i]!.values[k];
          if (current > previous) gained += current - previous;
        }
      }
      const rate = seconds > 5 ? (gained / seconds) * 60 : 0;
      const rateText = rate >= 1 ? t('hud.topbar.rate', { sign: '+', rate: Math.round(rate) }) : '';
      const tip = t('hud.topbar.resourceTip', { name: this.game.resourceInfo(k).name, value: text, rate: rateText });
      if (el.title !== tip) {
        el.title = tip;
        el.setAttribute('aria-label', tip);
      }
    }
    const used = p.populationUsed;
    const cap = p.populationCap;
    const popText = battle ? `${used}` : `${used}/${cap}`;
    const popSpan = this.popEl.querySelector('span')!;
    if (popSpan.textContent !== popText) popSpan.textContent = popText;
    const popTip = t('hud.topbar.popTip', { used, cap });
    if (this.popEl.title !== popTip) {
      this.popEl.title = popTip;
      this.popEl.setAttribute('aria-label', popTip);
    }
    // Nothing is trained in such a battle either, so a full army is not a warning.
    const ratio = cap > 0 && !battle ? used / cap : 0;
    this.popEl.classList.toggle('near', ratio >= 0.85 && used < cap);
    this.popEl.classList.toggle('full', !battle && used >= cap);
    const period = getPeriod(this.game.settings.period);
    const hasNote = !!this.game.mission?.def.periodNote;
    const eraKey = `${period.name}|${hasNote ? '' : period.dates}|${p.era}`;
    if (this.eraKey !== eraKey) {
      this.eraKey = eraKey;
      this.eraEl.querySelector('.era-name')!.textContent = period.name;
      this.eraEl.querySelector('.era-dates')!.textContent = hasNote ? '' : ` · ${period.dates}`;
      this.eraDot.style.background = `#${ERA_COLORS[p.era].toString(16).padStart(6, '0')}`;
    }
  }

  update(dt: number, time: number): void {
    void time;
    this.updateAcc += dt;
    const names = this.game.worldLabels;
    this.damage.update(this.game.camera.camera, dt, names ? (x, y, w, h) => names.coversName(x, y, w, h) : undefined);
    const now = performance.now();
    if (this.alertPings.length) this.alertPings = this.alertPings.filter((p) => p.until > now);
    // dialogue with auto-close
    // Reading time is real time: the campaign pace and the 3× speed the valley up, not the reader. It waits
    // under a title card.
    const { pace, speed } = this.game.loop;
    const reading = this.isMissionCardOpen() || this.isObjectivesOpen() || this.isActClosing();
    if (!reading && this.dialogue.update(dt / (pace * speed))) this.renderDialogue();
    if (this.afterDialogue && !this.dialogue.current) {
      const next = this.afterDialogue;
      this.afterDialogue = null;
      next();
    }
    // campaign objectives panel (tick shared with the minimap); the chapter card
    // owns the screen until the player dismisses it
    if (this.game.mission) {
      if (!this.helpDefaultApplied) {
        // In a campaign the column already carries the objectives and the tutorial: start the
        // shortcuts folded behind the "?" button so three panels never fight for the same space.
        this.helpDefaultApplied = true;
        this.root.classList.add('help-collapsed');
      }
      const cardOpen = this.isMissionCardOpen();
      this.objTrackerEl.style.display = cardOpen ? 'none' : '';
      if (this.updateAcc > 0.15) this.refreshSignals();
      if (!cardOpen && this.updateAcc > 0.15) this.refreshObjectives();
      if (this.objectivesAtStart && !this.game.isCinematicActive()) {
        this.objectivesAtStart = false;
        this.openObjectives(true);
      }
    } else {
      this.objTrackerEl.style.display = 'none';
    }
    if (this.updateAcc > 0.15) {
      this.updateAcc = 0;
      this.refreshTopBar();
      this.cityPanel.refresh(
        this.game.mission,
        this.game.players[0]?.resources.food ?? 0,
        this.isMissionCardOpen(),
        (kind) => this.game.buildingName(kind),
      );
      const idle = this.game.idleWorkerIds().length;
      this.idleEl.querySelector('.idle-val')!.textContent = String(idle);
      this.idleEl.classList.toggle('none', idle === 0);
      this.idleEl.setAttribute('aria-label', t('hud.topbar.idleAria', { count: idle }));
      // `?speed=` (and any other outside change) must light the matching button.
      if (this.shownSpeed !== this.game.loop.speed) this.syncSpeed();
      this.renderBottomIfChanged();
      this.updateBottomProgress();
      this.renderMinimap();
    }
    if (this.showFps)
      this.fpsEl.textContent = t('hud.fps.value', {
        fps: this.game.loop.getFps(),
        quality: this.game.getAppliedQuality(),
      });
  }
}
