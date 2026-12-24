import type { BuildingStats } from '../model/defs/buildings';
import type { GameSettings } from '../core/Config';
import type { BuildingKind, PlayerState, Resources } from '../core/types';
import type { Building } from '../entities/Building';
import type { ResourceNode } from '../entities/ResourceNode';
import type { Unit } from '../entities/Unit';
import type { ObstacleHandle } from './MatchState';
import type { Pathfinder } from './Pathfinding';
import type { PlayerCommand } from './replay';

/**
 * The slice of the running match that game logic may see. `Game` satisfies these structurally, so logic depends
 * on what it uses instead of on the whole `Game` (scene, renderer, HUD, camera...). Keep them narrow: add a
 * member here only when a logic module needs it.
 */

/** The match's entities and players, read-only as collections. */
export interface SimWorld {
  readonly players: readonly PlayerState[];
  readonly units: ReadonlyMap<number, Unit>;
  readonly buildings: ReadonlyMap<number, Building>;
  readonly resourceNodes: ReadonlyMap<number, ResourceNode>;
}

/** A short message for the player; the HUD shows it, a headless match drops it. */
export interface SimNotifier {
  showToast(msg: string, type?: 'info' | 'success' | 'warning' | 'error' | 'danger'): void;
}

/** What a computer opponent reads and does (`AI.ts`). */
export interface AIContext extends SimWorld {
  readonly settings: Readonly<GameSettings>;
  readonly pathfinder: Pathfinder;
  readonly terrain: { getHeight(x: number, z: number): number };
  readonly obstacleHandles: Map<number, ObstacleHandle>;
  readonly hud: SimNotifier;
  spendResource(player: number, res: Resources): boolean;
  addResource(player: number, res: Resources): void;
  enemiesNear(x: number, z: number, radius: number, owner: number): Unit[];
  canPlace(x: number, z: number, foot: number, kind?: BuildingKind): boolean;
  canAdvanceEra(player: number): { ok: boolean; reason?: string };
  advanceEra(player: number): boolean;
  replantFarm(buildingId: number, player?: number): boolean;
  applyTerrainFarmYield(b: Building): void;
  /** Gives the building its view; a headless match skips it. */
  attachBuilding(b: Building): void;
  addBuilding(b: Building): void;
}

/** What a scripted player issues its orders through (`ScriptedPlayer.ts`). */
export interface CommandContext extends SimWorld {
  executeCommand(cmd: PlayerCommand, record?: boolean): boolean;
  findFreeSpot(x: number, z: number, foot: number): { x: number; z: number };
  playerBuildingStats(kind: BuildingKind): BuildingStats;
}
