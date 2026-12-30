import type { GameSettings } from '../core/Config';
import type { BuildingKind, HarvestSource, ResourceKey, Resources, UnitKind } from '../core/types';
import type { Unit, UnitFate } from '../entities/Unit';
import type { SimNotifier, SimWorld } from '../game/SimContext';
import type { ModelSpec } from '../model/defs/units';
import type { RigVariant } from '../model/defs/modelAssets';
import type { PortraitId } from '../model/defs/commanders';
import type { HeritageBuildingId } from '../model/defs/heritage';
import type { SitePhasePlan } from '../model/defs/sitePhases';
import type { Mission } from './Mission';
import type { ActClosing, MissionDef, MissionPoint, TutorialAdvisor } from './types';

/**
 * What a mission and its tutorial see of the running match. `Game` satisfies it structurally. The presentation
 * it drives (HUD, camera, particles, fog, cinematics) comes through the narrow ports below, so the campaign
 * never depends on the renderer or the UI classes, and a headless match can stand in for any of them.
 */

/** The mission's voice on screen: briefings, dialogue, objective banners and the tutorial card. */
export interface MissionHud extends SimNotifier {
  announceObjective(
    kind: 'new' | 'completed' | 'failed',
    title: string,
    at?: { x: number; z: number } | null,
    id?: string,
  ): void;
  showDialogue(
    name: string,
    text: string,
    duration?: number,
    portrait?: PortraitId,
    urgent?: boolean,
    stale?: () => boolean,
  ): void;
  showActCard(kicker: string, title: string, text: string, image?: string, closing?: ActClosing): void;
  /** Name a new act without stopping play. */
  showActPlaque(kicker: string, title: string, closing?: ActClosing): void;
  isMissionCardOpen(): boolean;
  showBriefing(mis: MissionDef, onStart: () => void): void;
  playMissionIntro(mis: MissionDef, done: () => void): void;
  showTutorialStep(text: string, index: number, total: number, onSkip?: () => void, advisor?: TutorialAdvisor): void;
  hideTutorial(): void;
  /** Leave only the header of the hint on screen; the player can open it again. */
  foldTutorial(): void;
  highlightHud(selector: string): void;
  clearHudHighlight(): void;
}

/** The camera moves a mission scripts. */
export interface MissionCamera {
  focusOn(x: number, z: number): void;
  flyTo(x: number, z: number, zoom: number, seconds: number, holdClock?: boolean, waitWhile?: () => boolean): void;
  getYaw(): number;
  setYaw(yaw: number): void;
  getZoom(): number;
}

/** A burst of smoke, fire, sparks or dust for a scripted moment. */
export interface MissionEffects {
  emit(opts: {
    x: number;
    y: number;
    z: number;
    count?: number;
    color?: string | number;
    speed?: number;
    life?: number;
    size?: number;
    grow?: number;
    kind?: 'smoke' | 'fire' | 'spark' | 'explosion' | 'dust' | 'flare';
    spread?: number;
    gravity?: number;
    emissive?: boolean;
    plume?: boolean;
  }): void;
}

export interface MissionContext extends SimWorld {
  /** BattleGroups (`BattleHost`) needs the live map. */
  readonly units: Map<number, Unit>;
  readonly settings: Readonly<Pick<GameSettings, 'hotkeys'>>;
  readonly rng: { float(): number };
  readonly headless: boolean;
  readonly mission: Mission | null;
  readonly selectedUnits: readonly number[];

  // Presentation ports.
  readonly hud: MissionHud;
  readonly camera: MissionCamera;
  readonly particles: MissionEffects;
  readonly fow: { explore(cx: number, cz: number, radius: number): void };
  readonly loop: { start(): void };
  readonly terrain: { getHeight(x: number, z: number): number; readonly waterLevel?: number };
  /** The authored site's landmark, where the tutorial walks the player to. */
  readonly landmark: { position: { x: number; z: number } } | null;
  readonly runtime: {
    adjustStock(owner: number, delta: Partial<Resources>): void;
    /** Share (0..1) of the irrigation each connected plot gets. */
    canalShare?(): number;
    /** Metres to the nearest canal or acequia whose own gate is open. */
    canalDistance?(x: number, z: number): number;
    /** The nearest point of that water. */
    canalPoint?(x: number, z: number): { x: number; z: number } | null;
  };
  readonly introEnabled: boolean;
  isCinematicActive(): boolean;
  playIntro(): void;
  reframeMissionOpening(): void;
  getPaused(): boolean;
  togglePause(): void;

  // The authored site.
  readonly siteCenter: { x: number; z: number } | null;
  readonly canalSite: { x: number; z: number } | null;
  readonly sitePhase: string;
  readonly sitePhasePlan: SitePhasePlan;
  readonly sitePhaseRestored: boolean;
  readonly environmentRestored: boolean;
  /** Named environmental events and their progress (0..1). */
  readonly environment?: Readonly<Record<string, number>>;
  setSitePhase(phase: string): void;
  addSiteBuild(id: string): void;
  /** Presentation: stones rolling from one place to another. */
  rollRocks?(from: { x: number; z: number }, to: { x: number; z: number }, radius: number): void;
  /** Give one building its own model, e.g. a dwelling that improved; with `builders`, it is rebuilt before the eyes. */
  dressBuilding?(id: number, model: ModelSpec, builders?: readonly RigVariant[]): void;
  /** A family walks away from the city (presentation only: its people are already off the board). */
  familyLeaves?(from: { x: number; z: number }, to: MissionPoint, people: readonly RigVariant[]): void;
  isCanalOpen(branch?: number): boolean;
  startEnvironmentalEvent(event: string, instant?: boolean): void;
  playSiteRitual(x: number, z: number, sound?: 'pututu'): void;
  raiseMemoryStone(id: string, x: number, z: number, label: string, form?: 'slab' | 'boulder' | 'name'): void;

  // Heritage and discoveries.
  isHeritageVisited(id: HeritageBuildingId): boolean;
  isNearHeritage?(unit: Unit, id: HeritageBuildingId, radius: number): boolean;
  getVisitedHeritage(): HeritageBuildingId[];
  setVisitedHeritage(ids: HeritageBuildingId[]): void;
  revealDiscovery(id: HeritageBuildingId): void;

  // Scripted forces and the match's state.
  spawnScriptedUnit(kind: UnitKind, owner: number, x: number, z: number, tag?: string): Unit;
  /** Whether the people of this tag still only look on (`MissionDef.bystanders`), and what a fight can do to them. */
  looksOn(tag: string): boolean;
  fateOf(tag: string): UnitFate;
  retireCharacter(tag: string): { x: number; z: number } | null;
  /** Take a living unit off the board without a death. */
  dismissUnit(id: number): void;
  /** Put a new worker to the scarcest resource near it. */
  employ(id: number): void;
  declareTruce(owner: number, restored?: boolean): void;
  enemiesNear(x: number, z: number, radius: number, owner: number): Unit[];
  playerCenter(owner: number): { x: number; z: number };
  resolveMissionPoint(p: MissionPoint): { x: number; z: number };
  hasBuildings(player: number): boolean;
  harvestedBy(owner: number, kind: HarvestSource): number;
  buildingName(kind: BuildingKind): string;
  resourceInfo(key: ResourceKey): { name: string; icon: string };
}
