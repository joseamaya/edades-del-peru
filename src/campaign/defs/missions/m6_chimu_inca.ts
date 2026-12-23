import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { CHIMU_MAP_SIZE, chimuLength } from '../../../model/defs/chimuSite';
import { CHIMU_INTAKE, CHIMU_TAMBO_GATE } from '../../../model/defs/mocheChimuCity';

// Paramonga is its own point on the advance (world metres), on the map's south edge: the fortress stands in
// the Fortaleza valley, some 350 km of coast south-south-east of Chan Chan (Cieza, Señorío ch. LVIII, n. 219: near the
// coast, south of Huarmey). The map compresses that march; it no longer sits beside the Chimú capital.
const CHIMU_PARAMONGA_WORLD = { dx: 150, dz: 200 } as const;
/** The Inca camp, the Chan Chan canal, the city and the Chimú centre (normalized). */
const CHIMU_CAMP = { x: 0.35, z: 0.62 } as const;
const CHIMU_CANAL = { x: 0.5, z: 0.5 } as const;
const CHIMU_CHAN_CHAN = { x: 0.744, z: 0.339 } as const;
const CHIMU_CITY = { x: 0.814, z: 0.339 } as const;

/** The canal intake, where the stone is handed over and the bank is thrown across (world metres). */
const INTAKE = { dx: CHIMU_INTAKE.x, dz: CHIMU_INTAKE.z } as const;
/** In front of the Inca centre's doorway, west of the ciudadela. */
const TAMBO_GATE = { dx: CHIMU_TAMBO_GATE.x, dz: CHIMU_TAMBO_GATE.z } as const;
/** The Chimú column that answers the cut: it leaves the city by the south and marches on the bank. */
const CHIMU_DAM_COUNTER = { dx: 196, dz: 114 } as const;
/** Like Caral's work turns: the crew eats from the store while it works. */
const CHIMU_WORK_TURN = { time: 25, consume: { resource: 'food' as const, perSecond: 1.5 } };

/** A normalized layout point, or a world-metre offset, as a world point for the cinema map. */
const world = (p: { x: number; z: number }) => ({ x: p.x * CHIMU_MAP_SIZE, z: p.z * CHIMU_MAP_SIZE });
const at = (p: { dx: number; dz: number }) => ({ x: p.dx, z: p.dz });

export const m6ChimuInca: MissionDef = {
  id: 'm6_chimu_inca',
  commanders: ['tupac_yupanqui', 'minchancaman'],
  title: 'La Guerra del Norte',
  subtitle: 'Costa norte · c. 1460–1470',
  history:
    'Hacia 1460–1470, según la cronología tradicional, el Tahuantinsuyo ya domina el Collao y la sierra hasta Cajamarca; según Garcilaso, también la costa central. Al norte queda el poderoso Reino Chimú de Minchancaman.\n' +
    'Al mando del auqui Túpac Yupanqui y, según Garcilaso, avanza por Paramonga, Huarmey y el valle del Santa hasta el valle de Moche. Una tradición tardía cuenta que cortó el canal que regaba los campos de Chan Chan: sin cosechas, la ciudad no podría sostener un asedio largo.',
  victory:
    'Chan Chan capitula. Los orfebres chimúes parten al Cusco, y el Tahuantinsuyo se extiende por la costa norte.',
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
      text: 'El Tahuantinsuyo ya domina el Collao y la sierra hasta Cajamarca; según Garcilaso, también la costa central. Al norte queda el poderoso Reino Chimú de Minchancaman, con su capital en Chan Chan.',
      seconds: 11,
      source: 'docs/historia/campanas/chimu_inca.md',
      image: 'media/chimu/cine-costa.webp',
      motion: 'push',
    },
    {
      kicker: 'Paramonga',
      title: 'El camino a Chan Chan',
      text: 'Según Garcilaso, la vanguardia sube desde Paramonga, en el sur, por Huarmey y el Santa hacia Chan Chan. El mapa comprime unos 350 km de costa.',
      seconds: 13,
      source: 'docs/historia/campanas/chimu_inca.md',
      map: {
        // The advance runs north from Paramonga on the south edge to the canal, toward the Chimú capital.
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
            points: [at(CHIMU_PARAMONGA_WORLD), world(CHIMU_CANAL)],
            delay: 1.6,
            draw: 2.6,
          },
          {
            side: 'enemy',
            label: 'Contraataque chimú',
            points: [at(CHIMU_DAM_COUNTER), at(INTAKE)],
            delay: 4.6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Avanza hasta Paramonga',
      text: 'Túpac Yupanqui manda la vanguardia y los obreros siguen al ejército. Llévalo hasta Paramonga y mantenlo con vida; mientras tanto, que los obreros saquen piedra de la cantera para el canal: Minchancaman no se someterá, y el camino a Chan Chan empieza en la costa.',
      seconds: 15,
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
      // The ciudadela with the open ground before its north doorway, the Inca centre and the canal intake.
      keepout: [
        { x: CHIMU_CHAN_CHAN.x, z: 0.33, rx: 0.088, rz: 0.1 },
        { x: 0.609, z: 0.422, rx: 0.055, rz: 0.065 },
        { x: 0.57, z: 0.49, rx: 0.03, rz: 0.03 },
      ],
      buildKeepout: [
        { x: CHIMU_CHAN_CHAN.x, z: 0.33, rx: 0.08, rz: 0.09 },
        { x: 0.609, z: 0.422, rx: 0.045, rz: 0.055 },
        { x: 0.57, z: 0.49, rx: 0.025, rz: 0.025 },
      ],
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
      lockedHint: 'Primero lleva piedra a la bocatoma y levanta el dique: la compuerta sola no corta el agua.',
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
  // Morning light: the low dusk sun turned the adobe grey-blue and cost more to draw.
  timeOfDay: 'morning',
  startingEra: Era.TAHUANTINSUYO,
  // The army carries food; the stone for the bank and the centre, and the silver for the Chimú goldsmiths,
  // come from the valley's quarries and seams.
  startingResources: { food: 1000, wood: 700, silver: 120, stone: 60 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.INCA_WARRIOR, dx: chimuLength(10), dz: -chimuLength(4), count: 1, tag: 'tupac_yupanqui' },
      { kind: UnitKind.INCA_SLINGER, dx: chimuLength(12), dz: -chimuLength(8), count: 2 },
      { kind: UnitKind.INCA_SLINGER, dx: chimuLength(6), dz: chimuLength(10), count: 4 },
      { kind: UnitKind.INCA_SLINGER, dx: chimuLength(4), dz: -chimuLength(6), count: 8 },
      // The workers who follow the army: with the base's four, six hands for the bank and the centre.
      { kind: UnitKind.WORKER, dx: -chimuLength(3), dz: chimuLength(2), count: 2 },
    ],
  },
  mark: [
    { tag: 'chan_chan', kind: BuildingKind.CENTER, owner: 1 },
    { tag: 'campamento', kind: BuildingKind.CENTER, owner: 0 },
  ],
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
  allowedTechs: ['irrigation_canal', 'andean_loom', 'quipus_watchers', 'amauta_words', 'swift_chasquis'],
  // The silver slot is prestige goods (Chimú metalwork and cloth), never coin; the sawmill is the valley's firewood.
  resourceNames: { silver: 'Bienes de prestigio' },
  resourceIcons: { silver: '🧶' },
  buildingNames: {
    [BuildingKind.FORTRESS]: 'Pucará',
    [BuildingKind.ARSENAL]: 'Casa de armas',
    [BuildingKind.SAWMILL]: 'Depósito de leña',
  },
  objectives: [
    // --- Act I: Paramonga (Garcilaso, Comentarios reales, book VI) ---
    {
      id: 'obj_avanzar',
      kind: 'reach',
      entityTag: 'tupac_yupanqui',
      pos: CHIMU_PARAMONGA_WORLD,
      radius: chimuLength(8),
      title: 'Acto I · Avanza hasta Paramonga',
    },
    {
      id: 'obj_comandante',
      kind: 'protect',
      entityTag: 'tupac_yupanqui',
      title: 'Mantén con vida a Túpac Yupanqui',
    },
    // --- Act II: the canal (a late tradition; see the dossier) ---
    {
      id: 'a2_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 150,
      step: 50,
      heritageId: 'chimu_canal',
      pos: INTAKE,
      radius: 12,
      hidden: true,
      requires: 'obj_avanzar',
      title: 'Acto II · Entrega 150 de piedra en la bocatoma del canal',
    },
    {
      // Throwing the bank across the intake is a work turn: the crew eats from the store while it works.
      id: 'a2_dique',
      kind: 'hold',
      pos: INTAKE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...CHIMU_WORK_TURN,
      afterPhase: 'dam',
      hidden: true,
      requires: 'a2_piedra',
      title: 'Acto II · Levanta el dique: mantén obreros en la bocatoma',
    },
    {
      id: 'obj_canal',
      kind: 'canal_closed',
      // The gate is at the canal's end by the intake: the crew that raised the bank closes it from where it stands.
      pos: INTAKE,
      radius: 14,
      hidden: true,
      requires: 'a2_dique',
      title: 'Acto II · Corta el riego de Chan Chan: cierra la compuerta',
    },
    {
      // The column from the city tries to reopen the intake: hold the bank with soldiers, not workers.
      id: 'a2_defensa',
      kind: 'hold',
      pos: INTAKE,
      radius: 14,
      time: 60,
      minUnits: 4,
      clearEnemies: true,
      hidden: true,
      requires: 'obj_canal',
      title: 'Acto II · Defiende el dique del contraataque chimú',
    },
    // --- Act III: the capitulation (Rowe 1948; Cieza, Señorío ch. LVIII) ---
    {
      id: 'obj_rendicion',
      kind: 'hold',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: chimuLength(18),
      time: 30,
      minUnits: 4,
      hidden: true,
      requires: 'a2_defensa',
      title: 'Acto III · Recibe la capitulación de Chan Chan',
    },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'chan_chan',
      optional: true,
      title: 'Toma Chan Chan si resiste',
      reward: 'El enemigo pierde su centro',
    },
    // --- Act IV: the Inca order on the north coast (Cieza, Señorío ch. LVIII; Mackey 2010) ---
    {
      // The goldsmiths of Chimor go to Cusco with the metal they will work there.
      id: 'a4_orfebres',
      kind: 'deliver',
      resource: 'silver',
      count: 200,
      step: 50,
      heritageId: 'chimu_compound',
      pos: { ref: 'site', dx: 0, dz: 0 },
      radius: 22,
      hidden: true,
      requires: 'obj_rendicion',
      title: 'Acto IV · Reúne 200 de bienes de prestigio: los orfebres chimúes parten con ellos al Cusco',
    },
    {
      // The ground is laid out before the walls go up.
      id: 'a4_trazo',
      kind: 'hold',
      pos: TAMBO_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 20,
      afterPhase: 'inca_works',
      hidden: true,
      requires: 'obj_rendicion',
      title: 'Acto IV · Traza el centro administrativo inca: mantén obreros en su puerta',
    },
    {
      id: 'a4_adobes',
      kind: 'deliver',
      resource: 'stone',
      count: 200,
      step: 50,
      heritageId: 'chimu_tambo',
      pos: TAMBO_GATE,
      radius: 12,
      hidden: true,
      requires: 'a4_trazo',
      title: 'Acto IV · Entrega 200 de adobes para el centro inca: en el juego son piedra',
    },
    {
      id: 'a4_obra',
      kind: 'hold',
      pos: TAMBO_GATE,
      radius: 10,
      unitKind: UnitKind.WORKER,
      ...CHIMU_WORK_TURN,
      time: 35,
      afterPhase: 'inca_admin',
      hidden: true,
      requires: 'a4_adobes',
      title: 'Acto IV · Levanta el centro inca: mantén obreros en la obra',
    },
    {
      id: 'a4_recorrido',
      kind: 'inspect',
      heritageIds: ['chimu_compound', 'chimu_tambo', 'chimu_canal'],
      optional: true,
      hidden: true,
      requires: 'obj_rendicion',
      title: 'Acto IV · Recorre la ciudadela, el centro inca y el canal',
      reward: 'Solo historia: la ciudad bajo el orden inca',
    },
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
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          formation: 'host',
          tactic: { kind: 'hold_works' },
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
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          formation: 'host',
          tactic: { kind: 'hold_works' },
          pos: CHIMU_PARAMONGA_WORLD,
          radius: chimuLength(4),
          objective: 'position',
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
      id: 't_paramonga',
      condition: { type: 'objective', objectiveId: 'obj_avanzar', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · El canal',
          title: 'El riego de Chan Chan',
          image: 'media/chimu/intro-canal.webp',
          text: 'Paramonga ha caído y llegan refuerzos pedidos al Cusco; los curacas de Pachacámac y Runahuanac, que se sumaron en el Rímac, combaten a su lado. Tras semanas de marcha, el ejército llega al valle de Moche: lleva piedra a la bocatoma del canal y cierra el paso del agua a los campos de Chan Chan.',
        },
        {
          type: 'dialogue',
          text: 'Túpac Yupanqui: —¡Paramonga ha caído! Al norte, el canal de Chan Chan: piedra a la bocatoma, y que los obreros levanten el dique.',
        },
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.INCA_WARRIOR, count: 8 },
            { kind: UnitKind.INCA_SLINGER, count: 4 },
          ],
          formation: 'host',
          pos: CHIMU_PARAMONGA_WORLD,
          radius: chimuLength(4),
          objective: 'position',
        },
        { type: 'objective', objectiveId: 'a2_piedra', state: 'activate' },
        { type: 'camera', pos: INTAKE, zoom: 48, seconds: 2.5 },
      ],
    },
    {
      id: 't_piedra',
      condition: { type: 'objective', objectiveId: 'a2_piedra', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_dique', state: 'activate' },
        {
          type: 'dialogue',
          text: 'La piedra está en la bocatoma. Que los obreros echen tierra, piedra y fajina de orilla a orilla.',
        },
      ],
    },
    {
      id: 't_dique',
      condition: { type: 'objective', objectiveId: 'a2_dique', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'dam' },
        { type: 'objective', objectiveId: 'obj_canal', state: 'activate' },
        { type: 'dialogue', text: 'El dique está en pie. Ahora cierra la compuerta: abre su ficha junto al canal.' },
      ],
    },
    {
      // The counteroffensive answers the cut canal, not a clock: it marches on the bank the player must hold.
      id: 't_wave_1',
      condition: { type: 'objective', objectiveId: 'obj_canal', state: 'completed' },
      effects: [
        { type: 'objective', objectiveId: 'a2_defensa', state: 'activate' },
        {
          type: 'wave',
          owner: 1,
          // The Chimú army's own warriors lead the counterattack on the bank.
          units: [
            { kind: UnitKind.CHIMU_FIXI, count: 3 },
            { kind: UnitKind.SOLDIER, count: 9 },
            { kind: UnitKind.MUSKETEER, count: 6 },
          ],
          formation: 'host',
          tactic: { kind: 'barrage', seconds: 12, standoff: 25 },
          spawn: CHIMU_DAM_COUNTER,
          pos: INTAKE,
          target: INTAKE,
          radius: chimuLength(5),
        },
        { type: 'dialogue', text: '¡Los chimúes salen de Chan Chan a romper el dique! ¡Sostenedlo!' },
      ],
    },
    {
      id: 't_canal',
      condition: { type: 'objective', objectiveId: 'a2_defensa', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · La capitulación',
          title: 'Chan Chan se rinde',
          image: 'media/chimu/intro-rendicion.webp',
          text: 'El canal está cortado y el dique resiste. Marcha a Chan Chan y recibe la capitulación de Minchancaman. Una tradición tardía dice que, sin cosechas, la ciudad no pudo sostener un asedio.',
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
        { type: 'truce' },
        {
          type: 'act',
          kicker: 'Acto IV · El orden inca',
          title: 'La costa del Tahuantinsuyo',
          image: 'media/chimu/intro-tambo.webp',
          text: 'Minchancaman capitula, y los orfebres de Chimor parten al Cusco. El Tahuantinsuyo gobernó la costa norte a través de señores locales y desde centros nuevos o rehechos sobre los chimúes, como Farfán en el valle de Jequetepeque; el mapa levanta uno cerca de Chan Chan.',
        },
        {
          type: 'dialogue',
          text: 'Minchancaman capitula. Chan Chan se rinde y el norte queda integrado al Tahuantinsuyo.',
        },
        { type: 'objective', objectiveId: 'a4_orfebres', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_trazo', state: 'activate' },
        { type: 'objective', objectiveId: 'a4_recorrido', state: 'activate' },
        { type: 'camera', pos: TAMBO_GATE, zoom: 50, seconds: 2.5 },
      ],
    },
    {
      id: 't_trazo',
      condition: { type: 'objective', objectiveId: 'a4_trazo', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'inca_works' },
        { type: 'objective', objectiveId: 'a4_adobes', state: 'activate' },
        { type: 'dialogue', text: 'El trazo está hecho. Traed adobes para los muros y la kallanka.' },
      ],
    },
    {
      id: 't_adobes',
      condition: { type: 'objective', objectiveId: 'a4_adobes', state: 'completed' },
      effects: [{ type: 'objective', objectiveId: 'a4_obra', state: 'activate' }],
    },
    {
      id: 't_obra',
      condition: { type: 'objective', objectiveId: 'a4_obra', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'inca_admin' },
        {
          type: 'dialogue',
          text: 'El centro inca está en pie. Desde centros como este, y con los señores locales, se gobernó la costa norte.',
        },
      ],
    },
  ],
};
