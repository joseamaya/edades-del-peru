import { CivId, Era, UnitKind, Resources, ZERO_RESOURCES, HistoricalPeriod } from '../../core/types';
import { ERA_DEFS } from './eras';
import { getTech, techAvailable } from './techs';

export type DamageClass = 'light' | 'heavy' | 'fortified';

/** Tactical class used by the counter table (gameplay abstraction). */
export type UnitClass = 'infantry' | 'ranged' | 'cavalry' | 'siege' | 'worker' | 'special' | 'building';

export const UNIT_CLASS_LABEL: Record<UnitClass, string> = {
  infantry: 'infantería',
  ranged: 'unidades a distancia',
  cavalry: 'caballería',
  siege: 'asedio',
  worker: 'obreros',
  special: 'especialistas',
  building: 'edificios',
};
export type ProjectileKind =
  'bullet' | 'rocket' | 'howitzer_shell' | 'nuclear' | 'tracer' | 'arrow' | 'sling_stone' | 'none';
export type RangedWeapon = 'sling' | 'bow' | 'arquebus' | 'musket' | 'rifle';

export interface EraIdentity {
  name: string;
  icon: string;
  description?: string;
  weapon?: RangedWeapon;
}

import type { PersonGender } from './people';

export interface ModelSpec {
  /** Parametric model type. */
  type: string;
  scale?: number;
  barrel?: number;
  /** Presentation-only gender variant; the simulation is unaffected. */
  gender?: PersonGender;
}

export interface UnitStats {
  hp: number;
  attack: number;
  range: number;
  lightArmor: number;
  heavyArmor: number;
  speed: number;
  los: number;
  attackSpeed: number; // seconds between attacks
  area?: number; // area damage radius
  cost: Resources;
  trainTime: number;
  population: number;
  damageType: DamageClass;
  projectile: ProjectileKind;
  /** Additive damage multiplier against a target class (0.3 = +30%). */
  bonusVs?: Partial<Record<UnitClass, number>>;
}

export interface UnitArchetype {
  id: UnitKind;
  name: string;
  description: string;
  category: 'econ' | 'infantry' | 'ranged' | 'cavalry' | 'siege' | 'special' | 'unique';
  /** Multipliers per era over the base stats. */
  eraStats: Partial<
    Record<Era, { hp?: number; attack?: number; range?: number; speed?: number; los?: number; area?: number }>
  >;
  /** Model per era (visual). */
  eraModel: Partial<Record<Era, ModelSpec>>;
  /** Visible name, description, icon and ranged weapon per era. */
  eraIdentity?: Partial<Record<Era, EraIdentity>>;
  /** Technologies required to train (besides the era). */
  requiresTech?: string[];
  /** Per-period gate for a legacy unit whose tech line changes with the era (the elite ranged line). */
  requiresTechByPeriod?: Partial<Record<HistoricalPeriod, string[]>>;
  /** Does it need an advancement building (castle)? */
  requiresFortress?: boolean;
  /**
   * Earliest historical period in which the unit is plausible. Enforces the
   * chronology rule (no firearms, horses, vehicles or engines before 1532) for
   * scripted content; the era stats models the tech level. Default: Arcaico.
   */
  minPeriod?: HistoricalPeriod;
  /** Latest historical period (inclusive); omit for no upper bound. */
  maxPeriod?: HistoricalPeriod;
  /** Conversion unit (can convert enemy units). */
  converter?: boolean;
  /** Counter table: additive damage bonus/penalty against a target class. */
  bonusVs?: Partial<Record<UnitClass, number>>;
  /** Unique units reuse the model/class of this base kind. */
  baseKind?: UnitKind;
  /** Civilizations that can train this unit; omit for every civ. */
  civs?: CivId[];
  /** Citation/path under docs/historia for unique units. */
  source?: string;
}

const BASE: Resources = ZERO_RESOURCES;

function cost(c: Partial<Resources>): Resources {
  return { ...BASE, ...c };
}

export const UNIT_ARCHETYPES: Record<UnitKind, UnitArchetype> = {
  worker: {
    id: UnitKind.WORKER,
    name: 'Obrero',
    description: 'Recolecta recursos, construye y repara. La base de toda economía.',
    category: 'econ',
    eraStats: {
      [Era.FORMATIVE]: { hp: 1, attack: 1 },
      [Era.REGIONAL_STATES]: { hp: 1.1, attack: 1.1 },
      [Era.TAHUANTINSUYO]: { hp: 1.25, attack: 1.2 },
      [Era.VICEROYALTY]: { hp: 1.4, attack: 1.3 },
      [Era.REPUBLIC]: { hp: 1.55, attack: 1.4 },
      [Era.CONTEMPORARY]: { hp: 1.75, attack: 1.5 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'worker', scale: 1 },
      [Era.REGIONAL_STATES]: { type: 'worker', scale: 1 },
      [Era.TAHUANTINSUYO]: { type: 'worker', scale: 1.02 },
      [Era.VICEROYALTY]: { type: 'worker', scale: 1.03 },
      [Era.REPUBLIC]: { type: 'worker', scale: 1.05 },
      [Era.CONTEMPORARY]: { type: 'worker', scale: 1.08 },
    },
  },
  priest: {
    id: UnitKind.PRIEST,
    name: 'Sacerdote',
    description:
      'Autoridad religiosa, hombre o mujer, que dirige los ritos de la comunidad: ofrendas, ceremonias y la consagración de los espacios sagrados. Es una figura atestiguada en muchas épocas (en Caral, una interpretación arqueológica de Shady); el juego no le atribuye cargos ni nombres concretos.',
    category: 'special',
    // Caral trains it at the sacred-fire altar. Chavín's mission trains the same generic
    // ritual specialist at its communal seat (`MissionDef.unitTraining`): no Chavín office is known.
    civs: [CivId.CARAL],
    source: 'docs/historia/campanas/caral.md',
    eraStats: { [Era.FORMATIVE]: { hp: 1 } },
    eraModel: { [Era.FORMATIVE]: { type: 'worker', scale: 1 } },
  },
  merchant: {
    id: UnitKind.MERCHANT,
    name: 'Comerciante',
    description:
      'Lleva a pie los excedentes del depósito comunal a otros pueblos y vuelve con lo que obtuvo en el trueque.',
    category: 'econ',
    civs: [CivId.CARAL],
    requiresTech: ['caral_trade'],
    source: 'docs/historia/campanas/caral.md',
    eraStats: { [Era.FORMATIVE]: { hp: 1 } },
    eraModel: { [Era.FORMATIVE]: { type: 'worker', scale: 1 } },
  },
  caravan: {
    id: UnitKind.CARAVAN,
    name: 'Caravana de camélidos',
    description: 'Lleva bienes entre dos centros de intercambio: cuanto más larga la ruta, más rinde cada viaje.',
    category: 'econ',
    eraStats: {
      [Era.FORMATIVE]: { hp: 1 },
      [Era.REGIONAL_STATES]: { hp: 1 },
      [Era.TAHUANTINSUYO]: { hp: 1 },
      [Era.VICEROYALTY]: { hp: 1 },
      [Era.REPUBLIC]: { hp: 1 },
      [Era.CONTEMPORARY]: { hp: 1 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'caravan', scale: 1 },
      [Era.REGIONAL_STATES]: { type: 'caravan', scale: 1 },
      [Era.TAHUANTINSUYO]: { type: 'caravan', scale: 1 },
      [Era.VICEROYALTY]: { type: 'caravan', scale: 1 },
      [Era.REPUBLIC]: { type: 'caravan', scale: 1 },
      [Era.CONTEMPORARY]: { type: 'caravan', scale: 1 },
    },
  },
  soldier: {
    id: UnitKind.SOLDIER,
    name: 'Guerrero',
    description: 'Infantería básica con lanza y macana. Barata y numerosa.',
    category: 'infantry',
    bonusVs: { cavalry: 0.3, siege: 0.15 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1, attack: 1 },
      [Era.REGIONAL_STATES]: { hp: 1.15, attack: 1.25 },
      [Era.TAHUANTINSUYO]: { hp: 1.4, attack: 1.5 },
      [Era.VICEROYALTY]: { hp: 1.6, attack: 1.8 },
      [Era.REPUBLIC]: { hp: 1.85, attack: 2.1 },
      [Era.CONTEMPORARY]: { hp: 2.2, attack: 2.5 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'soldier_grunt', scale: 1 },
      [Era.REGIONAL_STATES]: { type: 'soldier_grunt', scale: 1 },
      [Era.TAHUANTINSUYO]: { type: 'soldier_modern', scale: 1.02 },
      [Era.VICEROYALTY]: { type: 'soldier_modern', scale: 1.04 },
      [Era.REPUBLIC]: { type: 'soldier_elite', scale: 1.06 },
      [Era.CONTEMPORARY]: { type: 'soldier_elite', scale: 1.12 },
    },
    eraIdentity: {
      [Era.FORMATIVE]: {
        name: 'Guerrero',
        icon: '🗡️',
        description: 'Infantería básica con lanza y macana. Barata y numerosa.',
      },
      [Era.VICEROYALTY]: {
        name: 'Soldado',
        icon: '🗡️',
        description: 'Infantería de línea con pica y espada; la base de los ejércitos virreinales.',
      },
      [Era.REPUBLIC]: {
        name: 'Infante',
        icon: '🗡️',
        description: 'Infantería de línea de la República; sostiene la posición y cubre a los fusileros.',
      },
      [Era.CONTEMPORARY]: {
        name: 'Soldado',
        icon: '🗡️',
        description: 'Infantería básica contemporánea.',
      },
    },
  },
  moche_warrior: {
    id: UnitKind.MOCHE_WARRIOR,
    name: 'Guerrero Moche',
    description: 'Infantería de élite moche con casco y porra; fuerte contra infantería.',
    category: 'unique',
    baseKind: UnitKind.SOLDIER,
    civs: [CivId.MOCHE],
    minPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    source: 'docs/historia/civilizaciones/moche.md',
    bonusVs: { infantry: 0.2, cavalry: 0.3, siege: 0.15 },
    eraStats: { [Era.REGIONAL_STATES]: { hp: 1.15, attack: 1.2 } },
    eraModel: { [Era.REGIONAL_STATES]: { type: 'soldier_grunt', scale: 1.06 } },
  },
  inca_warrior: {
    id: UnitKind.INCA_WARRIOR,
    name: 'Guerrero Inca',
    description: 'Infantería inca con uncu y canesú; resistente y equilibrada.',
    category: 'unique',
    baseKind: UnitKind.SOLDIER,
    civs: [CivId.INCA],
    minPeriod: HistoricalPeriod.LATE_HORIZON,
    source: 'docs/historia/civilizaciones/inca.md',
    bonusVs: { infantry: 0.15, cavalry: 0.3, siege: 0.15 },
    eraStats: { [Era.TAHUANTINSUYO]: { hp: 1.3, attack: 1.35 } },
    eraModel: { [Era.TAHUANTINSUYO]: { type: 'soldier_modern', scale: 1.04 } },
  },
  inca_slinger: {
    id: UnitKind.INCA_SLINGER,
    name: 'Hondero Inca',
    description: 'Hondero del ejército inca con honda de fibra y piedras; hostiga a distancia sin pólvora.',
    category: 'unique',
    baseKind: UnitKind.MUSKETEER,
    civs: [CivId.INCA],
    minPeriod: HistoricalPeriod.LATE_HORIZON,
    source: 'docs/historia/civilizaciones/inca.md',
    bonusVs: { infantry: 0.2, ranged: 0.1 },
    eraStats: {
      [Era.TAHUANTINSUYO]: { hp: 1.5, attack: 1.65 },
      [Era.VICEROYALTY]: { hp: 1.6, attack: 1.95 },
    },
    eraModel: {
      [Era.TAHUANTINSUYO]: { type: 'musketeer', scale: 1.02 },
      [Era.VICEROYALTY]: { type: 'musketeer', scale: 1.03 },
    },
    eraIdentity: {
      [Era.TAHUANTINSUYO]: {
        name: 'Hondero Inca',
        icon: '🪨',
        description: 'Hondero del ejército inca con honda de fibra y piedras; hostiga a distancia sin pólvora.',
        weapon: 'sling',
      },
      [Era.VICEROYALTY]: {
        name: 'Hondero Inca',
        icon: '🪨',
        description: 'Hondero de la resistencia inca; sigue usando la honda frente a las armas de fuego.',
        weapon: 'sling',
      },
    },
  },
  recuay_warrior: {
    id: UnitKind.RECUAY_WARRIOR,
    name: 'Guerrero Recuay',
    description: 'Infantería de la sierra de Áncash con orejeras y escudo; fuerte contra infantería.',
    category: 'unique',
    baseKind: UnitKind.SOLDIER,
    civs: [CivId.RECUAY],
    minPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    source: 'docs/historia/civilizaciones/recuay.md',
    bonusVs: { infantry: 0.15, cavalry: 0.3, siege: 0.15 },
    eraStats: { [Era.REGIONAL_STATES]: { hp: 1.2, attack: 1.3 } },
    eraModel: { [Era.REGIONAL_STATES]: { type: 'soldier_grunt', scale: 1.05 } },
  },
  wari_guardian: {
    id: UnitKind.WARI_GUARDIAN,
    name: 'Guardián Wari',
    description: 'Infantería imperial wari con disco pectoral; fuerte contra infantería.',
    category: 'unique',
    baseKind: UnitKind.SOLDIER,
    civs: [CivId.WARI],
    minPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    source: 'docs/historia/civilizaciones/wari.md',
    bonusVs: { infantry: 0.2, cavalry: 0.3, siege: 0.15 },
    eraStats: { [Era.TAHUANTINSUYO]: { hp: 1.3, attack: 1.5 } },
    eraModel: { [Era.TAHUANTINSUYO]: { type: 'soldier_modern', scale: 1.05 } },
  },
  chanca_warrior: {
    id: UnitKind.CHANCA_WARRIOR,
    name: 'Guerrero Chanca',
    description: 'Infantería de la confederación chanca con pintura facial; rápida y agresiva.',
    category: 'unique',
    baseKind: UnitKind.SOLDIER,
    civs: [CivId.CHANCA],
    minPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    source: 'docs/historia/civilizaciones/chanca.md',
    bonusVs: { infantry: 0.2, cavalry: 0.3, siege: 0.15 },
    eraStats: { [Era.TAHUANTINSUYO]: { hp: 1.45, attack: 1.6, speed: 1.2 } },
    eraModel: { [Era.TAHUANTINSUYO]: { type: 'soldier_modern', scale: 1.05 } },
  },
  chimu_fixi: {
    id: UnitKind.CHIMU_FIXI,
    name: 'Guerrero Chimú',
    description: 'Infantería del reino de Chimor con orejeras de metal; fuerte contra edificios.',
    category: 'unique',
    baseKind: UnitKind.SOLDIER,
    civs: [CivId.CHIMU],
    minPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    source: 'docs/historia/civilizaciones/chimu.md',
    bonusVs: { building: 0.2, infantry: 0.1, cavalry: 0.3, siege: 0.15 },
    eraStats: { [Era.TAHUANTINSUYO]: { hp: 1.5, attack: 1.55 } },
    eraModel: { [Era.TAHUANTINSUYO]: { type: 'soldier_modern', scale: 1.05 } },
  },
  realista_dragon: {
    id: UnitKind.REALISTA_DRAGON,
    name: 'Dragón Realista',
    description: 'Caballería del ejército virreinal con sable y fusil; rápida y difícil de flanquear.',
    category: 'unique',
    baseKind: UnitKind.HUSSAR,
    civs: [CivId.REALISTAS],
    minPeriod: HistoricalPeriod.VICEROYALTY,
    source: 'docs/historia/atuendos.md',
    bonusVs: { ranged: 0.35, siege: 0.3, infantry: -0.1 },
    eraStats: {
      [Era.VICEROYALTY]: { hp: 1.9, attack: 2.2, speed: 1.18 },
      [Era.REPUBLIC]: { hp: 2.1, attack: 2.5, speed: 1.23 },
    },
    eraModel: {
      [Era.VICEROYALTY]: { type: 'hussar', scale: 1.06 },
      [Era.REPUBLIC]: { type: 'hussar', scale: 1.1 },
    },
  },
  patriota_montonera: {
    id: UnitKind.PATRIOTA_MONTONERA,
    name: 'Montonera',
    description: 'Caballería ligera de las montoneras patriotas; velocísima y experta en hostigar.',
    category: 'unique',
    baseKind: UnitKind.HUSSAR,
    civs: [CivId.PATRIOTAS],
    minPeriod: HistoricalPeriod.INDEPENDENCE,
    source: 'docs/historia/civilizaciones/patriotas.md',
    bonusVs: { ranged: 0.3, siege: 0.35, infantry: -0.2 },
    eraStats: { [Era.REPUBLIC]: { hp: 2.1, attack: 2.5, speed: 1.3 } },
    eraModel: { [Era.REPUBLIC]: { type: 'hussar', scale: 1.07 } },
  },
  republica_defensor: {
    id: UnitKind.REPUBLICA_DEFENSOR,
    name: 'Defensor republicano',
    description: 'Infantería de línea de la República; resiste posiciones y sostiene una línea de fuego.',
    category: 'unique',
    baseKind: UnitKind.RIFLEMAN,
    civs: [CivId.REPUBLIC],
    minPeriod: HistoricalPeriod.REPUBLIC,
    maxPeriod: HistoricalPeriod.REPUBLIC,
    source: 'docs/historia/civilizaciones/republica.md',
    bonusVs: { infantry: 0.25, ranged: 0.2, cavalry: -0.15 },
    eraStats: { [Era.REPUBLIC]: { hp: 2.2, attack: 2.75, range: 1.32 } },
    eraModel: { [Era.REPUBLIC]: { type: 'advanced_rifleman', scale: 1.07 } },
  },
  chile_infante: {
    id: UnitKind.CHILE_INFANTE,
    name: 'Infante de Línea',
    description: 'Infantería de línea chilena con fusil de retrocarga; disciplinada y precisa.',
    category: 'unique',
    baseKind: UnitKind.RIFLEMAN,
    civs: [CivId.CHILE],
    minPeriod: HistoricalPeriod.REPUBLIC,
    source: 'docs/historia/atuendos.md',
    bonusVs: { infantry: 0.3, ranged: 0.2, cavalry: -0.1 },
    eraStats: { [Era.REPUBLIC]: { hp: 2.15, attack: 2.7, range: 1.35 } },
    eraModel: { [Era.REPUBLIC]: { type: 'advanced_rifleman', scale: 1.08 } },
  },
  musketeer: {
    id: UnitKind.MUSKETEER,
    name: 'Hondero',
    description: 'Tirador con honda. Buen daño a distancia en masa.',
    category: 'ranged',
    bonusVs: { infantry: 0.3, ranged: 0.15 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1, attack: 1 },
      [Era.REGIONAL_STATES]: { hp: 1.2, attack: 1.3 },
      [Era.TAHUANTINSUYO]: { hp: 1.45, attack: 1.6 },
      [Era.VICEROYALTY]: { hp: 1.6, attack: 1.9 },
      [Era.REPUBLIC]: { hp: 1.8, attack: 2.2 },
      [Era.CONTEMPORARY]: { hp: 2.1, attack: 2.6 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'musketeer', scale: 1 },
      [Era.REGIONAL_STATES]: { type: 'musketeer', scale: 1 },
      [Era.TAHUANTINSUYO]: { type: 'musketeer', scale: 1.02 },
      [Era.VICEROYALTY]: { type: 'arquebusier', scale: 1.03 },
      [Era.REPUBLIC]: { type: 'line_infantry', scale: 1.05 },
      [Era.CONTEMPORARY]: { type: 'line_infantry', scale: 1.1 },
    },
    eraIdentity: {
      [Era.FORMATIVE]: {
        name: 'Hondero',
        icon: '🏹',
        description: 'Tirador con honda. Buen daño a distancia en masa.',
        weapon: 'sling',
      },
      [Era.REGIONAL_STATES]: {
        name: 'Hondero',
        icon: '🏹',
        description: 'Tirador con honda. Buen daño a distancia en masa.',
        weapon: 'sling',
      },
      [Era.TAHUANTINSUYO]: {
        name: 'Hondero',
        icon: '🏹',
        description: 'Tirador con honda. Buen daño a distancia en masa.',
        weapon: 'sling',
      },
      [Era.VICEROYALTY]: {
        name: 'Arcabucero',
        icon: '🔫',
        description: 'Arcabucero con arcabuz de mecha. Dispara a distancia con pólvora.',
        weapon: 'arquebus',
      },
      [Era.REPUBLIC]: {
        name: 'Fusilero',
        icon: '🔫',
        description: 'Fusilero de línea con fusil. La infantería de fuego del ejército republicano.',
        weapon: 'rifle',
      },
      [Era.CONTEMPORARY]: {
        name: 'Fusilero',
        icon: '🔫',
        description: 'Fusilero de línea con fusil. La infantería de fuego del ejército moderno.',
        weapon: 'rifle',
      },
    },
  },
  rifleman: {
    id: UnitKind.RIFLEMAN,
    name: 'Arquero',
    description: 'Tropas de élite con arco largo y cerbatana. Alta cadencia de fuego.',
    category: 'ranged',
    bonusVs: { infantry: 0.25, ranged: 0.2, cavalry: -0.15 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1.2, attack: 1.4, range: 1.1 },
      [Era.REGIONAL_STATES]: { hp: 1.4, attack: 1.6, range: 1.15 },
      [Era.TAHUANTINSUYO]: { hp: 1.7, attack: 1.9, range: 1.2 },
      [Era.VICEROYALTY]: { hp: 1.9, attack: 2.2, range: 1.25 },
      [Era.REPUBLIC]: { hp: 2.1, attack: 2.6, range: 1.3 },
      [Era.CONTEMPORARY]: { hp: 2.4, attack: 3.0, range: 1.35 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'rifleman', scale: 1 },
      [Era.REGIONAL_STATES]: { type: 'rifleman', scale: 1 },
      [Era.TAHUANTINSUYO]: { type: 'rifleman', scale: 1.02 },
      [Era.VICEROYALTY]: { type: 'musketeer_line', scale: 1.04 },
      [Era.REPUBLIC]: { type: 'advanced_rifleman', scale: 1.06 },
      [Era.CONTEMPORARY]: { type: 'advanced_rifleman', scale: 1.12 },
    },
    eraIdentity: {
      [Era.FORMATIVE]: {
        name: 'Arquero',
        icon: '🏹',
        description: 'Tropas de élite con arco largo y cerbatana. Alta cadencia de fuego.',
        weapon: 'bow',
      },
      [Era.REGIONAL_STATES]: {
        name: 'Arquero',
        icon: '🏹',
        description: 'Tropas de élite con arco largo y cerbatana. Alta cadencia de fuego.',
        weapon: 'bow',
      },
      [Era.TAHUANTINSUYO]: {
        name: 'Arquero',
        icon: '🏹',
        description: 'Tropas de élite con arco largo y cerbatana. Alta cadencia de fuego.',
        weapon: 'bow',
      },
      [Era.VICEROYALTY]: {
        name: 'Mosquetero',
        icon: '🔫',
        description: 'Mosquetero de élite con mosquete. Dispara a distancia con pólvora.',
        weapon: 'musket',
      },
      [Era.REPUBLIC]: {
        name: 'Tirador de Élite',
        icon: '🎯',
        description: 'Tirador de élite con rifle. Precisión y alcance en el campo de batalla.',
        weapon: 'rifle',
      },
      [Era.CONTEMPORARY]: {
        name: 'Tirador de Élite',
        icon: '🎯',
        description: 'Tirador de élite con rifle. Precisión y alcance en el campo de batalla.',
        weapon: 'rifle',
      },
    },
    // Conservative fallback for a direct/headless queue before the match period is attached; the
    // period map below is what normal production, the HUD and the AI use.
    requiresTech: ['bow_and_bolas'],
    requiresTechByPeriod: {
      [HistoricalPeriod.ARCHAIC]: ['bow_and_bolas'],
      [HistoricalPeriod.EARLY_HORIZON]: ['bow_and_bolas'],
      [HistoricalPeriod.EARLY_INTERMEDIATE]: ['bow_and_bolas'],
      [HistoricalPeriod.MIDDLE_HORIZON]: ['bow_and_bolas'],
      [HistoricalPeriod.LATE_INTERMEDIATE]: ['bow_and_bolas'],
      [HistoricalPeriod.LATE_HORIZON]: ['bow_and_bolas'],
      [HistoricalPeriod.VICEROYALTY]: ['musketry'],
      [HistoricalPeriod.INDEPENDENCE]: ['rifle_drill'],
      [HistoricalPeriod.REPUBLIC]: ['rifle_drill'],
      [HistoricalPeriod.CONTEMPORARY]: ['rifle_drill'],
    },
  },
  sniper: {
    id: UnitKind.SNIPER,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    name: 'Cazador',
    description: 'Cazador de largo alcance. Devastador contra oficiales y tropas.',
    category: 'ranged',
    bonusVs: { ranged: 0.2 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 0.9, attack: 2.0, range: 1.6 },
      [Era.REGIONAL_STATES]: { hp: 1.0, attack: 2.3, range: 1.7 },
      [Era.TAHUANTINSUYO]: { hp: 1.15, attack: 2.6, range: 1.8 },
      [Era.VICEROYALTY]: { hp: 1.25, attack: 3.0, range: 1.9 },
      [Era.REPUBLIC]: { hp: 1.4, attack: 3.4, range: 2.0 },
      [Era.CONTEMPORARY]: { hp: 1.55, attack: 3.9, range: 2.2 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'rifleman', scale: 1.02 },
      [Era.REGIONAL_STATES]: { type: 'rifleman', scale: 1.03 },
      [Era.TAHUANTINSUYO]: { type: 'rifleman', scale: 1.05 },
      [Era.VICEROYALTY]: { type: 'advanced_rifleman', scale: 1.06 },
      [Era.REPUBLIC]: { type: 'advanced_rifleman', scale: 1.08 },
      [Era.CONTEMPORARY]: { type: 'advanced_rifleman', scale: 1.14 },
    },
    eraIdentity: {
      [Era.VICEROYALTY]: { name: 'Cazador', icon: '🦅', weapon: 'rifle' },
      [Era.REPUBLIC]: { name: 'Cazador', icon: '🦅', weapon: 'rifle' },
      [Era.CONTEMPORARY]: { name: 'Cazador', icon: '🦅', weapon: 'rifle' },
    },
    requiresTech: ['hunters'],
  },
  hussar: {
    id: UnitKind.HUSSAR,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    name: 'Jinete',
    description: 'Jinete ligero veloz. Perfecto para asaltar la economía y flanquear.',
    category: 'cavalry',
    bonusVs: { ranged: 0.3, siege: 0.3, infantry: -0.15 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1.2, attack: 1.0, speed: 1.0 },
      [Era.REGIONAL_STATES]: { hp: 1.35, attack: 1.3, speed: 1.05 },
      [Era.TAHUANTINSUYO]: { hp: 1.6, attack: 1.7, speed: 1.1 },
      [Era.VICEROYALTY]: { hp: 1.8, attack: 2.0, speed: 1.15 },
      [Era.REPUBLIC]: { hp: 2.0, attack: 2.3, speed: 1.2 },
      [Era.CONTEMPORARY]: { hp: 2.3, attack: 2.7, speed: 1.25 },
    },
    eraModel: {
      [Era.VICEROYALTY]: { type: 'hussar', scale: 1.05 },
      [Era.REPUBLIC]: { type: 'hussar', scale: 1.1 },
      [Era.CONTEMPORARY]: { type: 'motorcycle', scale: 1.1 },
    },
  },
  cavalry: {
    id: UnitKind.CAVALRY,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    name: 'Caballería de Choque',
    description: 'Jinetes de choque. Golpean fuerte contra infantería y economía.',
    category: 'cavalry',
    bonusVs: { ranged: 0.35, siege: 0.35, infantry: -0.2 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1.6, attack: 1.2 },
      [Era.REGIONAL_STATES]: { hp: 1.8, attack: 1.5 },
      [Era.TAHUANTINSUYO]: { hp: 2.0, attack: 1.9 },
      [Era.VICEROYALTY]: { hp: 2.2, attack: 2.3 },
      [Era.REPUBLIC]: { hp: 2.5, attack: 2.7 },
      [Era.CONTEMPORARY]: { hp: 2.8, attack: 3.1 },
    },
    eraModel: {
      [Era.VICEROYALTY]: { type: 'cavalry', scale: 1.15 },
      [Era.REPUBLIC]: { type: 'cavalry', scale: 1.18 },
      [Era.CONTEMPORARY]: { type: 'modern_tank', scale: 1.2 },
    },
    requiresTech: ['shock_cavalry'],
  },
  tank: {
    id: UnitKind.TANK,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    name: 'Ariete Blindado',
    description: 'Blindaje pesado y cañón de gran calibre. El rey del campo de batalla.',
    category: 'cavalry',
    bonusVs: { ranged: 0.3, building: 0.25 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 2.2, attack: 2.0, speed: 0.9 },
      [Era.REGIONAL_STATES]: { hp: 2.5, attack: 2.4, speed: 0.95 },
      [Era.TAHUANTINSUYO]: { hp: 2.8, attack: 2.8, speed: 1.0 },
      [Era.VICEROYALTY]: { hp: 3.1, attack: 3.2, speed: 1.05 },
      [Era.REPUBLIC]: { hp: 3.4, attack: 3.6, speed: 1.1 },
      [Era.CONTEMPORARY]: { hp: 3.8, attack: 4.0, speed: 1.15 },
    },
    eraModel: {
      [Era.CONTEMPORARY]: { type: 'modern_tank', scale: 1.2 },
    },
    requiresTech: ['heavy_armor'],
  },
  scout: {
    id: UnitKind.SCOUT,
    name: 'Explorador',
    description: 'Explorador veloz. Ilumina el mapa con su visión.',
    category: 'special',
    eraStats: {
      [Era.FORMATIVE]: { hp: 0.8, attack: 0.5, speed: 1.2, los: 1.3 },
      [Era.REGIONAL_STATES]: { hp: 0.9, attack: 0.6, speed: 1.25, los: 1.35 },
      [Era.TAHUANTINSUYO]: { hp: 1.0, attack: 0.7, speed: 1.3, los: 1.4 },
      [Era.VICEROYALTY]: { hp: 1.1, attack: 0.8, speed: 1.35, los: 1.45 },
      [Era.REPUBLIC]: { hp: 1.2, attack: 0.9, speed: 1.4, los: 1.5 },
      [Era.CONTEMPORARY]: { hp: 1.3, attack: 1.0, speed: 1.5, los: 1.6 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'soldier_grunt', scale: 0.9 },
      [Era.REGIONAL_STATES]: { type: 'soldier_grunt', scale: 0.9 },
      [Era.TAHUANTINSUYO]: { type: 'soldier_grunt', scale: 0.92 },
      [Era.VICEROYALTY]: { type: 'hussar', scale: 0.98 },
      [Era.REPUBLIC]: { type: 'hussar', scale: 1.0 },
      [Era.CONTEMPORARY]: { type: 'motorcycle', scale: 1.05 },
    },
  },
  anti_air: {
    id: UnitKind.ANTI_AIR,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    name: 'Artillero Antiaéreo',
    description: 'Artillero de precisión: diezma unidades a distancia con fuego sostenido.',
    category: 'ranged',
    bonusVs: { ranged: 0.3 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1.0, attack: 1.3, range: 1.2 },
      [Era.REGIONAL_STATES]: { hp: 1.1, attack: 1.5, range: 1.25 },
      [Era.TAHUANTINSUYO]: { hp: 1.25, attack: 1.8, range: 1.3 },
      [Era.VICEROYALTY]: { hp: 1.4, attack: 2.1, range: 1.35 },
      [Era.REPUBLIC]: { hp: 1.55, attack: 2.4, range: 1.4 },
      [Era.CONTEMPORARY]: { hp: 1.7, attack: 2.8, range: 1.45 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'musketeer', scale: 1.02 },
      [Era.REGIONAL_STATES]: { type: 'musketeer', scale: 1.03 },
      [Era.TAHUANTINSUYO]: { type: 'musketeer', scale: 1.05 },
      [Era.VICEROYALTY]: { type: 'veteran_rifleman', scale: 1.06 },
      [Era.REPUBLIC]: { type: 'veteran_rifleman', scale: 1.08 },
      [Era.CONTEMPORARY]: { type: 'aa', scale: 1.1 },
    },
    requiresTech: ['anti_air_defense'],
  },
  artillery: {
    id: UnitKind.ARTILLERY,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    name: 'Artillería de Asedio',
    description: 'Asedio de largo alcance. Destruye edificios y formaciones.',
    category: 'siege',
    bonusVs: { building: 0.5 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1.0, attack: 3.0, range: 2.4, speed: 0.55 },
      [Era.REGIONAL_STATES]: { hp: 1.1, attack: 3.5, range: 2.5, speed: 0.58 },
      [Era.TAHUANTINSUYO]: { hp: 1.2, attack: 4.0, range: 2.6, speed: 0.6 },
      [Era.VICEROYALTY]: { hp: 1.3, attack: 4.5, range: 2.7, speed: 0.62 },
      [Era.REPUBLIC]: { hp: 1.4, attack: 5.0, range: 2.8, speed: 0.64 },
      [Era.CONTEMPORARY]: { hp: 1.5, attack: 5.5, range: 3.0, speed: 0.66 },
    },
    eraModel: {
      [Era.VICEROYALTY]: { type: 'artillery', scale: 1.08 },
      [Era.REPUBLIC]: { type: 'howitzer', scale: 1.1 },
      [Era.CONTEMPORARY]: { type: 'howitzer', scale: 1.15 },
    },
    requiresTech: ['siege_engines'],
  },
  mortar: {
    id: UnitKind.MORTAR,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    name: 'Mortero',
    description: 'Daño en área devastador. Ideal para aplastar formaciones.',
    category: 'siege',
    bonusVs: { building: 0.5 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 0.9, attack: 2.2, range: 2.0, speed: 0.5, area: 3.5 },
      [Era.REGIONAL_STATES]: { hp: 1.0, attack: 2.6, range: 2.1, speed: 0.52, area: 3.6 },
      [Era.TAHUANTINSUYO]: { hp: 1.1, attack: 3.0, range: 2.2, speed: 0.54, area: 3.7 },
      [Era.VICEROYALTY]: { hp: 1.2, attack: 3.4, range: 2.3, speed: 0.56, area: 3.8 },
      [Era.REPUBLIC]: { hp: 1.3, attack: 3.8, range: 2.4, speed: 0.58, area: 4.0 },
      [Era.CONTEMPORARY]: { hp: 1.4, attack: 4.2, range: 2.5, speed: 0.6, area: 4.2 },
    },
    eraModel: {
      [Era.VICEROYALTY]: { type: 'mortar', scale: 1.06 },
      [Era.REPUBLIC]: { type: 'mortar', scale: 1.08 },
      [Era.CONTEMPORARY]: { type: 'mortar', scale: 1.1 },
    },
    requiresTech: ['siege_mortars'],
  },
  commissar: {
    id: UnitKind.COMMISSAR,
    name: 'Amauta',
    description: 'Sabio andino que convierte unidades enemigas a tu causa con su palabra.',
    category: 'special',
    eraStats: {
      [Era.FORMATIVE]: { hp: 0.9, attack: 0, range: 2.0, speed: 0.75 },
      [Era.REGIONAL_STATES]: { hp: 1.0, attack: 0, range: 2.2, speed: 0.8 },
      [Era.TAHUANTINSUYO]: { hp: 1.1, attack: 0, range: 2.4, speed: 0.85 },
      [Era.VICEROYALTY]: { hp: 1.2, attack: 0, range: 2.6, speed: 0.9 },
      [Era.REPUBLIC]: { hp: 1.3, attack: 0, range: 2.8, speed: 0.95 },
      [Era.CONTEMPORARY]: { hp: 1.4, attack: 0, range: 3.0, speed: 1.0 },
    },
    eraModel: {
      [Era.FORMATIVE]: { type: 'commissar', scale: 1 },
      [Era.REGIONAL_STATES]: { type: 'commissar', scale: 1 },
      [Era.TAHUANTINSUYO]: { type: 'commissar', scale: 1.02 },
      [Era.VICEROYALTY]: { type: 'commissar', scale: 1.03 },
      [Era.REPUBLIC]: { type: 'commissar', scale: 1.05 },
      [Era.CONTEMPORARY]: { type: 'commissar', scale: 1.08 },
    },
    requiresTech: ['amauta_words'],
    converter: true,
  },
  missionary: {
    id: UnitKind.MISSIONARY,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    name: 'Misionero',
    description: 'Religioso que convierte unidades enemigas a tu causa con su prédica.',
    category: 'special',
    eraStats: {
      [Era.FORMATIVE]: { hp: 1, attack: 0, range: 1, speed: 1 },
      [Era.REGIONAL_STATES]: { hp: 1, attack: 0, range: 1, speed: 1 },
      [Era.TAHUANTINSUYO]: { hp: 1, attack: 0, range: 1, speed: 1 },
      [Era.VICEROYALTY]: { hp: 1, attack: 0, range: 1, speed: 1 },
      [Era.REPUBLIC]: { hp: 1.1, attack: 0, range: 1.05, speed: 1.05 },
      [Era.CONTEMPORARY]: { hp: 1.2, attack: 0, range: 1.1, speed: 1.1 },
    },
    eraModel: {
      [Era.VICEROYALTY]: { type: 'missionary', scale: 1 },
      [Era.REPUBLIC]: { type: 'missionary', scale: 1.03 },
      [Era.CONTEMPORARY]: { type: 'missionary', scale: 1.06 },
    },
    requiresTech: ['evangelization'],
    converter: true,
  },
  nuclear: {
    id: UnitKind.NUCLEAR,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    name: 'Artillería de Cohetes',
    description: 'Artillería de cohetes de largo alcance. Devastación en área masiva.',
    category: 'siege',
    bonusVs: { building: 0.5 },
    eraStats: {
      [Era.FORMATIVE]: { hp: 1, attack: 1, range: 1, speed: 0.4 },
      [Era.REGIONAL_STATES]: { hp: 1, attack: 1, range: 1, speed: 0.4 },
      [Era.TAHUANTINSUYO]: { hp: 1, attack: 1, range: 1, speed: 0.4 },
      [Era.VICEROYALTY]: { hp: 1.1, attack: 7.0, range: 3.0, speed: 0.45, area: 7.0 },
      [Era.REPUBLIC]: { hp: 1.2, attack: 8.0, range: 3.2, speed: 0.48, area: 7.5 },
      [Era.CONTEMPORARY]: { hp: 1.3, attack: 9.0, range: 3.4, speed: 0.5, area: 8.0 },
    },
    eraModel: {
      [Era.CONTEMPORARY]: { type: 'rocket_launcher', scale: 1.15 },
    },
    requiresTech: ['rocketry'],
    requiresFortress: true,
  },
};

/** Shared baseline for post-colonial rifle infantry. */
const POST_COLONIAL_RIFLE_STATS: UnitStats = {
  hp: 42,
  attack: 8.2,
  range: 10,
  lightArmor: 0,
  heavyArmor: 0,
  speed: 2.3,
  los: 8,
  attackSpeed: 1.8,
  cost: cost({ food: 42, silver: 32 }),
  trainTime: 26,
  population: 1,
  damageType: 'heavy',
  projectile: 'tracer',
};

/** Base stats per unit (VAPOR era). */
const BASE_STATS: Record<UnitKind, UnitStats> = {
  worker: {
    hp: 25,
    attack: 3,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.4,
    los: 4,
    attackSpeed: 1.5,
    cost: cost({ food: 50, wood: 20 }),
    trainTime: 15,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  priest: {
    hp: 25,
    attack: 0,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.3,
    los: 5,
    attackSpeed: 1,
    cost: cost({ food: 80, wood: 30 }),
    trainTime: 24,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  merchant: {
    hp: 25,
    attack: 0,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.6,
    los: 5,
    attackSpeed: 1,
    cost: cost({ food: 60 }),
    trainTime: 18,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  caravan: {
    hp: 60,
    attack: 0,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 3.2,
    los: 6,
    attackSpeed: 1,
    cost: cost({ food: 40, silver: 20 }),
    trainTime: 18,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  soldier: {
    hp: 40,
    attack: 5,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.5,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 40, wood: 20 }),
    trainTime: 21,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  moche_warrior: {
    hp: 44,
    attack: 5.5,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.5,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 23,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  inca_warrior: {
    hp: 48,
    attack: 6,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.6,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 23,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  inca_slinger: {
    hp: 40,
    attack: 8,
    range: 10,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.5,
    los: 8,
    attackSpeed: 2.0,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 24,
    population: 1,
    damageType: 'heavy',
    projectile: 'sling_stone',
  },
  recuay_warrior: {
    hp: 44,
    attack: 5.5,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.5,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 23,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  wari_guardian: {
    hp: 48,
    attack: 5.5,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.5,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 23,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  chanca_warrior: {
    hp: 46,
    attack: 5.5,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.65,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 23,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  chimu_fixi: {
    hp: 48,
    attack: 5.5,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.5,
    los: 5,
    attackSpeed: 1.5,
    cost: cost({ food: 45, wood: 25 }),
    trainTime: 23,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  realista_dragon: {
    hp: 54,
    attack: 6.4,
    range: 0,
    lightArmor: 1,
    heavyArmor: 0,
    speed: 4.2,
    los: 6,
    attackSpeed: 1.6,
    cost: cost({ food: 55, wood: 25 }),
    trainTime: 27,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  patriota_montonera: {
    hp: 50,
    attack: 6.2,
    range: 0,
    lightArmor: 1,
    heavyArmor: 0,
    speed: 4.4,
    los: 6,
    attackSpeed: 1.5,
    cost: cost({ food: 50, wood: 20 }),
    trainTime: 25,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  republica_defensor: { ...POST_COLONIAL_RIFLE_STATS },
  chile_infante: { ...POST_COLONIAL_RIFLE_STATS },
  musketeer: {
    hp: 35,
    attack: 7,
    range: 9,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.4,
    los: 7,
    attackSpeed: 2.2,
    cost: cost({ food: 35, silver: 25 }),
    trainTime: 22,
    population: 1,
    damageType: 'heavy',
    projectile: 'bullet',
  },
  rifleman: {
    hp: 40,
    attack: 8,
    range: 10,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.3,
    los: 8,
    attackSpeed: 1.8,
    cost: cost({ food: 40, silver: 30 }),
    trainTime: 25,
    population: 1,
    damageType: 'heavy',
    projectile: 'tracer',
  },
  sniper: {
    hp: 30,
    attack: 14,
    range: 16,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.2,
    los: 10,
    attackSpeed: 3.2,
    cost: cost({ food: 45, silver: 40 }),
    trainTime: 30,
    population: 1,
    damageType: 'heavy',
    projectile: 'tracer',
  },
  hussar: {
    hp: 50,
    attack: 6,
    range: 0,
    lightArmor: 1,
    heavyArmor: 0,
    speed: 4.2,
    los: 6,
    attackSpeed: 1.6,
    cost: cost({ food: 50, wood: 25 }),
    trainTime: 26,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  cavalry: {
    hp: 70,
    attack: 9,
    range: 0,
    lightArmor: 2,
    heavyArmor: 0,
    speed: 3.6,
    los: 5,
    attackSpeed: 1.8,
    cost: cost({ food: 60, silver: 40 }),
    trainTime: 32,
    population: 2,
    damageType: 'heavy',
    projectile: 'bullet',
  },
  tank: {
    hp: 120,
    attack: 13,
    range: 0,
    lightArmor: 3,
    heavyArmor: 2,
    speed: 3.0,
    los: 7,
    attackSpeed: 2.0,
    cost: cost({ silver: 90, stone: 40 }),
    trainTime: 38,
    population: 3,
    damageType: 'heavy',
    projectile: 'howitzer_shell',
  },
  scout: {
    hp: 30,
    attack: 3,
    range: 0,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 4.5,
    los: 8,
    attackSpeed: 1.5,
    cost: cost({ food: 35, wood: 20 }),
    trainTime: 20,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  anti_air: {
    hp: 35,
    attack: 9,
    range: 11,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.3,
    los: 8,
    attackSpeed: 1.4,
    cost: cost({ food: 35, silver: 30 }),
    trainTime: 24,
    population: 1,
    damageType: 'light',
    projectile: 'tracer',
  },
  artillery: {
    hp: 45,
    attack: 30,
    range: 20,
    lightArmor: 0,
    heavyArmor: 1,
    speed: 1.6,
    los: 10,
    attackSpeed: 5.0,
    area: 4.0,
    cost: cost({ silver: 120, wood: 60 }),
    trainTime: 45,
    population: 3,
    damageType: 'fortified',
    projectile: 'howitzer_shell',
  },
  mortar: {
    hp: 40,
    attack: 22,
    range: 17,
    lightArmor: 0,
    heavyArmor: 1,
    speed: 1.5,
    los: 9,
    attackSpeed: 4.5,
    area: 3.6,
    cost: cost({ silver: 100, food: 50 }),
    trainTime: 40,
    population: 2,
    damageType: 'heavy',
    projectile: 'howitzer_shell',
  },
  commissar: {
    hp: 30,
    attack: 0,
    range: 8,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.6,
    los: 8,
    attackSpeed: 6.0,
    cost: cost({ food: 60, silver: 30 }),
    trainTime: 45,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  missionary: {
    hp: 30,
    attack: 0,
    range: 8,
    lightArmor: 0,
    heavyArmor: 0,
    speed: 2.6,
    los: 8,
    attackSpeed: 6.0,
    cost: cost({ food: 60, silver: 40 }),
    trainTime: 45,
    population: 1,
    damageType: 'light',
    projectile: 'bullet',
  },
  nuclear: {
    hp: 50,
    attack: 60,
    range: 22,
    lightArmor: 0,
    heavyArmor: 1,
    speed: 1.4,
    los: 12,
    attackSpeed: 9.0,
    area: 8.0,
    cost: cost({ silver: 200, stone: 150 }),
    trainTime: 65,
    population: 4,
    damageType: 'fortified',
    projectile: 'nuclear',
  },
};

const CLASS_BY_KIND: Record<UnitKind, UnitClass> = {
  [UnitKind.WORKER]: 'worker',
  [UnitKind.SOLDIER]: 'infantry',
  [UnitKind.MUSKETEER]: 'ranged',
  [UnitKind.RIFLEMAN]: 'ranged',
  [UnitKind.SNIPER]: 'ranged',
  [UnitKind.HUSSAR]: 'cavalry',
  [UnitKind.CAVALRY]: 'cavalry',
  [UnitKind.TANK]: 'siege',
  [UnitKind.SCOUT]: 'special',
  [UnitKind.CARAVAN]: 'special',
  [UnitKind.MERCHANT]: 'special',
  [UnitKind.PRIEST]: 'special',
  [UnitKind.ANTI_AIR]: 'ranged',
  [UnitKind.ARTILLERY]: 'siege',
  [UnitKind.MORTAR]: 'siege',
  [UnitKind.COMMISSAR]: 'special',
  [UnitKind.MISSIONARY]: 'special',
  [UnitKind.NUCLEAR]: 'siege',
  [UnitKind.MOCHE_WARRIOR]: 'infantry',
  [UnitKind.RECUAY_WARRIOR]: 'infantry',
  [UnitKind.WARI_GUARDIAN]: 'infantry',
  [UnitKind.CHANCA_WARRIOR]: 'infantry',
  [UnitKind.CHIMU_FIXI]: 'infantry',
  [UnitKind.INCA_WARRIOR]: 'infantry',
  [UnitKind.INCA_SLINGER]: 'ranged',
  [UnitKind.REALISTA_DRAGON]: 'cavalry',
  [UnitKind.PATRIOTA_MONTONERA]: 'cavalry',
  [UnitKind.REPUBLICA_DEFENSOR]: 'ranged',
  [UnitKind.CHILE_INFANTE]: 'ranged',
};

/** Units a peaceful mission shows without military orders, health bar or stance. */
export function isCivilianKind(kind: UnitKind): boolean {
  return kind === UnitKind.WORKER || kind === UnitKind.SCOUT || kind === UnitKind.MERCHANT || kind === UnitKind.PRIEST;
}

export function unitClassFor(kind: UnitKind): UnitClass {
  return CLASS_BY_KIND[kind];
}

const WEAPON_PROJECTILE: Record<RangedWeapon, ProjectileKind> = {
  sling: 'sling_stone',
  bow: 'arrow',
  arquebus: 'bullet',
  musket: 'bullet',
  rifle: 'bullet',
};

/** Projectile that matches the unit's weapon in this era (no firearms before 1532). */
export function projectileFor(kind: UnitKind, era: Era): ProjectileKind {
  const base = BASE_STATS[kind];
  if (base.range === 0) return 'none';
  const weapon = unitRangedWeapon(kind, era);
  if (weapon) return WEAPON_PROJECTILE[weapon];
  if (era <= Era.TAHUANTINSUYO) return 'sling_stone';
  return base.projectile;
}

/** Contingents that carry a bow though their unit is a slinger (`MISSION_TAG_CULTURE` dresses them). */
const BOWMEN_TAGS: ReadonlySet<string> = new Set(['flecheros']);

/** What a man lets fly: his weapon's projectile, or an arrow for a contingent of bowmen. */
export function shotOf(projectile: ProjectileKind, tag: string): ProjectileKind {
  return BOWMEN_TAGS.has(tag) ? 'arrow' : projectile;
}

/** Gunpowder and artillery flash at the muzzle; arrows and sling stones do not. */
export function projectileHasMuzzleFlash(kind: ProjectileKind): boolean {
  return kind !== 'arrow' && kind !== 'sling_stone' && kind !== 'none';
}

/** Pristine projectile defaults, captured before mods patch BASE_STATS. */
const DEFAULT_PROJECTILES: Record<UnitKind, ProjectileKind> = Object.fromEntries(
  Object.entries(BASE_STATS).map(([kind, stats]) => [kind, stats.projectile]),
) as Record<UnitKind, ProjectileKind>;

/** Final stats of an archetype in a given era. */
export function getUnitStats(kind: UnitKind, era: Era): UnitStats {
  const base = BASE_STATS[kind];
  const mods = UNIT_ARCHETYPES[kind].eraStats[era] ?? {};
  const clone: UnitStats = { ...base };
  const bonusVs = UNIT_ARCHETYPES[kind].bonusVs;
  if (bonusVs) clone.bonusVs = { ...bonusVs };
  // A mod that overrides the projectile keeps it; otherwise the era decides.
  if (base.projectile === DEFAULT_PROJECTILES[kind]) clone.projectile = projectileFor(kind, era);
  if (mods.hp) clone.hp = base.hp * mods.hp;
  if (mods.attack) clone.attack = base.attack * mods.attack;
  if (mods.range) clone.range = base.range * mods.range;
  if (mods.speed) clone.speed = base.speed * mods.speed;
  clone.cost = { ...base.cost };
  return clone;
}

/** Earliest historical period in which a unit is plausible (chronology guard). */
export function unitMinPeriod(kind: UnitKind): HistoricalPeriod {
  return UNIT_ARCHETYPES[kind].minPeriod ?? HistoricalPeriod.ARCHAIC;
}

/** Latest historical period in which a unit is plausible; undefined means no upper bound. */
export function unitMaxPeriod(kind: UnitKind): HistoricalPeriod | undefined {
  return UNIT_ARCHETYPES[kind].maxPeriod;
}

/** Chronology guard shared by production, the HUD and the AI. */
export function unitAvailableInPeriod(kind: UnitKind, period: HistoricalPeriod): boolean {
  const max = unitMaxPeriod(kind);
  return unitMinPeriod(kind) <= period && (max === undefined || period <= max);
}

/** Model base for a unique variant; the kind itself when it has no base. */
export function unitBaseKind(kind: UnitKind): UnitKind {
  return UNIT_ARCHETYPES[kind].baseKind ?? kind;
}

/** Whether a civilization may train a unit (unique units are civ-scoped). */
export function unitAvailableToCiv(kind: UnitKind, civ?: CivId): boolean {
  const civs = UNIT_ARCHETYPES[kind].civs;
  return !civs || civ === undefined || civs.includes(civ);
}

/** Technologies required to train a unit in a historical period; legacy units may vary by period. */
export function requiredTechsFor(kind: UnitKind, period: HistoricalPeriod): string[] {
  const arch = UNIT_ARCHETYPES[kind];
  return arch.requiresTechByPeriod?.[period] ?? arch.requiresTech ?? [];
}

/** Whether a player's researched set satisfies the unit's period-aware tech gate. */
export function hasRequiredTechs(kind: UnitKind, period: HistoricalPeriod, techs: ReadonlySet<string>): boolean {
  return requiredTechsFor(kind, period).every((tech) => techs.has(tech));
}

/** Period availability: chronology plus whether the required techs exist in that period (not researched state). */
export function unitTrainableInPeriod(kind: UnitKind, period: HistoricalPeriod, civ?: CivId): boolean {
  if (!unitAvailableToCiv(kind, civ)) return false;
  if (!unitAvailableInPeriod(kind, period)) return false;
  const required = requiredTechsFor(kind, period);
  if (required.length === 0) return true;
  return required.every((id) => {
    const tech = getTech(id);
    return tech !== undefined && techAvailable(tech, period, civ);
  });
}

/** Conversion units (Amauta, Misionero) can convert enemy units. */
export function isConverter(kind: UnitKind): boolean {
  return UNIT_ARCHETYPES[kind].converter === true;
}

/** Model to use for a unit in an era. Unique variants reuse their base model. */
export function getUnitModel(kind: UnitKind, era: Era): ModelSpec {
  const own = UNIT_ARCHETYPES[kind].eraModel[era];
  if (own) return own;
  const baseKind = unitBaseKind(kind);
  if (baseKind !== kind) return getUnitModel(baseKind, era);
  const m = UNIT_ARCHETYPES[kind].eraModel[era];
  if (m) return m;
  const anyEra = UNIT_ARCHETYPES[kind].eraModel;
  const best = ERA_DEFS.filter((e) => e.id <= era)
    .map((e) => e.id)
    .reverse()
    .find((id) => anyEra[id]);
  return anyEra[best ?? Era.FORMATIVE] ?? { type: 'soldier_grunt' };
}

/** Visible identity for an era, falling back to the nearest lower era. */
function eraIdentityFor(kind: UnitKind, era: Era): EraIdentity | undefined {
  const identities = UNIT_ARCHETYPES[kind].eraIdentity;
  if (!identities) return undefined;
  if (identities[era]) return identities[era];
  const best = ERA_DEFS.filter((e) => e.id <= era)
    .map((e) => e.id)
    .reverse()
    .find((id) => identities[id]);
  return best === undefined ? undefined : identities[best];
}

/** Ranged weapon a unit carries in an era, when the archetype defines one. */
export function unitRangedWeapon(kind: UnitKind, era: Era): RangedWeapon | undefined {
  // A unique variant may override the base weapon (the Inca slinger is not an arquebusier).
  const own = eraIdentityFor(kind, era)?.weapon;
  if (own) return own;
  const baseKind = unitBaseKind(kind);
  if (baseKind !== kind) return unitRangedWeapon(baseKind, era);
  return undefined;
}

/** True for gunpowder weapons that must not appear before 1532. */
export function isFirearmWeapon(weapon: RangedWeapon | undefined): boolean {
  return weapon === 'arquebus' || weapon === 'musket' || weapon === 'rifle';
}

export interface UnitOverride {
  name?: string;
  description?: string;
  category?: UnitArchetype['category'];
  /** Absolute base stats (hp, attack, range, cost, ...). */
  stats?: Partial<UnitStats>;
  /** Per-era multipliers over the base stats. */
  eraStats?: UnitArchetype['eraStats'];
}

/** Apply a validated mod override to a unit (mutates the defs in place). */
export function overrideUnit(id: UnitKind, o: UnitOverride): void {
  const arch = UNIT_ARCHETYPES[id];
  if (!arch) return;
  const eraKeys = Object.keys(arch.eraIdentity ?? {}).map(Number) as Era[];
  if (o.name !== undefined) {
    arch.name = o.name;
    UNIT_INFO[id] = { ...UNIT_INFO[id], name: o.name };
    for (const era of eraKeys) {
      const identity = arch.eraIdentity?.[era];
      if (identity) arch.eraIdentity![era] = { ...identity, name: o.name };
    }
  }
  if (o.description !== undefined) {
    arch.description = o.description;
    for (const era of eraKeys) {
      const identity = arch.eraIdentity?.[era];
      if (identity) arch.eraIdentity![era] = { ...identity, description: o.description };
    }
  }
  if (o.category !== undefined) arch.category = o.category;
  if (o.stats) BASE_STATS[id] = { ...BASE_STATS[id], ...o.stats };
  if (o.eraStats) arch.eraStats = { ...arch.eraStats, ...o.eraStats };
}

export const UNIT_INFO: Record<UnitKind, { name: string; icon: string; category: string }> = {
  worker: { name: 'Obrero', icon: '⛏️', category: 'Economía' },
  soldier: { name: 'Guerrero', icon: '🗡️', category: 'Infantería' },
  musketeer: { name: 'Hondero', icon: '🪨', category: 'Distancia' },
  rifleman: { name: 'Arquero', icon: '🎯', category: 'Distancia' },
  sniper: { name: 'Cazador', icon: '🦅', category: 'Distancia' },
  hussar: { name: 'Jinete', icon: '🐎', category: 'Caballería' },
  cavalry: { name: 'Caballería de Choque', icon: '🐎', category: 'Caballería' },
  tank: { name: 'Ariete Blindado', icon: '🛡️', category: 'Caballería' },
  scout: { name: 'Explorador', icon: '🏃', category: 'Reconocimiento' },
  caravan: { name: 'Caravana de camélidos', icon: '🦙', category: 'Economía' },
  merchant: { name: 'Comerciante', icon: '🧺', category: 'Economía' },
  priest: { name: 'Sacerdote', icon: '🔥', category: 'Especial' },
  anti_air: { name: 'Artillero Antiaéreo', icon: '🎯', category: 'Distancia' },
  artillery: { name: 'Artillería', icon: '💣', category: 'Asedio' },
  mortar: { name: 'Mortero', icon: '💥', category: 'Asedio' },
  commissar: { name: 'Amauta', icon: '🧙', category: 'Especial' },
  missionary: { name: 'Misionero', icon: '⛪', category: 'Especial' },
  nuclear: { name: 'Artillería de Cohetes', icon: '🚀', category: 'Asedio' },
  moche_warrior: { name: 'Guerrero Moche', icon: '🔨', category: 'Única' },
  recuay_warrior: { name: 'Guerrero Recuay', icon: '🛡️', category: 'Única' },
  wari_guardian: { name: 'Guardián Wari', icon: '🪶', category: 'Única' },
  chanca_warrior: { name: 'Guerrero Chanca', icon: '🎨', category: 'Única' },
  chimu_fixi: { name: 'Guerrero Chimú', icon: '🗡️', category: 'Única' },
  inca_warrior: { name: 'Guerrero Inca', icon: '☀️', category: 'Única' },
  inca_slinger: { name: 'Hondero Inca', icon: '🪨', category: 'Única' },
  realista_dragon: { name: 'Dragón Realista', icon: '🐎', category: 'Única' },
  patriota_montonera: { name: 'Montonera', icon: '🐎', category: 'Única' },
  republica_defensor: { name: 'Defensor republicano', icon: '🎯', category: 'Única' },
  chile_infante: { name: 'Infante de Línea', icon: '🎯', category: 'Única' },
};

/**
 * The independence armies (1814–1826) fight in the Republic era, but neither is a republic's army yet and both
 * carry the smoothbore flintlock: the era's generic «de la República» and rifle cards do not fit them.
 */
const INDEPENDENCE_ARMY_CARDS: Partial<
  Record<CivId, Partial<Record<UnitKind, { name: string; description: string }>>>
> = {
  [CivId.REALISTAS]: {
    [UnitKind.SOLDIER]: {
      name: 'Infante realista',
      description:
        'Infantería de línea del ejército del rey, con fusil de chispa y bayoneta; reclutada en su mayoría en el propio virreinato.',
    },
    [UnitKind.MUSKETEER]: {
      name: 'Fusilero realista',
      description: 'Fusilero de línea del ejército del rey, con fusil de chispa: la infantería de fuego.',
    },
    [UnitKind.RIFLEMAN]: {
      name: 'Cazador realista',
      description: 'Infantería ligera del ejército del rey, con fusil de chispa; tira suelto delante de la línea.',
    },
    [UnitKind.ARTILLERY]: {
      name: 'Artillería de campaña',
      description: 'Cañón de campaña del ejército del rey. Batea las líneas y las obras a distancia.',
    },
  },
  [CivId.PATRIOTAS]: {
    [UnitKind.SOLDIER]: {
      name: 'Infante',
      description: 'Infantería de línea patriota, con fusil de chispa y bayoneta; sostiene la posición.',
    },
    [UnitKind.MUSKETEER]: {
      name: 'Fusilero',
      description: 'Fusilero de línea patriota, con fusil de chispa: la infantería de fuego.',
    },
    [UnitKind.RIFLEMAN]: {
      name: 'Cazador',
      description: 'Compañía de cazadores: infantería ligera con fusil de chispa que combate en orden abierto.',
    },
    [UnitKind.ARTILLERY]: {
      name: 'Artillería de campaña',
      description: 'Cañón de campaña patriota. Batea las líneas y las obras a distancia.',
    },
  },
  // The War of the Pacific (1879–1883): both lines carried breech-loading rifles, so the «elite marksman» is
  // plain line infantry, and the melee «Infante» is the bayonet assault.
  [CivId.REPUBLIC]: {
    [UnitKind.SOLDIER]: {
      name: 'Infante',
      description: 'Infantería peruana que defiende el parapeto y carga a la bayoneta.',
    },
    [UnitKind.RIFLEMAN]: {
      name: 'Fusilero',
      description:
        'Infantería con fusil de retrocarga (Chassepot reformado, Peabody o Remington); combate en guerrilla, en orden abierto.',
    },
    [UnitKind.CAVALRY]: {
      name: 'Caballería',
      description: 'Escuadrón de caballería con sable y carabina; carga sobre la infantería suelta.',
    },
    [UnitKind.ARTILLERY]: {
      name: 'Artillería de campaña',
      description: 'Pieza de campaña o de montaña de retrocarga. Bate las líneas y las obras a distancia.',
    },
  },
  [CivId.CHILE]: {
    [UnitKind.SOLDIER]: {
      name: 'Infante de asalto',
      description: 'Infantería chilena que carga a la bayoneta y al corvo tras la descarga.',
    },
    [UnitKind.RIFLEMAN]: {
      name: 'Fusilero chileno',
      description: 'Infantería de línea chilena con fusil Comblain o Gras; combate en guerrilla, en orden abierto.',
    },
    [UnitKind.CAVALRY]: {
      name: 'Granadero a caballo',
      description: 'Caballería chilena de sable y carabina; escolta las columnas y carga sobre la infantería suelta.',
    },
    [UnitKind.ARTILLERY]: {
      name: 'Artillería Krupp',
      description: 'Pieza Krupp de campaña o de montaña, de retrocarga. Bate las líneas y las obras a distancia.',
    },
  },
};

function independenceCard(kind: UnitKind, civ: CivId | undefined, era: Era) {
  if (civ === undefined || era !== Era.REPUBLIC) return undefined;
  return INDEPENDENCE_ARMY_CARDS[civ]?.[kind];
}

/** Player-facing unit name for an era; the Chasqui label is reserved for the Inca. */
export function unitDisplayName(kind: UnitKind, civ: CivId | undefined, era: Era): string {
  if (kind === UnitKind.SCOUT && civ === CivId.INCA) return 'Chasqui';
  // The realistas are the late-colonial army (1780 onward): its line carried the flintlock fusil, not the
  // early-colonial musket the Viceroyalty identity names.
  if (kind === UnitKind.RIFLEMAN && civ === CivId.REALISTAS && era === Era.VICEROYALTY) return 'Fusilero';
  // The hueste's Andean allies (Cañaris, Chachapoyas, Huaylas) fight in its waves as Andean units.
  if (kind === UnitKind.INCA_WARRIOR && civ === CivId.HUESTE_INDIANA) return 'Aliado andino';
  // The conquest hueste (1532–1572) fought with sword and buckler: no pike line, no viceroyalty yet.
  if (kind === UnitKind.SOLDIER && civ === CivId.HUESTE_INDIANA) return 'Rodelero';
  const independence = independenceCard(kind, civ, era);
  if (independence) return independence.name;
  return eraIdentityFor(kind, era)?.name ?? UNIT_ARCHETYPES[kind].name;
}

/** Player-facing description for an era; the Qhapaq Ñan belongs to the Inca Chasqui. */
export function unitDisplayDescription(kind: UnitKind, civ: CivId | undefined, era: Era): string {
  if (kind === UnitKind.SCOUT && civ === CivId.INCA) {
    return 'Mensajero veloz del Qhapaq Ñan. Ilumina el mapa con su visión.';
  }
  if (kind === UnitKind.SOLDIER && civ === CivId.HUESTE_INDIANA) {
    return 'Infante de espada y rodela, con morrión o celada: el grueso de la hueste de la conquista.';
  }
  if (kind === UnitKind.INCA_WARRIOR && civ === CivId.HUESTE_INDIANA) {
    return 'Auxiliar andino de la hueste (cañari, chachapoya, huaylas o noble del Cusco); combate con sus propias armas: honda, porra y lanza.';
  }
  const independence = independenceCard(kind, civ, era);
  if (independence) return independence.description;
  return eraIdentityFor(kind, era)?.description ?? UNIT_ARCHETYPES[kind].description;
}

/** Player-facing icon for an era. */
export function unitDisplayIcon(kind: UnitKind, era: Era): string {
  return eraIdentityFor(kind, era)?.icon ?? UNIT_INFO[kind].icon;
}
