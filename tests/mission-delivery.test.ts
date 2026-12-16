import { describe, it, expect } from 'vitest';
import { Mission } from '../src/campaign/Mission';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { Era } from '../src/core/types';
import type { MissionDef, ObjState } from '../src/campaign/types';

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
  /** A tiny craft chain: two work turns produce the basket one field card hands over. */
  const CRAFT: MissionDef = {
    ...MOCHE,
    id: 'test_craft',
    objectives: [
      { id: 'clay', kind: 'hold', time: 1, yields: { good: 'ceramica' }, title: 'clay' },
      { id: 'cloth', kind: 'hold', time: 1, yields: { good: 'textil' }, title: 'cloth' },
      {
        id: 'hand',
        kind: 'deliver',
        goods: { ceramica: 1, textil: 1 },
        count: 1,
        heritageId: 'moche_nucleo_urbano',
        title: 'hand',
      },
      {
        id: 'hand2',
        kind: 'deliver',
        goods: { ceramica: 1, textil: 1 },
        count: 1,
        heritageId: 'moche_plaza',
        title: 'hand2',
      },
    ],
    triggers: [],
  };
  function crafted(states: Record<string, ObjState>): Mission {
    const mission = new Mission(stubGame(), CRAFT, () => {});
    const save = mission.toSave();
    mission.applySave({ ...save, objState: save.objState.map(([id, st]) => [id, states[id] ?? st]) });
    return mission;
  }

  it('refuses a craft hand-over until every workshop good exists', () => {
    const mission = crafted({ clay: 'completed', hand: 'activo' });
    expect(mission.craftedGoods()).toEqual(new Map([['ceramica', 1]]));
    expect(mission.basketShortfall({ ceramica: 1, textil: 1 })).toEqual([{ good: 'textil', have: 0, need: 1 }]);
    expect(mission.recordGoodsDelivery('hand')).toBe(0);
    expect(mission.getObjectiveState('hand')).toBe('activo');
  });

  it('hands a craft basket over once and keeps it across save/restore', () => {
    const mission = crafted({ clay: 'completed', cloth: 'completed', hand: 'activo', hand2: 'activo' });
    expect(mission.recordGoodsDelivery('hand')).toBe(1);
    expect(mission.getObjectiveState('hand')).toBe('completed');
    // The basket is spent: a second hand-over of the same batch cannot pay another objective.
    expect(mission.recordGoodsDelivery('hand')).toBe(0);
    expect(mission.recordGoodsDelivery('hand2')).toBe(0);
    expect(mission.craftedGoods()).toEqual(new Map());
    expect(mission.producedGoods()).toEqual(
      new Map([
        ['ceramica', 1],
        ['textil', 1],
      ]),
    );

    const loaded = new Mission(stubGame(), CRAFT, () => {});
    loaded.applySave(mission.toSave());
    expect(loaded.craftedGoods()).toEqual(new Map());
    expect(loaded.recordGoodsDelivery('hand2')).toBe(0);
  });

  it('drops the raw-material progress an older save carried on a craft hand-over', () => {
    const mission = crafted({ clay: 'completed', hand: 'activo' });
    const save = mission.toSave();
    save.delivered = [['hand', 100]];
    const loaded = new Mission(stubGame(), CRAFT, () => {});
    loaded.applySave(save);
    expect(new Map(loaded.toSave().delivered ?? []).get('hand')).toBe(0);
  });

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

  it('m3 exchanges goods with a caravan circuit and a craft hand-over at the core', () => {
    // The caravan arrival really unloads from the player's stores.
    const supplies = MOCHE.objectives.filter((o) => o.kind === 'supply');
    expect(supplies.length).toBeGreaterThanOrEqual(1);
    for (const supply of supplies) {
      expect(supply.from, supply.id).toBeDefined();
      expect(supply.amount, supply.id).toBeGreaterThan(0);
      expect(supply.resource, supply.id).toBeDefined();
    }
    // The craft goods are handed over at the urban core, not conjured by a hold.
    const handOver = MOCHE.objectives.find((o) => o.kind === 'deliver');
    expect(handOver?.heritageId).toBe('moche_nucleo_urbano');
    // The basket is the workshops' products, not a raw resource: no clay is handed over as craft goods.
    expect(handOver?.resource).toBeUndefined();
    expect(handOver?.goods).toEqual({ ceramica: 1, textil: 1, metal: 1 });
    // Silver is only a workshop material here, not the exchange currency.
    expect(MOCHE.startingResources.silver).toBeLessThanOrEqual(320);
    expect(MOCHE.triggers.some((tr) => tr.id === 't_declive')).toBe(false);
  });

  it('keeps two hand-overs at different heritages independent', () => {
    // The two heritages keep the deliveries separate: the optional at the plaza completes without
    // winning or crediting the required; the required at the core then wins.
    const SPLIT: MissionDef = {
      ...DELIVERY,
      id: 'test_split',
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
