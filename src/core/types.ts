export const RESOURCE_KEYS = ['food', 'wood', 'silver', 'stone'] as const;
export type ResourceKey = (typeof RESOURCE_KEYS)[number];

export type Resources = Record<ResourceKey, number>;

export const ZERO_RESOURCES: Resources = { food: 0, wood: 0, silver: 0, stone: 0 };

export enum Era {
  FORMATIVE = 0,
  REGIONAL_STATES = 1,
  TAHUANTINSUYO = 2,
  VICEROYALTY = 3,
  REPUBLIC = 4,
  CONTEMPORARY = 5,
}

export const ERA_COLORS: Record<Era, number> = {
  [Era.FORMATIVE]: 0xb0885a,
  [Era.REGIONAL_STATES]: 0xa85a3a,
  [Era.TAHUANTINSUYO]: 0xc8a040,
  [Era.VICEROYALTY]: 0x7a5a8a,
  [Era.REPUBLIC]: 0x3a6a7a,
  [Era.CONTEMPORARY]: 0x4a6a9a,
};

export enum CivId {
  // Pre-Hispanic
  CARAL = 'caral',
  CHAVIN = 'chavin',
  PARACAS = 'paracas',
  CUPISNIQUE = 'cupisnique',
  MOCHE = 'moche',
  NAZCA = 'nazca',
  RECUAY = 'recuay',
  WARI = 'wari',
  TIAHUANACO = 'tiahuanaco',
  CHIMU = 'chimu',
  CHINCHA = 'chincha',
  CHANCA = 'chanca',
  COLLAS_LUPACA = 'collas_lupaca',
  HUANCA = 'huanca',
  INCA_KILLKE = 'inca_killke',
  AYLLUS = 'ayllus',
  INCA = 'inca',
  // Historical (post-Hispanic)
  HUESTE_INDIANA = 'hueste_indiana',
  REALISTAS = 'realistas',
  PATRIOTAS = 'patriotas',
  REPUBLIC = 'republica',
  CHILE = 'chile',
}

/** Base geography of a civilization: determines the map type. */
export type Geography = 'coast' | 'andes' | 'altiplano';

/** Playable map types. */
export type MapType = 'coast' | 'andes' | 'altiplano' | 'jungle';

/**
 * Historical periods (period-locked matches, no anachronistic modernization).
 * `level` maps to the internal tech level (0-5) used by stats/models.
 */
export enum HistoricalPeriod {
  ARCHAIC = 0,
  EARLY_HORIZON = 1,
  EARLY_INTERMEDIATE = 2,
  MIDDLE_HORIZON = 3,
  LATE_INTERMEDIATE = 4,
  LATE_HORIZON = 5,
  VICEROYALTY = 6,
  INDEPENDENCE = 7,
  REPUBLIC = 8,
  CONTEMPORARY = 9,
}

export enum UnitKind {
  WORKER = 'worker',
  SOLDIER = 'soldier', // basic infantry (militia -> grunt)
  MUSKETEER = 'musketeer', // legacy id: basic ranged (sling -> arquebus -> rifle)
  RIFLEMAN = 'rifleman', // legacy id: elite ranged (bow -> musket -> rifle)
  SNIPER = 'sniper', // elite marksman (firearm from the Viceroyalty)

  HUSSAR = 'hussar', // light cavalry
  CAVALRY = 'cavalry', // heavy / armored cavalry
  TANK = 'tank', // late elite cavalry
  SCOUT = 'scout', // light scout
  CARAVAN = 'caravan', // trade caravan (llama / mule train)
  MERCHANT = 'merchant', // Caral's trader on foot (no pack animals in the Late Archaic)
  PRIEST = 'priest', // Caral's religious authority: leads the community's rites
  ANTI_AIR = 'anti_air', // anti-air / skirmisher
  ARTILLERY = 'artillery', // long-range siege
  MORTAR = 'mortar', // area siege
  COMMISSAR = 'commissar', // conversion (monk)
  MISSIONARY = 'missionary', // conversion (colonial/republican)
  NUCLEAR = 'nuclear', // atomic-era tactical weapon (area)

  MOCHE_WARRIOR = 'moche_warrior', // unique Moche infantry
  RECUAY_WARRIOR = 'recuay_warrior', // unique Recuay infantry
  WARI_GUARDIAN = 'wari_guardian', // unique Wari infantry
  CHANCA_WARRIOR = 'chanca_warrior', // unique Chanca infantry
  CHIMU_FIXI = 'chimu_fixi', // unique Chimú infantry; the id is kept for saves, the unsourced word is not shown
  INCA_WARRIOR = 'inca_warrior', // unique Inca infantry
  INCA_SLINGER = 'inca_slinger', // unique Inca ranged (sling; not a firearm)

  REALISTA_DRAGON = 'realista_dragon', // unique Realista cavalry
  PATRIOTA_MONTONERA = 'patriota_montonera', // unique Patriota cavalry
  REPUBLICA_DEFENSOR = 'republica_defensor', // unique Republican infantry
  CHILE_INFANTE = 'chile_infante', // unique Chilean infantry
}

export enum BuildingKind {
  CENTER = 'center',
  HOUSE = 'house',
  MILL = 'mill',
  SAWMILL = 'sawmill',
  SMELTER = 'smelter',
  REFINERY = 'refinery',
  BARRACKS = 'barracks',
  ARSENAL = 'arsenal',
  STABLE = 'stable',
  FACTORY = 'factory',
  FORTRESS = 'fortress',
  WALL = 'wall',
  GATE = 'gate',
  TOWER = 'tower',
  MARKET = 'market',
  INSTITUTE = 'institute',
  FARM = 'farm',
  WONDER = 'wonder',
  FIRE_ALTAR = 'fire_altar', // Caral's sacred-fire altar: only where a mission allows it
}

export interface OrderTarget {
  x: number;
  z: number;
  entityId?: number;
  /** A rally point set on a resource or a chacra: the new workers go to work there. */
  job?: GatherAnchor;
}

export enum OrderKind {
  IDLE = 'idle',
  MOVE = 'move',
  ATTACK_MOVE = 'attack_move',
  ATTACK = 'attack',
  GATHER = 'gather',
  BUILD = 'build',
  CONSTRUCT = 'construct',
  PATROL = 'patrol',
  GARRISON = 'garrison',
  DELIVER = 'deliver',
  TRADE = 'trade',
  CONVERT = 'convert',
  BARTER = 'barter',
}

/**
 * A merchant's round trip (`OrderKind.BARTER`): load the surplus at the store (`Order.entityId`), carry it to
 * the trading partner (`Order.target`), barter it there and bring the goods back. Kept on the order so a save
 * or a replay resumes the trip where it was.
 */
export interface BarterLeg {
  heritageId: string;
  stage: 'load' | 'go' | 'back';
  /** What the merchant carries now: the surplus on the way out, the goods on the way back. */
  load: Partial<Resources>;
}

export interface Order {
  kind: OrderKind;
  target?: OrderTarget;
  entityId?: number;
  origin?: OrderTarget;
  barter?: BarterLeg;
}

/** Where a worker was harvesting, kept across a build so it can go back to work (issue 381). */
export interface GatherAnchor {
  id: number;
  kind: string;
  x: number;
  z: number;
}

export type CombatStance = 'agresivo' | 'defensivo' | 'pasivo';

export type Team = 0 | 1;

/**
 * Aggregated per-player bonuses (technologies + civilization). Additive fields are
 * numeric modifiers: multipliers where noted (`attack`, `speed`, `training`),
 * flat amounts (`carry`, `los`, `range`, `population`). `armor` is a fractional
 * reduction of incoming damage (0.1 = -10%, capped in `computeDamage`).
 * `gathering` values are additive multipliers per resource.
 */
export interface CivBonuses {
  attack: number;
  armor: number;
  gathering: Partial<Resources>;
  carry: number;
  los: number;
  range: number;
  speed: number;
  training: number;
  population: number;
}

/** Numeric civilization bonuses (a partial set of player bonuses). */
export type CivEffects = Partial<CivBonuses>;

/** Kinds of harvestable world nodes (tree, mine, ...). */
export type ResourceKind = 'tree' | 'mine' | 'well' | 'hunt' | 'fishing' | 'berry';

/** Where a harvest came from: a world node, or the player's own field. */
export type HarvestSource = ResourceKind | 'farm';

export interface PlayerState {
  id: number;
  name: string;
  civ: CivId;
  team: Team;
  colorHex: string;
  isAI: boolean;
  difficulty: number; // 0..1
  resources: Resources;
  populationUsed: number;
  populationCap: number;
  era: Era;
  ageBuildings: number; // advancement building counter
  techs: Set<string>;
  alive: boolean;
  kills: number;
  totalLost: number;
  wonderActive: boolean;
  /** Depleted chacras are sown again on their own while someone tends them, unless this is false. */
  autoReplant?: boolean;
  bonus: CivBonuses;
  stats: { created: number; destroyed: number; military: number; econ: number };
}

type EmptyEvent = Record<string, never>;
type HarvestEvent = { x: number; z: number; owner: number };
/** A presentation-only world sound; coordinates let the mixer place it around the camera. */
type SpatialEvent = { x: number; z: number };

/** Why a player-owned unit could not make progress on its current order. */
export type AlertReason = 'no-route' | 'stuck' | 'no-dropsite';

/** Catalog of global bus events (source of truth for `bus`). */
export type GameEvents = {
  'game:ready': EmptyEvent;
  'game:end': { winner: number | null };
  'player:era': { player: number; era: Era };
  'player:defeat': { player: number };
  'wonder:time': { owner: number; time: number };
  'unit:selected': { ids: number[] };
  'unit:died': { id: number; owner: number; kind: string };
  'unit:converted': { id: number; from: number; to: number };
  'building:died': { id: number; owner: number; kind: string };
  'resources:changed': { player: number; resources: Resources };
  alert: {
    icon: string;
    text: string;
    x: number;
    z: number;
    warn?: boolean;
    /** Player-owned unit the alert refers to (click selects/focuses it). */
    unitId?: number;
    /** Machine-readable cause for tests and future UI affordances. */
    reason?: AlertReason;
    order?: OrderKind;
  };
  'fx:shot': SpatialEvent;
  'fx:artillery': SpatialEvent;
  'fx:bow': SpatialEvent;
  'fx:sling': SpatialEvent;
  'fx:explosion': SpatialEvent;
  'fx:death': SpatialEvent;
  'fx:hit': SpatialEvent;
  /** A worker's harvest stroke on wood (axe) or stone/silver (pick); food harvests make no sound. */
  'fx:wood': HarvestEvent;
  'fx:mine': HarvestEvent;
};
