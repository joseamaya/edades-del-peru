import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { insideSiteBlocker } from '../src/model/defs/sites';
import { standsIn } from '../src/model/defs/sitePhases';
import {
  CHIMU_INTAKE,
  CHIMU_CIUDADELA_GATE,
  CHIMU_CITY_LAYOUT,
  CHIMU_CREWS,
  CHIMU_DAM,
  CHIMU_PHASE_PLAN,
  CHIMU_TAMBO,
  CHIMU_TAMBO_GATE,
  chimuCityBlockers,
} from '../src/model/defs/mocheChimuCity';
import { UnitKind } from '../src/core/types';

const m6 = MISSIONS.find((m) => m.id === 'm6_chimu_inca')!;
const objective = (id: string) => m6.objectives.find((o) => o.id === id)!;
const phasesSet = m6.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'site_phase' ? [e.phase] : [])));
const standing = (asset: string, phase: string) =>
  CHIMU_CITY_LAYOUT.some(
    (p) => standsIn(p.since, p.until, phase, CHIMU_PHASE_PLAN) && (p.phaseAssets?.[phase] ?? p.asset) === asset,
  );

describe('La Guerra del Norte: Chan Chan and the Inca order', () => {
  it('moves the site through the Chimú city, the bank, the works and the Inca centre', () => {
    expect(CHIMU_PHASE_PLAN.phases).toEqual(['chimor', 'dam', 'inca_works', 'inca_admin']);
    expect(phasesSet).toEqual(['dam', 'inca_works', 'inca_admin']);
    // The crew's heaps stand at the intake until the bank replaces them.
    expect(standing('dam_works', 'chimor')).toBe(true);
    expect(standing('dam_works', 'dam')).toBe(false);
    expect(standing('dam', 'chimor')).toBe(false);
    expect(standing('dam', 'inca_admin')).toBe(true);
    // The Inca centre goes up only after the capitulation, and stands finished at the end.
    expect(standing('inca_tambo_works', 'dam')).toBe(false);
    expect(standing('inca_tambo_works', 'inca_works')).toBe(true);
    expect(standing('inca_tambo', 'inca_admin')).toBe(true);
    // The ciudadela stands throughout.
    for (const phase of CHIMU_PHASE_PLAN.phases) expect(standing('ciudadela_gate', phase), phase).toBe(true);
    for (const crew of Object.values(CHIMU_CREWS)) {
      for (const phase of Object.keys(crew.phases)) expect(CHIMU_PHASE_PLAN.phases).toContain(phase);
    }
  });

  it('ships the new north-coast kit pieces', () => {
    for (const asset of [
      'ciudadela_wall',
      'ciudadela_gate',
      'depositos',
      'dam_works',
      'dam',
      'inca_tambo_works',
      'inca_tambo',
    ]) {
      for (const lod of [0, 1]) {
        expect(fs.existsSync(`src/assets/architecture/moche/moche_${asset}_lod${lod}.glb`), `${asset} LOD${lod}`).toBe(
          true,
        );
      }
    }
  });

  it('keeps the work points reachable: the intake, the centre doorway and the ciudadela doorway', () => {
    const blockers = chimuCityBlockers();
    const open = (x: number, z: number, phase: string) =>
      !blockers.some((b) => standsIn(b.since, b.until, phase, CHIMU_PHASE_PLAN) && insideSiteBlocker(b, x, z, 0.8));
    for (const phase of CHIMU_PHASE_PLAN.phases) {
      expect(open(CHIMU_INTAKE.x, CHIMU_INTAKE.z, phase), `intake in ${phase}`).toBe(true);
      expect(open(CHIMU_TAMBO_GATE.x, CHIMU_TAMBO_GATE.z, phase), `centre doorway in ${phase}`).toBe(true);
      // The single doorway of the ciudadela stays a passage through the north wall.
      expect(open(CHIMU_CIUDADELA_GATE.x, CHIMU_CIUDADELA_GATE.z, phase), `ciudadela doorway in ${phase}`).toBe(true);
    }
    expect(open(CHIMU_CIUDADELA_GATE.x - 6, CHIMU_CIUDADELA_GATE.z, 'chimor'), 'the north wall blocks').toBe(false);
    expect(open(CHIMU_TAMBO.x, CHIMU_TAMBO.z, 'inca_works'), 'the centre blocks once it stands').toBe(false);
    expect(open(CHIMU_TAMBO.x, CHIMU_TAMBO.z, 'dam'), 'the centre ground is open before').toBe(true);
    expect(open(CHIMU_DAM.x, CHIMU_DAM.z, 'dam'), 'the bank blocks the canal').toBe(false);
  });

  it('plays four acts: Paramonga, the canal bank, the capitulation and the Inca centre', () => {
    expect(objective('a2_piedra')).toMatchObject({
      kind: 'deliver',
      heritageId: 'chimu_canal',
      requires: 'obj_avanzar',
    });
    expect(objective('a2_dique')).toMatchObject({ kind: 'hold', requires: 'a2_piedra', afterPhase: 'dam' });
    expect(objective('a2_dique').consume?.resource).toBe('food');
    expect(objective('obj_canal')).toMatchObject({ kind: 'canal_closed', requires: 'a2_dique' });
    // Whoever stood in the work turn's circle can close the gate without being sent anywhere else.
    expect(objective('obj_canal')!.pos).toEqual(objective('a2_dique')!.pos);
    expect(objective('obj_canal')!.radius!).toBeGreaterThan(objective('a2_dique')!.radius!);
    expect(objective('a2_defensa')).toMatchObject({ kind: 'hold', requires: 'obj_canal', clearEnemies: true });
    expect(objective('obj_rendicion').requires).toBe('a2_defensa');
    expect(objective('a4_orfebres')).toMatchObject({ kind: 'deliver', resource: 'silver', requires: 'obj_rendicion' });
    expect(objective('a4_trazo')).toMatchObject({ requires: 'obj_rendicion', afterPhase: 'inca_works' });
    expect(objective('a4_adobes')).toMatchObject({ kind: 'deliver', heritageId: 'chimu_tambo', count: 200 });
    expect(objective('a4_obra')).toMatchObject({ kind: 'hold', requires: 'a4_adobes', afterPhase: 'inca_admin' });
    // The gate only answers once the bank stands, and the column that answers the cut marches on the bank.
    expect(m6.layout?.canal?.lockedUntilObjective).toBe('obj_canal');
    const counter = m6.triggers.find((t) => t.id === 't_wave_1')!;
    expect(counter.condition).toMatchObject({ type: 'objective', objectiveId: 'obj_canal', state: 'completed' });
    expect(counter.effects.some((e) => e.type === 'wave')).toBe(true);
    // Chan Chan capitulates into a truce before the Inca centre is built.
    const surrender = m6.triggers.find((t) => t.id === 't_rendicion')!;
    expect(surrender.effects.some((e) => e.type === 'truce')).toBe(true);
    expect(m6.enemy.attacks).toBe(false);
    // The workers who follow the army carry the stone; the silver and stone come from the valley.
    expect(m6.start?.units?.some((u) => u.kind === UnitKind.WORKER)).toBe(true);
    expect(m6.startingResources?.stone).toBeLessThan(150);
    expect(m6.startingResources?.silver).toBeLessThan(200);
  });
});
