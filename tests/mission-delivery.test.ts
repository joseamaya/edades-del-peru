import { describe, it, expect } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { Era } from '../src/core/types';
import type { MissionDef } from '../src/campaign/types';

const MOCHE = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
const WARI = MISSIONS.find((m) => m.id === 'm4_wari')!;

function stubGame() {
  return {
    players: [
      { resources: { food: 0, wood: 0, silver: 0, stone: 0 }, era: Era.REGIONAL_STATES, techs: new Set<string>() },
    ],
    units: new Map<number, unknown>(),
    buildings: new Map<number, unknown>(),
    showToast: () => {},
    hud: {
      showToast: () => {},
      announceObjective: () => {},
      showDialogue: () => {},
      showActCard: () => {},
      isMissionCardOpen: () => false,
    },
    audio: { uiClick: () => {} },
    camera: { focusOn: () => {} },
    rng: { float: () => 0.5 },
    resolveMissionPoint: () => ({ x: 0, z: 0 }),
    isHeritageVisited: () => false,
    getVisitedHeritage: () => [],
    setVisitedHeritage: () => {},
    setSitePhase: () => {},
    sitePhasePlan: { phases: [], initial: 'none' },
    isCinematicActive: () => false,
    getPaused: () => false,
    hasBuildings: () => true,
  } as any;
}

/** Two hand-over goals at the same monument plus one at another, with no triggers in the way. */
const DELIVERY: MissionDef = {
  ...MOCHE,
  id: 'test_delivery',
  objectives: [
    { id: 'req', kind: 'deliver', resource: 'silver', count: 100, heritageId: 'moche_nucleo_urbano', title: 'req' },
    {
      id: 'opt',
      kind: 'deliver',
      resource: 'silver',
      count: 150,
      optional: true,
      heritageId: 'moche_nucleo_urbano',
      title: 'opt',
    },
    { id: 'other', kind: 'deliver', resource: 'silver', count: 100, heritageId: 'moche_plaza', title: 'other' },
  ],
  triggers: [],
};

describe('mission deliveries', () => {
  it('credits the required and optional hand-over at the same heritage with one load', () => {
    const mission = new Mission(stubGame(), DELIVERY, () => {});
    expect(mission.recordDelivery('silver', 50, undefined, 'moche_nucleo_urbano')).toBe(50);
    let delivered = new Map(mission.toSave().delivered ?? []);
    expect(delivered.get('req')).toBe(50);
    expect(delivered.get('opt')).toBe(50);
    // A different monument does not receive the same load.
    expect(delivered.get('other')).toBeUndefined();

    mission.recordDelivery('silver', 50, undefined, 'moche_nucleo_urbano');
    delivered = new Map(mission.toSave().delivered ?? []);
    expect(mission.getObjectiveState('req')).toBe('completed');
    expect(delivered.get('opt')).toBe(100);

    mission.recordDelivery('silver', 50, undefined, 'moche_nucleo_urbano');
    expect(mission.getObjectiveProgress('opt')?.current).toBe(150);
    expect(mission.getObjectiveState('opt')).toBe('completed');
    expect(mission.won, 'the optional alone never wins').toBeNull();
  });

  it('m3 keeps the 400 optional at the plaza, reachable before the 250 required at the core', () => {
    const objectives = MOCHE.objectives;
    const required = objectives.find((o) => o.id === 'obj_intercambio')!;
    const optional = objectives.find((o) => o.id === 'bonus_intercambio')!;
    expect(required.heritageId).toBe('moche_nucleo_urbano');
    expect(optional.heritageId).toBe('moche_plaza');
    expect(required.count).toBe(250);
    expect(optional.optional).toBe(true);
    expect(optional.count).toBe(400);
    expect(required.requiresAll).toEqual(['a4_metalurgia', 'a4_feria']);
    expect(objectives.some((o) => o.id === 'obj_cierre')).toBe(false);
    expect(MOCHE.triggers.some((tr) => tr.id === 't_cierre')).toBe(false);
    expect(MOCHE.startingResources.silver).toBeLessThanOrEqual(100);
    expect(MOCHE.triggers.some((tr) => tr.id === 't_declive')).toBe(false);

    // The two heritages keep the deliveries separate: 400 at the plaza completes the optional without
    // winning or crediting the required; 250 at the core then wins.
    const SPLIT: MissionDef = {
      ...MOCHE,
      id: 'test_m3_split',
      objectives: [
        {
          id: 'req',
          kind: 'deliver',
          resource: 'silver',
          count: 250,
          heritageId: 'moche_nucleo_urbano',
          title: 'req',
        },
        {
          id: 'opt',
          kind: 'deliver',
          resource: 'silver',
          count: 400,
          optional: true,
          heritageId: 'moche_plaza',
          title: 'opt',
        },
      ],
      triggers: [],
    };
    const mission = new Mission(stubGame(), SPLIT, () => {});
    expect(mission.recordDelivery('silver', 400, undefined, 'moche_plaza')).toBe(400);
    expect(mission.getObjectiveState('opt')).toBe('completed');
    expect(mission.getObjectiveState('req')).toBe('activo');
    expect(mission.won, 'the optional alone never wins').toBeNull();
    mission.recordDelivery('silver', 250, undefined, 'moche_nucleo_urbano');
    expect(mission.getObjectiveState('req')).toBe('completed');
    expect(mission.won).toBe(true);
  });

  it('drops the Wari decline timer and calls it an expansive state', () => {
    expect(WARI.triggers.some((tr) => tr.id === 't_declive')).toBe(false);
  });
});
