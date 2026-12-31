import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { CAMPAIGN_PACE } from '../src/core/GameLoop';
import { dialogueSeconds } from '../src/ui/dialogueQueue';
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
  TAMBOTOCO_PASO,
  TAMBOTOCO_SEMENTERA,
  TAMBOTOCO_VARA,
} from '../src/campaign/defs/missions/m_tambotoco';
import { getEducational } from '../src/campaign/defs/educational';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { canalIrrigationAt } from '../src/model/defs/canal';
import {
  TAMBOTOCO_CANCHAS,
  TAMBOTOCO_CAVE,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_SHRINE,
} from '../src/model/defs/tambotocoLayout';
import { getAuthoredSite } from '../src/model/defs/sites';
import { commanderById } from '../src/model/defs/commanders';
import { unitTrainableInPeriod } from '../src/model/defs/units';
import { BuildingKind, CivId, Era, HistoricalPeriod, UnitKind } from '../src/core/types';

const TAMBOTOCO = MISSIONS.find((m) => m.id === 'm_tambotoco')!;
const objective = (id: string) => TAMBOTOCO.objectives.find((o) => o.id === id)!;
const CANCHA_IDS = ['a5_quinti', 'a5_chumpi', 'a5_sayri', 'a5_yaram'];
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

  it('plays five acts with the later ones hidden and revealed by triggers', () => {
    const acts = new Set(TAMBOTOCO.objectives.map((o) => /^Acto (\w+) ·/.exec(o.title)?.[1]).filter(Boolean));
    expect([...acts]).toEqual(['I', 'II', 'III', 'IV', 'V']);
    const cards = TAMBOTOCO.triggers.flatMap((t) => t.effects.filter((fx) => fx.type === 'act'));
    // Act II opens with one of two cards, by the choice at Haysquisro.
    expect(cards.map((fx) => (fx.type === 'act' ? fx.kicker.split(' ·')[0] : ''))).toEqual([
      'Acto II',
      'Acto II',
      'Acto III',
      'Acto IV',
      'Acto V',
    ]);
    const activated = new Set(
      TAMBOTOCO.triggers.flatMap((t) =>
        t.effects.flatMap((fx) => (fx.type === 'objective' && fx.state === 'activate' ? [fx.objectiveId] : [])),
      ),
    );
    for (const o of TAMBOTOCO.objectives) {
      if (o.id === 'a1_manco' || o.id === 'a1_salida') expect(o.hidden, o.id).toBeFalsy();
      else {
        expect(o.hidden, o.id).toBe(true);
        expect(activated.has(o.id), o.id).toBe(true);
      }
    }
  });

  it('frames each beat on the place it tells', () => {
    const shot = (triggerId: string) => {
      const fx = trigger(triggerId).effects.find((e) => e.type === 'camera');
      if (fx?.type !== 'camera') throw new Error(`${triggerId} has no camera effect`);
      return fx;
    };
    const at = (p: { x: number; z: number }) => ({ dx: p.x, dz: p.z });
    expect(shot('t_haysquisro').pos).toEqual(at(TAMBOTOCO_PASO));
    // On the summit: the rainbow over the huaca, the valley below, and Ayar Uchu on the huaca.
    expect(shot('t_huanacaure').pos).toEqual(at(TAMBOTOCO_SHRINE));
    expect(shot('t_valle').pos).toEqual(at(TAMBOTOCO_HUANAYPATA));
    expect(shot('t_uchu').pos).toEqual(at(TAMBOTOCO_SHRINE));
    expect(shot('t_auca').pos).toEqual(at(TAMBOTOCO_AUCA_STONE));
    expect(shot('t_ofrenda').pos).toEqual(at(TAMBOTOCO_MATAHUA));
    // The camera goes with each staff to where it lands.
    expect(shot('t_vara_colca').pos).toEqual(at(TAMBOTOCO_COLCAPAMPA));
    expect(shot('t_vara_huanay').pos).toEqual(at(TAMBOTOCO_VARA));
    // Copalimayta's sortie is shown where it forms, so the player sees what is coming.
    expect(shot('t_avance').pos).toEqual({ dx: TAMBOTOCO_SAUASERAY.x - 8, dz: TAMBOTOCO_SAUASERAY.z + 6 });
    expect(shot('t_fundada').pos).toEqual({ dx: TAMBOTOCO_CANAL_GATE.x + 1, dz: TAMBOTOCO_CANAL_GATE.z + 1 });
  });

  it('puts the water dispute after the foundation, as Sarmiento does', () => {
    const founded = trigger('t_fundada');
    expect(objective('a5_fundada').requiresAll).toEqual(['a5_mojones', ...CANCHA_IDS]);
    expect(founded.effects).toContainEqual({ type: 'site_phase', phase: 'fundada' });
    expect(objective('a5_toma')).toMatchObject({ kind: 'reach', clearEnemies: true, requires: 'a5_fundada' });
    // The guard stands before the objective activates, so an empty ring never counts as taken.
    const guard = founded.effects.findIndex((fx) => fx.type === 'reinforce' && fx.owner === 1);
    const activates = founded.effects.findIndex((fx) => fx.type === 'objective' && fx.objectiveId === 'a5_toma');
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(activates);
    // Diverting the water brings them back for it; they yield only once the intake has held.
    expect(objective('a5_acequia').kind).toBe('canal_open');
    expect(trigger('t_acequia').effects.some((fx) => fx.type === 'wave' && fx.owner === 1)).toBe(true);
    expect(trigger('t_acequia').effects.some((fx) => fx.type === 'truce')).toBe(false);
    expect(objective('a5_defensa')).toMatchObject({ kind: 'hold', fighters: true, keepsTime: true });
    expect(trigger('t_defensa').effects.some((fx) => fx.type === 'truce')).toBe(true);
    expect(TAMBOTOCO.layout?.canal).toMatchObject({
      heritageId: 'tambotoco_acequia',
      lockedUntilObjective: 'a5_acequia',
    });
    expect(TAMBOTOCO.layout?.canal?.lockedHint).toContain('Inticancha');
  });

  it('raises the four canchas from the communal deposit, in any order, each on its own ground', () => {
    expect(TAMBOTOCO.objectives.filter((o) => o.kind === 'deliver')).toEqual([]);
    expect(TAMBOTOCO.buildingDropTypes).toEqual({ [BuildingKind.MILL]: ['food', 'wood'] });
    const stock = objective('a5_acopio').stockpile!;
    const wood = CANCHA_IDS.reduce((sum, id) => sum + (objective(id).consume?.materials?.wood ?? 0), 0);
    expect(stock.wood, 'the timber asked for covers the four roofs').toBeGreaterThanOrEqual(wood);
    CANCHA_IDS.forEach((id, i) => {
      const works = objective(id);
      const cancha = TAMBOTOCO_CANCHAS[i]!;
      expect(works, id).toMatchObject({
        kind: 'hold',
        unitKind: UnitKind.WORKER,
        requires: 'a5_acopio',
        raisesBuild: cancha.build,
        pos: { dx: cancha.dx, dz: cancha.dz },
      });
      expect(works.title).toContain(cancha.name);
    });
    expect(objective('a1_tambo').consume).toEqual({ resource: 'food', perSecond: 1.5, materials: { wood: 30 } });
  });

  it('walks the site through its phases', () => {
    const phases = TAMBOTOCO.triggers.flatMap((t) =>
      t.effects.filter((fx) => fx.type === 'site_phase').map((fx) => (fx.type === 'site_phase' ? fx.phase : '')),
    );
    expect(['cave', ...phases]).toEqual(getAuthoredSite('tambotoco_site')!.phases?.phases);
  });

  it('puts the optional farm inside the acequia reach and not on the plaza', () => {
    const size = TAMBOTOCO.map.size;
    const path = (TAMBOTOCO.layout?.canal?.path ?? []).map((p) => ({ x: p.x * size, z: p.z * size }));
    const reach = TAMBOTOCO.layout?.canal?.irrigationReach;
    expect(reach).toBe(9);
    // A farm centre on the legal bank band (~6 m) gets a real yield.
    expect(canalIrrigationAt(path, TAMBOTOCO_OUTLET.x + 6, TAMBOTOCO_OUTLET.z, reach)).toBeGreaterThan(0.25);
    expect(canalIrrigationAt(path, TAMBOTOCO_SEMENTERA.x, TAMBOTOCO_SEMENTERA.z, reach)).toBeGreaterThan(0.1);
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

  it('asks nothing optional but the two works of the harvest and its early end', () => {
    const optional = TAMBOTOCO.objectives.filter((o) => o.optional && o.kind !== 'wait').map((o) => o.id);
    expect(optional).toEqual(['a4_chacras', 'a4_cuartel', 'a4_segar']);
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
    expect(ids).toHaveLength(12);
    const objectiveIds = new Set(TAMBOTOCO.objectives.map((o) => o.id));
    for (const step of tutorial.steps.slice(1)) {
      expect(step.gateObjective && objectiveIds.has(step.gateObjective), step.id).toBe(true);
    }
    const edu = getEducational('m_tambotoco')!;
    expect(edu.epilogue).toContain('Sarmiento');
    expect(edu.epilogue).toContain('Garcilaso');
    expect(edu.context).toContain('Cieza');
    expect(edu.context).toContain('Betanzos');
    // The violence the game does not show is told, with its two warnings.
    expect(edu.context).toMatch(/Mama Huaco mata/);
    expect(edu.context).toMatch(/Son del juego, y de ninguna crónica/);
    expect(TAMBOTOCO.history).toContain('virrey Toledo');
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
      'sinchi_roca',
      'copalimayta',
    ]);
    for (const id of TAMBOTOCO.commanders!) {
      expect(commanderById(id)?.civ, id).toBe(id === 'copalimayta' ? CivId.AYLLUS : CivId.INCA_KILLKE);
    }
    expect(commanderById('manco_capac')?.name).toBe('Ayar Manco');

    const tagged = (TAMBOTOCO.start.units ?? []).filter((u) => u.tag && u.tag !== 'ayllu_harto');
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
      'tambochacay',
      'ayar_uchu',
      'ayar_auca',
    ]);
    expect(memories.map((fx) => (fx.type === 'memory' ? fx.label : ''))).toEqual([
      'Ayar Cachi, emparedado en Capac Tocco',
      'Tambochacay, hecho piedra',
      'Huaca de Ayar Uchu',
      'Piedra de Ayar Auca',
    ]);
    for (const fx of memories) {
      if (fx.type !== 'memory') continue;
      expect(fx.pos, fx.tag).toBeDefined();
    }
  });

  it('lets each sibling play the episode the legend gives them', () => {
    const goes: Record<string, string> = {
      a2_uchu: 'ayar_uchu',
      a3_auca: 'ayar_auca',
      a4_huallas: 'mama_huaco',
      a4_avance: 'manco_capac',
      a4_asalto: 'manco_capac',
    };
    for (const [id, tag] of Object.entries(goes))
      expect(objective(id), id).toMatchObject({ kind: 'reach', entityTag: tag });
    expect(objective('a2_cachi').leadTag).toBe('ayar_cachi');
    expect(objective('a3_huarachico').leadTag).toBe('mama_ocllo');
    expect(objective('a5_traza').leadTag).toBe('manco_capac');
    expect(objective('a1_haysquisro').pos).toEqual({ dx: TAMBOTOCO_HAYSQUISRO.x, dz: TAMBOTOCO_HAYSQUISRO.z });
    expect(objective('a3_auca').pos).toEqual({ dx: TAMBOTOCO_AUCA_STONE.x, dz: TAMBOTOCO_AUCA_STONE.z });
    // Nobody the legend still needs can die before their part; Ayar Manco can.
    for (const tag of [
      'ayar_cachi',
      'ayar_uchu',
      'ayar_auca',
      'mama_huaco',
      'mama_ocllo',
      'copalimayta',
      'sinchi_roca',
    ])
      expect(TAMBOTOCO.fates?.[tag], tag).toBeDefined();
    expect(TAMBOTOCO.fates?.manco_capac).toBeUndefined();
    // Ayar Cachi is the slinger the chronicle describes.
    expect(TAMBOTOCO.start.units!.find((u) => u.tag === 'ayar_cachi')!.kind).toBe(UnitKind.MUSKETEER);
  });

  it('throws both staffs before Ayar Auca flies, as Sarmiento orders it', () => {
    expect(objective('a3_vara_huanay').requires).toBe('a3_vuelo');
    expect(objective('a3_auca').requires).toBe('a3_vara_huanay');
    const staffs = TAMBOTOCO.markers!.filter((m) => m.kind === 'staff');
    expect(staffs.map((m) => [m.from, m.sinks])).toEqual([
      ['a3_vara_colca', false],
      ['a3_vara_huanay', true],
    ]);
  });

  it('holds the next goal back while a scene of the legend is read', () => {
    const scenes: Record<string, string> = {
      a2_tambochacay: 't_cachi',
      a2_arco: 't_huanacaure',
      a2_valle: 't_valle',
      a2_piedra: 't_uchu',
      a3_piedra: 't_auca',
    };
    for (const [pause, id] of Object.entries(scenes)) {
      const effects = trigger(id).effects;
      expect(effects, id).toContainEqual(expect.objectContaining({ objectiveId: pause, state: 'activate' }));
      const reading = effects.reduce(
        (sum, fx) =>
          fx.type === 'dialogue' ? sum + dialogueSeconds({ name: '', text: fx.text, duration: fx.duration ?? 0 }) : sum,
        0,
      );
      const seconds = objective(pause).time! / CAMPAIGN_PACE;
      expect(reading, id).toBeGreaterThan(0);
      expect(seconds, `${id} is cut short`).toBeGreaterThanOrEqual(reading);
      expect(seconds, `${id} leaves the player waiting`).toBeLessThan(reading + 2);
    }
    expect(objective('a2_uchu').requires).toBe('a2_valle');
    expect(objective('a2_ofrenda').requires).toBe('a2_piedra');
  });

  it('can still be won from a match saved before the pauses existed', () => {
    for (const id of ['a2_arco', 'a2_valle', 'a2_piedra', 'a3_piedra']) {
      expect(objective(id).optional, id).toBe(true);
      // A prerequisite would make the load replay the scene, and with it the act that follows.
      expect(objective(id).requires, id).toBeUndefined();
    }
  });

  it('offers two choices, each with its cost on the button', () => {
    for (const [group, ids] of [
      ['cachi', ['a1_apartar', 'a1_honda']],
      ['golpe', ['a4_pronto', 'a4_cosecha']],
    ] as const) {
      const pair = TAMBOTOCO.objectives.filter((o) => o.group === group);
      expect(pair.map((o) => o.id)).toEqual(ids);
      for (const o of pair) expect(o.call?.hint, o.id).toBeTruthy();
    }
  });

  it('gives each valley ayllu its own conflict, in Sarmiento’s order', () => {
    expect(objective('a4_huallas').requires).toBe('a3_piedra');
    expect(trigger('t_huallas_huyen').effects).toContainEqual(
      expect.objectContaining({ type: 'withdraw', owner: 1, rout: true }),
    );
    // Copalimayta comes out and turns the party back to Huanaypata; it attacks his hamlet later.
    const sortie = trigger('t_avance').effects.find((fx) => fx.type === 'wave');
    if (sortie?.type !== 'wave') throw new Error('Copalimayta does not come out');
    expect(sortie.target).toEqual({ dx: TAMBOTOCO_HUANAYPATA.x, dz: TAMBOTOCO_HUANAYPATA.z });
    expect(sortie.units[0]?.tag).toBe('copalimayta');
    expect(objective('a4_asalto').pos).toEqual({ dx: TAMBOTOCO_SAUASERAY.x, dz: TAMBOTOCO_SAUASERAY.z });
    // The party can pay for a barracks and its slings: the valley has no mine for those goods.
    const goods = trigger('t_resiste').effects.find((fx) => fx.type === 'resources');
    expect(goods?.type === 'resources' && goods.amount.silver).toBeGreaterThanOrEqual(20);
    expect(TAMBOTOCO.resourceNames?.silver).toBe('Bienes de prestigio');
  });

  it('is covered by the performance gate, opening and founded Inticancha', () => {
    expect(pkg.scripts['bench:check']).toContain('--mission=m_tambotoco --assert');
    expect(pkg.scripts['bench:check']).toContain('--mission=m_tambotoco --stage=late --assert');
  });
});
