import { Era, CivId, HistoricalPeriod, UnitKind, BuildingKind } from '../../../core/types';
import type { MissionDef } from '../../types';
import { INDEPENDENCE_MAP_SIZE, independenceLength } from '../../../model/defs/independenceSite';

// The patriot camp and the Junín pampa (north-west) and the royalist camp under the Condorcunca (south-east),
// normalized over the map (+x east, +z south). Ayacucho lies ~220 km south-east of Junín: the transect keeps
// that bearing (the heightfield is mirrored north-south to match; scripts/build_independence_heightmap.py).
const INDEPENDENCE_CAMP = { x: 0.35, z: 0.37 } as const;
const INDEPENDENCE_ROYALIST = { x: 0.772, z: 0.63 } as const;
// Canterac's horse charges from the royalist side, to the south-east.
const INDEPENDENCE_JUNIN_ENTRY = { ref: 'enemy' as const, dx: 0, dz: 0 };
// Junín is the patriot approach on its own pampa, Ayacucho the royalist field: anchored to the enemy base it
// sat 22 m from Ayacucho and was the same place.
// Far enough from the opening line that no rider starts inside the hold: at 25 m the hold's near edge sat
// 14.6 m from the camp, where the cavalry opens at 13.3 m plus dispersion.
const INDEPENDENCE_JUNIN = { ref: 'player' as const, dx: independenceLength(32), dz: 0 };
const INDEPENDENCE_MARCH = { ref: 'enemy' as const, dx: -independenceLength(45), dz: 0 };
// The patriot line waits on the pampa, west of the royalist camp: La Serna and Canterac came down from the
// Condorcunca to attack it, and Sucre counter-attacked. The hold covers the march point.
const INDEPENDENCE_AYACUCHO = { ref: 'enemy' as const, dx: -independenceLength(40), dz: 0 };
const INDEPENDENCE_AYACUCHO_ENTRY = { ref: 'enemy' as const, dx: 0, dz: independenceLength(20) };

/** A mission point on the cinema map. The camp and the royalist centre stand on their layout anchors. */
function onMap(p: { ref: 'player' | 'enemy'; dx: number; dz: number }): { x: number; z: number } {
  const anchor = p.ref === 'player' ? INDEPENDENCE_CAMP : INDEPENDENCE_ROYALIST;
  return { x: anchor.x * INDEPENDENCE_MAP_SIZE + p.dx, z: anchor.z * INDEPENDENCE_MAP_SIZE + p.dz };
}
const MAP_CAMP = onMap({ ref: 'player', dx: 0, dz: 0 });
const MAP_ROYALIST = onMap({ ref: 'enemy', dx: 0, dz: 0 });
const MAP_AYACUCHO = onMap(INDEPENDENCE_AYACUCHO);
const MAP_JUNIN = onMap(INDEPENDENCE_JUNIN);
const MAP_JUNIN_ENTRY = onMap(INDEPENDENCE_JUNIN_ENTRY);
const MAP_MARCH = onMap(INDEPENDENCE_MARCH);
const MAP_AYACUCHO_ENTRY = onMap(INDEPENDENCE_AYACUCHO_ENTRY);

export const m8Independencia: MissionDef = {
  id: 'm8_independencia',
  // Bolívar commanded at Junín; Sucre commanded at Ayacucho, where Bolívar was absent (he was in Lima).
  commanders: ['bolivar', 'sucre'],
  title: 'La Independencia',
  subtitle: 'Junín–Ayacucho · 1824',
  history:
    'San Martín proclama la independencia en Lima en 1821. La campaña final se libra en la sierra: en Junín (6 de agosto de 1824), la caballería que lanza Bolívar resiste la carga de Canterac y la rompe por el flanco. En la pampa de Ayacucho (9 de diciembre de 1824), los realistas bajan del Condorcunca a atacar y el ejército de Sucre los derrota.\n' +
    'Resiste en Junín con la caballería, protege a Miller y vence en la pampa de Ayacucho hasta la capitulación realista.',
  victory:
    'La Serna cae herido y prisionero, y Canterac firma la capitulación ese mismo día. Ayacucho sella la independencia del Perú; el último bastión realista resistirá en el Callao hasta 1826.',
  defeat: 'La campaña de la sierra se pierde y la independencia queda en suspenso.',
  period: HistoricalPeriod.INDEPENDENCE,
  playerCiv: CivId.PATRIOTAS,
  enemyCiv: CivId.REALISTAS,
  map: { seed: 1824, type: 'andes', size: INDEPENDENCE_MAP_SIZE },
  // 256 m / (2.4 m/s × 0.75) ≈ 2:22, the model-mission crossing band.
  unitSpeedScale: 0.75,
  layout: {
    labels: [
      // The label marks the pampa the cavalry must hold, not the camp behind it.
      {
        text: 'Junín',
        x: MAP_JUNIN.x / INDEPENDENCE_MAP_SIZE,
        z: MAP_JUNIN.z / INDEPENDENCE_MAP_SIZE,
        kind: 'settlement',
      },
      // The battle was fought on the pampa of Quinua (the «campo de Ayacucho»), ~37 km from the city, which
      // was still called Huamanga until 1825: no settlement label here.
      {
        text: 'Pampa de Ayacucho',
        x: MAP_AYACUCHO.x / INDEPENDENCE_MAP_SIZE,
        z: MAP_AYACUCHO.z / INDEPENDENCE_MAP_SIZE,
        kind: 'region',
      },
      { text: 'Condorcunca', x: 0.88, z: 0.72, kind: 'region' },
    ],
    base: INDEPENDENCE_CAMP,
    enemyBase: INDEPENDENCE_ROYALIST,
    terrain: {
      // Junín and Ayacucho as high pampas connected by the campaign route.
      flats: [
        { name: 'Pampa de Junín', x: INDEPENDENCE_CAMP.x, z: INDEPENDENCE_CAMP.z, rx: 0.16, rz: 0.12 },
        { name: 'Pampa de Ayacucho', x: 0.6, z: 0.63, rx: 0.14, rz: 0.1 },
      ],
    },
    site: {
      id: 'independence_site',
      y: 5,
      focus: { x: 0.702, z: 0.63 },
      keepout: [{ x: 0.702, z: 0.63, rx: 0.075, rz: 0.075 }],
      buildKeepout: [{ x: 0.702, z: 0.63, rx: 0.065, rz: 0.065 }],
    },
  },
  region: 'high_andes',
  mapOverrides: { culturalLandscape: null },
  atmosphere: { fogDensity: 0.001, sunWarmth: 1.0, skyTint: '#c9d2d4' },
  timeOfDay: 'morning',
  startingEra: Era.REPUBLIC,
  startingResources: { food: 1200, wood: 800, silver: 1200, stone: 500 },
  start: {
    enemyOpeningUnits: false,
    units: [
      // Junín was a cavalry action with no firearms. Bolívar commanded; Necochea led the horse and, when he
      // fell wounded, Miller took over. Sucre and the infantry were behind and did not fight: they join after
      // the hold. Miller is the protected rider: he fought at Junín and stays with the army to Ayacucho.
      {
        kind: UnitKind.CAVALRY,
        dx: independenceLength(6),
        dz: independenceLength(6),
        count: 1,
        tag: 'miller',
        stance: 'defensivo',
      },
      {
        kind: UnitKind.CAVALRY,
        dx: independenceLength(10),
        dz: independenceLength(2),
        count: 10,
        stance: 'defensivo',
      },
    ],
  },
  // The player's roster is the cavalry arm of Junín; the infantry, montoneras and artillery are scripted
  // reinforcements for the march and Ayacucho.
  allowedUnits: [UnitKind.WORKER, UnitKind.CAVALRY, UnitKind.SCOUT],
  // The camp is a cavalry camp: no infantry barracks, arsenal, artillery workshop or academy.
  allowedBuildings: [
    BuildingKind.CENTER,
    BuildingKind.HOUSE,
    BuildingKind.FARM,
    BuildingKind.MILL,
    BuildingKind.SAWMILL,
    BuildingKind.STABLE,
    BuildingKind.FORTRESS,
    BuildingKind.WALL,
    BuildingKind.GATE,
    BuildingKind.TOWER,
  ],
  allowedTechs: ['irrigation_canal', 'shock_cavalry'],
  mark: [{ tag: 'centro_realista', kind: BuildingKind.CENTER, owner: 1 }],
  // The royalist army is a scripted force: it keeps its centre and houses but no peasant economy, and its
  // pressure is the Junín charge, the Ayacucho garrison and its attack down from the Condorcunca.
  enemy: { active: true, difficulty: 'normal', aggression: 1.0, economy: false, attacks: false },
  tutorial: true,
  modelMission: true,
  // Unattributed lines are Bolívar's (Junín); the Ayacucho lines name Sucre as their speaker.
  narrator: 'Simón Bolívar',
  // Played as a letterboxed film: two in-engine stills and a campaign map drawn from this terrain. The map
  // resolves the mission's own points (camp, Junín hold, march, Ayacucho hold and the royalist columns'
  // entries) from the layout anchors, so it shows the two fields the player will fight. It does not tell the
  // outcome: the act cards and the epilogue do.
  introStyle: 'cinema',
  intro: [
    {
      kicker: 'Sierra del Perú · 1824',
      title: 'La campaña final',
      text: 'San Martín proclamó la independencia en Lima en 1821, pero la sierra sigue en manos realistas. La campaña final se decide allí, con Bolívar y Sucre al mando de los ejércitos libertadores.',
      seconds: 11,
      source: 'docs/historia/campanas/independencia.md',
      image: 'media/independencia/cine-ayacucho.webp',
      motion: 'push',
    },
    {
      kicker: 'Junín y Ayacucho · 1824',
      title: 'Dos campos',
      text: 'El 6 de agosto, en la pampa de Junín, Bolívar lanza la caballería de Necochea contra los jinetes de Canterac: no se dispara un solo tiro. Después, el ejército patriota marcha al sureste, hacia el campo de Ayacucho.',
      seconds: 13,
      source: 'docs/historia/campanas/independencia.md',
      map: {
        // The transect from the patriot camp (x 90, z 95) south-east to the royalist camp (x 198, z 161).
        view: { x: 64, z: 56, size: 152 },
        marks: [
          { x: MAP_JUNIN.x, z: MAP_JUNIN.z + 10, label: 'Junín', side: 'place' },
          { x: MAP_AYACUCHO.x, z: MAP_AYACUCHO.z + 10, label: 'Ayacucho', side: 'place' },
          { x: MAP_CAMP.x, z: MAP_CAMP.z - 9, label: 'Bolívar', side: 'player', delay: 0.6 },
          { x: MAP_ROYALIST.x, z: MAP_ROYALIST.z - 9, label: 'Realistas', side: 'enemy', delay: 1 },
        ],
        routes: [
          {
            side: 'player',
            label: 'Caballería',
            points: [
              { x: MAP_CAMP.x + 6, z: MAP_CAMP.z },
              { x: MAP_JUNIN.x - 4, z: MAP_JUNIN.z },
            ],
            delay: 1.4,
          },
          {
            side: 'enemy',
            label: 'Carga realista',
            points: [
              { x: MAP_JUNIN_ENTRY.x - 4, z: MAP_JUNIN_ENTRY.z - 4 },
              { x: MAP_JUNIN.x + 6, z: MAP_JUNIN.z + 4 },
            ],
            delay: 3,
          },
          {
            side: 'player',
            label: 'Marcha',
            dashed: true,
            points: [
              { x: MAP_JUNIN.x, z: MAP_JUNIN.z + 6 },
              { x: MAP_MARCH.x, z: MAP_MARCH.z },
            ],
            delay: 5,
            draw: 3,
          },
          {
            side: 'enemy',
            label: 'Ataque realista',
            dashed: true,
            points: [
              { x: MAP_AYACUCHO_ENTRY.x, z: MAP_AYACUCHO_ENTRY.z },
              { x: MAP_ROYALIST.x, z: MAP_ROYALIST.z },
              { x: MAP_AYACUCHO.x + 8, z: MAP_AYACUCHO.z },
            ],
            delay: 7.4,
          },
        ],
      },
    },
    {
      kicker: 'Tu mando',
      title: 'Resiste en Junín',
      text: 'Bolívar manda en Junín; Necochea y, cuando cae herido, Miller llevan la caballería. Sucre y la infantería vienen detrás y no llegan a combatir. Mantén vivo a Miller: sin él, la caballería se dispersa.',
      seconds: 12,
      source: 'docs/historia/campanas/independencia.md',
      image: 'media/independencia/cine-junin.webp',
      motion: 'pan-right',
    },
  ],
  epilogueImage: 'media/independencia/intro-epilogo.webp',
  buildingNames: { [BuildingKind.FORTRESS]: 'Fortín' },
  objectives: [
    {
      id: 'obj_junin',
      kind: 'hold',
      pos: INDEPENDENCE_JUNIN,
      radius: independenceLength(14),
      unitKind: UnitKind.CAVALRY,
      minUnits: 3,
      time: 90,
      title: 'Resiste la carga en Junín con la caballería patriota',
    },
    {
      id: 'obj_marcha',
      kind: 'reach',
      // West of the royalist centre, on walkable pampa: the chapel footprint blocks its own centre.
      pos: INDEPENDENCE_MARCH,
      radius: independenceLength(8),
      hidden: true,
      requires: 'obj_junin',
      title: 'Marcha a la pampa de Ayacucho con el ejército patriota',
    },
    {
      id: 'obj_miller',
      kind: 'protect',
      entityTag: 'miller',
      title: 'Mantén con vida a Guillermo Miller',
    },
    {
      id: 'obj_ayacucho',
      kind: 'hold',
      pos: INDEPENDENCE_AYACUCHO,
      radius: independenceLength(18),
      time: 90,
      hidden: true,
      requires: 'obj_marcha',
      title: 'Resiste en la pampa de Ayacucho hasta la capitulación realista',
    },
    {
      id: 'obj_kill',
      kind: 'destroy',
      entityTag: 'centro_realista',
      optional: true,
      title: 'Contraataca y toma el campamento realista',
    },
  ],
  triggers: [
    {
      id: 't_acto_i',
      condition: { type: 'time', seconds: 12 },
      effects: [
        {
          type: 'act',
          kicker: 'Acto I · Junín',
          title: 'La caballería patriota',
          image: 'media/independencia/intro-junin.webp',
          text: 'La independencia se decide en la sierra. Bolívar lanza la caballería en la pampa de Junín: resiste la carga realista y protege a Miller.',
        },
      ],
    },
    {
      id: 't_dial_0',
      condition: { type: 'time', seconds: 20 },
      effects: [
        {
          type: 'dialogue',
          text: '—Sostengan la pampa con la caballería: aquí no habrá un tiro, solo lanza y sable.',
        },
      ],
    },
    {
      id: 't_cam_1',
      condition: { type: 'time', seconds: 55 },
      effects: [{ type: 'camera', pos: { ref: 'enemy', dx: 0, dz: 0 } }],
    },
    {
      id: 't_marcha',
      condition: { type: 'objective', objectiveId: 'obj_marcha', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto III · Ayacucho',
          title: 'La rendición realista',
          image: 'media/independencia/intro-ayacucho.webp',
          text: 'Bolívar está en Lima y Sucre manda el ejército en la pampa. La Serna y Canterac bajan del Condorcunca a atacar: resiste en la pampa y contraataca. Miller debe seguir con vida.',
        },
        { type: 'objective', objectiveId: 'obj_ayacucho', state: 'activate' },
        {
          type: 'dialogue',
          speaker: 'Antonio José de Sucre',
          text: '—Que bajen del cerro. Los esperamos en la pampa.',
        },
        // The royalist attack: down from the camp at the foot of the Condorcunca onto the patriot line.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 8 },
            { kind: UnitKind.CAVALRY, count: 4 },
          ],
          formation: 'line',
          spawn: { ref: 'enemy', dx: 0, dz: 0 },
          pos: INDEPENDENCE_AYACUCHO,
          radius: independenceLength(7),
          objective: 'position',
        },
      ],
    },
    {
      id: 't_wave_1',
      condition: { type: 'time', seconds: 60 },
      effects: [
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.REALISTA_DRAGON, count: 8 },
            { kind: UnitKind.CAVALRY, count: 4 },
          ],
          formation: 'line',
          tactic: { kind: 'charge', standoff: 35 },
          spawn: INDEPENDENCE_JUNIN_ENTRY,
          // The charge defends the Junín hold: sharing its constant is what keeps the two in step.
          pos: INDEPENDENCE_JUNIN,
          radius: independenceLength(7),
          objective: 'position',
        },
        { type: 'dialogue', text: '¡La caballería realista carga en Junín!' },
      ],
    },
    {
      id: 't_junin',
      condition: { type: 'objective', objectiveId: 'obj_junin', state: 'completed' },
      effects: [
        {
          type: 'act',
          kicker: 'Acto II · La marcha',
          title: 'Hacia Ayacucho',
          image: 'media/independencia/intro-marcha.webp',
          text: 'Junín resiste. Sucre y la infantería se suman a la columna: marcha al sureste con el ejército patriota. La decisión final espera en la pampa de Ayacucho, cerca de Huamanga.',
        },
        {
          type: 'dialogue',
          text: '—Junín es nuestro. Ahora, al sur: la decisión final está en Ayacucho.',
        },
        { type: 'objective', objectiveId: 'obj_marcha', state: 'activate' },
        // The charge breaks off when Junín holds: the surviving royalist horse retires to its camp.
        {
          type: 'withdraw',
          owner: 1,
          pos: INDEPENDENCE_JUNIN_ENTRY,
          from: INDEPENDENCE_JUNIN,
          radius: independenceLength(32),
        },
        {
          type: 'dialogue',
          text: 'Los Húsares del Perú de Suárez cargan por el flanco: la caballería realista se retira y Junín queda en manos patriotas.',
        },
        // Junín was cavalry-only. Sucre's infantry, the montoneras and the artillery join the army for Ayacucho.
        {
          type: 'reinforce',
          owner: 0,
          units: [
            { kind: UnitKind.RIFLEMAN, count: 20 },
            { kind: UnitKind.PATRIOTA_MONTONERA, count: 4 },
            { kind: UnitKind.ARTILLERY, count: 2 },
          ],
          formation: 'line',
          pos: { ref: 'player', dx: 0, dz: 0 },
          radius: 10,
        },
        // La Serna's army gathers at its camp under the Condorcunca, coming up from the Cusco side.
        {
          type: 'wave',
          owner: 1,
          units: [
            { kind: UnitKind.SOLDIER, count: 6 },
            { kind: UnitKind.CAVALRY, count: 4 },
          ],
          formation: 'line',
          spawn: INDEPENDENCE_AYACUCHO_ENTRY,
          pos: { ref: 'enemy', dx: 0, dz: 0 },
          radius: independenceLength(7),
          objective: 'position',
        },
      ],
    },
  ],
};
