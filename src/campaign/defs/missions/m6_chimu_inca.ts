import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { CHIMU_MAP_SIZE, chimuLength } from '../../../model/defs/chimuSite';

// The counterattack's entry: east of the Chan Chan canal, on the city side (the old point straddled the
// acequia bed).
const CHIMU_COUNTER_ENTRY = { dx: 150, dz: 110 } as const;
// Paramonga is its own point on the advance (world metres), on the map's south edge: the fortress stands in
// the Fortaleza valley, some 400 km south-south-east of Chan Chan (Cieza, Señorío ch. LVIII, n. 219: near the
// coast, south of Huarmey). The map compresses that march; it no longer sits beside the Chimú capital.
const CHIMU_PARAMONGA_WORLD = { dx: 150, dz: 200 } as const;
/** The Inca camp, the Chan Chan canal, the city and the Chimú centre (normalized). */
const CHIMU_CAMP = { x: 0.35, z: 0.62 } as const;
const CHIMU_CANAL = { x: 0.5, z: 0.5 } as const;
const CHIMU_CHAN_CHAN = { x: 0.744, z: 0.339 } as const;
const CHIMU_CITY = { x: 0.814, z: 0.339 } as const;

/** A normalized layout point, or a world-metre offset, as a world point for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * CHIMU_MAP_SIZE, z: p.z * CHIMU_MAP_SIZE });
const at = (p: { dx: number; dz: number }) => ({ x: p.dx, z: p.dz });

export const m6ChimuInca: MissionDef = {
  id: 'm6_chimu_inca',
  commanders: ['tupac_yupanqui', 'minchancaman'],
  title: 'La Guerra del Norte',
  subtitle: 'Costa norte · c. 1460–1470',
  history:
    'Hacia 1460–1470, según la cronología tradicional, el Tahuantinsuyo ya domina el Collao y la sierra hasta Cajamarca; según Garcilaso, también la costa central. Solo falta el poderoso Reino Chimú de Minchancaman.\n' +
    'Al mando del auqui Túpac Yupanqui, avanza por Paramonga, Huarmey y el valle del Santa hasta el valle de Moche. Corta el canal que riega los campos de Chan Chan: sin cosechas, la ciudad no podrá sostener un asedio largo.',
  victory:
    'El canal está cortado y Chan Chan capitula. Minchancaman es llevado al Cusco junto con orfebres chimúes, y el Tahuantinsuyo se extiende por la costa norte.',
  defeat: 'La resistencia chimú detiene al ejército inca y la costa norte permanece libre.',
  period: HistoricalPeriod.LATE_HORIZON,
  tutorial: true,
  modelMission: true,
  narrator: 'Túpac Yupanqui',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The advance,
  // the counterattack from Paramonga and the canal are the mission's own points. The intro states the campaign,
  // not its outcome: the capitulation and Minchancaman's fate belong to the act cards and the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Costa norte · c. 1460–1470',
      title: 'La Guerra del Norte',
      text: 'El Tahuantinsuyo ya domina el Collao y la sierra hasta Cajamarca; según Garcilaso, también la costa central. Solo falta el poderoso Reino Chimú de Minchancaman, con su capital en Chan Chan.',
      seconds: 11,
      source: 'docs/historia/campanas/chimu_inca.md',
      image: 'media/chimu/cine-costa.webp',
      motion: 'push',
    },
    {
      kicker: 'Paramonga',
      title: 'El camino a Chan Chan',
      text: 'Según la versión de Garcilaso, la vanguardia sube desde Paramonga, en el sur, por Huarmey y el Santa hasta el canal que riega los campos de Chan Chan. El mapa comprime unos 400 km de costa.',
      seconds: 13,
      source: 'docs/historia/campanas/chimu_inca.md',
      map: {
        // From Paramonga on the south edge and the Inca camp to the Chimú capital in the north.
        view: { x: 66, z: 52, size: 168 },
        marks: [
          { ...at(CHIMU_PARAMONGA_WORLD), label: 'Paramonga', side: 'place' },
          { ...world(CHIMU_CANAL), label: 'Canal de Chan Chan', side: 'place' },
          { ...world(CHIMU_CHAN_CHAN), label: 'Chan Chan', side: 'place' },
          { ...world(CHIMU_CAMP), label: 'Túpac Yupanqui', side: 'player', delay: 0.6 },
          { ...world(CHIMU_CITY), label: 'Minchancaman', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Avance',
            points: [world(CHIMU_CAMP), at(CHIMU_PARAMONGA_WORLD)],
            delay: 1.6,
            draw: 2.6,
          },
          {
            side: 'enemy',
            label: 'Contraataque chimú',
            points: [at(CHIMU_COUNTER_ENTRY), world(CHIMU_CAMP)],
            delay: 4.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Avanza hasta Paramonga',
      text: 'Túpac Yupanqui manda la vanguardia. Llévalo hasta Paramonga y mantenlo con vida: Minchancaman no se someterá, y el camino a Chan Chan empieza en la costa.',
      seconds: 10,
      source: 'docs/historia/campanas/chimu_inca.md',
      image: 'media/chimu/cine-vanguardia.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/chimu/intro-epilogo.webp',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.CHIMU,
  map: { seed: 1470, type: 'coast', size: CHIMU_MAP_SIZE },
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  region: 'north_coast',
  layout: {
    labels: [
      { text: 'Chan Chan', x: CHIMU_CHAN_CHAN.x, z: CHIMU_CHAN_CHAN.z, kind: 'settlement' },
      {
        text: 'Paramonga',
        x: CHIMU_PARAMONGA_WORLD.dx / CHIMU_MAP_SIZE,
        z: CHIMU_PARAMONGA_WORLD.dz / CHIMU_MAP_SIZE,
        kind: 'region',
      },
      { text: 'Canal de Chan Chan', x: CHIMU_CANAL.x, z: CHIMU_CANAL.z, kind: 'water' },
    ],
    base: { x: CHIMU_CAMP.x, z: CHIMU_CAMP.z },
    enemyBase: { x: CHIMU_CITY.x, z: CHIMU_CITY.z },
    site: {
      id: 'chimu_site',
      y: 5,
      focus: { x: CHIMU_CHAN_CHAN.x, z: CHIMU_CHAN_CHAN.z },
      keepout: [{ x: CHIMU_CHAN_CHAN.x, z: CHIMU_CHAN_CHAN.z, rx: 0.085, rz: 0.075 }],
      buildKeepout: [{ x: CHIMU_CHAN_CHAN.x, z: CHIMU_CHAN_CHAN.z, rx: 0.075, rz: 0.065 }],
    },
    // The gate answers once Paramonga falls: closing it is the mission's own mechanic.
    canal: {
      name: 'Canal de Chan Chan',
      x: CHIMU_CANAL.x,
      z: CHIMU_CANAL.z,
      length: chimuLength(28),
      yaw: 0.2,
      initiallyOpen: true,
      heritageId: 'chimu_canal',
      lockedUntilObjective: 'obj_canal',
      lockedHint: 'Primero avanza hasta Paramonga y alcanza el canal de Chan Chan.',
    },
    terrain: {
      flats: [
        { name: 'Canal de Chan Chan', x: CHIMU_CANAL.x, z: CHIMU_CANAL.z, rx: 0.14, rz: 0.09 },
        { name: 'Costa de Chan Chan', x: CHIMU_CHAN_CHAN.x, z: CHIMU_CHAN_CHAN.z, rx: 0.085, rz: 0.075 },
      ],
    },
  },
  mapOverrides: { culturalLandscape: null },
  atmosphere: { fogDensity: 0.0016, sunWarmth: 1.04, skyTint: '#e2d8c6' },
  timeOfDay: 'dusk',
  startingEra: Era.TAHUANTINSUYO,
  startingResources: { food: 1000, wood: 700, silver: 900, stone: 400 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: chimuLength(10), dz: -chimuLength(4), count: 1, tag: 'tupac_yupanqui' },
      { kind: UnitKind.INCA_SLINGER, dx: chimuLength(12), dz: -chimuLength(8), count: 1 },
      { kind: UnitKind.INCA_SLINGER, dx: chimuLength(6), dz: chimuLength(10), count: 2 },
      { kind: UnitKind.INCA_SLINGER, dx: chimuLength(4), dz: -chimuLength(6), count: 4 },
    ],
  },
  mark: [{ tag: 'chan_chan', kind: BuildingKind.CENTER, owner: 1 }],
  // Chan Chan keeps its centre and houses (a capital, not a camp), but it does not play the skirmish
  // economy: its defence is the authored counterattack from Paramonga.
  enemy: { active: true, difficulty: 'hard', aggression: 1.2, economy: false, attacks: false },
  // The Inca line is melee and slings: no bow (RIFLEMAN) and no market economy in the northern war.
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.INCA_WARRIOR,
    UnitKind.INCA_SLINGER,
    UnitKind.SCOUT,
    UnitKind.COMMISSAR,
  ],
  allowedBuildings: [
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.SMELTER,
    BuildingKind.REFINERY,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
    BuildingKind.FORTRESS,
    BuildingKind.INSTITUTE,
  ],
  allowedTechs: [
    'irrigation_canal',
    'andean_loom',
    'silver_metallurgy',
    'quipus_watchers',
    'amauta_words',
    'swift_chasquis',
  ],
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
  },
  objectives: [
    {
      id: 'obj_avanzar',
      kind: 'reach',
      entityTag: 'tupac_yupanqui',
      pos: CHIMU_PARAMONGA_WORLD,
      radius: chimuLength(8),
      title: 'Avanza hasta Paramonga',
    },
    {
      id: 'obj_canal',
      kind: 'canal_closed',
      // The straight canal's gate sits at one end (18.67 m from its centre): the crew may close it from there.
      pos: { ref: 'canal', dx: 0, dz: 0 },
      radius: chimuLength(16),
      hidden: true,
      title: 'Corta el riego de Chan Chan: cierra la compuerta',
    },
    {
      id: 'obj_comandante',
      kind: 'protect',
      entityTag: 'tupac_yupanqui',
      title: 'Mantén con vida a Túpac Yupanqui',
    },
    {
      id: 'obj_rendicion',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chimuLength(18),
      time: 30,
      minUnits: 4,
      hidden: true,
      requires: 'obj_canal',
      title: 'Recibe la capitulación de Chan Chan',
    },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'chan_chan',
      optional: true,
      title: 'Toma Chan Chan si resiste',
    },
    { id: 'obj_hold', kind: 'survive', time: 600, optional: true, title: 'Mantén el campamento 10 minutos' },
  ],
  triggers: [
    {
      // A token watch stands in the city, ~31 m from the surrender anchor: the capital is not empty, and
      // the optional "take Chan Chan if it resists" is a fight without breaking the 24 m surrender circle.
      id: 't_guarnicion',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 2 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: { ref: 'site', dx: chimuLength(22), dz: chimuLength(8) },
          radius: chimuLength(2),
          objective: 'position',
        },
      ],
    },
    {
      // Paramonga is a defended strongpoint, not a label: the advance has to clear it before the canal.
      id: 't_paramonga_guarnicion',
      condition: { type: 'time', seconds: 0.5 },
      effects: [
        {
          type: 'reinforce',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 2 },
          ],
          pos: CHIMU_PARAMONGA_WORLD,
          radius: chimuLength(4),
          objective: 'position',
        },
      ],
    },
    {
      id: 't_acto_i',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · Paramonga',
          title: 'La avanzada del norte',
          image: 'media/chimu/intro-paramonga.webp',
          text: 'Minchancaman no se someterá. Avanza por los valles hasta Paramonga; el camino a Chan Chan empieza en la costa.',
        },
      ],
    },
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 20 },
      effects: [
        {
          type: 'dialogue',
          text: 'Túpac Yupanqui: —Minchancaman no se someterá. Toma Paramonga y sube por los valles hasta los campos de Chan Chan.',
        },
      ],
    },
    {
      id: 't_cam_1',
      condition: { type: 'time', seconds: 60 },
      effects: [{ type: 'camera', pos: { ref: 'enemy', dx: 0, dz: 0 } }],
    },
    {
      // The counteroffensive answers the cut canal, not a clock the player may never reach; firing on
      // activation made the wave reach the unguarded camp while the player was still closing the gate.
      id: 't_wave_1',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.MUSKETEER, count: 3 },
          ],
          spawn: CHIMU_COUNTER_ENTRY,
          pos: { ref: 'player', dx: 0, dz: 0 },
          radius: chimuLength(7),
        },
        { type: 'dialogue', text: '¡Los chimúes contraatacan desde Chan Chan!' },
      ],
    },
    {
      id: 't_paramonga',
      condition: {
        type: 'unit_near',
        entityTag: 'tupac_yupanqui',
        pos: CHIMU_PARAMONGA_WORLD,
        radius: chimuLength(8),
      },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · El canal',
          title: 'El riego de Chan Chan',
          image: 'media/chimu/intro-canal.webp',
          text: 'Paramonga ha caído. Tras semanas de marcha por Huarmey y el Santa, el ejército llega al valle de Moche: el canal de Chan Chan está adelante. Cierra su compuerta y los campos de la ciudad se quedarán sin riego.',
        },
        {
          type: 'dialogue',
          text: 'Túpac Yupanqui: —¡Paramonga ha caído! Al norte, en el valle de Moche, el canal de Chan Chan: cierra su compuerta y sus campos se quedarán sin riego.',
        },
        { type: 'objective', objectiveId: 'obj_canal', state: 'activate' },
      ],
    },
    {
      id: 't_canal',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · La capitulación',
          title: 'Chan Chan se rinde',
          image: 'media/chimu/intro-rendicion.webp',
          text: 'El canal está cortado. Marcha a Chan Chan y recibe la capitulación de Minchancaman: sin cosechas, la ciudad no puede sostener un asedio largo.',
        },
        {
          type: 'dialogue',
          text: 'Túpac Yupanqui: —El canal está cortado. Sin riego, Chan Chan no aguantará un asedio. ¡A la ciudad!',
        },
        { type: 'objective', objectiveId: 'obj_rendicion', state: 'activate' },
      ],
    },
    {
      id: 't_rendicion',
      condition: { type: 'objective', objectiveId: 'obj_rendicion', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          text: 'Minchancaman capitula. Chan Chan se rinde y el norte queda integrado al Tahuantinsuyo.',
        },
      ],
    },
  ],
};
