import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { LIMA1821_HEIGHTFIELD } from '../../../model/defs/lima1821Heightmap';
import type { MissionDef } from '../../types';
import { LIMA_SITE_ORIGIN } from '../../../model/defs/sites';
import { LIMA_1821_SITIO, LIMA_1821_SITIO_REAR } from '../../../model/defs/lima1821Works';

// Lima 1821: the patriot camp, the capital, the Callao fortress and the supply roads (+x east, +z south).
// After Paracas the expedition re-embarked for Huacho and Huaura, north of Lima, and advanced on the capital
// from there when La Serna evacuated it: the patriot camp sits north of the city, beyond the Rímac.
const LIMA_1821_CITY = LIMA_SITE_ORIGIN;
const LIMA_1821_CALLAO = { x: 52, z: 120 } as const;
const LIMA_1821_CAMP = { x: 80, z: 52 } as const;
const LIMA_1821_LURIN = { x: 154, z: 206 } as const;
const LIMA_1821_CARABAYLLO = { x: 96, z: 96 } as const;
// Canterac's relief column comes down from the sierra east of the capital and crosses the patriot lines on its
// way to the fortresses. The quebrada it took is not verified (García Camba 1846, Paz Soldán 1868): the
// approach is a game choice that keeps the column clear of the patriot camp until it meets the siege line.
const CANTERAC_FROM = { x: 146, z: 100 } as const;
const PLAZA = { dx: LIMA_1821_CITY.x, dz: LIMA_1821_CITY.z } as const;
const SITIO_REAR = { dx: LIMA_1821_SITIO_REAR.x, dz: LIMA_1821_SITIO_REAR.z } as const;
/** The siege line behind the battery, across Canterac's road to the Callao. */
const LINE_HOLD = { dx: LIMA_1821_SITIO_REAR.x + 2, dz: LIMA_1821_SITIO.z } as const;
const CALLAO = { dx: LIMA_1821_CALLAO.x, dz: LIMA_1821_CALLAO.z } as const;
/** A work turn: the crew eats while it digs. */
const WORK_TURN = { consume: { resource: 'food', perSecond: 1.5 } } as const;

export const mLima1821: MissionDef = {
  id: 'm_lima_1821',
  commanders: ['san_martin'],
  title: 'El cerco de Lima',
  subtitle: 'Lima y Callao · 1821',
  history:
    'La Expedición Libertadora desembarca en Paracas en septiembre de 1820 y se reembarca hacia Huacho y Huaura, al norte de Lima. Las montoneras cortan los caminos de Lima, Cochrane bloquea el Callao y el virrey La Serna evacua la capital en julio de 1821.\n' +
    'San Martín entra en Lima y proclama la independencia el 28 de julio. El primer sitio del Callao se extiende hasta septiembre: Canterac baja de la sierra, entra en las fortalezas sin que San Martín le dé batalla y se retira; días después capitula la guarnición de La Mar.',
  victory:
    'Lima proclama la independencia y el primer sitio del Callao termina con la capitulación de La Mar. La guerra no ha terminado: la sierra sigue en manos realistas y la campaña final esperará a Bolívar y Sucre.',
  defeat:
    'El cerco se rompe. La Expedición Libertadora pierde la iniciativa en la costa y el Callao sigue en manos del rey.',
  period: HistoricalPeriod.INDEPENDENCE,
  periodNote: 'Campaña de Lima · 1821',
  narrator: 'Campaña de Lima',
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Expedición Libertadora',
  enemyName: 'Realistas del Callao',
  region: 'central_coast',
  map: { seed: 1821, type: 'coast', size: 256 },
  layout: {
    labels: [
      { text: 'Mar del Sur', x: 24 / 256, z: 130 / 256, kind: 'water' },
      { text: 'Río Rímac', x: 120 / 256, z: 124 / 256, kind: 'water' },
      { text: 'Lima', x: LIMA_1821_CITY.x / 256, z: LIMA_1821_CITY.z / 256, kind: 'settlement' },
      { text: 'Callao', x: LIMA_1821_CALLAO.x / 256, z: LIMA_1821_CALLAO.z / 256, kind: 'settlement' },
      { text: 'Lurín', x: LIMA_1821_LURIN.x / 256, z: LIMA_1821_LURIN.z / 256, kind: 'region' },
      { text: 'Carabayllo', x: LIMA_1821_CARABAYLLO.x / 256, z: LIMA_1821_CARABAYLLO.z / 256, kind: 'region' },
    ],
    base: { x: LIMA_1821_CAMP.x / 256, z: LIMA_1821_CAMP.z / 256 },
    opening: { x: 88 / 256, z: 66 / 256 },
    enemyBase: { x: LIMA_1821_CALLAO.x / 256, z: LIMA_1821_CALLAO.z / 256 },
    discoveries: [{ heritageId: 'lima_plaza', initial: true }],
    decor: { model: 'patriotas_camp', at: 'player', dx: 7, dz: 4, yaw: 0.4, scale: 0.9 },
    terrain: {
      flats: [
        { name: 'Llano de Lima', x: LIMA_1821_CITY.x / 256, z: LIMA_1821_CITY.z / 256, rx: 0.2, rz: 0.16 },
        { name: 'Callao', x: LIMA_1821_CALLAO.x / 256, z: LIMA_1821_CALLAO.z / 256, rx: 0.12, rz: 0.1 },
        { name: 'Camino de Lurín', x: LIMA_1821_LURIN.x / 256, z: LIMA_1821_LURIN.z / 256, rx: 0.12, rz: 0.1 },
      ],
    },
    site: {
      id: 'lima_site',
      y: 5.6,
      heightField: LIMA1821_HEIGHTFIELD,
      phase: 'ciudad',
      focus: { x: LIMA_1821_CITY.x / 256, z: LIMA_1821_CITY.z / 256 },
      keepout: [
        { x: LIMA_1821_CITY.x / 256, z: LIMA_1821_CITY.z / 256, rx: 0.1, rz: 0.11 },
        // The siege battery and its crew's ground stay clear of trees and resource nodes.
        { x: (LIMA_1821_SITIO.x + 3) / 256, z: LIMA_1821_SITIO.z / 256, rx: 0.045, rz: 0.08 },
      ],
      buildKeepout: [{ x: LIMA_1821_CITY.x / 256, z: LIMA_1821_CITY.z / 256, rx: 0.1, rz: 0.11 }],
    },
    roads: [
      {
        from: { dx: LIMA_1821_CAMP.x, dz: LIMA_1821_CAMP.z },
        to: { dx: LIMA_1821_CITY.x, dz: LIMA_1821_CITY.z },
        width: 3,
      },
      {
        from: { dx: LIMA_1821_CITY.x, dz: LIMA_1821_CITY.z },
        to: { dx: LIMA_1821_CALLAO.x, dz: LIMA_1821_CALLAO.z },
        width: 3,
      },
      {
        from: { dx: LIMA_1821_CITY.x, dz: LIMA_1821_CITY.z },
        to: { dx: LIMA_1821_LURIN.x, dz: LIMA_1821_LURIN.z },
        width: 3,
      },
      {
        from: { dx: LIMA_1821_CITY.x, dz: LIMA_1821_CITY.z },
        to: { dx: LIMA_1821_CARABAYLLO.x, dz: LIMA_1821_CARABAYLLO.z },
        width: 3,
      },
    ],
  },
  atmosphere: { fogDensity: 0.002, sunWarmth: 0.98, skyTint: '#d9d9cf' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // Lean on food and stone: the capital's provisions and the battery's stone are gathered and carried.
  startingResources: { food: 250, wood: 800, silver: 900, stone: 40 },
  start: {
    enemyOpeningUnits: false,
    units: [
      { kind: UnitKind.WORKER, dx: 5, dz: 4, count: 5 },
      { kind: UnitKind.SOLDIER, dx: 9, dz: 0, count: 20 },
      { kind: UnitKind.MUSKETEER, dx: 11, dz: 2, count: 6 },
      { kind: UnitKind.RIFLEMAN, dx: 8, dz: 0, count: 4 },
      { kind: UnitKind.PATRIOTA_MONTONERA, dx: 14, dz: 1, count: 8 },
      { kind: UnitKind.CAVALRY, dx: 14, dz: -2, count: 4 },
      { kind: UnitKind.ARTILLERY, dx: 6, dz: 8, count: 1 },
      { kind: UnitKind.RIFLEMAN, dx: 6, dz: 0, count: 1, tag: 'san_martin' },
    ],
  },
  mark: [{ tag: 'callao_realista', kind: BuildingKind.CENTER, owner: 1 }],
  // Callao is a besieged fortress, not a town: its centre and houses stay, its pressure is the relief
  // column from the sierra and the capitulation clock.
  enemy: { active: true, difficulty: 'normal', aggression: 0.7, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  epilogueImage: 'media/lima-1821/intro-epilogo.webp',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the camp, the Lurín cut, the capital, the Callao and the
  // relief column), so it shows the cerco the player will close. It does not tell the outcome.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Costa peruana · 1820–1821',
      title: 'La Expedición Libertadora',
      text: 'San Martín desembarca en Paracas, se reembarca hacia Huaura, al norte, y extiende la campaña a la sierra. Lima, la capital del virreinato, vive de los caminos que la abastecen y del puerto del Callao.',
      seconds: 12,
      source: 'docs/historia/campanas/lima_1821.md',
      image: 'media/lima-1821/cine-lima.webp',
      motion: 'push',
    },
    {
      kicker: 'Lima · julio de 1821',
      title: 'El cerco',
      text: 'Cochrane bloquea el Callao y las montoneras cortan los caminos que abastecen Lima. El virrey La Serna abandona la capital y se repliega a la sierra; las fortalezas del Callao siguen en manos realistas.',
      seconds: 12,
      source: 'docs/historia/campanas/lima_1821.md',
      map: {
        // The coast from the patriot camp north of the Rímac (z 52) to the Lurín road (x 154, z 206).
        view: { x: 24, z: 36, size: 184 },
        marks: [
          { x: LIMA_1821_CITY.x + 4, z: LIMA_1821_CITY.z - 8, label: 'Lima', side: 'place' },
          { x: LIMA_1821_LURIN.x, z: LIMA_1821_LURIN.z + 8, label: 'Lurín', side: 'place' },
          { x: LIMA_1821_CARABAYLLO.x + 4, z: LIMA_1821_CARABAYLLO.z - 8, label: 'Carabayllo', side: 'place' },
          { x: LIMA_1821_CALLAO.x, z: LIMA_1821_CALLAO.z - 8, label: 'Callao', side: 'enemy', delay: 0.4 },
          { x: LIMA_1821_CAMP.x, z: LIMA_1821_CAMP.z - 8, label: 'San Martín', side: 'player', delay: 0.8 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Montoneras',
            points: [
              { x: LIMA_1821_CAMP.x, z: LIMA_1821_CAMP.z },
              // Around the capital by the east, across the Rímac at the ford.
              { x: 132, z: 120 },
              { x: LIMA_1821_LURIN.x - 6, z: LIMA_1821_LURIN.z },
            ],
            delay: 1.4,
          },
          {
            side: 'player',
            label: 'Expedición',
            points: [
              { x: LIMA_1821_CAMP.x, z: LIMA_1821_CAMP.z },
              { x: LIMA_1821_CITY.x, z: LIMA_1821_CITY.z - 6 },
            ],
            delay: 3.4,
          },
          {
            side: 'player',
            label: 'Sitio',
            dashed: true,
            points: [
              { x: LIMA_1821_CITY.x, z: LIMA_1821_CITY.z },
              { x: LIMA_1821_CALLAO.x + 6, z: LIMA_1821_CALLAO.z + 4 },
            ],
            delay: 5.4,
          },
          {
            side: 'enemy',
            label: 'Socorro realista',
            points: [
              { x: CANTERAC_FROM.x, z: CANTERAC_FROM.z },
              { x: LIMA_1821_CALLAO.x + 4, z: LIMA_1821_CALLAO.z - 4 },
            ],
            delay: 7.2,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Corta el camino de Lurín',
      text: 'San Martín no viene a arrasar Lima. Lleva las montoneras al camino de Lurín y córtalo: cuando la capital sienta el cerco, la Expedición podrá entrar y proclamar la independencia en la Plaza Mayor.',
      seconds: 12,
      source: 'docs/historia/campanas/lima_1821.md',
      image: 'media/lima-1821/cine-lurin.webp',
      motion: 'pan-left',
    },
  ],
  allowedUnits: [
    UnitKind.WORKER,
    UnitKind.SOLDIER,
    UnitKind.MUSKETEER,
    UnitKind.RIFLEMAN,
    UnitKind.PATRIOTA_MONTONERA,
    UnitKind.CAVALRY,
    UnitKind.HUSSAR,
    UnitKind.ARTILLERY,
    UnitKind.SCOUT,
  ],
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.BARRACKS,
    BuildingKind.ARSENAL,
    BuildingKind.STABLE,
    BuildingKind.FACTORY,
    BuildingKind.FORTRESS,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.MARKET,
  ],
  allowedTechs: ['rifle_drill', 'shock_cavalry', 'siege_engines', 'patriota_sierra'],
  // A siege battery of 1821 was earth, fascines and gabions, not masonry.
  resourceNames: { stone: 'Tierra y fajinas' },
  buildingNames: {
    // Two «Plaza Mayor» on the map (the camp and the Callao forts) while Act II sends the player to Lima's.
    [BuildingKind.CENTER]: 'Cuartel general',
    [BuildingKind.FORTRESS]: 'Fortín',
    [BuildingKind.BARRACKS]: 'Cuartel',
  },
  // The 1820 expedition was flintlock line infantry; muzzle-loading rifle companies are plausible, a
  // telescopic «tirador de élite» is not.
  unitNames: { [UnitKind.RIFLEMAN]: 'Cazador' },
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Infantería de línea de la Expedición Libertadora, con fusil de chispa y bayoneta.',
    [UnitKind.MUSKETEER]: 'Fusilero de línea con fusil de chispa: el fuego de los batallones de Chile y de los Andes.',
  },
  // San Martín took the title of Protector on 3 August 1821, after the proclamation.
  commanderRoles: { san_martin: 'Patriotas · Expedición Libertadora' },
  objectives: [
    // --- Act I: the roads of Lima ---
    {
      id: 'a1_cortar',
      kind: 'hold',
      pos: { dx: LIMA_1821_LURIN.x, dz: LIMA_1821_LURIN.z },
      radius: 18,
      time: 45,
      minUnits: 3,
      unitKind: UnitKind.PATRIOTA_MONTONERA,
      title: 'Acto I · Corta el camino de Lurín con las montoneras',
    },
    {
      id: 'a1_lima',
      kind: 'reach',
      pos: PLAZA,
      radius: 18,
      hidden: true,
      requires: 'a1_cortar',
      title: 'Acto I · Entra en Lima con la Expedición Libertadora',
    },
    // --- Act II: the proclamation ---
    {
      id: 'a2_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 400,
      step: 50,
      heritageId: 'lima_plaza',
      pos: PLAZA,
      radius: 14,
      hidden: true,
      requires: 'a1_lima',
      title: 'Acto II · Lleva 400 de comida a la Plaza Mayor: la capital está desabastecida',
    },
    {
      id: 'a2_plaza',
      kind: 'inspect',
      heritageIds: ['lima_plaza'],
      inspectRadius: 16,
      pos: PLAZA,
      radius: 20,
      hidden: true,
      requires: 'a2_viveres',
      title: 'Acto II · Proclama la independencia en la Plaza Mayor',
    },
    {
      id: 'a2_san_martin',
      kind: 'protect',
      entityTag: 'san_martin',
      // The protector is on the field from the opening; hiding him until Act II made the goal appear
      // only after the danger had already started.
      title: 'Mantén con vida a José de San Martín',
    },
    // --- Act III: the battery before the Callao ---
    {
      id: 'a3_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      step: 50,
      heritageId: 'lima_bateria_callao',
      pos: SITIO_REAR,
      radius: 12,
      hidden: true,
      requires: 'a2_plaza',
      title: 'Acto III · Lleva 300 de tierra y fajinas: son para la batería frente al Callao',
    },
    {
      id: 'a3_bateria',
      kind: 'hold',
      pos: SITIO_REAR,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'sitio',
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto III · Levanta la batería de sitio: mantén obreros en las obras',
    },
    // --- Act IV: Canterac ---
    {
      id: 'a4_sitio',
      kind: 'hold',
      pos: LINE_HOLD,
      radius: 18,
      time: 150,
      minUnits: 6,
      hidden: true,
      requires: 'a3_bateria',
      title: 'Acto IV · Sostén la línea de sitio: Canterac pasa cerca; aguanta hasta la capitulación',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'San Martín',
          duration: 9,
          text: '—No venimos a arrasar Lima. Cortemos sus abastos, ganemos la calle y que la independencia sea una decisión de sus vecinos.',
        },
      ],
    },
    {
      id: 't_cortar',
      condition: { type: 'objective', objectiveId: 'a1_cortar', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'San Martín',
          duration: 8,
          text: '—El camino de Lurín está cortado. Lima siente el cerco; si La Serna la abandona, entraremos sin disparar un tiro.',
        },
        { type: 'objective', objectiveId: 'a1_lima', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_lima',
      condition: { type: 'objective', objectiveId: 'a1_lima', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · Julio de 1821',
          title: 'La proclamación',
          image: 'media/lima-1821/intro-plaza.webp',
          text: 'La Serna ha evacuado la capital y el cabildo llama a San Martín; el 15 de julio sus vecinos firman el acta de independencia. Lima está desabastecida tras el cerco: lleva víveres a la Plaza Mayor y proclama allí la independencia, ante sus vecinos, no en un campo de batalla.',
        },
        { type: 'objective', objectiveId: 'a2_viveres', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'objective', objectiveId: 'a2_viveres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'San Martín',
          duration: 8,
          text: '—Que el pan llegue antes que los bandos. Ahora sí: a la Plaza Mayor, que Lima oiga la proclamación.',
        },
        { type: 'objective', objectiveId: 'a2_plaza', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a2_plaza', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sitio_obras' },
        {
          type: 'act',
          // The land siege began on 13 July, before the proclamation, and ended on 19 September.
          kicker: 'Acto III · Julio–septiembre de 1821',
          title: 'El primer sitio del Callao',
          image: 'media/lima-1821/intro-sitio.webp',
          text: 'La independencia está proclamada, pero las fortalezas del Callao siguen en manos realistas y La Mar no se rinde. Lleva tierra y fajinas a las obras frente a las fortalezas y levanta la batería de sitio.',
        },
        { type: 'camera', pos: { dx: LIMA_1821_SITIO.x, dz: LIMA_1821_SITIO.z }, seconds: 2.5 },
        { type: 'objective', objectiveId: 'a3_piedra', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_bateria',
      condition: { type: 'objective', objectiveId: 'a3_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'San Martín',
          duration: 8,
          text: '—Las fajinas están en las obras. Que los obreros levanten la batería; la infantería, delante, por si La Mar sale.',
        },
        { type: 'objective', objectiveId: 'a3_bateria', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_salida',
      // La Mar's garrison sallies against the works while they go up.
      condition: { type: 'objective', objectiveId: 'a3_bateria', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.MUSKETEER, count: 4 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 12, standoff: 14 },
          pos: CALLAO,
          radius: 8,
          target: SITIO_REAR,
        },
      ],
    },
    {
      id: 't_acto4',
      condition: { type: 'objective', objectiveId: 'a3_bateria', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'sitio' },
        {
          type: 'act',
          kicker: 'Acto IV · Septiembre de 1821',
          title: 'Canterac',
          image: 'media/lima-1821/intro-callao.webp',
          text: 'Canterac baja de la sierra con la columna de socorro y busca paso entre las líneas patriotas hacia el Callao. San Martín no le da batalla campal: sostén la línea de sitio detrás de la batería, sin perseguirlo, hasta que La Mar capitule.',
        },
        { type: 'objective', objectiveId: 'a4_sitio', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 14 },
            { kind: UnitKind.REALISTA_DRAGON, count: 6 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          pos: { dx: CANTERAC_FROM.x, dz: CANTERAC_FROM.z },
          radius: 12,
          // The column forms against the siege line that bars its road to the fortresses.
          target: LINE_HOLD,
        },
      ],
    },
    {
      id: 't_final',
      condition: { type: 'objective', objectiveId: 'a4_sitio', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'San Martín',
          duration: 9,
          text: '—Canterac se ha vuelto a la sierra y La Mar ha capitulado. El Callao es nuestro; la sierra todavía no, y allí habrá que ganar la independencia.',
        },
      ],
    },
  ],
};
