import type { GameSettings } from '../core/Config';
import type { Resources } from '../core/types';
import type { BuildingKind, CombatStance, Order, OrderTarget, UnitKind } from '../core/types';

/**
 * Bump when the replay schema or the simulation changes in a breaking way (…; 57: idle foot soldiers only
 * open with no enemy within 20 m; 58: the Moche exchange credits the required and optional hand-over in
 * parallel; 59: objective-bound relief waves and the puna vegetation; 60: the Junta cabildo and the
 * independence optionals; 61: the republic field commanders and the tightened late sieges; 62: the Arica
 * minefield and the Breña galgas; 63: the Lima cabildo plot and its reserved stakes; 64: the Breña act III
 * trigger id collision; 65: Tarapacá's retreat is Cáceres's; 66: Moche and Wari in four acts, with
 * the Luna and Moraduchayuq raised by deliveries and work turns, and a waypoint only passed once the next leg
 * is clear; 67: Yahuar Pampa in four acts, with the Carmenca pircas and the House of the Sun raised by
 * deliveries and work turns, and the Chanca host attacking only in authored columns; 68: the Guerra del Norte in
 * four acts, with the canal bank and the Inca centre raised by deliveries and work turns; 69: La Guerra Civil in
 * four acts on its own site, with the qollqas and the camp at Quiuipay raised by deliveries and work turns; 70:
 * Los hijos de Tambotoco with the tambo at Tambo Quiro and Inticancha raised by deliveries and work turns; 71:
 * La Ciudad de los Reyes in four acts, with the city raised by deliveries and work turns; 72: Cusco en llamas in
 * four acts, with Manco's qollqas and the siege pircas raised by deliveries and work turns; 73: El último Inca in
 * four acts, with the galgas of Huayna Pucará and the court's cargo raised by deliveries and work turns; 74: La
 * Gran Rebelión in four acts, with the provisions at Tungasuca and the siege line raised by deliveries and work
 * turns; 75: La Junta del Cusco in four acts, with the expedition ramada and the Llalli battery raised by
 * deliveries and work turns; 76: El cerco de Lima in four acts, with the provisions of the capital and the siege
 * battery before the Callao raised by deliveries and a work turn; 77: La Independencia in four acts, with the
 * review camp at Rancas and the bivouac on the pampa of Ayacucho raised by deliveries and work turns; 78: El último
 * bastión in four acts, with Salom's two siege batteries raised by deliveries and work turns; 79: La quebrada in four
 * acts, with the rancho of the oasis and the retreat's convoy raised by deliveries and work turns; 80: La Defensa de
 * Arica in four acts, with the eastern forts' parapets and the Morro's last line raised by deliveries and work
 * turns; 81: Los reductos in four acts, with the truce's fascine trench and the field ambulance raised by
 * deliveries and work turns; 82: El brujo de los Andes in four acts, with the galgas above the pass and the
 * communities' depot raised by deliveries and work turns; 83: Moche in four acts, with the Luna's
 * Depósito-fed works and the urban-core exchange; 84: the Moche valley rebuild, with adobe turns on both
 * huacas, the city's workshops and the caravans' exchange; 85: the Wari 320 m redesign, with Conchopata,
 * the capital's sectors, the caravan supply and Cerro Baúl; 86: the Tambotoco 320 m redesign, with the
 * south-west to north-east route, four cancha turns fed from the communal deposit and the water after the
 * foundation; 87: the Cusco 1536 320 m redesign, with the army depot feeding the qollqa and pirca turns, the
 * documented Sacsayhuamán occupation and recovery, functional pits and the regrouped withdrawal; 89: Yahuar Pampa's clock, its four
 * columns and the open battle of Ichupampa; 90: Moche's shared water, El Niño rain, free workshops and sierra road;
 * 91: any of the host holds Huanacu-pampa's line; 92: Moche's caravan rescue and pacing, and the training
 * bonus that used to slow training down, and workers that keep apart at work, walking and idle; 93: people on foot walk faster and scouts slower in every mission; 95: a
 * player's workers go on by themselves when a resource, a chacra, a building or a work turn ends; 96: Caral's living city, and units
 * walk around the whole plan of the wide Caral, Chavín and Moche buildings; 97: hunger empties the Moche city, its
 * flood silt can be sown and the dunes of Act III take the fields;
 * 98: Wari's administrative sector and Cheqo Wasi wait for the patios; 99: Chavín's first act
 * goes from the quarry's store to the terrace once; 100: Chavín's ritual specialist is trained at the communal seat;
 * 101: the quake at Chavín, the crisis at Caral and the shared store at Wari;
 * 102: Los hijos de Tambotoco in five acts, with its two decisions and heroes who are beaten and mend;
 * 103: Yahuar Pampa in five acts, with its two decisions and people who only look on;
 * 104: La Gran Rebelión in five acts on its own valley, with an army that eats;
 * 105: La Junta del Cusco in five acts on its own valley, with its two decisions;
 * 106: Los reductos in five acts on its own plain, with cartridges that run out;
 * 107: La quebrada in five acts on its own valley, with its two decisions;
 * 108: El brujo de los Andes in five acts on its own valley, with its two decisions;
 * 109: La Defensa de Arica in five acts on its own plaza, with guns aimed by hand;
 * 110: La Independencia in five acts on its own map, with its charge from behind and its ravine;
 * 111: Cusco en llamas in five acts, from the burning city to the flooded plain of Ollantaytambo;
 * 112: La Ciudad de los Reyes in five acts, from the founding of 1535 to the siege in its streets;
 * 113: El último Inca in five acts, from the forest of Cuyauchaca to the fire by the river;
 * 114: Tambotoco's acequia on falling ground, the vale under Carmenca and the cleared coast road;
 * 115: the hill set behind Sacsayhuamán's walls and the river as wide under the archers' bridge as above it;
 * 116: the post, the adobe yard and the tying rail of Lima's square, and the ordinances cried there;
 * 117: the Vilcanota's ford under water, and the straw villages, the obraje and the barracks round Cusco;
 * 118: La Defensa de Arica opens on 17 March, with the Unión in the port;
 * 119: the Cusco of 1780 and 1814 has its own squares, blocks and river, and the patrol watches its bridges;
 * 120: April in the Mantaro: Huaripampa and Chongos on the valley's ground, and an Act II of their own;
 * 121: the whole Rímac, the open bay of the Callao and its three forts, and Quinua's straw houses without tents;
 * 122: softer guns at the Callao and twelve men more at Mendoza in El cerco de Lima;
 * 123: six mules, the cuesta of Pachica and its road in La quebrada;
 * 124: the towns, forts and redoubts of the republic, with their yards, and the broad ford of the Mantaro).
 */
export const REPLAY_VERSION = 124;

/** Stable localStorage key (see AGENTS: keep storage keys stable). */
const STORAGE_KEY = 'peru-replay';

/**
 * A player command recorded for a replay. Only *player intent* is recorded —
 * everything the simulation derives itself (AI decisions, auto-orders, spawn
 * positions) is reproduced by re-running the same seed.
 */
export type PlayerCommand =
  | { kind: 'order'; unitIds: number[]; order: Order; clear: boolean }
  | { kind: 'stop'; unitIds: number[] }
  | { kind: 'place'; building: BuildingKind; x: number; z: number }
  | { kind: 'train'; buildingId: number; unit: UnitKind }
  | { kind: 'research'; buildingId: number; tech: string }
  | { kind: 'cancel'; buildingId: number; index: number }
  | { kind: 'ungarrison'; buildingId: number }
  | { kind: 'rally'; buildingId: number; target: OrderTarget }
  | { kind: 'stance'; unitIds: number[]; stance: CombatStance }
  | { kind: 'volley'; unitIds: number[] }
  | { kind: 'heroCall'; unitId: number }
  | { kind: 'advanceEra' }
  | { kind: 'market'; action: 'buy' | 'sell'; resource: keyof Resources; amount: number }
  | { kind: 'replant'; buildingId: number }
  | { kind: 'autoReplant'; on: boolean };

/** A command stamped with the simulation step it was issued on. */
export interface TimedCommand {
  step: number;
  cmd: PlayerCommand;
}

export interface Replay {
  version: number;
  settings: GameSettings;
  commands: TimedCommand[];
}

/** Collects player commands during a live match. */
export class ReplayRecorder {
  private commands: TimedCommand[] = [];
  constructor(private settings: GameSettings) {}

  record(step: number, cmd: PlayerCommand): void {
    this.commands.push({ step, cmd });
  }

  toReplay(): Replay {
    return { version: REPLAY_VERSION, settings: { ...this.settings }, commands: this.commands };
  }
}

/** Feeds recorded commands back into a game at the right step. */
export class ReplayPlayer {
  private index = 0;
  constructor(readonly replay: Replay) {}

  /** Commands due at or before `step`, in recorded order. */
  commandsFor(step: number): PlayerCommand[] {
    const out: PlayerCommand[] = [];
    while (this.index < this.replay.commands.length && this.replay.commands[this.index].step <= step) {
      out.push(this.replay.commands[this.index].cmd);
      this.index++;
    }
    return out;
  }
}

/** Validate an arbitrary object as a replay of the current version. */
export function validateReplay(raw: unknown): Replay | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== REPLAY_VERSION) return null;
  if (!r.settings || typeof r.settings !== 'object') return null;
  if (!Array.isArray(r.commands)) return null;
  return raw as Replay;
}

export function saveReplay(replay: Replay): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(replay));
    return true;
  } catch {
    return false;
  }
}

export function loadReplay(): Replay | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? validateReplay(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function hasReplay(): boolean {
  return loadReplay() !== null;
}

function clearReplay(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Remove a legacy skirmish replay, including replays from older schema versions. */
export function clearSkirmishReplay(): void {
  try {
    const replay = loadReplay();
    if (replay) {
      if (!replay.settings.missionId) localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { settings?: { missionId?: unknown } };
    const missionId = parsed?.settings?.missionId;
    if (typeof missionId !== 'string' || !missionId) localStorage.removeItem(STORAGE_KEY);
  } catch {
    clearReplay();
  }
}
