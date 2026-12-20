import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { MISSIONS } from '../src/campaign/defs/campaign';
import {
  TAMBOTOCO_CANAL_GATE,
  TAMBOTOCO_HUANAYPATA,
  TAMBOTOCO_MATAHUA,
  TAMBOTOCO_OUTLET,
  TAMBOTOCO_SECOND_SECTOR,
  TAMBOTOCO_WAVE,
} from '../src/campaign/defs/missions/m_tambotoco';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { canalIrrigationAt } from '../src/model/defs/canal';
import { TAMBOTOCO_CAVE, TAMBOTOCO_INTICANCHA, TAMBOTOCO_SHRINE } from '../src/model/defs/tambotocoLayout';
import { getAuthoredSite } from '../src/model/defs/sites';
import { commanderById } from '../src/model/defs/commanders';
import { unitTrainableInPeriod } from '../src/model/defs/units';
import { BuildingKind, CivId, Era, HistoricalPeriod, UnitKind } from '../src/core/types';

const TAMBOTOCO = MISSIONS.find((m) => m.id === 'm_tambotoco')!;
const HIDDEN_OBJECTIVE_IDS = [
  'a1_campamento',
  'a1_caza',
  'a1_tambo',
  'a2_huanacaure',
  'a2_manantial',
  'a3_encuentro',
  'a3_huanaypata',
  'a4_traza',
  'a4_acopio',
  'a4_obra_q',
  'a4_obra_ch',
  'a4_obra_s',
  'a4_obra_y',
  'a5_toma',
  'a5_acequia',
  'a5_riego',
  'a5_riego_2',
] as const;
const objective = (id: string) => TAMBOTOCO.objectives.find((o) => o.id === id)!;
const trigger = (id: string) => TAMBOTOCO.triggers.find((t) => t.id === id)!;

describe('Los hijos de Tambotoco', () => {
  it('is the 320 m legendary opening of El Tahuantinsuyo', () => {
    expect(TAMBOTOCO.modelMission).toBe(true);
    expect(TAMBOTOCO.map.size).toBe(320);
    expect(TAMBOTOCO.map.type).toBe('andes');
    expect(TAMBOTOCO.unitSpeedScale).toBe(0.9);
    expect(TAMBOTOCO.period).toBe(HistoricalPeriod.LATE_INTERMEDIATE);
    expect(TAMBOTOCO.startingEra).toBe(Era.TAHUANTINSUYO);
    expect(TAMBOTOCO.statsPeriod).toBe(true);
    expect(TAMBOTOCO.playerCiv).toBe(CivId.INCA_KILLKE);
    expect(TAMBOTOCO.enemyCiv).toBe(CivId.AYLLUS);
    expect(TAMBOTOCO.subtitle).toContain('Leyenda');
    expect(TAMBOTOCO.narrator).toBeTruthy();

    const site = getAuthoredSite(TAMBOTOCO.layout?.site?.id);
    expect(site?.id).toBe('tambotoco_site');
    expect(site?.heightField?.worldSize).toBe(320);
    expect(site?.heightField?.size).toBe(321);
    expect(site?.heightField?.ground?.size).toBe(128);
    expect(site?.heritageProxies.map((p) => p.id)).toEqual(['tambotoco_huanacaure', 'tambotoco_inticancha']);
    expect(site?.heritageSince).toEqual({ tambotoco_inticancha: 'inticancha' });
  });

  it('runs the pilgrimage from the south-west to the north-east, as the real geography', () => {
    // Pacaritambo lies south-south-west of Cusco (Sarmiento ch. XI; Bauer 1991): the cave is south and
    // west of the valley, and the huaca sits between them.
    expect(TAMBOTOCO_CAVE.x).toBeLessThan(TAMBOTOCO_INTICANCHA.x);
    expect(TAMBOTOCO_CAVE.z).toBeGreaterThan(TAMBOTOCO_INTICANCHA.z);
    expect(TAMBOTOCO_SHRINE.z).toBeLessThan(TAMBOTOCO_CAVE.z);
    expect(TAMBOTOCO_SHRINE.z).toBeGreaterThan(TAMBOTOCO_INTICANCHA.z);
    const labels = TAMBOTOCO.layout!.labels!.map((l) => l.text);
    for (const name of [
      'Pacaritambo',
      'Tambotoco',
      'Tambo Quiro',
      'Haysquisro',
      'Huanacaure',
      'Matahua',
      'Huanaypata',
      'Valle del Cusco',
    ]) {
      expect(labels).toContain(name);
    }
    const base = TAMBOTOCO.layout!.base!;
    expect(base).toEqual({ x: 96 / 320, z: 238 / 320 });
    expect(TAMBOTOCO.layout!.opening).toEqual({ x: 92 / 320, z: 242 / 320 });
  });

  it('plays four acts with the later ones hidden and revealed by triggers', () => {
    expect(objective('a1_salida').hidden).toBeFalsy();
    for (const id of HIDDEN_OBJECTIVE_IDS) {
      expect(objective(id).hidden, id).toBe(true);
    }
    const acts = TAMBOTOCO.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    expect(acts.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto II',
      'Acto III',
      'Acto IV',
    ]);
    const activated = new Set(
      TAMBOTOCO.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const id of HIDDEN_OBJECTIVE_IDS) {
      // A work turn is offered by its monument card once the provisioning or the previous turn ends.
      if (objective(id).awaitsCall && objective(id).requires) continue;
      expect(activated.has(id), id).toBe(true);
    }
  });

  it('frames the narrated beats with a hero/detail/wide shot grammar', () => {
    const cameras = (triggerId: string) => trigger(triggerId).effects.filter((fx) => fx.type === 'camera');
    const shot = (triggerId: string) => {
      const [fx] = cameras(triggerId);
      expect(fx, triggerId).toBeDefined();
      if (fx?.type !== 'camera') throw new Error(`${triggerId} has no camera effect`);
      return fx;
    };

    // Detail: the tambo the work turn raises.
    const tambo = shot('t_caza');
    expect(tambo.zoom).toBe(32);
    // Detail: the huaca where the pilgrimage arrives.
    const huanacaure = shot('t_tambo');
    expect(huanacaure.pos).toEqual({ dx: TAMBOTOCO_SHRINE.x, dz: TAMBOTOCO_SHRINE.z });
    expect(huanacaure.zoom).toBe(34);
    expect(huanacaure.reveal).toBe(45);
    // Wide: the wave's approach, not the far valley (after Ayar Uchu's offering).
    const valley = shot('t_ofrenda');
    expect(valley.pos).toEqual({ dx: TAMBOTOCO_WAVE.x, dz: TAMBOTOCO_WAVE.z });
    expect(valley.zoom).toBeGreaterThan(huanacaure.zoom!);
    // Detail: the gate, only after Inticancha stands.
    const gate = shot('t_canchas');
    expect(gate.pos).toEqual({ dx: TAMBOTOCO_CANAL_GATE.x + 1, dz: TAMBOTOCO_CANAL_GATE.z + 1 });
    expect(gate.zoom).toBe(36);
    // Matahua, where Sinchi Roca's huarachico is held, then the wide occupied valley once the staffs fall.
    expect(shot('t_encuentro').pos).toEqual({ dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z });
    const occupation = shot('t_varas');
    expect(occupation.pos).toEqual({ dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z });
    const traced = shot('t_huanaypata');
    expect(traced.pos).toEqual({ dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z });
    // Hero: the foundation reward. Ayar Auca's stone rises when the valley is reached, before the trace.
    const foundation = shot('t_traza');
    expect(foundation.zoom).toBe(29);
    expect(foundation.seconds).toBeGreaterThanOrEqual(2);
    const occupationEffects = trigger('t_huanaypata').effects;
    expect(occupationEffects.some((fx) => fx.type === 'memory' && fx.tag === 'ayar_auca')).toBe(true);
    const foundationEffects = trigger('t_traza').effects;
    expect(foundationEffects.some((fx) => fx.type === 'memory')).toBe(false);
  });

  it('puts the water dispute after the foundation, as Sarmiento does', () => {
    // The four canchas are raised before the alcabizas' water is touched.
    const opensWater = trigger('t_canchas');
    expect(opensWater.condition).toEqual({ type: 'objective', objectiveId: 'a4_obra_y', state: 'completed' });
    expect(opensWater.effects).toContainEqual({ type: 'site_phase', phase: 'fundada' });
    expect(
      opensWater.effects.some(
        (fx) => fx.type === 'objective' && fx.objectiveId === 'a5_toma' && fx.state === 'activate',
      ),
    ).toBe(true);

    const toma = trigger('t_toma');
    expect(toma.condition).toEqual({ type: 'objective', objectiveId: 'a5_toma', state: 'completed' });
    expect(objective('a5_toma').kind).toBe('reach');
    // The intake is taken, not annihilated: the ayllus yield once the water is diverted.
    expect(objective('a5_toma').clearEnemies).toBeUndefined();

    const water = trigger('t_acequia');
    expect(water.condition).toEqual({ type: 'objective', objectiveId: 'a5_acequia', state: 'completed' });
    expect(water.effects.some((fx) => fx.type === 'truce')).toBe(true);
    expect(objective('a5_acequia').kind).toBe('canal_open');
    expect(TAMBOTOCO.layout?.canal?.heritageId).toBe('tambotoco_acequia');
    expect(TAMBOTOCO.layout?.canal?.lockedUntilObjective).toBe('a5_acequia');
    expect(TAMBOTOCO.layout?.canal?.lockedHint).toContain('Inticancha');
    // No second pitched fight: the water is taken by reaching its head and opening the gate.
    expect(opensWater.effects.some((fx) => fx.type === 'wave' && fx.owner === 1)).toBe(false);
  });

  it('raises Inticancha from the communal deposit, never by handing materials to its card', () => {
    // No direct delivery to a building or monument card in this mission.
    expect(TAMBOTOCO.objectives.filter((o) => o.kind === 'deliver')).toEqual([]);
    // The store takes both food and wood, and the works are fed from it.
    expect(TAMBOTOCO.buildingDropTypes).toEqual({ [BuildingKind.MILL]: ['food', 'wood'] });
    expect(objective('a4_acopio')).toMatchObject({ kind: 'gather', stockpile: { food: 250, wood: 160 } });
    for (const id of ['a4_obra_q', 'a4_obra_ch', 'a4_obra_s', 'a4_obra_y']) {
      const works = objective(id);
      expect(works.kind, id).toBe('hold');
      expect(works.unitKind, id).toBe(UnitKind.WORKER);
      expect(works.awaitsCall, id).toBe(true);
      expect(works.startsAt?.heritageId, id).toBe('tambotoco_inticancha');
      expect(works.consume?.materials, id).toBeDefined();
      expect(works.raisesPhase, id).toBeTruthy();
    }
    // The four turns are chained: the phase order cannot be skipped.
    expect(objective('a4_obra_q').requires).toBe('a4_acopio');
    expect(objective('a4_obra_ch').requires).toBe('a4_obra_q');
    expect(objective('a4_obra_s').requires).toBe('a4_obra_ch');
    expect(objective('a4_obra_y').requires).toBe('a4_obra_s');
    // The tambo also lays stored timber while the crew works.
    expect(objective('a1_tambo').consume).toEqual({ resource: 'food', perSecond: 1.5, materials: { wood: 30 } });
  });

  it('names the four canchas and raises them one phase at a time', () => {
    const phases = TAMBOTOCO.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(phases).toEqual([
      'tambo',
      'huanacaure',
      'inticancha',
      'cancha_q',
      'cancha_ch',
      'cancha_s',
      'cancha_y',
      'fundada',
    ]);
    const site = getAuthoredSite('tambotoco_site')!;
    expect(site.phases?.phases).toEqual([
      'cave',
      'tambo',
      'huanacaure',
      'inticancha',
      'cancha_q',
      'cancha_ch',
      'cancha_s',
      'cancha_y',
      'fundada',
    ]);
    expect(site.modelName).toBe('ayllu_site');
    for (const id of ['a4_obra_q', 'a4_obra_ch', 'a4_obra_s', 'a4_obra_y']) {
      const works = objective(id);
      expect(works.title).toMatch(/Quinticancha|Chumpicancha|Sayricancha|Yarampuycancha/);
    }
  });

  it('puts the optional farm inside the acequia reach and not on the plaza', () => {
    const size = TAMBOTOCO.map.size;
    const path = (TAMBOTOCO.layout?.canal?.path ?? []).map((p) => ({ x: p.x * size, z: p.z * size }));
    const reach = TAMBOTOCO.layout?.canal?.irrigationReach;
    expect(reach).toBe(9);
    // A farm centre on the legal bank band (~6 m) gets a real yield.
    expect(canalIrrigationAt(path, TAMBOTOCO_OUTLET.x + 6, TAMBOTOCO_OUTLET.z, reach)).toBeGreaterThan(0.25);
    expect(canalIrrigationAt(path, TAMBOTOCO_SECOND_SECTOR.x, TAMBOTOCO_SECOND_SECTOR.z, reach)).toBeGreaterThan(0.1);
    // The reach is local: the west side of the plaza and the cave stay dry.
    expect(canalIrrigationAt(path, 248, 88, reach)).toBe(0);
    expect(canalIrrigationAt(path, 88, 248, reach)).toBe(0);
  });

  it('starts with the party only: no centre or dwellings, and a garrisoned valley', () => {
    expect(TAMBOTOCO.start.base).toBe(false);
    // The valley ayllus are a scripted garrison: no skirmish town, no peasant crew.
    expect(TAMBOTOCO.start.enemyBase).toBe(false);
    expect(TAMBOTOCO.start.enemyOpeningUnits).toBe(false);
    expect(TAMBOTOCO.start.buildings ?? []).toHaveLength(0);
    expect(TAMBOTOCO.allowedBuildings).not.toContain(BuildingKind.CENTER);
    expect(TAMBOTOCO.allowedBuildings).not.toContain(BuildingKind.SAWMILL);
    // A movement of families: no fortress, walls, gate or towers.
    for (const kind of [BuildingKind.FORTRESS, BuildingKind.WALL, BuildingKind.GATE, BuildingKind.TOWER]) {
      expect(TAMBOTOCO.allowedBuildings, kind).not.toContain(kind);
    }
    // The valley does not run a skirmish economy; the pressure is authored.
    expect(TAMBOTOCO.enemy.economy).toBe(false);
    expect(TAMBOTOCO.enemy.attacks).toBe(false);
    const camp = objective('a1_campamento');
    expect(camp.kind).toBe('build');
    expect(camp.buildingKind).toBe(BuildingKind.MILL);
    // The hunt opens only once there is somewhere to store it.
    expect(trigger('t_campamento').condition).toEqual({
      type: 'objective',
      objectiveId: 'a1_campamento',
      state: 'completed',
    });
    expect(tutorialForMission('m_tambotoco')!.steps.map((step) => step.id)).toContain('campamento');
  });

  it('draws a visible path from the cave mouth through the Act I exit marker', () => {
    const roads = TAMBOTOCO.layout!.roads!;
    const salida = objective('a1_salida').pos!;
    const first = roads[0]!;
    // Starts at the cave (blocker centred on 88,248) and ends on the exit marker the tutorial points at.
    expect(Math.hypot(first.from.dx - 88, first.from.dz - 248)).toBeLessThan(8);
    expect(first.to).toEqual({ dx: salida.dx, dz: salida.dz });
    for (const road of roads) expect(road.stonePath).toBe(true);
    expect(tutorialForMission('m_tambotoco')!.steps[0]!.text).toContain('círculo dorado');
  });

  it('keeps the opening hunt short and its title in step with the count', () => {
    const caza = objective('a1_caza');
    expect(caza.count).toBe(60);
    expect(caza.title).toContain('60');
  });

  it('keeps the optional goals optional and away from the victory gate', () => {
    const optional = TAMBOTOCO.objectives.filter((o) => o.optional).map((o) => o.id);
    expect(optional).toEqual(expect.arrayContaining(['a1_manco', 'a2_manantial', 'a5_riego_2']));
    for (const id of optional) {
      if (!objective(id).hidden) continue;
      const activates = TAMBOTOCO.triggers.some((t) =>
        t.effects.some((fx) => fx.type === 'objective' && fx.objectiveId === id && fx.state === 'activate'),
      );
      expect(activates, id).toBe(true);
    }
  });

  it('keeps the roster inside the Intermedio Tardío', () => {
    expect(TAMBOTOCO.allowedUnits).toEqual([UnitKind.SOLDIER, UnitKind.MUSKETEER]);
    expect(TAMBOTOCO.start.units).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: UnitKind.WORKER }),
        expect.objectContaining({ kind: UnitKind.SCOUT }),
      ]),
    );
    for (const unit of TAMBOTOCO.allowedUnits!) {
      expect(unitTrainableInPeriod(unit, HistoricalPeriod.LATE_INTERMEDIATE, CivId.INCA_KILLKE), unit).toBe(true);
    }
    expect(TAMBOTOCO.allowedUnits).not.toContain(UnitKind.CAVALRY);
    expect(TAMBOTOCO.allowedUnits).not.toContain(UnitKind.ARTILLERY);
    expect(TAMBOTOCO.startingResources.silver).toBe(0);
  });

  it('ships a tutorial and an epilogue that separates the versions of the myth', () => {
    const tutorial = tutorialForMission('m_tambotoco')!;
    const ids = tutorial.steps.map((step) => step.id);
    expect(ids).toEqual(['mover', 'campamento', 'caza', 'tambo', 'huanacaure', 'valle', 'acopio', 'canchas', 'agua']);
    const objectiveIds = new Set(TAMBOTOCO.objectives.map((o) => o.id));
    for (const step of tutorial.steps.slice(1)) {
      expect(step.gateObjective && objectiveIds.has(step.gateObjective), step.id).toBe(true);
    }
    const edu = getEducational('m_tambotoco')!;
    expect(edu.epilogue).toContain('Sarmiento');
    expect(edu.epilogue).toContain('Garcilaso');
    expect(edu.context).toContain('Cieza');
    expect(edu.context).toContain('Betanzos');
    expect(edu.sources.length).toBeGreaterThan(0);
  });

  it('puts the eight siblings in the briefing and on the board', () => {
    expect(TAMBOTOCO.commanders).toEqual([
      'manco_capac',
      'ayar_auca',
      'ayar_cachi',
      'ayar_uchu',
      'mama_huaco',
      'mama_ocllo',
      'mama_ipacura',
      'mama_raua',
    ]);
    for (const id of TAMBOTOCO.commanders!) {
      expect(commanderById(id)?.civ).toBe(CivId.INCA_KILLKE);
    }
    expect(commanderById('manco_capac')?.name).toBe('Ayar Manco');

    const tagged = (TAMBOTOCO.start.units ?? []).filter((u) => u.tag);
    expect(tagged.map((u) => u.tag)).toEqual([
      'mama_ocllo',
      'mama_ipacura',
      'mama_raua',
      'manco_capac',
      'mama_huaco',
      'ayar_cachi',
      'ayar_uchu',
      'ayar_auca',
    ]);
    for (const unit of tagged) expect(unit.count, unit.tag).toBe(1);
    const protect = objective('a1_manco');
    expect(protect.kind).toBe('protect');
    expect(protect.entityTag).toBe('manco_capac');
    expect(protect.optional).toBe(true);
  });

  it('raises a huaca when the legend leaves a sibling behind', () => {
    const memories = TAMBOTOCO.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'memory'));
    expect(memories.map((fx) => (fx.type === 'memory' ? fx.tag : ''))).toEqual([
      'ayar_cachi',
      'ayar_uchu',
      'ayar_auca',
    ]);
    expect(memories.map((fx) => (fx.type === 'memory' ? fx.label : ''))).toEqual([
      'Ayar Cachi, emparedado en Capac Tocco',
      'Huaca de Ayar Uchu',
      'Piedra de Ayar Auca',
    ]);
    for (const fx of memories) {
      if (fx.type !== 'memory') continue;
      expect(fx.pos, fx.tag).toBeDefined();
      expect(commanderById(fx.tag), fx.tag).toBeDefined();
    }
  });

  it('is covered by the performance gate, opening and founded Inticancha', () => {
    expect(pkg.scripts['bench:check']).toContain('--mission=m_tambotoco --assert');
    expect(pkg.scripts['bench:check']).toContain('--mission=m_tambotoco --stage=late --assert');
  });
});
