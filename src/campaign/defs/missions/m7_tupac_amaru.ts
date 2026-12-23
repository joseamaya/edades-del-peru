import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import { highValleyVegetation } from '../../../model/defs/profiles';
import type { MissionDef } from '../../types';
import { COLONIAL_MAP_SIZE, colonialLength } from '../../../model/defs/colonialSite';
import { TUPAC_TRINCHERA_GATE, TUPAC_TRINCHERA_REAR, TUPAC_VIVERES_FRONT } from '../../../model/defs/tupacWorks';

// The 256 m Andean transect compresses Tinta/Tungasuca, the Sangarará road and Cusco. The composition
// was authored for 192 m and is sampled 4/3 larger. Cusco (-13.52, -71.97) and Sangarará (-13.95, -71.61)
// lie north-west of Tinta (-14.14, -71.41), so the camp is east and the city west (north is -z); the
// heightfield is sampled mirrored east-west to match (scripts/build_colonial_heightmap.py). Tungasuca, a few
// kilometres from Tinta, is compressed beside the camp. The January 1781 retreat goes back to Tungasuca.
const TUPAC_MAP_SIZE = COLONIAL_MAP_SIZE;
const TUPAC_TUNGASUCA = { dx: colonialLength(142), dz: colonialLength(138) } as const;
const TUPAC_SANGARARA = { dx: colonialLength(87), dz: colonialLength(80) } as const;
const TUPAC_SIEGE = { dx: colonialLength(72), dz: colonialLength(88) } as const;
const TUPAC_TUNGASUCA_ANCHOR = {
  x: TUPAC_TUNGASUCA.dx / TUPAC_MAP_SIZE,
  z: TUPAC_TUNGASUCA.dz / TUPAC_MAP_SIZE,
} as const;
const TUPAC_SANGARARA_ANCHOR = {
  x: TUPAC_SANGARARA.dx / TUPAC_MAP_SIZE,
  z: TUPAC_SANGARARA.dz / TUPAC_MAP_SIZE,
} as const;
const TUPAC_SIEGE_ANCHOR = {
  x: TUPAC_SIEGE.dx / TUPAC_MAP_SIZE,
  z: TUPAC_SIEGE.dz / TUPAC_MAP_SIZE,
} as const;
// The rebel camp at Tinta and the Cusco site (map fractions, as the layout takes them).
const TUPAC_CAMP_ANCHOR = { x: 0.64, z: 0.62 } as const;
const TUPAC_CUSCO_ANCHOR = { x: 0.298, z: 0.38 } as const;
// The road back to Tungasuca, past the camp: where the January retreat ends.
const TUPAC_DEPARTURE = { x: 0.8, z: 0.78 } as const;
// The Sangarará garrison enters from the far side of the town, so it does not materialise on top of the
// column that has just marched there.
const TUPAC_SANGARARA_GARRISON = { dx: TUPAC_SANGARARA.dx, dz: TUPAC_SANGARARA.dz - colonialLength(32) } as const;
// The Cusco sortie musters west of the city, on the far side from the siege line, before marching on it.
const TUPAC_CUSCO_SORTIE = { dx: colonialLength(32), dz: colonialLength(80) } as const;
// The works of the rebellion (world metres, as objective points take them): the provisions ramada at
// Tungasuca and the siege line on the eastern edge of the city's terrace (src/model/defs/tupacWorks.ts).
const VIVERES = { dx: TUPAC_VIVERES_FRONT.x, dz: TUPAC_VIVERES_FRONT.z } as const;
const TRINCHERA_REAR = { dx: TUPAC_TRINCHERA_REAR.x, dz: TUPAC_TRINCHERA_REAR.z } as const;
const TRINCHERA_GATE = { dx: TUPAC_TRINCHERA_GATE.x, dz: TUPAC_TRINCHERA_GATE.z } as const;
// Behind the line, where the rebels hold it against the sorties.
const LINE_HOLD = { dx: TUPAC_TRINCHERA_GATE.x + 6, dz: TUPAC_TRINCHERA_GATE.z } as const;
// The sorties come out along the street that leaves the city east, towards the line's gate.
const CUSCO_STREET = { dx: 104, dz: 120 } as const;
// A work turn: the crew raising a work eats from the store while it stands at it.
const WORK_TURN = { consume: { resource: 'food' as const, perSecond: 1.5 } };
const ROYALIST_COLUMN = [
  { kind: UnitKind.SOLDIER, count: 6 },
  { kind: UnitKind.RIFLEMAN, count: 2 },
  { kind: UnitKind.REALISTA_DRAGON, count: 2 },
] as const;

export const m7TupacAmaru: MissionDef = {
  id: 'm7_tupac_amaru',
  commanders: ['tupac_amaru', 'micaela_bastidas'],
  title: 'La Gran Rebelión',
  subtitle: 'Virreinato · 1780–1781',
  history:
    'José Gabriel Condorcanqui, Túpac Amaru II, se alza contra los abusos del Virreinato: la mita, el reparto y los obrajes. Micaela Bastidas organiza el avituallamiento y la red de apoyo.\n' +
    'Sostén la rebelión, vence en Sangarará y retira el ejército cuando el cerco del Cusco fracase. La historia termina con la captura y la ejecución; el epílogo la cuenta.',
  victory:
    'La rebelión se retira del Cusco y vuelve a Tungasuca: el cerco no toma la ciudad, pero la causa sobrevive. La historia documentada sigue su curso: en febrero llega de Lima el ejército de José del Valle con el visitador Areche, y Túpac Amaru II y Micaela Bastidas serán capturados y ejecutados en 1781.',
  defeat:
    'La rebelión se deshace antes de retirarse. El Virreinato alcanza a sus líderes y la Gran Rebelión se ahoga en sangre.',
  outcome: 'retirada',
  period: HistoricalPeriod.VICEROYALTY,
  periodNote: 'La misión se sitúa en 1780–1781',
  narrator: 'La Gran Rebelión',
  playerCiv: CivId.INCA,
  enemyCiv: CivId.REALISTAS,
  playerName: 'Rebeldes de Túpac Amaru',
  enemyName: 'Milicias del Cusco',
  region: 'high_andes',
  map: { seed: 1780, type: 'andes', size: TUPAC_MAP_SIZE },
  layout: {
    labels: [
      { text: 'Tinta–Tungasuca', x: TUPAC_CAMP_ANCHOR.x, z: TUPAC_CAMP_ANCHOR.z, kind: 'region' },
      { text: 'Tungasuca', x: TUPAC_TUNGASUCA_ANCHOR.x, z: TUPAC_TUNGASUCA_ANCHOR.z, kind: 'settlement' },
      { text: 'Sangarará', x: TUPAC_SANGARARA_ANCHOR.x, z: TUPAC_SANGARARA_ANCHOR.z, kind: 'region' },
      { text: 'Cusco', x: TUPAC_CUSCO_ANCHOR.x, z: TUPAC_CUSCO_ANCHOR.z, kind: 'settlement' },
      { text: 'Camino a Tungasuca', x: TUPAC_DEPARTURE.x, z: TUPAC_DEPARTURE.z, kind: 'region' },
    ],
    base: { x: TUPAC_CAMP_ANCHOR.x, z: TUPAC_CAMP_ANCHOR.z },
    departure: { x: TUPAC_DEPARTURE.x, z: TUPAC_DEPARTURE.z },
    enemyBase: { x: 0.2, z: 0.38 },
    discoveries: [{ heritageId: 'colonial_church', initial: true }],
    // Sangarará's church is a typological landmark: the mission's authored site is the Cusco church.
    decor: {
      model: 'colonial_church',
      at: 'player',
      dx: -colonialLength(36),
      dz: -colonialLength(39),
      yaw: -0.4,
      scale: 0.45,
    },
    terrain: {
      flats: [
        { name: 'Tinta–Tungasuca', x: TUPAC_CAMP_ANCHOR.x, z: TUPAC_CAMP_ANCHOR.z, rx: 0.15, rz: 0.12 },
        { name: 'Ruta de Sangarará', x: TUPAC_SANGARARA_ANCHOR.x, z: TUPAC_SANGARARA_ANCHOR.z, rx: 0.1, rz: 0.09 },
        {
          name: 'Laderas del Cusco',
          x: TUPAC_SIEGE_ANCHOR.x,
          z: TUPAC_SIEGE_ANCHOR.z,
          rx: 0.08,
          rz: 0.07,
        },
      ],
    },
    site: {
      id: 'colonial_site',
      y: 5,
      focus: { x: TUPAC_CUSCO_ANCHOR.x, z: TUPAC_CUSCO_ANCHOR.z },
      keepout: [{ x: TUPAC_CUSCO_ANCHOR.x, z: TUPAC_CUSCO_ANCHOR.z, rx: 0.1, rz: 0.11 }],
      buildKeepout: [{ x: TUPAC_CUSCO_ANCHOR.x, z: TUPAC_CUSCO_ANCHOR.z, rx: 0.065, rz: 0.065 }],
    },
  },
  mapOverrides: {
    vegetationKit: 'andes',
    vegetation: highValleyVegetation(0.4),
  },
  atmosphere: { fogDensity: 0.0012, sunWarmth: 0.95, skyTint: '#cbd0d0' },
  timeOfDay: 'dusk',
  startingEra: Era.VICEROYALTY,
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  // Below what the acts ask for: the provisions and the siege stone are gathered, not found in the store.
  startingResources: { food: 150, wood: 500, silver: 400, stone: 40 },
  start: {
    units: [
      { kind: UnitKind.RIFLEMAN, dx: colonialLength(6), dz: -colonialLength(6), count: 1, tag: 'tupac_amaru' },
      { kind: UnitKind.WORKER, dx: colonialLength(3), dz: colonialLength(4), count: 1, tag: 'micaela_bastidas' },
      { kind: UnitKind.SOLDIER, dx: colonialLength(8), dz: 0, count: 20 },
      { kind: UnitKind.RIFLEMAN, dx: colonialLength(10), dz: colonialLength(2), count: 8 },
      { kind: UnitKind.CAVALRY, dx: colonialLength(12), dz: -colonialLength(4), count: 4 },
    ],
  },
  // The royalist pressure is scripted (Sangarará, the Cusco sorties and the pursuit); the city does not
  // run an economy of its own. The rebels had a few light pieces, cast or captured, but no professional
  // artillery train; the siege line is field pircas and ditches, not a fortress.
  enemy: { active: false, difficulty: 'normal', aggression: 0 },
  tutorial: true,
  modelMission: true,
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // uses the mission's own geometry (the Tinta camp, Tungasuca, Sangarará, the Cusco slopes and the royalist
  // columns' entry points), so what the player sees is the campaign they will march. It does not tell the
  // outcome: Sangarará, the failed siege and the retreat open as act cards, the capture in the epilogue.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Tinta · noviembre de 1780',
      title: 'La Gran Rebelión',
      text: 'José Gabriel Condorcanqui, Túpac Amaru II, se alza contra el reparto, la mita y los obrajes: el 4 de noviembre de 1780 apresa al corregidor Arriaga y el 10, invocando una orden del rey, lo hace ejecutar en Tungasuca. Micaela Bastidas organiza el avituallamiento y la red de comunidades del sur andino.',
      seconds: 18,
      source: 'docs/historia/campanas/tupac_amaru.md',
      image: 'media/cusco/cine-valle.webp',
      motion: 'push',
    },
    {
      kicker: 'Canchis y Canas · 1780',
      title: 'El camino del Cusco',
      text: 'Desde Tinta, la rebelión reúne a las comunidades en Tungasuca, el cacicazgo de Túpac Amaru. Una expedición de milicias sale del Cusco contra ella y acampa en Sangarará; la capital queda detrás, con su guarnición.',
      seconds: 12,
      source: 'docs/historia/campanas/tupac_amaru.md',
      map: {
        // From the sortie's muster west of the city (x 43) to Tungasuca (z 184), mirrored with the field.
        view: { x: 16, z: 36, size: 196 },
        marks: [
          { x: TUPAC_TUNGASUCA.dx, z: TUPAC_TUNGASUCA.dz + 9, label: 'Tungasuca', side: 'place' },
          {
            x: TUPAC_CAMP_ANCHOR.x * TUPAC_MAP_SIZE - 6,
            z: TUPAC_CAMP_ANCHOR.z * TUPAC_MAP_SIZE - 9,
            label: 'Tinta',
            side: 'place',
          },
          { x: TUPAC_SANGARARA.dx + 6, z: TUPAC_SANGARARA.dz + 9, label: 'Sangarará', side: 'place' },
          {
            x: TUPAC_CUSCO_ANCHOR.x * TUPAC_MAP_SIZE,
            z: TUPAC_CUSCO_ANCHOR.z * TUPAC_MAP_SIZE - 10,
            label: 'Cusco',
            side: 'place',
          },
          {
            x: TUPAC_CAMP_ANCHOR.x * TUPAC_MAP_SIZE + 4,
            z: TUPAC_CAMP_ANCHOR.z * TUPAC_MAP_SIZE + 8,
            label: 'Rebelión',
            side: 'player',
            delay: 0.6,
          },
        ],
        routes: [
          {
            side: 'player',
            points: [
              { x: TUPAC_CAMP_ANCHOR.x * TUPAC_MAP_SIZE, z: TUPAC_CAMP_ANCHOR.z * TUPAC_MAP_SIZE },
              { x: TUPAC_TUNGASUCA.dx - 4, z: TUPAC_TUNGASUCA.dz - 4 },
            ],
            delay: 1.2,
            draw: 1.4,
          },
          {
            side: 'player',
            label: 'La rebelión',
            points: [
              { x: TUPAC_TUNGASUCA.dx, z: TUPAC_TUNGASUCA.dz },
              { x: TUPAC_CAMP_ANCHOR.x * TUPAC_MAP_SIZE - 8, z: TUPAC_CAMP_ANCHOR.z * TUPAC_MAP_SIZE - 4 },
              { x: TUPAC_SANGARARA.dx + 6, z: TUPAC_SANGARARA.dz + 6 },
            ],
            delay: 2.8,
          },
          {
            side: 'enemy',
            label: 'Columna del Cusco',
            points: [
              { x: TUPAC_SANGARARA_GARRISON.dx, z: TUPAC_SANGARARA_GARRISON.dz },
              { x: TUPAC_SANGARARA.dx, z: TUPAC_SANGARARA.dz - 6 },
            ],
            delay: 4.4,
          },
          {
            side: 'enemy',
            label: 'Milicias del Cusco',
            dashed: true,
            points: [
              { x: TUPAC_CUSCO_SORTIE.dx, z: TUPAC_CUSCO_SORTIE.dz },
              { x: TUPAC_SIEGE.dx - 6, z: TUPAC_SIEGE.dz },
            ],
            delay: 6,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Levanta la rebelión',
      text: 'Túpac Amaru II manda el ejército y Micaela Bastidas, el avituallamiento. Levanta el cuartel, lleva los víveres a la ramada de Tungasuca y arma las cargas para la marcha: las comunidades esperan.',
      seconds: 11,
      source: 'docs/historia/campanas/tupac_amaru.md',
      image: 'media/cusco/cine-rebelion.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/cusco/intro-epilogo.webp',
  // The few captured firelocks and the two horses open the mission; the militia, not a firearm train,
  // is what the rebellion can raise.
  allowedUnits: [UnitKind.WORKER, UnitKind.SOLDIER, UnitKind.SCOUT],
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.BARRACKS,
    BuildingKind.MARKET,
    BuildingKind.SMELTER,
    BuildingKind.REFINERY,
  ],
  // No artillery, fortifications or cavalry school: the town economy, the cuartel and the smelter.
  allowedTechs: ['irrigation_canal'],
  // The farm is named an andén here, so it is drawn as one.
  buildingModels: { [BuildingKind.FARM]: { type: 'anden' } },
  buildingNames: { [BuildingKind.BARRACKS]: 'Cuartel', [BuildingKind.FARM]: 'Andén' },
  // 1780 infantry carried the flintlock fusil: «Fusilero», not the early-colonial «Mosquetero».
  unitNames: { [UnitKind.SOLDIER]: 'Miliciano', [UnitKind.RIFLEMAN]: 'Fusilero', [UnitKind.SCOUT]: 'Mensajero' },
  // 250 years after the empire, no Chasqui of the Qhapaq Ñan and no viceroyalty pike line.
  unitDescriptions: {
    [UnitKind.SOLDIER]: 'Comunero armado con lanza, honda y macana; la masa del ejército rebelde.',
    [UnitKind.RIFLEMAN]: 'Fusil de chispa capturado. Son pocos y no se reemplazan.',
    [UnitKind.SCOUT]: 'Lleva órdenes y cartas entre las comunidades rebeldes.',
  },
  objectives: [
    // --- Act I: the rising at Tinta and Tungasuca ---
    {
      id: 'a1_cuartel',
      kind: 'build',
      buildingKind: BuildingKind.BARRACKS,
      count: 1,
      title: 'Acto I · Levanta el cuartel de la rebelión',
    },
    {
      id: 'a1_viveres',
      kind: 'deliver',
      resource: 'food',
      count: 350,
      step: 50,
      heritageId: 'tupac_viveres',
      pos: VIVERES,
      radius: 12,
      hidden: true,
      requires: 'a1_cuartel',
      title: 'Acto I · Lleva 350 de comida a la ramada de Tungasuca',
    },
    {
      id: 'a1_acopio',
      kind: 'hold',
      pos: VIVERES,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'acopio',
      hidden: true,
      requires: 'a1_viveres',
      title: 'Acto I · Arma las cargas para la marcha: mantén obreros en la ramada',
    },
    // --- Act II: Sangarará ---
    {
      id: 'a2_sangarara',
      kind: 'reach',
      pos: TUPAC_SANGARARA,
      radius: colonialLength(14),
      hidden: true,
      requires: 'a1_acopio',
      title: 'Acto II · Marcha a Sangarará',
    },
    {
      id: 'a2_batalla',
      kind: 'hold',
      pos: TUPAC_SANGARARA,
      radius: colonialLength(18),
      time: 75,
      minUnits: 4,
      hidden: true,
      requires: 'a2_sangarara',
      title: 'Acto II · Sostén Sangarará y que la columna no rompa el cerco',
    },
    // --- Act III: the siege of Cusco ---
    {
      id: 'a3_piedra',
      kind: 'deliver',
      resource: 'stone',
      count: 300,
      step: 50,
      heritageId: 'tupac_trincheras',
      pos: TRINCHERA_REAR,
      radius: 12,
      hidden: true,
      requires: 'a2_batalla',
      title: 'Acto III · Lleva 300 de piedra a la línea del cerco',
    },
    {
      id: 'a3_trincheras',
      kind: 'hold',
      pos: TRINCHERA_REAR,
      radius: 10,
      unitKind: UnitKind.WORKER,
      time: 35,
      ...WORK_TURN,
      afterPhase: 'cerco',
      hidden: true,
      requires: 'a3_piedra',
      title: 'Acto III · Alza las pircas y cava los fosos: mantén obreros en la línea',
    },
    {
      id: 'a3_sostener',
      kind: 'hold',
      pos: LINE_HOLD,
      radius: 16,
      time: 90,
      minUnits: 4,
      hidden: true,
      requires: 'a3_trincheras',
      title: 'Acto III · Sostén el cerco contra las salidas de la ciudad',
    },
    // --- Act IV: the retreat ---
    {
      id: 'a4_retirada',
      kind: 'reach',
      pos: { ref: 'departure', dx: 0, dz: 0 },
      radius: colonialLength(12),
      entityTag: 'tupac_amaru',
      hidden: true,
      requires: 'a3_sostener',
      title: 'Acto IV · Retira a Túpac Amaru hacia Tungasuca',
    },
    {
      id: 'bonus_micaela',
      kind: 'protect',
      entityTag: 'micaela_bastidas',
      optional: true,
      title: 'Protege a Micaela Bastidas',
      reward: 'Si cae, la misión sigue sin ella',
    },
  ],
  triggers: [
    {
      id: 't_intro',
      condition: { type: 'time', seconds: 6 },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Micaela Bastidas',
          duration: 8,
          text: '—Las comunidades responden; hay hombres, caballos y algo de pólvora. Levantemos el cuartel y juntemos los víveres antes de marchar.',
        },
      ],
    },
    {
      id: 't_viveres',
      condition: { type: 'objective', objectiveId: 'a1_cuartel', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Micaela Bastidas',
          duration: 8,
          text: '—El cuartel está en pie. Ahora la comida: llévala a la ramada de Tungasuca, que sin víveres no hay ejército.',
        },
        { type: 'objective', objectiveId: 'a1_viveres', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acopio',
      condition: { type: 'objective', objectiveId: 'a1_viveres', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Micaela Bastidas',
          duration: 7,
          text: '—Los víveres están en la ramada. Que los obreros armen las cargas: la marcha sale cuando estén listas.',
        },
        { type: 'objective', objectiveId: 'a1_acopio', state: 'activate', announce: true },
      ],
    },
    {
      id: 't_acto2',
      condition: { type: 'objective', objectiveId: 'a1_acopio', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'acopio' },
        {
          type: 'act',
          kicker: 'Acto II · 18 de noviembre de 1780',
          title: 'Sangarará',
          image: 'media/cusco/intro-sangarara.webp',
          text: 'Una expedición de milicias salida del Cusco al mando de Tiburcio Landa marcha contra la rebelión y acampa en Sangarará. Al amanecer del 18 la rebelión la rodea; los realistas se encierran en la iglesia.',
        },
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 8,
          text: '—La columna del Cusco ha acampado en Sangarará. Rodeémosla antes del alba: la sierra entera nos mira.',
        },
        { type: 'objective', objectiveId: 'a2_sangarara', state: 'activate', announce: true },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.SOLDIER, count: 8 }],
          formation: 'host',
          pos: { ref: 'player', dx: colonialLength(4), dz: colonialLength(4) },
          radius: colonialLength(4),
        },
      ],
    },
    {
      id: 't_sangarara',
      condition: { type: 'objective', objectiveId: 'a2_sangarara', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 7,
          text: '—Se han encerrado en la iglesia del pueblo. Sostengan el cerco: si rompen la línea, la victoria no sirve de nada.',
        },
        { type: 'objective', objectiveId: 'a2_batalla', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [...ROYALIST_COLUMN],
          formation: 'line',
          tactic: { kind: 'hold_works' },
          spawn: TUPAC_SANGARARA_GARRISON,
          pos: TUPAC_SANGARARA,
          radius: colonialLength(10),
          objective: 'position',
        },
      ],
    },
    {
      id: 't_acto3',
      condition: { type: 'objective', objectiveId: 'a2_batalla', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cerco_obras' },
        {
          type: 'act',
          kicker: 'Acto III · Enero de 1781',
          title: 'El cerco del Cusco',
          image: 'media/cusco/intro-trincheras.webp',
          text: 'Tras Sangarará, Túpac Amaru marchó al Collao y no volvió hasta diciembre. Cuando la rebelión llega al Cusco, la guarnición ya ha recibido el socorro de Lima y las milicias de curacas leales como Mateo Pumacahua. Lleva piedra a la línea del cerco y alza las pircas frente a la ciudad.',
        },
        {
          type: 'dialogue',
          speaker: 'Micaela Bastidas',
          duration: 8,
          text: '—Te lo escribí: debimos marchar sobre el Cusco tras Sangarará. Ahora la ciudad tiene refuerzos.',
        },
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 8,
          text: '—Entonces cerquémosla. Una línea de piedra frente a sus salidas: aún podemos quebrarla por hambre.',
        },
        { type: 'objective', objectiveId: 'a3_piedra', state: 'activate', announce: true },
        { type: 'camera', pos: TRINCHERA_GATE, seconds: 2.5 },
        {
          type: 'reinforce',
          owner: 0,
          units: [{ kind: UnitKind.SOLDIER, count: 8 }],
          formation: 'host',
          pos: { ref: 'player', dx: -colonialLength(4), dz: colonialLength(4) },
          radius: colonialLength(4),
        },
      ],
    },
    {
      id: 't_trincheras',
      condition: { type: 'objective', objectiveId: 'a3_piedra', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 7,
          text: '—La piedra está en la línea. Que los obreros alcen las pircas y caven los fosos contra los caballos.',
        },
        { type: 'objective', objectiveId: 'a3_trincheras', state: 'activate', announce: true },
      ],
    },
    {
      // The garrison tests the works while the crew raises them: a probe, not the sortie.
      id: 't_tanteo',
      condition: { type: 'objective', objectiveId: 'a3_trincheras', state: 'activate' },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 4 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: CUSCO_STREET,
          pos: TRINCHERA_GATE,
          target: TRINCHERA_GATE,
          radius: 6,
          // The small probe is not a general wave: keep the generic "¡Oleada enemiga!" toast out of it.
          objective: 'position',
        },
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 7,
          text: '—Una partida sale de la ciudad a tantear las obras. ¡Que no toquen a los que cavan!',
        },
      ],
    },
    {
      id: 't_cerco',
      condition: { type: 'objective', objectiveId: 'a3_trincheras', state: 'completed' },
      effects: [
        { type: 'site_phase', phase: 'cerco' },
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 7,
          text: '—Las pircas están en pie. Que nadie baje al valle: el Cusco no debe recibir ni un saco de maíz.',
        },
        { type: 'objective', objectiveId: 'a3_sostener', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [...ROYALIST_COLUMN],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: CUSCO_STREET,
          pos: TRINCHERA_GATE,
          radius: colonialLength(6),
          target: LINE_HOLD,
        },
        // A second column, with the loyal curacas' militia, leaves the city while the first pins the line:
        // the siege has to be held against more than one sortie.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.RIFLEMAN, count: 2 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: TUPAC_CUSCO_SORTIE,
          pos: TRINCHERA_GATE,
          radius: colonialLength(6),
          target: LINE_HOLD,
        },
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 7,
          text: '—Salen de la ciudad, con las milicias de los curacas leales. ¡Que la línea aguante!',
        },
      ],
    },
    {
      id: 't_acto4',
      condition: { type: 'objective', objectiveId: 'a3_sostener', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto IV · Hacia el 10 de enero de 1781',
          title: 'La retirada',
          image: 'media/cusco/intro-cusco.webp',
          text: 'Las deserciones vacían el campamento, las milicias de los curacas leales defienden la ciudad y Túpac Amaru no quiere asaltar a los indios que los realistas ponen en su vanguardia. Levanta el cerco y ordena volver a Tinta y Tungasuca: retirar el ejército y a sus líderes es la única salida.',
        },
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 9,
          text: '—La gente se nos va y el Cusco no cae. No lo tomaremos: salvemos al ejército y a nuestra gente. ¡A Tungasuca!',
        },
        { type: 'objective', objectiveId: 'a4_retirada', state: 'activate', announce: true },
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.RIFLEMAN, count: 4 },
            { kind: UnitKind.REALISTA_DRAGON, count: 2 },
          ],
          formation: 'line',
          tactic: { kind: 'volley', seconds: 15, standoff: 14 },
          spawn: CUSCO_STREET,
          pos: TRINCHERA_GATE,
          radius: colonialLength(8),
          target: LINE_HOLD,
        },
      ],
    },
    {
      id: 't_final',
      condition: { type: 'objective', objectiveId: 'a4_retirada', state: 'completed' },
      effects: [
        {
          type: 'dialogue',
          speaker: 'Túpac Amaru II',
          duration: 8,
          text: '—El Cusco no cayó, pero la rebelión sigue viva. Que la memoria de estos días no se pierda.',
        },
      ],
    },
    {
      id: 't_tupac',
      condition: { type: 'entity_dead', entityTag: 'tupac_amaru' },
      effects: [
        {
          type: 'defeat',
          text: 'Túpac Amaru II ha caído. Sin su liderazgo, la rebelión no puede retirarse del Cusco.',
        },
      ],
    },
  ],
};
