import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { MISSIONS } from '../src/campaign/defs/campaign';
import {
  TAMBOTOCO_AUCA_STONE,
  TAMBOTOCO_CANAL_GATE,
  TAMBOTOCO_COLCAPAMPA,
  TAMBOTOCO_HAYSQUISRO,
  TAMBOTOCO_HUANAYPATA,
  TAMBOTOCO_MATAHUA,
  TAMBOTOCO_OUTLET,
  TAMBOTOCO_SAUASERAY,
  TAMBOTOCO_SECOND_SECTOR,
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
  'a1_haysquisro',
  'a1_cachi',
  'a2_uchu',
  'a3_huarachico',
  'a3_auca',
  'a3_vara_colca',
  'a3_vara_huanay',
  'a3_huallas',
  'a3_avance',
  'a3_resiste',
  'a3_cuartel',
  'a3_chacras',
  'a3_sauaseray',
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
    // Detail: the huaca where the pilgrimage arrives, once Ayar Cachi is walled in.
    const huanacaure = shot('t_cachi');
    expect(huanacaure.pos).toEqual({ dx: TAMBOTOCO_SHRINE.x, dz: TAMBOTOCO_SHRINE.z });
    expect(huanacaure.zoom).toBe(34);
    expect(huanacaure.reveal).toBe(45);
    // Wide: Matahua and the valley beyond it (after Ayar Uchu's offering).
    const valley = shot('t_ofrenda');
    expect(valley.pos).toEqual({ dx: TAMBOTOCO_MATAHUA.x, dz: TAMBOTOCO_MATAHUA.z });
    expect(valley.zoom).toBeGreaterThan(huanacaure.zoom!);
    // Detail: the gate, only after Inticancha stands.
    const gate = shot('t_canchas');
    expect(gate.pos).toEqual({ dx: TAMBOTOCO_CANAL_GATE.x + 1, dz: TAMBOTOCO_CANAL_GATE.z + 1 });
    expect(gate.zoom).toBe(36);
    // Copalimayta's sortie is shown where it forms, so the player sees what is coming.
    expect(shot('t_avance').pos).toEqual({ dx: TAMBOTOCO_SAUASERAY.x - 8, dz: TAMBOTOCO_SAUASERAY.z + 6 });
    const traced = shot('t_sauaseray');
    expect(traced.pos).toEqual({ dx: TAMBOTOCO_INTICANCHA.x, dz: TAMBOTOCO_INTICANCHA.z });
    // Hero: the foundation reward.
    const foundation = shot('t_traza');
    expect(foundation.zoom).toBe(29);
    expect(foundation.seconds).toBeGreaterThanOrEqual(2);
    // Ayar Auca's stone rises when he reaches the heap, long before the trace.
    const flight = trigger('t_auca').effects;
    expect(flight.some((fx) => fx.type === 'memory' && fx.tag === 'ayar_auca')).toBe(true);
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
    // The alcabizas guard their water: the intake is cleared, and they yield once the water is diverted.
    expect(objective('a5_toma').clearEnemies).toBe(true);
    const guard = opensWater.effects.findIndex((fx) => fx.type === 'reinforce' && fx.owner === 1);
    const activates = opensWater.effects.findIndex((fx) => fx.type === 'objective' && fx.objectiveId === 'a5_toma');
    // The guard stands before the objective activates, so an empty ring never counts as taken.
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(activates);

    const water = trigger('t_acequia');
    expect(water.condition).toEqual({ type: 'objective', objectiveId: 'a5_acequia', state: 'completed' });
    expect(water.effects.some((fx) => fx.type === 'truce')).toBe(true);
    expect(objective('a5_acequia').kind).toBe('canal_open');
    expect(TAMBOTOCO.layout?.canal?.heritageId).toBe('tambotoco_acequia');
    expect(TAMBOTOCO.layout?.canal?.lockedUntilObjective).toBe('a5_acequia');
    expect(TAMBOTOCO.layout?.canal?.lockedHint).toContain('Inticancha');
    // The guard holds its works: it does not march on the settlement.
    expect(opensWater.effects.some((fx) => fx.type === 'wave' && fx.owner === 1)).toBe(false);
  });

  it('raises Inticancha from the communal deposit, never by handing materials to its card', () => {
    // No direct delivery to a building or monument card in this mission.
    expect(TAMBOTOCO.objectives.filter((o) => o.kind === 'deliver')).toEqual([]);
    // The store takes both food and wood, and the works are fed from it.
    expect(TAMBOTOCO.buildingDropTypes).toEqual({ [BuildingKind.MILL]: ['food', 'wood'] });
    expect(objective('a4_acopio')).toMatchObject({ kind: 'gather', stockpile: { food: 180, wood: 120 } });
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
    expect(optional).toEqual(['a2_manantial', 'a5_riego_2']);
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
    expect(ids).toEqual([
      'mover',
      'campamento',
      'caza',
      'tambo',
      'hermano',
      'huanacaure',
      'valle',
      'cuartel',
      'acopio',
      'canchas',
      'agua',
    ]);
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
    // Ayar Manco founds Inticancha: losing him loses the mission.
    expect(protect.optional).toBeUndefined();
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

  it('lets each sibling play the episode the legend gives them', () => {
    // Sarmiento (ch. XII–XIII): Ayar Cachi goes back to Capac Tocco, Ayar Uchu sits on the huaca, Ayar Auca
    // flies to the heap of stones and Mama Huaco tests the land. The named sibling must be the one who goes.
    const named: Record<string, string> = {
      a1_cachi: 'ayar_cachi',
      a2_uchu: 'ayar_uchu',
      a3_auca: 'ayar_auca',
      a3_vara_colca: 'mama_huaco',
      a3_vara_huanay: 'mama_huaco',
      a3_avance: 'manco_capac',
      a3_sauaseray: 'manco_capac',
    };
    for (const [id, tag] of Object.entries(named)) {
      expect(objective(id).kind, id).toBe('reach');
      expect(objective(id).entityTag, id).toBe(tag);
    }
    expect(objective('a3_huarachico').leadTag).toBe('mama_ocllo');
    expect(objective('a4_traza').leadTag).toBe('manco_capac');
    expect(objective('a1_cachi').requires).toBe('a1_haysquisro');
    expect(objective('a1_haysquisro').pos).toEqual({ dx: TAMBOTOCO_HAYSQUISRO.x, dz: TAMBOTOCO_HAYSQUISRO.z });
    expect(objective('a3_auca').pos).toEqual({ dx: TAMBOTOCO_AUCA_STONE.x, dz: TAMBOTOCO_AUCA_STONE.z });
    expect(objective('a3_vara_colca').pos).toEqual({ dx: TAMBOTOCO_COLCAPAMPA.x, dz: TAMBOTOCO_COLCAPAMPA.z });
    // Each sibling leaves the board when their own objective completes, not on a timer.
    const leaves = (triggerId: string, tag: string) =>
      trigger(triggerId).effects.some((fx) => fx.type === 'memory' && fx.tag === tag);
    expect(trigger('t_cachi').condition).toMatchObject({ objectiveId: 'a1_cachi', state: 'completed' });
    expect(leaves('t_cachi', 'ayar_cachi')).toBe(true);
    expect(leaves('t_uchu', 'ayar_uchu')).toBe(true);
    expect(leaves('t_auca', 'ayar_auca')).toBe(true);
    // Ayar Cachi is the slinger the chronicle describes.
    const cachi = TAMBOTOCO.start.units!.find((u) => u.tag === 'ayar_cachi')!;
    expect(cachi.kind).toBe(UnitKind.MUSKETEER);
  });

  it('gives each valley ayllu its own conflict, in Sarmiento’s order', () => {
    // The two staffs are tested in either order; the huallas come out only once both have fallen.
    expect(objective('a3_vara_colca').requires).toBe('a3_auca');
    expect(objective('a3_vara_huanay').requires).toBe('a3_auca');
    expect(objective('a3_huallas').requiresAll).toEqual(['a3_vara_colca', 'a3_vara_huanay']);
    expect(objective('a3_huallas').clearEnemies).toBe(true);
    const flee = trigger('t_huallas_huyen');
    expect(flee.requiresAll).toEqual(['a3_vara_colca', 'a3_vara_huanay']);
    expect(flee.effects).toContainEqual(expect.objectContaining({ type: 'withdraw', owner: 1, rout: true }));
    // Copalimayta comes out and turns the party back to Huanaypata; it attacks his hamlet later.
    const sortie = trigger('t_avance').effects.find((fx) => fx.type === 'wave');
    if (sortie?.type !== 'wave') throw new Error('Copalimayta does not come out');
    expect(sortie.owner).toBe(1);
    expect(sortie.target).toEqual({ dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z });
    expect(sortie.formation).toBe('host');
    expect(objective('a3_resiste').pos).toEqual({ dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z });
    expect(objective('a3_sauaseray').requiresAll).toEqual(['a3_cuartel', 'a3_chacras']);
    expect(objective('a3_sauaseray').pos).toEqual({ dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z });
    expect(objective('a3_sauaseray').clearEnemies).toBe(true);
    // His people pass to the newcomers: the only new hands the party ever gets.
    const taken = trigger('t_sauaseray').effects.find((fx) => fx.type === 'reinforce');
    expect(taken).toMatchObject({ owner: 0, units: [{ kind: UnitKind.WORKER, count: 4 }] });
    // The alcabizas harass Huanaypata while the canchas rise, and stop with the water.
    for (const id of ['t_alcabizas_1', 't_alcabizas_2']) {
      const raid = trigger(id).effects.find((fx) => fx.type === 'wave');
      if (raid?.type !== 'wave') throw new Error(`${id} sends no one`);
      expect(raid.target, id).toEqual({ dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z });
      expect(
        raid.units.reduce((n, u) => n + u.count, 0),
        id,
      ).toBeLessThanOrEqual(3);
    }
    // The party can pay for what Act III asks: the barracks and its slings cost goods the valley has no mine for.
    const goods = trigger('t_resiste').effects.find((fx) => fx.type === 'resources');
    expect(goods?.type === 'resources' && goods.amount.silver).toBeGreaterThanOrEqual(20);
    expect(TAMBOTOCO.resourceNames?.silver).toBe('Bienes de prestigio');
  });

  it('is covered by the performance gate, opening and founded Inticancha', () => {
    expect(pkg.scripts['bench:check']).toContain('--mission=m_tambotoco --assert');
    expect(pkg.scripts['bench:check']).toContain('--mission=m_tambotoco --stage=late --assert');
  });
});
