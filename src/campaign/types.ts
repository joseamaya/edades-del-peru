import type { UnitFate } from '../entities/Unit';
import type { SceneryLabel, SceneryRule } from '../model/defs/sceneryLabels';
import type { CityBlow, CityDef } from './City';
import type { CinematicBeat } from './defs/cinematics';
import {
  Era,
  CivId,
  HistoricalPeriod,
  UnitKind,
  BuildingKind,
  Resources,
  ResourceKind,
  MapType,
  type CombatStance,
  type ResourceKey,
} from '../core/types';
import type { GeographicRegion, MapOverrides, NaturalGround, TreeVariant } from '../model/defs/profiles';
import type { PortraitId } from '../model/defs/commanders';
import type { HazardPatch } from '../model/defs/hazards';
import type { RigVariant } from '../model/defs/modelAssets';
import type { EnvironmentEventId } from '../core/environment';
import type { LandmarkId } from '../model/defs/landmarks';
import type { TerrainLayout } from '../model/defs/terrainLayout';
import type { FieldCamp } from '../model/defs/fieldCamp';
import type { AuthoredHeightField } from '../model/defs/authoredTerrain';
import type { SetpieceId } from '../model/defs/setpieces';
import type { HeritageBuildingId } from '../model/defs/heritage';
import type { AuthoredSiteId, DecorModelId } from '../model/defs/sites';
import type { ModelSpec } from '../model/defs/units';
import type { CropId } from '../model/preincaCrops';
import type { WaveOrder, WaveTactic } from './waveFormation';
import type { FaunaOverride } from '../model/defs/wildlife';

/** Normalized map point (0..1); resolved to world units from the mission map size. */
export interface MissionAnchor {
  x: number;
  z: number;
}

/** Authored scene anchors for a mission's two halves. */
export interface MissionSetpiece {
  id: SetpieceId;
  /** Caral Alto (the monumental Upper Half). */
  upper: MissionAnchor;
  /** Caral Bajo (the player's Lower Half). */
  lower: MissionAnchor;
  /** Rotation of the city's main axis (radians). */
  rotation?: number;
}

/**
 * Authored scenario layout. Left undefined for the classic procedural skirmish.
 * `base` fixes the player's starting center; `setpiece` adds a source-backed
 * scenery composition; `terrain` carves the documented local landforms.
 */
/**
 * A secondary acequia fed by the mission's main canal, with its own sluice gate. The gate starts
 * closed; opening it connects another field sector to the same water.
 */
export interface MissionCanalBranch {
  /** Player-facing name of the sector the branch waters (the gate's button on the canal card). */
  name: string;
  /** Normalized polyline from the main canal into the field sector. */
  path: MissionAnchor[];
  /** As the main canal's. */
  crossings?: readonly MissionAnchor[];
  /** Channel width in world units; defaults to the main canal's. */
  width?: number;
  /** Irrigation reach in metres; defaults to the main canal's. */
  irrigationReach?: number;
  /** Initial gate state; defaults to closed. */
  initiallyOpen?: boolean;
  /** Objective that must be active before the gate answers, like the main canal's lock; of several, any one. */
  lockedUntilObjective?: string | readonly string[];
  /** Toast shown when this branch is clicked while locked; defaults to the canal's hint. */
  lockedHint?: string;
}

export interface MissionCanal {
  /** Optional documented place-name for authored layouts. */
  name?: string;
  /** Normalized centre of the canal. */
  x: number;
  z: number;
  /** Length in world units; defaults to 24. */
  length?: number;
  /** Rotation of the canal axis (radians). */
  yaw?: number;
  /**
   * Optional normalized polyline from the intake to the fields. When present, the canal follows
   * this trace instead of the straight box; the first point is the intake and the gate.
   */
  path?: MissionAnchor[];
  /** Channel width in world units for the authored trace; defaults to 2.2. */
  width?: number;
  /**
   * The inner walls: packed earth (the coastal acequias, the default) or fitted stone (Chavín's
   * channels, the Wari and Inca highland canals).
   */
  lining?: 'earth' | 'stone';
  /** World rectangles where the channel runs under slabs: a drain below a temple or a paved plaza. */
  covered?: readonly { x: number; z: number; halfX: number; halfZ: number }[];
  /**
   * Normalized places where people walk over the channel rather than wade: on slabs where it is lined with stone,
   * on logs and earth elsewhere.
   */
  crossings?: readonly MissionAnchor[];
  /** Initial gate state; defaults to closed. */
  initiallyOpen?: boolean;
  /** Whether the authored canal contributes irrigation yield to nearby farms. */
  irrigation?: boolean;
  /** Irrigation reach in metres from the trace; defaults to 2.5. */
  irrigationReach?: number;
  /**
   * Objective that must be active before the gate answers (Caral's Act II canal). Until then the
   * gate is scenery: opening it would complete the objective the moment it appears.
   */
  lockedUntilObjective?: string;
  /** Toast shown when the gate is clicked while locked; defaults to Caral's «prepare the fields» hint. */
  lockedHint?: string;
  /** Optional heritage field card exposed by clicking the canal. */
  heritageId?: HeritageBuildingId;
  /** Secondary acequias fed by the main canal, each with its own gate. */
  branches?: MissionCanalBranch[];
  /**
   * Water the network carries at full river level, in watered-plot equivalents. When the farms
   * connected to the open network need more, every one of them shares what there is. Omit for
   * no limit (the single-canal missions keep their behaviour).
   */
  capacity?: number;
}

export interface MissionRoad {
  from: MissionPoint;
  to: MissionPoint;
  /** Ribbon width in world units; defaults to 4. */
  width?: number;
  /**
   * Paint a stony footpath (earth and stone) under the road. The default «wear» only adds dirt, which does
   * not show on ground that is already dry earth (Tambotoco's cave flat), and the ribbon is faint.
   */
  stonePath?: boolean;
  /** Paint a pale trodden trail instead: on the desert coast the «wear» loam reads as a dark green stripe. */
  trail?: boolean;
}

export interface MissionDecor {
  /** Procedural fallback; required only when the piece has no dedicated GLB. */
  model?: LandmarkId;
  /** Dedicated GLB used instead of the procedural landmark. */
  glb?: DecorModelId;
  at: 'player' | 'enemy' | 'site';
  dx: number;
  dz: number;
  yaw?: number;
  scale?: number;
  /** Names the piece in the tooltip. */
  label?: SceneryLabel;
}

export interface MissionSiteKeepout {
  /** Normalized centre. */
  x: number;
  z: number;
  /** Normalized half-extents. */
  rx: number;
  rz: number;
}

/** A fully authored site model, heightfield and reserved city footprint. */
export interface MissionSite {
  id: AuthoredSiteId;
  /** Vertical offset of the model floor in world metres. */
  y?: number;
  /**
   * Drops the bundled site GLB (the site's architecture kit draws instead). Needed when two missions share a
   * site but only one should drop the model (Cusco).
   */
  hideModel?: boolean;
  /** Optional camera framing anchor for the intro. */
  focus?: MissionAnchor;
  /** Rectangles kept free of procedural resources and props. */
  keepout?: MissionSiteKeepout[];
  /** Rectangles where player construction is forbidden (the archaeological site). */
  buildKeepout?: MissionSiteKeepout[];
  /**
   * Rectangles emptied after the scatter: resources and loose cover the map rolled there are taken out, and all
   * the rest keeps its place. A `keepout` added to a finished map would roll every node again.
   */
  cleared?: readonly MissionSiteKeepout[];
  /** Ground above the tree line (normalized half-extents): no tree grows, whatever its paint; the ichu stays. */
  treeless?: readonly { x: number; z: number; rx: number; rz: number }[];
  /** Rectangles inside the build keepout where the player may still raise houses (residential sectors). */
  houseZones?: MissionSiteKeepout[];
  /** Opening construction phase of the site's main monument. */
  phase?: string;
  /**
   * Mission-scoped heightfield override. The site model, anchors and collision stay unchanged; only the
   * terrain geometry differs, so a reused site model does not reuse another mission's landscape.
   */
  heightField?: AuthoredHeightField;
  /**
   * Plots reserved for a player-built building; placement explains them. `allows` is
   * the building the plot is for: it may stand there, nothing else may.
   */
  reservedPlots?: readonly ReservedPlot[];
}

/** A plot reserved for one player-built building inside an otherwise protected site. */
export interface ReservedPlot {
  x: number;
  z: number;
  w: number;
  d: number;
  label: string;
  allows?: BuildingKind;
}

/**
 * How a placement relates to the reserved plots: `admit` for the plot's own building inside it, `reject`
 * for anything overlapping a plot it does not own, `none` when no plot is involved. `pad` is the
 * placement footprint radius; the keepout exemption asks without it. One rule, shared by the placement
 * check and the keepout exemption.
 */
export function reservedPlotAt(
  site: MissionSite | undefined,
  x: number,
  z: number,
  kind?: BuildingKind,
  pad = 0,
): { verdict: 'admit' | 'reject' | 'none'; plot?: ReservedPlot } {
  for (const plot of site?.reservedPlots ?? []) {
    if (Math.abs(x - plot.x) > plot.w / 2 + pad || Math.abs(z - plot.z) > plot.d / 2 + pad) continue;
    const inside = Math.abs(x - plot.x) <= plot.w / 2 && Math.abs(z - plot.z) <= plot.d / 2;
    if (kind !== undefined && kind === plot.allows && inside) return { verdict: 'admit', plot };
    return { verdict: 'reject', plot };
  }
  return { verdict: 'none' };
}

/** Source-backed geography named on the map and minimap (toponyms are proper nouns, never translated). */
export interface MissionLabel {
  text: string;
  /** Normalized map position (0..1). */
  x: number;
  z: number;
  kind?: 'water' | 'settlement' | 'region';
}

/** A site revealed with a short "zone discovered" fog animation. */
export interface MissionDiscovery {
  heritageId: HeritageBuildingId;
  /** Reveal at mission start (a visible objective) instead of waiting for exploration. */
  initial?: boolean;
  /** Fog-clear radius in world units; defaults to the heritage footprint plus a margin. */
  radius?: number;
}

export interface MissionLayout {
  /** Named geography of the scenario, e.g. the Supe river and its settlements. */
  labels?: MissionLabel[];
  /** Opening camera focus (normalized); defaults to the player base. */
  opening?: MissionAnchor;
  /** Sites that announce themselves when explored. */
  discoveries?: MissionDiscovery[];
  base?: MissionAnchor;
  /** Fixed enemy opening base; defaults to the procedural skirmish placement. */
  enemyBase?: MissionAnchor;
  setpiece?: MissionSetpiece;
  /** Authored site model; takes precedence over the modular setpiece. */
  site?: MissionSite;
  terrain?: TerrainLayout;
  /** Authored canal used by a mission mechanic (visual-only geometry + a reach target). */
  canal?: MissionCanal;
  /**
   * Authored departure/rendezvous point (normalized), e.g. Caral's Act IV beach. Fishing banks keep
   * clear of it so workers already on the shore cannot satisfy a `hold` objective by accident.
   */
  departure?: MissionAnchor;
  /**
   * Authored fishing grounds (normalized). Placed before the procedural supply so a coastal
   * scenario's first banks sit in the intended water and opening sightline (issue 378).
   */
  fishing?: MissionAnchor[];
  /** Authored stone outcrops (normalized), with their stock; placed on a fresh map only (saves hold them). */
  /** `scale` draws the outcrop larger than the scattered stone, so it reads from afar. */
  quarries?: (MissionAnchor & { amount?: number; scale?: number })[];
  /** Visual-only landmark/decor placed relative to a base (one piece or a composition). */
  decor?: MissionDecor | readonly MissionDecor[];
  /** Names in the tooltip for the site's own buildings, those that are neither the player's nor monuments. */
  scenery?: readonly SceneryRule[];
  /** Visual-only roads that read the provincial network. */
  roads?: MissionRoad[];
  /**
   * Visual-only tree bands (ellipses in normalized coordinates). They share the tree batch, the wind,
   * the LOD and the fog rule, but are neither resources nor obstacles: a mission can close a forest
   * canopy over its slopes without turning them into a gatherable labyrinth.
   */
  groves?: readonly MissionGrove[];
  /** Ground the mission's disasters take, drawn as it happens (`HazardLayer`). */
  hazards?: readonly HazardPatch[];
  /**
   * A lord who is carried on a litter until `litter_down` sets it on the ground (`RoyalLitter`). With an `heir`,
   * `litter_taken` pulls the lord out of it and seats that character in his place.
   */
  litter?: {
    tag: string;
    halt: { x: number; z: number };
    heir?: string;
    /** Under a canopy with a curtain that `curtain_falls` lets down (the Inca's litter). */
    canopy?: boolean;
    /** It carries the image of a people's founder, not a lord: the tagged man walks before it. */
    image?: boolean;
    /** Taken away for good once this goal completes. */
    until?: string;
    /** When its lord dies it stays on the ground where he fell. */
    falls?: boolean;
    bearers?: RigVariant;
  };
  /** People of these tags sit down on the ground, knees drawn up, as this named event runs (presentation only). */
  assembly?: { tags: readonly string[]; event: EnvironmentEventId };
}

export interface MissionGrove {
  x: number;
  z: number;
  rx: number;
  rz: number;
  count: number;
  /** Trees only above this height (metres), so a band hugs a slope instead of the valley floor. */
  minHeight?: number;
  /** Tree variant; omitted picks from the region's mix. */
  variant?: TreeVariant;
}

/** World point. `ref` anchors to the player/enemy center, canal, landmark, site or departure point; without it, absolute. */
export interface MissionPoint {
  ref?: 'player' | 'enemy' | 'canal' | 'landmark' | 'site' | 'departure';
  dx: number;
  dz: number;
}

export type ObjectiveKind =
  | 'destroy'
  | 'eliminate_all'
  | 'survive'
  /** Elapsed time since the objective was activated (a beat, not a defence). */
  | 'wait'
  /** The player's own word, given with a button under the goals (`call`): spring the ambush, take a road. */
  | 'signal'
  | 'reach'
  | 'hold'
  | 'defend'
  | 'protect'
  | 'build'
  | 'gather'
  | 'reach_era'
  | 'inspect'
  | 'deliver'
  | 'supply'
  | 'canal_open'
  | 'canal_closed'
  | 'network'
  | 'research'
  /** The living city reaches a size, a wellbeing or a stock of goods (`MissionDef.city`). */
  | 'city'
  /** A besieged place eats its stores; each convoy that gets in lengthens them (`ObjectiveDef.siege`). */
  | 'starve'
  /** Enemy soldiers who leave their column unhurt when the player's men stand near (`ObjectiveDef.sway`). */
  | 'sway';

export type ObjState = 'pendiente' | 'activo' | 'completed' | 'failed';

export interface ObjectiveProgress {
  current: number;
  target: number;
  format: 'count' | 'time';
  /**
   * For a `hold` that needs more than one unit, or a given kind: how many qualifying units stand in the
   * circle and how many it takes. The panel shows it, since the timer stops (or resets) below the count.
   */
  crew?: { current: number; need: number; unitKind?: UnitKind };
  /** For a `hold` with a `leadKind`: whether that unit (the priest) stands in the circle. */
  lead?: { unitKind: UnitKind; present: boolean };
  /** For a `reach` or `hold` that must be cleared (`clearEnemies`): enemies still inside the circle. */
  enemies?: number;
  /** For a `hold` that consumes a resource while it runs: what it costs per second. */
  upkeep?: { resource: keyof Resources; perSecond: number };
  /** For a `stockpile` gather: each resource in store against what the project needs. */
  stock?: { resource: keyof Resources; have: number; need: number }[];
  /** For a work turn that uses stored materials: what it takes in total and how much is still to be laid. */
  materials?: { resource: keyof Resources; total: number; left: number }[];
  /** For a craft hand-over: each finished good the basket needs and how many the workshops have made. */
  goods?: GoodStock[];
  /** For a `city` goal: the families' wellbeing against what it asks. */
  wellbeing?: { current: number; need: number };
  /** For a `city` goal that asks for several things at once: each count apart, so the player sees which is short. */
  parts?: { id: 'families' | 'homes' | 'hosted' | 'provinces'; have: number; need: number }[];
  /** For a `starve` goal: `current` is what the place still has to eat, not time served. */
  stores?: boolean;
  /** Seconds left of the goal's `deadline`. */
  secondsLeft?: number;
}

/** A basket of finished workshop goods: good id → how many the hand-over needs. */
export type GoodBasket = Record<string, number>;

/** One good of a basket with what the workshops have produced and what is needed. */
export interface GoodStock {
  good: string;
  have: number;
  need: number;
}

/** Whether a basket good is still missing. */
export const isGoodShort = (g: GoodStock): boolean => g.have < g.need;

/** Ground marker for an active objective (`Mission.activeGoals` → `MissionRings`). */
export interface MissionGoal {
  id: string;
  x: number;
  z: number;
  radius: number;
  /** How much of a timed hold is done (0-1), drawn as a bright arc over the ring. */
  progress?: number;
  /** An open goal other than the focused one: its ring is drawn fainter. */
  faint?: boolean;
}

/** The iron tools of a Republican crew: the pick that breaks ground and the felling axe. */
export type WorkTool = 'pick' | 'axe';

export interface ObjectiveDef {
  id: string;
  kind: ObjectiveKind;
  /** «Acto N · Goal: how to do it»: the panel and the banner show the goal, and the open row adds the how. */
  title: string;
  /** Optional goals: what meeting it gives (or saves), stated in the panel. Say so when it is only history. */
  reward?: string;
  count?: number;
  /**
   * `build`: count only buildings finished after the objective activates («one more house»), not those
   * already standing, which would complete it at once.
   */
  newOnly?: boolean;
  /**
   * `build`: the ring at `pos` only suggests where to build; a finished building of the kind anywhere counts
   * (Caral's sacred-fire altar, marked in the residential sector but valid on any open ground).
   */
  countAnywhere?: boolean;
  entityTag?: string;
  /**
   * `destroy` only: men who broke and fled count as beaten. A formed column breaks at half its losses
   * (`BattleGroups`), so a defence is won by turning it back, not by hunting down every last man. With `pos`
   * and `radius`, so do the wounded who fell back out of that circle to their own camp.
   */
  routCounts?: boolean;
  /** Anchor for `reach`/`hold`, or the required location for a `build` (expansion/outpost). */
  pos?: MissionPoint;
  /** Required nodes for a `network` objective. */
  nodes?: MissionPoint[];
  /** Radius around `pos` for `reach`/`hold`/`build`. */
  radius?: number;
  /**
   * `reach`/`hold` only: the objective is not satisfied while a hostile unit stands inside `radius`.
   * A reconquest is not a walk-in: the heights must be cleared before they count as taken.
   */
  clearEnemies?: boolean;
  /** Wider radius for `clearEnemies` (defaults to `radius`), so a defender cannot step out and back. */
  clearRadius?: number;
  /** Unit kind that must hold the position (optional; all player units by default). */
  unitKind?: UnitKind;
  /** `hold` only: only the units with this tag count (the mules nobody has loaded yet, or those with the water). */
  crewTag?: string;
  /** `hold` only: any fighter counts, slings included, but not the workers standing by. */
  fighters?: boolean;
  /**
   * For `hold` with `time`: consume a resource per second while the hold advances. The timer pauses (it
   * does not reset) when the player cannot pay or the crew steps out of the radius, so an empty communal
   * store stalls construction until refilled. `store` names the building that must stand for the crew to
   * be fed (Caral's communal store).
   */
  consume?: {
    resource: keyof Resources;
    perSecond: number;
    store?: BuildingKind;
    /**
     * Stored materials the turn uses up, in total over its `time` (spent as the timer runs, so a store that
     * runs short pauses the work): a monumental phase takes its stone or fibre from the store, with no
     * hand-over at the site.
     */
    materials?: Partial<Record<keyof Resources, number>>;
  };
  /**
   * Save-compatibility guard for a hidden objective added after a save was written: if the authored site
   * already stands at this phase or later, the objective is marked completed instead of waiting for a
   * trigger that already fired.
   */
  afterPhase?: string;
  /**
   * For a work-turn `hold`: the site phase its completion raises. While it runs, the phase's new
   * construction rises with the timer and the crew inside the circle works at the site instead of
   * standing idle (presentation only).
   */
  raisesPhase?: string;
  /** `hold`: more hands than it asks for shorten this one, at most to half, in a mission without `MissionDef.crewSpeed`. */
  crewSpeed?: boolean;
  /** What the crew of a work turn swings (presentation only); without it they work with their hands. */
  tool?: WorkTool;
  /**
   * A work turn that raises one building of the site (Caral's smaller complexes), not a whole phase: it
   * grows while the crew works and stands once the turn completes (`Game.addSiteBuild`).
   */
  raisesBuild?: string;
  /** Another objective id that must be completed before this one can activate. */
  requires?: string;
  /** Further objectives that must all be completed before this one can activate (a gate on several works). */
  requiresAll?: string[];
  time?: number;
  /** For a `wait`: each of these goals already completed makes it last longer (the hours a delay won). */
  moreTime?: readonly { id: string; seconds: number }[];
  /** For a `hold`: leaving the ground stops its clock instead of starting it over (a day of battle). */
  keepsTime?: boolean;
  /** For a `signal`: what its button says, and one line on what giving it means. With `pos`, its ring is drawn. */
  call?: { label: string; hint?: string };
  /**
   * For a `wait`: show its clock in the tracker (the eve of an attack). Other waits are only named. `always` keeps it
   * there beside the goals of the moment: a battle fought against the hour.
   */
  countdown?: boolean | 'always';
  /**
   * For a `hold` objective: how many qualifying units must stand inside `radius` before the timer
   * advances. Defaults to 1. Caral's Act IV departure uses three so the fishers already working the
   * anchoveta banks cannot end the act on their own.
   */
  minUnits?: number;
  /**
   * For a `hold`: this share (0-1) of the qualifying units still alive must stand inside, and never fewer than
   * `minUnits`. An order to the whole army, met by the army that is left and not by the few who were near.
   */
  crewShare?: number;
  /**
   * An optional goal the tracker names beside the main one: an order given in the middle of a fight. On a `wait`
   * without a clock, the beat asks something of the player («hold the line»): it is announced and leads as a goal.
   */
  tracked?: boolean;
  /**
   * For a `hold`: only hands taken off their trade count, standing there or on their way. Fields and trees inside
   * the circle would otherwise finish it with whoever already works them.
   */
  handsFree?: boolean;
  /**
   * For a `hold`: a unit of this kind must also stand inside the circle, or the timer does not advance (a
   * rite needs the priest who leads it; Caral's fire offering and the sealing of the Pyramid Mayor).
   */
  leadKind?: UnitKind;
  /** For a `hold`: this named player unit (a commander tag) must stand inside the circle (Chalcuchímac at the litter). */
  leadTag?: string;
  buildingKind?: BuildingKind;
  /**
   * `canal_open`/`canal_closed` only: one secondary acequia's gate (index in `layout.canal.branches`)
   * instead of the main canal's.
   */
  branch?: number;
  /**
   * A work turn's product: the finished good it leaves behind once its timer completes. The good is not a
   * resource and is not stored separately: `Mission.craftedGoods` reads it back from this objective's state,
   * which the save already carries, so a restored save cannot duplicate it.
   */
  yields?: { good: string };
  /**
   * `deliver` only: a basket of finished goods the hand-over checks instead of a resource. The hand-over is
   * refused until every good in the basket has been produced by its work turn.
   */
  goods?: GoodBasket;
  resource?: keyof Resources;
  /**
   * `supply` only: goods a caravan unloads from the player's stores at each counted arrival. The trip counts
   * only when the stores can pay it; `count` is the number of arrivals the goal needs.
   */
  amount?: number;
  /**
   * `supply` only: the market the run must start from (a centre, not any market beside the target). With
   * `fromRadius`, an arrival from elsewhere does not count, so the network is a directed circuit.
   */
  from?: MissionPoint;
  /** Radius around `from` that an origin market must fall in; defaults to the goal's own radius. */
  fromRadius?: number;
  /**
   * For a `gather` objective: count only what was harvested from this node kind (e.g. `fishing`).
   * The counter is monotonic, so spending or training units never moves it backwards.
   */
  fromNode?: ResourceKind;
  /**
   * For a `gather` objective: a stockpile of several resources that must all be in store at once (a
   * monumental project's materials, Caral's Pyramid Mayor). Only what workers have carried to a store
   * counts; `resource`/`count` are ignored.
   */
  stockpile?: Partial<Record<keyof Resources, number>>;
  /** Heritage cards that must be visited for an `inspect` objective. */
  heritageIds?: HeritageBuildingId[];
  /**
   * `inspect` only: a player unit must be this close (world metres) to the card being visited, so
   * the objective cannot be completed from the other side of the map.
   */
  inspectRadius?: number;
  /** Field card that receives a `deliver` objective's materials (shows a hand-over command). */
  heritageId?: HeritageBuildingId;
  /** Amount handed over per `deliver` command; defaults to 50. */
  step?: number;
  /**
   * A barter, not a hand-over: each full `step` delivered at the card gives these goods back (a partial last
   * step gives its share). Caral's surplus taken to Lurihuasi comes back as cotton fibre.
   */
  returns?: Partial<Resources>;
  /** What those goods are here, when the resource stands for something else (Lurihuasi's cotton fibre). */
  returnsName?: string;
  /** `city` only: what the living city must reach, all at once. */
  city?: {
    families?: number;
    wellbeing?: number;
    goods?: GoodBasket;
    /** Dwellings of at least this level (0 is the plainest). */
    homes?: { level: number; count: number };
    /** Groups of visitors the city has fed and served since the mission began. */
    hosted?: number;
    /** Provincial centres (these ones, or any) whose bond reaches `bond`. */
    provinces?: { count: number; bond: number; ids?: readonly string[] };
    /** Seconds all of the above must last; what is won so far is kept while something falls short. */
    sustain?: number;
  };
  /**
   * `starve` only: the place at `pos` has food for `time` seconds. A carrier with one of these tags that comes
   * within `radius` of it unloads (`gives` seconds, never past `most`) and leaves the board, before the goal
   * opens too. One the player catches with no enemy fighter near is seized, and its load feeds the army.
   */
  siege?: { carriers: readonly { tag: string; gives: number }[]; most?: number; seized?: Partial<Resources> };
  /**
   * `sway` only: every `every` seconds one man tagged `entityTag` with `minUnits` of the player's `unitKind`
   * within `reach` leaves his column. He takes the tag `as` (list it in `bystanders`) and walks to `pos`, where
   * he leaves the board. `count` of them meet the goal.
   */
  sway?: { every: number; reach: number; as: string };
  /** Technology a `research` objective waits for. */
  tech?: string;
  era?: Era;
  hidden?: boolean;
  /**
   * Starts pending but listed in the objective panel, so the player knows an optional action is
   * available (Caral's communal assembly) and only calls it from its card.
   */
  awaitsCall?: boolean;
  /**
   * For an `awaitsCall` objective: the monument whose field card starts it, with the button label
   * (Caral: «Iniciar construcción» on the Pyramid Mayor's site once its materials are in store).
   */
  startsAt?: { heritageId: HeritageBuildingId; label: string };
  /**
   * A workshop action: the building's own panel offers the button and shows its progress, so the
   * player works the trade from the workshop instead of walking a crew to a ring on the ground.
   * A `hold` with `workAt` advances while that finished building stands (its upkeep still applies).
   */
  workAt?: { buildingKind: BuildingKind; label: string; icon?: string };
  /**
   * Objectives sharing a group are alternatives: the group is satisfied when
   * any member is (a strategic choice, e.g. assault *or* besiege). Omit for a
   * required objective.
   */
  group?: string;
  /**
   * A bonus objective: it is evaluated and can be completed, but it never gates
   * victory nor causes defeat when failed.
   */
  optional?: boolean;
  /** An optional goal the result screen does not list: one of many small tasks, told by `aftermath` instead. */
  unlisted?: boolean;
  /**
   * Seconds from activation to meet the goal; past them it fails. The panel counts them down. Pair it with
   * `optional` when missing it costs something (a `failed` trigger) instead of the whole mission.
   */
  deadline?: number;
  /**
   * A required goal the mission outlives: failing it costs ground (a trigger on its `over` or `failed` state says what)
   * and the story goes on. It still reads as a main goal, and victory waits until it is met or lost.
   */
  survivable?: boolean;
}

export type TriggerCond =
  | { type: 'time'; seconds: number }
  /** `over`: met or lost, for a `survivable` goal the story leaves behind either way. */
  | { type: 'objective'; objectiveId: string; state: 'completed' | 'failed' | 'over' }
  /** Open now, and for at least `after` seconds: the enemy's own clock while a goal waits to be done. */
  | { type: 'objective'; objectiveId: string; state: 'activate'; after?: number }
  /** A besieged place has at least these seconds of food left (an open `starve` goal): the siege is leaking. */
  | { type: 'stores_above'; objectiveId: string; seconds: number }
  | { type: 'entity_dead'; entityTag: string }
  /** A named unit is alive below this share of its health (0-1): the warning before its loss ends the mission. */
  | { type: 'entity_hurt'; entityTag: string; below: number }
  | { type: 'unit_near'; entityTag: string; pos: MissionPoint; radius: number }
  /**
   * Any living unit of `owner` (default 1) inside the circle: a mine, a rockfall, a prepared ambush.
   * `unitKinds` narrows it (the pits answer horses, not the auxiliaries walking past them).
   */
  | { type: 'enemy_in_area'; pos: MissionPoint; radius: number; owner?: 0 | 1; unitKinds?: UnitKind[] }
  /** The player's store of a resource is under this amount: an army that has nothing to eat. */
  | { type: 'stock_below'; resource: keyof Resources; amount: number }
  /** Fewer than `count` of the player's fighters are alive: an army too thin for what is coming. */
  | { type: 'army_below'; count: number };

/** What an act leaves behind, in one line, and what that line rests on. */
export interface ActClosing {
  act: string;
  text: string;
  basis: string;
}

export type TriggerEffect =
  | {
      type: 'wave';
      owner: 0 | 1;
      /** `tag` names the man (a commander id): a captain on either side, carried by his wave. */
      units: { kind: UnitKind; count: number; tag?: string }[];
      pos: MissionPoint;
      /** Spawn origin. `pos` is the objective/position the wave marches to; defaults to `pos` (legacy). */
      spawn?: MissionPoint;
      radius?: number;
      /** `base`: march on the player; `position`: hold the spawn point (a guarded field). */
      objective?: 'base' | 'position';
      /** Attack-move here instead (a siege column marching on the city); overrides `objective`. */
      target?: MissionPoint;
      /**
       * Spawn the wave in its period's battle order (`waveFormation.ts`), facing its objective, instead of a
       * random scatter inside `radius`; the body marches at its slowest man's pace.
       */
      formation?: WaveOrder;
      /**
       * The period tactic the formed wave plays at its objective (`BattleGroups`; `hold_works` holds the
       * position instead); needs `formation`.
       */
      tactic?: WaveTactic;
      /**
       * Keep coming: a man left without orders marches on to the objective, and a broken wave rallies to
       * attack again. For missions with the enemy AI's attacks off, where nobody else would order it.
       */
      press?: boolean;
      /**
       * A body in reserve: it stands formed at its spawn until an `advance` names it or the enemy comes upon it, and
       * only then plays its tactic. Needs `formation` and a tactic of `BattleGroups`.
       */
      waits?: boolean;
      /** The stance they arrive with: a garrison put at its post does not chase (`defensivo`). */
      stance?: CombatStance;
      /** No warning on screen: a column that slips in, people who come in peace. */
      quiet?: boolean;
    }
  | {
      type: 'reinforce';
      owner: 0 | 1;
      units: { kind: UnitKind; count: number }[];
      pos: MissionPoint;
      radius?: number;
      objective?: 'base' | 'position';
      /** Stand in this battle order, facing `facing` (an offset like `pos`), instead of a random scatter. */
      formation?: WaveOrder;
      facing?: MissionPoint;
      /** `hold_works`: a garrison that holds its places on the position in a defensive stance; needs `formation`. */
      tactic?: Extract<WaveTactic, { kind: 'hold_works' }>;
    }
  /** The word for the waiting bodies (`waits`) that hold a unit of this tag: they march with their tactic. */
  | { type: 'advance'; entityTag: string }
  /**
   * Retire a side's units: those within `radius` of `from` (all of them when `from` is omitted) march
   * to `pos`. A charge that breaks off, a sortie recalled behind the walls.
   */
  | {
      type: 'withdraw';
      owner: 0 | 1;
      pos: MissionPoint;
      from?: MissionPoint;
      radius?: number;
      /** Only the units with this tag, wherever they stand: a captain and his guard, one wing of a host. */
      entityTag?: string;
      /**
       * They leave the board at once: men the story is done with, between two acts. Fire it with an act card,
       * which covers the field and stands for the time that passes.
       */
      disband?: boolean;
      /**
       * The men break: they run turning on no one and rally at `pos` to hold it, as a wave broken by its
       * losses does (Tambotoco's huallas flee their land; Copalimayta goes back to his hamlet).
       */
      rout?: boolean;
      /** They go no faster than this (metres a second): a litter on its bearers' shoulders. Not with `rout`. */
      pace?: number;
    }
  /**
   * A one-shot area strike: damage every living unit of `owner` (default 1) inside the radius.
   * `unitKinds` narrows the victims (the pits break the horses, not the Inca infantry).
   */
  | {
      type: 'strike';
      pos: MissionPoint;
      radius: number;
      damage: number;
      owner?: 0 | 1;
      unitKinds?: UnitKind[];
      /** Only the tagged unit, wherever it stands: a named captain who falls in the fight (Tomay Rima). */
      entityTag?: string;
      /** With `entityTag`: no more than this many of them, the nearest to `pos` first. */
      count?: number;
      /** Men taken by surprise, not a blast: no flash and no smoke. */
      quiet?: boolean;
      /** Something blows up at `pos`, whoever stands there: a magazine, a gun, a shell in a ship's side. */
      blast?: boolean;
      /** A shot that falls short: it bursts on the ground at `pos` and hurts no one, whatever `damage` says. */
      miss?: boolean;
      /** Stones let go from here roll down to `pos` and strike when they get there. */
      rocks?: MissionPoint;
    }
  /**
   * `count` of the player's unnamed fighters, the ones nearest `pos` first, leave the army and walk there. They take
   * the tag `as`: list it in `bystanders`, and clear it at `pos` with a `withdraw` that disbands.
   */
  /** `tags`: men of these bodies go too, not only the unnamed ones. */
  | { type: 'desert'; count: number; pos: MissionPoint; as: string; tags?: readonly string[] }
  /**
   * Pack animals take their load: the `count` tagged `from` nearest `pos` get the tag `as`, which says what they carry.
   * While any is left unladen `next` opens; with the last one gone, the goals in `spent` close.
   */
  | {
      type: 'load';
      pos: MissionPoint;
      count: number;
      from: string;
      as: string;
      next?: string;
      spent: readonly string[];
    }
  /** The army eats: every living fighter of the player takes `perHead` of food from the store. */
  | { type: 'ration'; perHead: number }
  /** Work undone: takes this many seconds off an open goal's clock (a trench the enemy fills in). */
  | { type: 'setback'; objectiveId: string; seconds: number }
  /**
   * A flood or a dune takes the player's `count` nearest buildings of a kind around `pos` (the chacras by an
   * acequia left open under an El Niño rain, or under the sand).
   * Draw what takes them with a `MissionLayout.hazards` patch over the same ground. A real loss: what falls has to be built again.
   */
  | { type: 'flood'; pos: MissionPoint; radius: number; buildingKind: BuildingKind; count: number }
  /**
   * Time passes between two acts: a side's wounded recover, or only those of a tag. Fire it with an act card.
   * With `pos` and `radius` only the ones who stand there: a line that falls back and binds its wounds.
   */
  | { type: 'rest'; owner?: 0 | 1; entityTag?: string; pos?: MissionPoint; radius?: number }
  /** `urgent` puts the line on screen at once, over whatever was being told: a quake, a raid on its way. */
  /** `until`: the line is dropped if its turn comes once one of these goals has closed (advice for a fight already won). */
  | {
      type: 'dialogue';
      text: string;
      duration?: number;
      speaker?: string;
      urgent?: boolean;
      until?: readonly string[];
    }
  /**
   * A new act of the mission. A plaque under the top bar names it, `speaker` (the narrator by default) tells
   * `text`, and play goes on. `pause` stops the mission clock behind a full-screen card painted with `image`: at
   * most one per mission, for a jump of months or years or a change of the whole world. `closing` takes leave of the
   * act that ends, before the new one is named.
   */
  | {
      type: 'act';
      kicker: string;
      title: string;
      text: string;
      image?: string;
      speaker?: string;
      pause?: boolean;
      closing?: ActClosing;
    }
  /** Construction phase of the authored site's main monument. */
  | { type: 'site_phase'; phase: string }
  /** Clear (or force) the fog animation over an authored discovery. */
  | { type: 'reveal'; heritageId: HeritageBuildingId }
  /** Explore the fog over a place without moving the camera (where the act's resources are). */
  | { type: 'explore'; pos: MissionPoint; radius: number }
  /**
   * Presentation-only ritual beat at the authored site (e.g. the burial between construction phases).
   * `sound` adds a documented-instrument cue; the pututu is a synthesized abstraction, not a recording.
   */
  | { type: 'ritual'; pos: MissionPoint; sound?: 'pututu' }
  /** A named character leaves the board and becomes a huaca at `pos`. */
  /** `form: 'boulder'` shuts a cave mouth with a rock instead of raising the marker slab; `'name'` only names the site's own stone. */
  | { type: 'memory'; tag: string; pos: MissionPoint; label: string; form?: 'slab' | 'boulder' | 'name' }
  /** A named environmental event (drought, flood, ...). */
  /** `instant`: it has already happened when the scene opens (a mission that begins at night). */
  | { type: 'environment'; event: string; instant?: boolean }
  /** A blow or a relief for the living city: families who leave, bonds that cool, spirits that rise (`City.suffer`). */
  | ({ type: 'city' } & CityBlow)
  | { type: 'resources'; player?: 0 | 1; amount: Partial<Resources> }
  | { type: 'objective'; objectiveId: string; state: 'activate' | 'complete' | 'fail'; announce?: boolean }
  /**
   * Move the camera; `reveal` (metres) also marks that ground explored for a narrated look at a place.
   * `zoom` frames the authored point (the RTS camera uses it as the shot's subject, terrain height
   * included) and glides over `seconds` instead of cutting; the flight does not hold the mission clock.
   * Without `zoom` the effect keeps the old instant focus. `yaw` turns the view first (0 looks north), for a
   * place whose face is on its far side; do it under an act card, never in the middle of a fight.
   */
  | { type: 'camera'; pos: MissionPoint; reveal?: number; zoom?: number; seconds?: number; yaw?: number }
  | { type: 'victory' }
  | { type: 'defeat'; text: string }
  /**
   * The AI side yields (Tambotoco: the alcabizas cede once the water is taken): it joins the player's
   * team, its AI stops campaigning and its warriors return home. Re-applied on load.
   */
  | { type: 'truce'; owner?: number };

/** One line of `MissionDef.aftermath`; `left` tells it only when somebody was left behind, or only when nobody was. */
export interface AftermathLine {
  text: string;
  requiresAll?: readonly string[];
  unlessAny?: readonly string[];
  left?: boolean;
}

/** One place of the farewell. With `raised`, it frames what the player built there and is skipped if nothing stands. */
export interface FarewellStop {
  pos: MissionPoint;
  /** Skipped when none stand; `given` of them were there at the opening, and are not the player's. */
  raised?: { kind: BuildingKind; radius: number; given?: number };
  zoom: number;
  /** Seconds of the glide there. */
  seconds: number;
  title: string;
  /** `{count}` is how many of `raised` the player put up. */
  text: string;
}

/** A farewell stop on the ground: where the camera looks, with its words filled in. */
export type FarewellShot = Pick<FarewellStop, 'zoom' | 'seconds' | 'title' | 'text'> & { x: number; z: number };

export interface TriggerDef {
  id: string;
  condition: TriggerCond;
  effects: TriggerEffect[];
  /** Every listed objective must be completed before the trigger can fire (a trap armed by the works). */
  requiresAll?: string[];
  /** The trigger falls silent once any of these objectives is completed (raids that end with a deal). */
  unlessAny?: string[];
  /** While any unit with this tag lives the trigger waits, and its cooldown starts over (raids never pile up). */
  unlessAlive?: string;
  /** If true, the trigger can fire again after `cooldown` seconds. */
  repeat?: boolean;
  cooldown?: number;
  /** Maximum times a repeating trigger may fire; unlimited when omitted. */
  maxFires?: number;
}

/** Per-scenario atmosphere override (fields mirror `HistoricalMapProfile.atmosphere`). */
export interface MissionAtmosphere {
  fogDensity?: number;
  skyTint?: string;
  sunWarmth?: number;
  /**
   * Natural light (src/rendering/naturalLook.ts): `bounce` is the light the local ground throws back up into
   * the shade. Missions without it keep the previous light.
   */
  naturalLight?: { bounce: string; ground: NaturalGround };
  /** Sky hour of `nightfall` here, for a night with work to do in it; absent: `NIGHT_SKY.night`. */
  nightHour?: number;
}

export type TutorialBuildBaseline = 'houses' | 'barracks' | 'farms' | 'mills' | 'markets';

export type TutorialCheck =
  | { type: 'selectUnit'; unitKind: UnitKind }
  | { type: 'reachFishing'; radius: number }
  | { type: 'build'; buildingKind: BuildingKind; baseline: TutorialBuildBaseline }
  | { type: 'objectiveCompleted'; objectiveId: string }
  | { type: 'objectiveGroupCompleted'; group: string }
  | { type: 'approachSite'; radius: number; unitKind?: UnitKind }
  /** Informational step that advances on its own after `seconds` of play (non-blocking). */
  | { type: 'elapsed'; seconds: number }
  /** Step that completes when a player unit stands next to the entity carrying `entityTag`. */
  | { type: 'unitNearEntity'; entityTag: string; unitKind?: UnitKind; radius: number };

export interface TutorialStepDef {
  id: string;
  text: string;
  /** HUD element selector to highlight (optional). */
  highlight?: string;
  /** Hide this step until an objective has moved past `pendiente`. */
  gateObjective?: string;
  check: TutorialCheck;
}

export interface TutorialAdvisor {
  name: string;
  portrait?: PortraitId;
  /** Explains the controls and nothing else: a pointer instead of a speaker's medallion. */
  guide?: boolean;
}

export interface TutorialDef {
  /** Who speaks the steps: a commander's portrait, a voice with the sun medallion, or a plain controls guide (Caral). */
  advisor?: TutorialAdvisor;
  steps: TutorialStepDef[];
}

/**
 * A fire lit by a mission objective. The flames are presentation derived from the objective state, so a
 * save restores them without a new save field: the objective is already saved.
 */
export interface MissionFire {
  objectiveId: string;
  pos: MissionPoint;
  /** Tongues per emission; a large roof can ask for more. */
  count?: number;
  /** Height of the flames over the terrain, in metres, so a fire sits on a roof instead of the paving. */
  height?: number;
  /** The fire dies down once this objective completes (a burnt-out grass fire); omitted, it burns on. */
  until?: string;
  /** Lit only where this goal was completed too: a beacon needs somebody to have stacked it. */
  requires?: string;
}

/**
 * Ground where the player's men lie unseen: the enemy neither sees nor strikes whoever stands inside, until one of
 * his comes within `spot` metres. A man in hiding holds his fire; one sent to attack gives himself away. With a
 * `tag`, the ground goes with that character (men who march as the escort of a captured litter).
 */
export interface MissionCover {
  pos?: MissionPoint;
  tag?: string;
  radius: number;
  spot: number;
  /** Open from this goal's completion to the other's. */
  from: string;
  until: string;
}

/**
 * Ground the player's men watch from the heights: seen through the fog, beyond their own sight, while one of them
 * stands within `from` metres of it.
 */
export interface MissionLookout {
  pos: MissionPoint;
  radius: number;
  from: number;
  /** Watched from this goal's completion to the other's; without `closes`, to the end of the mission. */
  opens: string;
  closes?: string;
}

/**
 * Cartridges as something that runs out: every shot of the player's `kinds` spends `resource`, and with none
 * left they fight with the bayonet (`Ammunition`). Every span runs from one goal's completion to another's.
 */
export interface MissionAmmunition {
  resource: keyof Resources;
  kinds: readonly UnitKind[];
  /** Cartridges one shot on screen stands for; 1 by default. */
  perShot?: number;
  /** Crates opened for one stretch of the line: whoever stands by them shoots without touching the common stock. */
  crates?: readonly { pos: MissionPoint; radius: number; from: string; until: string }[];
  /** What the player's fallen leave for whoever passes by, `laid` ones included; `goal` (a `deliver`) counts them. */
  pouches?: { rounds: number; from: string; until: string; goal: string; laid?: readonly MissionPoint[] };
}

/** Ground behind a wall, in world metres: a shot from beyond it does only `share` of its harm to the player's men. */
export interface MissionShelter {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  share: number;
  /** The work that raises it; the first shelter standing over a man is the one that counts. */
  from?: string;
}

/**
 * Something the script leaves on the ground (`MissionMarkers`), in world metres: it appears when `from` completes (from
 * the opening without it) and goes when `until` does. A staff flies from the hand that throws it; good soil swallows it (`sinks`).
 */
export type MissionMarker = { from?: string; until?: string } & (
  | { kind: 'staff'; thrownFrom: { x: number; z: number }; pos: { x: number; z: number }; sinks: boolean }
  | { kind: 'landmarks'; at: readonly { x: number; z: number }[] }
  | { kind: 'rainbow'; pos: { x: number; z: number }; yaw?: number }
  /** A spring in a stone basin, its water running off along `yaw`. */
  | { kind: 'spring'; pos: { x: number; z: number }; yaw?: number }
  /** Sharp stakes on a slope, leaning along `yaw` towards whoever comes up it. */
  | { kind: 'stakes'; at: readonly { x: number; z: number }[]; yaw: number }
  /** Pits under a cover of brush and earth. */
  | { kind: 'pits'; at: readonly { x: number; z: number }[] }
  /** A host's night camp: shelters round their fires. `cloth`: the ridge tents its buildings take (`model/campTent.ts`).
   *  `open`: no shelter at all, each mess lying round its fire with its muskets piled. */
  | { kind: 'camp'; at: readonly { x: number; z: number }[]; cloth?: boolean; open?: boolean }
  /** An Inca army's tents in messes round their hearths, lances stuck in the ground by the doors. Blocks through its site. */
  | { kind: 'field_camp'; camp: FieldCamp }
  /** Rowing boats full of men, crossing in `seconds` from the open water to the beach and drawn up there. */
  | { kind: 'boats'; at: readonly { x: number; z: number }[]; to: { x: number; z: number }; seconds: number }
  /** A wall of adobe crowned with thorn boughs. Its blockers are the site's own. */
  | {
      kind: 'thorn_wall';
      a: { x: number; z: number };
      b: { x: number; z: number };
      height: number;
      thickness: number;
    }
  /** A covered way: its trodden floor and a row of gabions on the side of the enemy at `facing`. */
  | { kind: 'sap'; a: { x: number; z: number }; b: { x: number; z: number }; facing: { x: number; z: number } }
  /** Steam warships of 1881 at anchor, seen through the fog of war. */
  | { kind: 'warships'; at: readonly { x: number; z: number; yaw: number }[] }
  /** A ship of the squadron that steams from `path` point to point in `seconds`, and lies there; `burns`: once
   *  that goal completes, smoke pours from her. */
  | {
      kind: 'steamer';
      path: readonly { x: number; z: number }[];
      seconds: number;
      burns?: string;
      /** Whose lines she has; an ironclad of the squadron by default. */
      ship?: 'warship' | 'corvette' | 'huascar' | 'monitor';
    }
  /** Two harbour lighters that carry `cargo` from `a` to `b` and come back empty, in `seconds` a round, while any of
   *  the goals in `works` is open. */
  | {
      kind: 'lighters';
      a: { x: number; z: number };
      b: { x: number; z: number };
      cargo: 'coal' | 'boxes';
      seconds: number;
      works: readonly string[];
    }
  /** Heaps of steam coal waiting on a beach. */
  | { kind: 'coal'; at: readonly { x: number; z: number }[] }
  /** A low islet of rock off the shore. */
  | { kind: 'islet'; at: { x: number; z: number }; rx: number; rz: number }
  /** The low turret ship of Arica at her moorings; once `sinks` completes she goes down in front of everyone. */
  | { kind: 'monitor'; at: { x: number; z: number }; yaw: number; sinks: string }
  /** The hull of a wooden steamer the sea left on dry land. */
  | { kind: 'hulk'; at: { x: number; z: number }; yaw: number }
  /** A railway, on trestles where the ground falls away. */
  | { kind: 'rails'; path: readonly { x: number; z: number }[] }
  /** A trickle, or with `look: 'stream'` a stream that rises at the path's start and runs into the site's river.
   *  `rivulet`: a trickle that lies on uneven ground. `quebrada`: a silty brook, wide here and thin there. */
  | {
      kind: 'brook';
      path: readonly { x: number; z: number }[];
      width: number;
      look?: 'stream' | 'rivulet' | 'quebrada';
    }
  /** Standing water, each pool within `r` metres. */
  | { kind: 'puddles'; at: readonly { x: number; z: number; r: number }[] }
  | { kind: 'olives'; at: readonly { x: number; z: number }[] }
  /** Rafts of reed bundles drawn up on a bank, their bows along `yaw`. */
  | { kind: 'rafts'; at: readonly { x: number; z: number; yaw: number }[] }
  /** Willows just planted, each tied to its stake. */
  | { kind: 'saplings'; at: readonly { x: number; z: number }[] }
  /** The same trees cut down and left lying with their boughs. */
  | { kind: 'felled'; at: readonly { x: number; z: number }[] }
  /** Fields sown in rows `yaw` to the map, trodden or not: scenery that stops no one. */
  | {
      kind: 'sown';
      plots: readonly { x: number; z: number; w: number; d: number; yaw: number }[];
      /** What grows on them, a crop a plot in turn, plant by plant; absent: rows of plain low plants. */
      crops?: readonly CropId[];
    }
  /** A ditch with its spoil and a row of sandbags behind it, `a` to `b` with the enemy on the left hand; it lengthens with the work turn `grows`. */
  | { kind: 'earthworks'; runs: readonly { a: { x: number; z: number }; b: { x: number; z: number } }[]; grows: string }
  /** Stacked cartridge boxes. */
  | { kind: 'crates'; at: readonly { x: number; z: number }[] }
  /** Small water kegs in pairs, as a pack saddle takes them. */
  | { kind: 'kegs'; at: readonly { x: number; z: number }[] }
  /** A hanging bridge of cables and boughs from bank to bank. Drawn, never walked: the river is crossed at its fords. */
  | { kind: 'hanging_bridge'; a: { x: number; z: number }; b: { x: number; z: number } }
  /** Scaling ladders against a wall, each from its foot to where it rests `height` metres up. */
  | { kind: 'ladders'; at: readonly { x: number; z: number; yaw: number }[]; height: number }
  /** A breast-high heap of field stones from `a` to `b`. It stops no one. */
  | { kind: 'pirca'; a: { x: number; z: number }; b: { x: number; z: number } }
  /** A sick man on a stretcher between two bearers, wherever they go; it is gone with either of them. */
  | { kind: 'stretcher'; front: string; back: string }
  /** The flag of 1881 on its pole; `tag` puts it in the hands of that man, wherever he goes. */
  | { kind: 'flag'; nation: 'peru' | 'chile'; at: { x: number; z: number }; tag?: string }
  /** Firewood and ichu stacked on a height, ready to be lit. */
  | { kind: 'beacon'; at: readonly { x: number; z: number }[] }
);

export interface MissionUnitTraining {
  unit: UnitKind;
  building: BuildingKind;
  after?: string;
}

export interface MissionDef {
  id: string;
  title: string;
  subtitle: string;
  history: string;
  victory: string;
  defeat: string;
  /**
   * Historical outcome of the mission when it is not a victory in the ordinary sense. The result screen
   * uses it to label the ending ("RESISTENCIA CUMPLIDA", "RETIRADA CUMPLIDA") and drops the kill tally.
   * `retirada` also lets `Mission.checkBaseLost` survive a lost camp while units remain: the required
   * objectives decide, not the baggage train.
   */
  outcome?: 'resistencia' | 'retirada';
  /** Historical period of the mission (resolves dates and coetaneous civilizations). */
  period: HistoricalPeriod;
  /** Optional clarification when the mission covers only part of its historical period. */
  periodNote?: string;
  /**
   * Show the historical period instead of the internal era level in the end-of-match stats, for missions
   * whose `startingEra` is only a technical mapping (Chavín on Regional States, Wari on Tahuantinsuyo) or bears the
   * name of one side (the Chimú kingdom read «Reino Chimú · Tahuantinsuyo»).
   */
  statsPeriod?: boolean;
  /** Speaker label for unattributed dialogue; defaults to the commander label. */
  narrator?: string;
  /**
   * Fallback for saves written before the site phase was persisted: the latest completed objective in
   * this list restores the authored phase.
   */
  legacyPhases?: { objectiveId: string; phase: string }[];
  /**
   * Forward-only phase upgrades for saves written before a phase existed: when the stored phase is still
   * `fromPhase` and `triggerId` already fired, the save moves to `toPhase` instead of staying behind.
   */
  sitePhaseMigrations?: { fromPhase: string; triggerId: string; toPhase: string }[];
  /** Narrated intro played before the briefing (skipped with ?intro=0). */
  intro?: CinematicBeat[];
  /**
   * `cinema` plays the intro as a letterboxed film: full-bleed art with a slow camera move, subtitles and
   * animated campaign maps. Missing, the intro uses the classic slide player.
   */
  introStyle?: 'cinema';
  /** Places the camera goes over once the mission is won, before the epilogue. */
  farewell?: FarewellStop[];
  /**
   * What the player's choices left, told under the epilogue: every line whose goals were met. `{men}` is how many
   * fighters are with him at the end, plus `also` for each goal met there; `{behind}` how many stay under `behind`.
   */
  aftermath?: {
    behind: readonly string[];
    also?: readonly { goal: string; unless?: string; men: number }[];
    lines: readonly AftermathLine[];
  };
  /** Backdrop of the victory epilogue (public asset path). */
  epilogueImage?: string;
  /** Show the step-by-step guided tutorial at start (e.g. the Caral mission). */
  tutorial?: boolean;
  /** Promoted to the model-mission pattern; `tests/campaign-scale.test.ts` enforces its map values. */
  modelMission?: boolean;
  playerCiv: CivId;
  enemyCiv: CivId;
  /** Optional player-facing faction names for civil wars or coalitions. */
  playerName?: string;
  enemyName?: string;
  /** Optional owner colours when both sides share a civilization. */
  playerColor?: string;
  enemyColor?: string;
  map: { seed: number; type: MapType; size: number };
  /**
   * Explicit geographic region of the map, when the scenario's geography differs
   * from the player civilization's (e.g. the Inca campaigning on the Chimú north
   * coast). Left undefined, it is derived from the civilization.
   */
  region?: GeographicRegion;
  /** The mission's own hunt species and ambient fauna weights, when the region's defaults misplace them. */
  fauna?: FaunaOverride;
  /** Optional per-scenario atmosphere override (e.g. the Chavín mist). */
  atmosphere?: MissionAtmosphere;
  /** Authored base/setpiece/terrain layout (campaign scenarios). */
  layout?: MissionLayout;
  /** Fires that light when their objective completes (Cusco 1536, Vilcabamba). */
  fires?: MissionFire[];
  covers?: MissionCover[];
  lookouts?: MissionLookout[];
  ammunition?: MissionAmmunition;
  /** Ground the player's men hold behind walls. */
  shelters?: readonly MissionShelter[];
  /** Thrown staffs, planted landmarks, a rainbow: what the script leaves on the ground. */
  markers?: MissionMarker[];
  /** Characters no one may kill, by tag: a lord on his litter, a captain history takes prisoner. */
  fates?: Readonly<Record<string, UnitFate>>;
  /**
   * People who only look on, by tag: they take no orders, no blows and no part, until the goal `until` completes and
   * they join. Without it they never do (an old lord and his retinue).
   */
  bystanders?: readonly { tag: string; until?: string }[];
  /** Scenario-level map profile tweaks (terrain, climate, vegetation, resources). */
  mapOverrides?: MapOverrides;
  /**
   * Extra fishing grounds guaranteed on coastal scenarios whose procedural
   * placement would otherwise leave the coast without a usable fishing node.
   */
  guaranteedFishing?: number;
  /** Commanders shown as portrait cards in the briefing (stylized, not likenesses). */
  commanders?: PortraitId[];
  timeOfDay: 'morning' | 'noon' | 'dusk' | 'night';
  /**
   * Optional explicit sun time (0 night .. 1 day) when the named preset does not fit the scene, e.g. the
   * long-shadow morning of the Tambotoco pilot or the higher dusk sun that keeps the Real Felipe courtyard
   * out of the walls' shadow.
   */
  timeOfDayValue?: number;
  startingEra: Era;
  /**
   * Multiplier on every unit's base speed for campaign pacing (1 = the skirmish speeds); `campaignSpeed` adds the
   * brisk walk of the people on foot. Caral, Chavín and
   * Yahuar Pampa use 0.9 on their 320 m maps so the transect reads as travel; every unit scales in proportion.
   */
  unitSpeedScale?: number;
  /**
   * A larger crew raises a hold faster (diminishing returns, at most double) instead of the flat pace.
   * Off by default: each mission's pacing band is tuned, so only the ones designed for it opt in.
   */
  crewSpeed?: boolean;
  startingResources: Resources;
  start: {
    /**
     * Legacy alias for `playerBase`; `false`: the player starts as a party on the move, with no centre or
     * dwellings (Tambotoco: the Ayar leave the cave with nothing built). Defeat then waits until the party
     * has neither buildings nor units.
     */
    base?: boolean;
    /** Per-side player base. Overrides `base` when set. */
    playerBase?: boolean;
    /**
     * `false`: the enemy starts with no constructed base (Tarapacá: the Chilean columns arrive as scripted
     * waves instead of a skirmish town). Defeat/objective logic still uses the enemy's start anchor.
     */
    enemyBase?: boolean;
    /**
     * Generic opening deployment (four workers + one scout). Defaults to the base flag, so a base-less
     * party never receives anonymous workers.
     */
    openingUnits?: boolean;
    /**
     * Generic opening crew for the enemy seat (four workers + one scout). Defaults to `openingUnits`, then
     * to the enemy's base flag. `false` keeps its centre and houses (a town) but removes the skirmish
     * peasants, which is what a garrison or a siege camp needs.
     */
    enemyOpeningUnits?: boolean;
    /** Home ground the player already knows: explored before the opening flight, so it never crosses a black map. */
    explored?: { pos: MissionPoint; radius: number }[];
    buildings?: { kind: BuildingKind; dx: number; dz: number; tag?: string }[];
    /**
     * `stance` fixes the opening combat stance; omitted keeps the unit default (`agresivo`). A defence
     * scenario uses `defensivo` so the garrison holds its ground instead of chasing a stray enemy across
     * the map and abandoning a `hold` objective.
     */
    units?: {
      kind: UnitKind;
      dx: number;
      dz: number;
      tag?: string;
      count?: number;
      stance?: CombatStance;
    }[];
  };
  /** Tag existing buildings at start (e.g. the enemy center). */
  mark?: { tag: string; kind: BuildingKind; owner: 0 | 1 }[];
  enemy: {
    active: boolean;
    difficulty: 'easy' | 'normal' | 'hard' | 'legendary';
    aggression: number;
    /**
     * `false`: scripted enemy. The AI keeps perception, combat micro and defense, but skips worker
     * management, construction, training, research and era advancement.
     */
    economy?: boolean;
    /** `false`: the AI never launches its own attacks; authored waves carry the offensive. */
    attacks?: boolean;
    /** Its men stay where they were posted: no recall to the base and no march on the player's buildings. */
    keepsPost?: boolean;
    /**
     * No AI at all: every enemy follows the script (waves with `press`, garrisons with `hold_works`). The side is
     * still hostile and named; `active: false` is for a mission with no enemy.
     */
    scripted?: boolean;
  };
  /**
   * If set, the player can only train these units (a scenario restriction, e.g.
   * a naval campaign with no siege train). Omit for the full roster; an empty list means nothing is
   * trainable (a fixed-force battle such as Tarapacá).
   */
  allowedUnits?: UnitKind[];
  /**
   * If set, the player can only build these buildings (e.g. Caral: no metallurgy, no documented war,
   * no permanent market). Omit for every building of the era; an empty list means nothing is
   * constructible (Tarapacá).
   */
  allowedBuildings?: BuildingKind[];
  /**
   * Buildings of `allowedBuildings` that the civilisation develops during the mission: each opens when the
   * named objective becomes active (or is already completed), so the build menu grows act by act instead of
   * offering everything at the start (Moche: the workshops in Act III, the warrior house in Act IV). Derived
   * from the objective state, so a save needs nothing more.
   */
  buildingUnlocks?: Partial<Record<BuildingKind, string>>;
  /**
   * Units this mission trains in a building of its own choice, whatever the unit's civilisation (Chavín's ritual
   * specialist at the communal seat). Each opens when the objective `after` becomes active, or is completed.
   */
  unitTraining?: MissionUnitTraining[];
  /**
   * Buildings that are normally instant (wall and gate segments) but here are a construction site the workers
   * raise, like any other building (Yahuar Pampa: the townspeople pile up the Carmenca pircas by hand).
   */
  labouredBuildings?: BuildingKind[];
  /**
   * Resources a building takes in this scenario, replacing its default drop types (Caral's communal store
   * keeps food and wood: the mission has no separate wood store, so workers walked to the centre).
   */
  buildingDropTypes?: Partial<Record<BuildingKind, Array<'food' | 'wood' | 'silver' | 'stone'>>>;
  /**
   * The player's seat stands on an open plaza: no field plots and no household props are laid round it (Yahuar
   * Pampa: Cusco's Huacaypata was the town's open ground for gatherings and rites; its fields lay outside).
   */
  openPlaza?: boolean;
  /**
   * How much larger than its kind each of the player's buildings stands here: model, footprint and spacing. The
   * civic seat must read over the dwellings from the opening camera. A building keeps the scale it was raised at.
   */
  buildingScale?: Partial<Record<BuildingKind, number>>;
  /** What a building costs the player here, when the shared price asks for something this people did not use. */
  buildingCosts?: Partial<Record<BuildingKind, Partial<Resources>>>;
  /** What a unit costs the player here, for the same reason. */
  unitCosts?: Partial<Record<UnitKind, Partial<Resources>>>;
  /** Player-facing building labels for this scenario (e.g. Caral's «Depósito comunal»). */
  buildingNames?: Partial<Record<BuildingKind, string>>;
  /**
   * Mission-scoped building visuals: Yahuar Pampa's walls are pircas, Moche's exchange its own market court.
   */
  buildingModels?: Partial<Record<BuildingKind, ModelSpec>>;
  /**
   * The base standing at the opening wears `buildingModels` too. It is raised before the mission starts, so without
   * this it keeps its culture's own buildings, and only what the player raises later takes them.
   */
  openingBuildingModels?: boolean;
  /** What stands for the rival's buildings, and its name: a host in the field lives in tents (Yahuar Pampa). */
  enemyBuildings?: Partial<Record<BuildingKind, { model: ModelSpec; name: string }>>;
  /** Player-facing unit labels for this scenario (e.g. Tarapacá's Republican unique). */
  unitNames?: Partial<Record<UnitKind, string>>;
  /**
   * Player-facing unit descriptions for the player's seat, beside `unitNames`: a renamed unit must not keep the
   * era's generic card (Manco's levies are no «base de los ejércitos virreinales»).
   */
  unitDescriptions?: Partial<Record<UnitKind, string>>;
  /** Player-facing names of the people and beasts of one tag, on either side (a herd, refugees), over their unit's. */
  tagNames?: Readonly<Record<string, string>>;
  /**
   * Briefing-only notes for commander cards, e.g. Buendía as the army's overall commander when he is
   * not a unit on the field. Not a likeness claim.
   */
  commanderNotes?: Partial<Record<PortraitId, string>>;
  /** Mission-scoped role line for a commander card (e.g. Cáceres in Tarapacá, not only La Breña). */
  commanderRoles?: Partial<Record<PortraitId, string>>;
  /** Period-appropriate building icons that override the global defaults (e.g. Caral's neutral farm). */
  buildingIcons?: Partial<Record<BuildingKind, string>>;
  /**
   * Player-facing resource labels for this scenario: Moche's huacas are adobe, so its `stone` slot is
   * clay, not the grey stone of a quarry.
   */
  resourceNames?: Partial<Record<ResourceKey, string>>;
  /** Icons paired with `resourceNames`, used by the HUD and the node tooltips. */
  resourceIcons?: Partial<Record<ResourceKey, string>>;
  /**
   * Player-facing names of the finished goods the workshops produce (`ObjectiveDef.yields`) and the exchange
   * hands over (`ObjectiveDef.goods`). Craft goods are not resources: they have no stock of their own.
   */
  goodNames?: Record<string, string>;
  /** A living city: families with needs, workshops that never close and a trade road (`City`). */
  city?: CityDef;
  /**
   * If set, only these technologies may be researched in the match. An empty list means no research
   * (a fixed-force battle or a base-less opening such as Tambotoco).
   */
  allowedTechs?: string[];
  objectives: ObjectiveDef[];
  triggers: TriggerDef[];
}

/** Whether a seat starts with a constructed base; `start.base` is the player's legacy alias. */
export function seatStartsWithBase(start: MissionDef['start'] | undefined, owner: 0 | 1): boolean {
  if (!start) return true;
  return owner === 0 ? (start.playerBase ?? start.base ?? true) : (start.enemyBase ?? true);
}
