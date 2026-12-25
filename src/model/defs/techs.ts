import { BuildingKind, CivId, HistoricalPeriod, Resources, ZERO_RESOURCES } from '../../core/types';

/** Pre-Hispanic Andean civilizations that share the loom tradition. */
const ANDEAN_CIVS: CivId[] = [
  CivId.CARAL,
  CivId.CHAVIN,
  CivId.CUPISNIQUE,
  CivId.PARACAS,
  CivId.MOCHE,
  CivId.NAZCA,
  CivId.RECUAY,
  CivId.WARI,
  CivId.TIAHUANACO,
  CivId.CHIMU,
  CivId.CHINCHA,
  CivId.CHANCA,
  CivId.COLLAS_LUPACA,
  CivId.HUANCA,
  CivId.INCA_KILLKE,
  CivId.AYLLUS,
  CivId.INCA,
];

export interface TechEffect {
  attackMult?: number;
  armorMult?: number;
  gatheringMult?: Partial<Resources>;
  capacityBonus?: number;
  speedBonus?: number;
  losBonus?: number;
  priceDiscount?: number;
  rangeBonus?: number;
}

export interface TechDef {
  id: string;
  name: string;
  description: string;
  cost: Resources;
  time: number;
  /** Earliest historical period in which the tech is plausible. */
  minPeriod: HistoricalPeriod;
  /** Latest period (inclusive); omit for "from `minPeriod` onwards". */
  maxPeriod?: HistoricalPeriod;
  /** Optional civilization restriction (e.g. an Inca-only technology). */
  civs?: CivId[];
  building: BuildingKind;
  effect: TechEffect;
  /** Technologies it unlocks (units or buildings) */
  unlocksUnits?: string[];
  requirements?: string[];
  icon?: string;
  /** Citation/path under docs/historia for civilization-specific technologies. */
  source?: string;
  /** Marks a civilization-unique technology (shown in the civ Codex card). */
  unique?: boolean;
}

const BASE: Resources = ZERO_RESOURCES;
function cost(c: Partial<Resources>): Resources {
  return { ...BASE, ...c };
}

export const TECHS: TechDef[] = [
  {
    id: 'irrigation_canal',
    name: 'Canal de Regadío',
    description: 'Canales que llevan el agua del río a los campos: +15% de recolección de comida.',
    cost: cost({ food: 60, wood: 80 }),
    time: 40,
    minPeriod: HistoricalPeriod.ARCHAIC,
    building: BuildingKind.CENTER,
    effect: { gatheringMult: { food: 0.15 } },
    icon: '🌊',
  },
  {
    id: 'cotton_nets',
    name: 'Redes de Algodón',
    description:
      'Redes de algodón con flotadores de mate, como las de Áspero: los obreros cargan 5 recursos más por viaje.',
    cost: cost({ food: 80, wood: 40 }),
    time: 40,
    minPeriod: HistoricalPeriod.ARCHAIC,
    maxPeriod: HistoricalPeriod.ARCHAIC,
    civs: [CivId.CARAL],
    building: BuildingKind.MILL,
    effect: { capacityBonus: 5 },
    unique: true,
    source: 'docs/historia/campanas/caral.md',
    icon: '🕸️',
  },
  {
    id: 'caral_shicras',
    name: 'Shicras',
    description:
      'Bolsas de fibra vegetal llenas de piedras para rellenar las plataformas: +20% de recolección de piedra y madera.',
    cost: cost({ food: 100, wood: 60 }),
    time: 45,
    minPeriod: HistoricalPeriod.ARCHAIC,
    maxPeriod: HistoricalPeriod.ARCHAIC,
    civs: [CivId.CARAL],
    // Researched in the communal store, where the fibre and the stone of the works are kept: it becomes
    // available with the store (act II of Caral), when the monumental works are near, not in Áspero's opening.
    building: BuildingKind.MILL,
    effect: { gatheringMult: { stone: 0.2, wood: 0.2 } },
    unique: true,
    source: 'docs/historia/campanas/caral.md',
    icon: '🧺',
  },
  {
    id: 'ayar_varas',
    name: 'Las Varas de Mama Huaco',
    description:
      'Mama Huaco lanza dos varas de oro hacia el norte: una no se hinca en Colcapampa, la otra entra en la tierra de Huanaypata y la muestra fértil. Los ayllus saben dónde sembrar: +10% de recolección de comida.',
    // Only food: the party arrives at Matahua with the little wood the tambo left, and needs it for the store.
    cost: cost({ food: 50 }),
    time: 25,
    minPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    maxPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    civs: [CivId.INCA_KILLKE],
    // Sarmiento (ch. XIII) has Mama Huaco throw the staffs from Matahua; the game researches the reading of the
    // land in the communal store, where the seed is kept.
    building: BuildingKind.MILL,
    effect: { gatheringMult: { food: 0.1 } },
    unique: true,
    source: 'docs/historia/campanas/tambotoco.md',
    icon: '🌾',
  },
  {
    id: 'cotabamba_quipus',
    name: 'Quipus de las Qollqas',
    description:
      'Los quipucamayoc del ejército anudan en sus cordeles lo que guarda cada qollqa del camino: el maíz se reparte sin pérdida (+10% de recolección de comida).',
    // Only food: the army counts its own stores before the march.
    cost: cost({ food: 60 }),
    time: 25,
    minPeriod: HistoricalPeriod.LATE_HORIZON,
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    civs: [CivId.INCA],
    // The state's storehouses were kept on quipus (Murra; LeVine 1992); researching it in the camp is the game's
    // abstraction, not a documented moment of the war.
    building: BuildingKind.CENTER,
    effect: { gatheringMult: { food: 0.1 } },
    unique: true,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    icon: '🪢',
  },
  {
    id: 'chasquis_a_atahualpa',
    name: 'Chasquis a Atahualpa',
    description:
      'Chalcuchímac y Quizquiz envían chasquis al norte para pedir órdenes a Atahualpa. El camino real queda en manos del ejército: los obreros cargan 5 recursos más por viaje.',
    cost: cost({ food: 80, silver: 60 }),
    time: 30,
    minPeriod: HistoricalPeriod.LATE_HORIZON,
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    civs: [CivId.INCA],
    // Sarmiento (ch. LXV): the victors send messengers to Atahualpa from Quiuipay to ask what to do.
    building: BuildingKind.CENTER,
    effect: { capacityBonus: 5 },
    unique: true,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    icon: '🏃',
  },
  {
    id: 'killke_andenes',
    name: 'Andenes y Chaquitaclla',
    description:
      'Los ayllus del valle cortan andenes en la ladera y voltean la tierra con la chaquitaclla, el arado de pie andino: los andenes rinden más con el agua de la acequia (+15% de recolección de comida).',
    // Only food: the canchas' roofs take the valley's wood, and the irrigated andén still needs its own.
    cost: cost({ food: 80 }),
    time: 30,
    minPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    maxPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    civs: [CivId.INCA_KILLKE],
    // The Killke-era valley already farmed on terraces (Bauer and Covey 2002); learning them in the store is the
    // game's abstraction, not a documented moment.
    building: BuildingKind.MILL,
    effect: { gatheringMult: { food: 0.15 } },
    unique: true,
    source: 'docs/historia/campanas/tambotoco.md',
    icon: '⛰️',
  },
  {
    id: 'andean_loom',
    name: 'Telar Andino',
    description: 'Talleres más eficientes. Madera y plata se recolectan un 15% más rápido.',
    cost: cost({ wood: 80, silver: 60 }),
    time: 45,
    minPeriod: HistoricalPeriod.EARLY_HORIZON,
    // Andean weaving continues into the colonial period (Cusco 1536, Vilcabamba 1572); the civ gate keeps
    // it out of the Spanish and republican matches.
    maxPeriod: HistoricalPeriod.VICEROYALTY,
    civs: ANDEAN_CIVS,
    building: BuildingKind.INSTITUTE,
    effect: { gatheringMult: { wood: 0.15, silver: 0.15 } },
    icon: '🧶',
  },
  {
    id: 'bow_and_bolas',
    name: 'Arco y Boleadora',
    description: 'Desbloquea a los Arqueros prehispánicos en el Arsenal.',
    cost: cost({ silver: 120, food: 60 }),
    time: 50,
    minPeriod: HistoricalPeriod.EARLY_HORIZON,
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    building: BuildingKind.ARSENAL,
    effect: { attackMult: 0.1 },
    unlocksUnits: ['rifleman'],
    icon: '🏹',
  },
  {
    id: 'musketry',
    name: 'Mosquetería',
    description: 'Desbloquea al Mosquetero de élite en el Arsenal. Formación y fuego de mosquete.',
    cost: cost({ silver: 120, food: 60 }),
    time: 50,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    maxPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.ARSENAL,
    effect: { attackMult: 0.1 },
    unlocksUnits: ['rifleman'],
    icon: '🔫',
  },
  {
    id: 'rifle_drill',
    name: 'Instrucción de Fusilería',
    description: 'Desbloquea a los tiradores del Arsenal. Puntería, fuego en orden abierto y cobertura.',
    cost: cost({ silver: 140, food: 70 }),
    time: 55,
    minPeriod: HistoricalPeriod.INDEPENDENCE,
    building: BuildingKind.ARSENAL,
    effect: { attackMult: 0.1 },
    unlocksUnits: ['rifleman'],
    icon: '🎯',
  },
  {
    id: 'silver_metallurgy',
    name: 'Metalurgia de la Plata',
    description: 'Aleaciones superiores. +10% de blindaje a todas las unidades.',
    cost: cost({ silver: 150, wood: 80 }),
    time: 55,
    minPeriod: HistoricalPeriod.EARLY_HORIZON,
    building: BuildingKind.SMELTER,
    effect: { armorMult: 0.1 },
    icon: '🥈',
  },
  {
    id: 'shock_cavalry',
    name: 'Caballería de Choque',
    description: 'Desbloquea la Caballería de Choque en el Establo.',
    cost: cost({ silver: 150, food: 80 }),
    time: 55,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.STABLE,
    effect: { attackMult: 0.1 },
    unlocksUnits: ['cavalry'],
    icon: '🐎',
  },
  {
    id: 'siege_engines',
    // Only offered from the Viceroyalty on: a gunpowder train, not medieval engines.
    name: 'Tren de Artillería',
    description: 'Desbloquea la Artillería en el Taller. Piezas más potentes.',
    cost: cost({ silver: 180, stone: 40 }),
    time: 60,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.FACTORY,
    effect: { attackMult: 0.15 },
    unlocksUnits: ['artillery'],
    icon: '💣',
  },
  {
    id: 'workshops',
    name: 'Obrajes y Talleres',
    description: 'La producción se industrializa. Las unidades infligen un 15% más de daño.',
    cost: cost({ silver: 200, stone: 80 }),
    time: 60,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.INSTITUTE,
    effect: { attackMult: 0.15 },
    icon: '🏭',
  },
  {
    id: 'anti_air_defense',
    name: 'Defensa Antiaérea',
    description: 'Desbloquea al Artillero Antiaéreo en el Arsenal. +1 rango de alcance.',
    cost: cost({ silver: 160, stone: 60 }),
    time: 55,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    building: BuildingKind.ARSENAL,
    effect: { rangeBonus: 1 },
    unlocksUnits: ['anti_air'],
    icon: '🎯',
  },
  {
    id: 'siege_mortars',
    name: 'Morteros de Asedio',
    description: 'Desbloquea el Mortero en el Taller.',
    cost: cost({ silver: 170, food: 60 }),
    time: 55,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.FACTORY,
    effect: { attackMult: 0.1 },
    unlocksUnits: ['mortar'],
    icon: '💥',
  },
  {
    id: 'heavy_armor',
    name: 'Blindajes Pesados',
    description: 'Desbloquea el Ariete Blindado en el Establo.',
    cost: cost({ silver: 220, stone: 80 }),
    time: 65,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    building: BuildingKind.STABLE,
    effect: { armorMult: 0.15 },
    unlocksUnits: ['tank'],
    icon: '🛡️',
  },
  {
    id: 'rocketry',
    name: 'Cohetería',
    description: 'Desbloquea la Artillería de Cohetes en el Taller.',
    cost: cost({ silver: 250, stone: 200 }),
    time: 80,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    building: BuildingKind.FACTORY,
    effect: { attackMult: 0.2 },
    unlocksUnits: ['nuclear'],
    icon: '🚀',
  },
  {
    id: 'quipus_watchers',
    name: 'Quipus y Vigías',
    description: 'Amplía la visión de todos los edificios y unidades.',
    cost: cost({ silver: 150, stone: 120 }),
    time: 60,
    minPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    // Colonial quipus were still used for records; the building gate keeps this out of m7 and the Republic.
    maxPeriod: HistoricalPeriod.VICEROYALTY,
    civs: [CivId.INCA, CivId.WARI],
    building: BuildingKind.INSTITUTE,
    effect: { losBonus: 2 },
    unique: true,
    source: 'docs/historia/tecnologias.md',
    icon: '📡',
  },
  {
    id: 'hunters',
    name: 'Cazadores',
    description: 'Desbloquea al Cazador en el Arsenal.',
    cost: cost({ silver: 180, stone: 60 }),
    time: 60,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.ARSENAL,
    effect: { rangeBonus: 1 },
    unlocksUnits: ['sniper'],
    icon: '🦅',
  },
  {
    id: 'amauta_words',
    name: 'Palabra del Amauta',
    description: 'Desbloquea al Amauta en la Casa del Guerrero.',
    cost: cost({ food: 150, silver: 100 }),
    time: 60,
    minPeriod: HistoricalPeriod.LATE_HORIZON,
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    civs: [CivId.INCA],
    building: BuildingKind.BARRACKS,
    effect: {},
    unlocksUnits: ['commissar'],
    unique: true,
    source: 'docs/historia/atuendos.md',
    icon: '🧙',
  },
  {
    id: 'evangelization',
    name: 'Evangelización',
    description: 'Desbloquea al Misionero en la Casa del Guerrero.',
    cost: cost({ food: 150, silver: 120 }),
    time: 60,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    building: BuildingKind.BARRACKS,
    effect: {},
    unlocksUnits: ['missionary'],
    icon: '⛪',
  },
  {
    id: 'swift_chasquis',
    name: 'Chasquis Veloces',
    description: 'Los relevos chasqui agilizan la logística: los obreros cargan 5 recursos más por viaje.',
    cost: cost({ silver: 180, stone: 120 }),
    time: 60,
    minPeriod: HistoricalPeriod.LATE_HORIZON,
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    civs: [CivId.INCA],
    building: BuildingKind.CENTER,
    effect: { capacityBonus: 5 },
    unique: true,
    source: 'docs/historia/civilizaciones/inca.md',
    icon: '🏃',
  },
  {
    id: 'moche_metallurgy',
    name: 'Metalurgia Moche',
    description:
      'Los talleres del núcleo urbano entre las huacas endurecen a martillo las porras de cobre arsenical: +10% de ataque a las unidades.',
    cost: cost({ silver: 160, wood: 100 }),
    time: 55,
    minPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    maxPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    civs: [CivId.MOCHE],
    // The metalworkers' workshop of the urban core, not the warriors' house.
    building: BuildingKind.ARSENAL,
    effect: { attackMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/moche.md',
    icon: '⚔️',
  },
  {
    id: 'caral_trade',
    name: 'Intercambio Interregional',
    description:
      'Las rutas de Caral-Supe mueven pescado, algodón y productos de la sierra y la selva: +10% de recolección de comida y madera, y el depósito comunal forma comerciantes.',
    cost: cost({ food: 120, wood: 80 }),
    time: 50,
    minPeriod: HistoricalPeriod.ARCHAIC,
    maxPeriod: HistoricalPeriod.ARCHAIC,
    civs: [CivId.CARAL],
    building: BuildingKind.CENTER,
    // The documented chain: the valley's cotton becomes Áspero's nets, and the coast–valley exchange grows
    // from there (docs/historia/campanas/caral.md). The nets come first.
    requirements: ['cotton_nets'],
    effect: { gatheringMult: { food: 0.1, wood: 0.1 } },
    unlocksUnits: ['merchant'],
    unique: true,
    source: 'docs/historia/civilizaciones/caral.md',
    icon: '🪶',
  },
  {
    id: 'caral_planning',
    name: 'Planificación con Maquetas',
    description:
      'Especialistas modelan en arcilla y cantos rodados los edificios antes de levantarlos, como la maqueta de El Molino: abre la construcción de las otras pirámides de Caral Alto y da +10% de recolección de piedra.',
    cost: cost({ food: 100, wood: 60 }),
    time: 40,
    minPeriod: HistoricalPeriod.ARCHAIC,
    maxPeriod: HistoricalPeriod.ARCHAIC,
    civs: [CivId.CARAL],
    // The El Molino model lay on top of a public building: it is researched in the communal precinct.
    building: BuildingKind.CENTER,
    requirements: ['caral_shicras'],
    effect: { gatheringMult: { stone: 0.1 } },
    unique: true,
    source: 'docs/historia/campanas/caral.md',
    icon: '📐',
  },
  {
    id: 'caral_astronomy',
    name: 'Observación del Cielo',
    description:
      'Los especialistas siguen el Sol, la Luna y las estrellas para ordenar las siembras, las cosechas y las fiestas: +10% de recolección de comida.',
    cost: cost({ food: 80, wood: 60 }),
    time: 45,
    minPeriod: HistoricalPeriod.ARCHAIC,
    maxPeriod: HistoricalPeriod.ARCHAIC,
    civs: [CivId.CARAL],
    // Researched at the sacred-fire altar, where the specialists of the rites are trained (the link between
    // the rites and the sky-watchers is the game's reading).
    building: BuildingKind.FIRE_ALTAR,
    effect: { gatheringMult: { food: 0.1 } },
    unique: true,
    source: 'docs/historia/campanas/caral.md',
    icon: '🌙',
  },
  {
    id: 'chavin_stonework',
    name: 'Cantería de Chavín',
    description:
      'Los canteros cortan y pulen la piedra de los templos: +15% de recolección de piedra. Es una abstracción del trabajo documentado en la arquitectura monumental.',
    cost: cost({ food: 120, wood: 80 }),
    time: 50,
    minPeriod: HistoricalPeriod.EARLY_HORIZON,
    maxPeriod: HistoricalPeriod.EARLY_HORIZON,
    civs: [CivId.CHAVIN],
    building: BuildingKind.CENTER,
    effect: { gatheringMult: { stone: 0.15 } },
    unique: true,
    source: 'docs/historia/civilizaciones/chavin.md',
    icon: '🪨',
  },
  {
    id: 'paracas_textiles',
    name: 'Textiles de Paracas',
    description: 'Los textiles paracas sostienen el intercambio: +5 de capacidad de carga.',
    cost: cost({ food: 120, silver: 80 }),
    time: 50,
    minPeriod: HistoricalPeriod.EARLY_HORIZON,
    maxPeriod: HistoricalPeriod.EARLY_HORIZON,
    civs: [CivId.PARACAS],
    building: BuildingKind.CENTER,
    effect: { capacityBonus: 5 },
    unique: true,
    source: 'docs/historia/civilizaciones/paracas.md',
    icon: '🧵',
  },
  {
    id: 'paracas_funeral',
    name: 'Fardos Funerarios',
    description: 'Los fardos funerarios protegen a las unidades paracas: +10% de armadura.',
    cost: cost({ food: 130, silver: 90 }),
    time: 50,
    minPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    maxPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    civs: [CivId.PARACAS],
    building: BuildingKind.CENTER,
    effect: { armorMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/paracas.md',
    icon: '🧵',
  },
  {
    id: 'recuay_gold',
    name: 'Orejeras de Pashash',
    description: 'Las orejeras y el equipo de Pashash refuerzan la armadura de los guerreros recuay.',
    cost: cost({ silver: 140, stone: 80 }),
    time: 55,
    minPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    maxPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    civs: [CivId.RECUAY],
    building: BuildingKind.BARRACKS,
    effect: { armorMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/recuay.md',
    icon: '🪙',
  },
  {
    id: 'wari_mitimaes',
    // The id keeps the old name for saves; mitmaq is an Inca institution, so the label is «Colonos wari».
    name: 'Colonos wari',
    description:
      'Colonos asentados en los centros provinciales agilizan la logística (hipótesis arqueológica; los incas llamarán mitimaes a una institución parecida): +10% de velocidad de las unidades.',
    cost: cost({ food: 150, silver: 100 }),
    time: 55,
    minPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    maxPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    civs: [CivId.WARI],
    building: BuildingKind.CENTER,
    effect: { speedBonus: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/wari.md',
    icon: '🏘️',
  },
  {
    id: 'wari_ceramics',
    name: 'Vasijas de Almacenamiento',
    description:
      'La alfarería wari produce vasijas grandes para guardar y transportar: +5 de capacidad de carga de los obreros. La forma cerámica está documentada; la ganancia exacta es una abstracción jugable.',
    cost: cost({ food: 60, wood: 40 }),
    time: 30,
    minPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    maxPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    civs: [CivId.WARI],
    building: BuildingKind.INSTITUTE,
    effect: { capacityBonus: 5 },
    unique: true,
    source: 'docs/historia/civilizaciones/wari.md',
    icon: '🏺',
  },
  {
    id: 'tiahuanaco_monoliths',
    name: 'Monolitos de Tiahuanaco',
    description: 'La escultura lítica refuerza el equipo: +10% de armadura.',
    cost: cost({ silver: 140, stone: 100 }),
    time: 55,
    minPeriod: HistoricalPeriod.EARLY_INTERMEDIATE,
    // The great monoliths belong to the Middle Horizon florescence, when Tiahuanaco faces Wari (m4).
    maxPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    civs: [CivId.TIAHUANACO],
    building: BuildingKind.CENTER,
    effect: { armorMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/tiahuanaco.md',
    icon: '🗿',
  },
  {
    id: 'tiahuanaco_gate',
    name: 'Puerta del Sol',
    description: 'La astronomía y el culto tiahuanacota amplían la visión: +1 de línea de visión.',
    cost: cost({ silver: 140, stone: 90 }),
    time: 50,
    minPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    maxPeriod: HistoricalPeriod.MIDDLE_HORIZON,
    civs: [CivId.TIAHUANACO],
    building: BuildingKind.CENTER,
    effect: { losBonus: 1 },
    unique: true,
    source: 'docs/historia/civilizaciones/tiahuanaco.md',
    icon: '☀️',
  },
  {
    id: 'chanca_mummy',
    name: 'Momia Ancestral',
    description: 'Los chancas llevan la momia de sus antepasados al combate: +10% de ataque.',
    cost: cost({ food: 140, silver: 90 }),
    time: 55,
    minPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    // The Chanca war opens the Late Horizon (1438); the mummy tech must reach m5.
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    civs: [CivId.CHANCA],
    building: BuildingKind.BARRACKS,
    effect: { attackMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/chanca.md',
    icon: '🪶',
  },
  {
    id: 'chimu_tumi',
    name: 'Tumi Ceremonial',
    description: 'La orfebrería chimú refuerza el equipo de sus guerreros: +10% de ataque.',
    cost: cost({ silver: 150, stone: 80 }),
    time: 55,
    minPeriod: HistoricalPeriod.LATE_INTERMEDIATE,
    // The Chimú conquest (c. 1470) is Late Horizon; the tumi tech must reach m6.
    maxPeriod: HistoricalPeriod.LATE_HORIZON,
    civs: [CivId.CHIMU],
    building: BuildingKind.BARRACKS,
    effect: { attackMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/chimu.md',
    icon: '🗡️',
  },
  {
    id: 'realista_plazas',
    name: 'Plazas Fortificadas',
    description: 'Las plazas fuertes del ejército virreinal protegen a sus tropas: +10% de armadura.',
    cost: cost({ silver: 160, stone: 120 }),
    time: 55,
    minPeriod: HistoricalPeriod.VICEROYALTY,
    maxPeriod: HistoricalPeriod.INDEPENDENCE,
    civs: [CivId.REALISTAS],
    building: BuildingKind.FORTRESS,
    effect: { armorMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/realistas.md',
    icon: '🏰',
  },
  {
    id: 'patriota_sierra',
    name: 'Campaña de la Sierra',
    description: 'La guerra de montoneras y la campaña de la sierra agilizan a las tropas: +10% de velocidad.',
    cost: cost({ food: 140, silver: 100 }),
    time: 55,
    minPeriod: HistoricalPeriod.INDEPENDENCE,
    maxPeriod: HistoricalPeriod.INDEPENDENCE,
    civs: [CivId.PATRIOTAS],
    building: BuildingKind.BARRACKS,
    effect: { speedBonus: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/patriotas.md',
    icon: '🏔️',
  },
  {
    id: 'republica_puerto',
    name: 'Defensa del Puerto',
    description: 'Las fortificaciones del puerto protegen a la guarnición: +10% de armadura.',
    cost: cost({ silver: 160, stone: 120 }),
    time: 55,
    minPeriod: HistoricalPeriod.REPUBLIC,
    maxPeriod: HistoricalPeriod.CONTEMPORARY,
    civs: [CivId.REPUBLIC],
    building: BuildingKind.FORTRESS,
    effect: { armorMult: 0.1 },
    unique: true,
    source: 'docs/historia/civilizaciones/republica.md',
    icon: '⚓',
  },
  {
    id: 'chile_escuadra',
    name: 'Escuadra Blindada',
    description: 'La escuadra blindada chilena domina la costa y amplía la visión: +1 de línea de visión.',
    cost: cost({ silver: 170, stone: 100 }),
    time: 55,
    minPeriod: HistoricalPeriod.REPUBLIC,
    maxPeriod: HistoricalPeriod.REPUBLIC,
    civs: [CivId.CHILE],
    building: BuildingKind.CENTER,
    effect: { losBonus: 1 },
    unique: true,
    source: 'docs/historia/civilizaciones/chile.md',
    icon: '⚓',
  },
  {
    id: 'armored_engineering',
    name: 'Ingeniería Blindada',
    description: 'Refuerza el ataque y la armadura de tus tropas.',
    cost: cost({ silver: 300, stone: 250 }),
    time: 90,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    building: BuildingKind.FORTRESS,
    effect: { attackMult: 0.2, armorMult: 0.2 },
    icon: '🛡️',
  },
  {
    id: 'hydroelectric',
    name: 'Hidroeléctricas',
    description: 'Energía casi infinita. Recolección de piedra +30%.',
    cost: cost({ silver: 250, stone: 300 }),
    time: 80,
    minPeriod: HistoricalPeriod.CONTEMPORARY,
    building: BuildingKind.REFINERY,
    effect: { gatheringMult: { stone: 0.3 } },
    icon: '⚡',
  },
  {
    id: 'mass_production',
    name: 'Producción en Serie',
    description: 'Producción militar acelerada. Entrenamiento un 20% más rápido.',
    cost: cost({ silver: 140, food: 80 }),
    time: 50,
    minPeriod: HistoricalPeriod.REPUBLIC,
    building: BuildingKind.FACTORY,
    effect: { priceDiscount: 0.2 },
    icon: '🔧',
  },
];

export function getTech(id: string): TechDef | undefined {
  return TECHS.find((t) => t.id === id);
}

/** Whether a technology is plausible in a historical period (chronology + culture window). */
export function techAvailable(tech: TechDef, period: HistoricalPeriod, civ?: CivId): boolean {
  if (period < tech.minPeriod) return false;
  if (tech.maxPeriod !== undefined && period > tech.maxPeriod) return false;
  return tech.civs === undefined || civ === undefined || tech.civs.includes(civ);
}

/**
 * Apply a validated mod override: merge into an existing tech by id, or append a
 * new one. New techs are safe because `TechDef.id` is a free string.
 */
export function overrideTech(def: Partial<TechDef> & { id: string }): void {
  const i = TECHS.findIndex((t) => t.id === def.id);
  if (i >= 0) TECHS[i] = { ...TECHS[i], ...def } as TechDef;
  else TECHS.push(def as TechDef);
}
