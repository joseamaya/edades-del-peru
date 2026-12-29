import type { TreeVariant } from '../model/defs/profiles';
import type { ReedSpecies } from '../model/defs/caralValley';
import type {
  Order,
  OrderTarget,
  Resources,
  HarvestSource,
  ResourceKind,
  UnitKind,
  BuildingKind,
  Era,
  CivBonuses,
  CombatStance,
  GatherAnchor,
} from '../core/types';
import type { GameSettings } from '../core/Config';
import type { ObjState } from '../campaign/types';
import type { BattleGroupSave, WaveBodySave } from '../campaign/BattleGroups';
import type { HeritageBuildingId } from '../model/defs/heritage';
import type { MatchStatsSave } from './matchStats';

/**
 * Bump on a breaking snapshot change and add its upgrade step in `saveMigrations.ts`; adding optional
 * fields is fine without a bump.
 */
export const SAVE_VERSION = 62;

export type { ResourceKind };

/** One row of the monotonic harvest ledger: player, node kind, amount. */
export type HarvestLedgerRow = [number, HarvestSource, number];
export interface TutorialBase {
  houses: number;
  barracks: number;
  soldiers: number;
  farms?: number;
  mills?: number;
  markets?: number;
}

export interface UnitSave {
  id: number;
  owner: number;
  kind: UnitKind;
  era: Era;
  pos: { x: number; y: number; z: number };
  yaw: number;
  hp: number;
  orders: Order[];
  targetEntityId: number | null;
  attackCooldown: number;
  gatherCarry: Resources;
  /** Carried load by node kind, credited to the harvest ledger on delivery (absent in older saves). */
  harvestCarry?: Partial<Record<HarvestSource, number>>;
  carryCapacity: number;
  convertProgress: number;
  garrisonedIn: number | null;
  isConstructing: number | null;
  rallyPoint: OrderTarget | null;
  combatStance: CombatStance;
  leashOrigin: { x: number; z: number } | null;
  moveSpeedLimit?: number | null;
  /** Metres galloped toward a charge (`Unit.chargeRun`). */
  chargeRun?: number;
  /** A man of a broken wave (`Unit.routed`). */
  routed?: boolean;
  /** Seconds left of a commander's call, and until he can call again (`callMen`). */
  heartened?: number;
  callCooldown?: number;
  buildEfficiency: number;
  gatherMultiplier: number;
  attackMultiplier: number;
  armorMultiplier: number;
  tag?: string;
  /** Gather anchor kept across a BUILD order (optional for older saves). */
  lastGather?: GatherAnchor | null;
  /** The worker's trade, kept across walks and work turns (optional for older saves). */
  lastJob?: GatherAnchor | null;
  /** A worker that stands until its next order (`Unit.waits`; optional for older saves). */
  waits?: boolean;
}

export interface BuildingSave {
  /** Its size over its kind's; absent at 1, which is also how a match begun before a mission enlarged it reads. */
  scale?: number;
  id: number;
  owner: number;
  kind: BuildingKind;
  era: Era;
  pos: { x: number; y: number; z: number };
  yaw: number;
  hp: number;
  constructionProgress: number;
  constructionComplete: boolean;
  productionQueue: { unit: UnitKind; progress: number }[];
  researchQueue: { tech: string; progress: number; playerId: number }[];
  garrisonedIds: number[];
  rallyPoint: OrderTarget;
  hasRallyPoint: boolean;
  attackCooldown: number;
  wonderTimer: number;
  foodAmount: number;
  /** Terrain/irrigation multiplier already folded into foodAmount (optional for older saves). */
  terrainYield?: number;
  tag?: string;
}

export interface ResourceNodeSave {
  id: number;
  kind: ResourceKind;
  x: number;
  z: number;
  amount: number;
  /** Original reserve, needed to reconstruct hunt visuals (optional for older saves). */
  maxAmount?: number;
  /** Drawn size of an authored quarry (absent means 1). */
  scale?: number;
  /** An authored tree's species (Caral's riparian groves); absent means the map profile picks. */
  variant?: TreeVariant;
  /** A cane brake or reed bed's plants (Caral's riverbanks). */
  reed?: ReedSpecies;
}

export interface PlayerSave {
  id: number;
  resources: Resources;
  populationUsed: number;
  era: Era;
  ageBuildings: number;
  techs: string[];
  alive: boolean;
  kills: number;
  totalLost: number;
  wonderActive: boolean;
  stats: { created: number; destroyed: number; military: number; econ: number };
  bonus: CivBonuses;
  /** Set to false when the player stopped the chacras from being sown again on their own. */
  autoReplant?: boolean;
}

export interface MissionSave {
  started: boolean;
  ended: boolean;
  won: boolean | null;
  /** Won, and the player stayed on in the living city. */
  staying?: boolean;
  timer: number;
  objState: [string, ObjState][];
  fired: string[];
  lastFired: [string, number][];
  /** Times each trigger fired; absent in saves written before repeating triggers were capped. */
  fireCounts?: [string, number][];
  spawnedCount: [string, number][];
  /** Per-hold-objective elapsed time (optional for older saves). */
  holdTimers?: [string, number][];
  /** Mission time each objective was activated (for `wait` beats; optional for older saves). */
  activatedAt?: [string, number][];
  /** Buildings already standing when a `newOnly` build objective activated (optional for older saves). */
  buildBaseline?: [string, number][];
  /** Per-deliver-objective amount already handed over (optional for older saves). */
  delivered?: [string, number][];
  /** Optional heritage field cards recorded during the mission. */
  heritage?: HeritageBuildingId[];
  /** Triggers that requested an objective whose prerequisite was still pending (optional for older saves). */
  deferredActivations?: [string, boolean][];
  /** Formed enemy waves still marching or in their barrage (optional for older saves). */
  battleGroups?: BattleGroupSave[];
  /** Formed enemy waves whose morale is tracked: standing, or broken and running (optional for older saves). */
  waveBodies?: WaveBodySave[];
  /** The living city (`MissionDef.city`); absent in missions without one. */
  city?: CitySave;
  /** The cartridge pouches on the field (`MissionDef.ammunition`); absent in missions that count none. */
  ammunition?: { laid: boolean; pouches: [number, number][] };
}

/** A mission's living city: its families' mood, the goods in store and the workshops' pieces in hand. */
export interface CitySave {
  active: boolean;
  wellbeing: number;
  goods: [string, number][];
  inHand: [string, number][];
  paused: string[];
  wear: number;
  growTimer: number;
  leaveTimer: number;
  guardTimers: [string, number][];
  routeTimer: number;
  /** Each dwelling's level and how far it is from the next or the previous one. */
  homes?: [id: number, level: number, growth: number, lapse: number, empty?: boolean][];
  /** How long food or water has been missing, and how close the city is to being lost. */
  hardship?: { missing: ['water' | 'food' | 'sea' | 'valley' | 'household', number][]; leave: number; ruin: number };
  /** Food left of the sea and of the valley, each with what had been harvested at the last count. */
  larder?: [sea: number, seaSeen: number, valley: number, valleySeen: number];
  /** The visitors' group on its way or at the centre, the centre's renown and the groups received. */
  guests?: { phase: 'coming' | 'waiting' | 'staying'; timer: number; people: number; renown: number; hosted: number };
  /** The bond of each provincial centre and the loaded caravans on the road. */
  provinces?: { bonds: [id: string, bond: number][]; cargo: [unit: number, id: string][] };
}

export interface TutorialSave {
  idx: number;
  /** Stable step id; older saves only have `idx`. */
  stepId?: string;
  begun: boolean;
  finished: boolean;
  delay: number;
  base: TutorialBase;
  /** Time the current step has been visible (optional for older saves; used by `elapsed` steps). */
  stepTime?: number;
}

export interface SaveData {
  version: number;
  settings: GameSettings;
  rngState: number;
  camera: { x: number; z: number; zoom: number; yaw: number };
  fog: string;
  players: PlayerSave[];
  units: UnitSave[];
  buildings: BuildingSave[];
  resourceNodes: ResourceNodeSave[];
  mission?: MissionSave;
  tutorial?: TutorialSave;
  /** Authored irrigation gate state (optional; absent in older saves). */
  canalOpen?: boolean;
  /** Secondary acequia gate states, in layout order (optional; absent in older saves). */
  canalBranches?: boolean[];
  /** Construction phase of the authored site's main monument (optional; absent in older saves). */
  sitePhase?: string;
  /** Site buildings raised one by one (Caral's smaller complexes); absent in older saves. */
  siteBuilds?: string[];
  /** Named environmental event progress (optional; absent in older saves). */
  environment?: Record<string, number>;
  /** Post-game samples; excluded from stateHash. */
  matchStats?: MatchStatsSave;
  /** Market pressure per player (optional for older saves). */
  markets?: Resources[];
  /** Monotonic harvest ledger by node kind (optional for older saves). */
  harvested?: HarvestLedgerRow[];
}
