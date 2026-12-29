import { RELEASED_MISSIONS } from '../src/campaign/defs/campaigns';
import { describe, it, expect } from 'vitest';
import { Tutorial, hintReadingTime, tutorialText } from '../src/campaign/Tutorial';
import { DEFAULT_KEYMAP } from '../src/core/hotkeys';
import { TUTORIALS, tutorialForMission } from '../src/campaign/defs/tutorials';
import type { TutorialDef } from '../src/campaign/types';
import { BuildingKind, UnitKind } from '../src/core/types';

function stubGame() {
  return { buildings: new Map(), units: new Map() };
}

const base = { houses: 0, barracks: 0, soldiers: 0 };

describe('tutorial save compatibility', () => {
  it('writes the configured build keys instead of the defaults', () => {
    expect(tutorialText('pulsa {key:buildHouse}', { ...DEFAULT_KEYMAP, buildHouse: 'z' })).toBe('pulsa Z');
    expect(tutorialText('pulsa {key:buildFarm}', DEFAULT_KEYMAP)).toBe('pulsa G');
    expect(tutorialText('sin marcadores')).toBe('sin marcadores');
  });
  it('restores a save by step id after the step list changes', () => {
    const tutorial = new Tutorial(stubGame() as any, tutorialForMission('m1_caral')!);
    tutorial.applySave({
      idx: 0,
      stepId: 'pyramid',
      begun: true,
      finished: false,
      delay: 0,
      base,
    });
    expect(tutorial.toSave().stepId).toBe('pyramid');
  });

  it('refreshes the visible card when a save lands on another step', () => {
    const game = gameForSteps();
    const tutorial = new Tutorial(game as any, tutorialForMission('m1_caral')!);
    tutorial.update(0);
    tutorial.update(1.3);
    expect(game.hud.last).toContain('Selecciona a tus obreros');
    tutorial.applySave({ idx: 0, stepId: 'house', begun: true, finished: false, delay: 0, base });
    expect(game.hud.last).toContain('Vivienda');
    expect(game.hud.last).not.toContain('Selecciona a tus obreros');
  });

  it('does not resurrect the card for a finished tutorial', () => {
    const game = gameForSteps();
    const tutorial = new Tutorial(game as any, tutorialForMission('m1_caral')!);
    tutorial.update(0);
    tutorial.update(1.3);
    tutorial.applySave({ idx: 0, stepId: 'house', begun: true, finished: true, delay: 0, base });
    expect(game.hud.last).toBe('');
  });

  it('hides the card when the save says the tutorial has not begun', () => {
    const game = gameForSteps();
    const tutorial = new Tutorial(game as any, tutorialForMission('m1_caral')!);
    tutorial.update(0);
    tutorial.update(1.3);
    expect(game.hud.last).toContain('Selecciona a tus obreros');
    tutorial.applySave({ idx: 0, stepId: 'house', begun: false, finished: false, delay: 0, base });
    expect(game.hud.last).toBe('');
  });

  it('maps the legacy indices to the closest current step', () => {
    const tutorial = new Tutorial(stubGame() as any, tutorialForMission('m1_caral')!);
    // Legacy index 3 was the removed market step; the coast is its closest replacement.
    tutorial.applySave({ idx: 3, begun: true, finished: false, delay: 0, base });
    expect(tutorial.toSave().stepId).toBe('coast');
  });

  it('keeps the elapsed time of an informational step across save/load', () => {
    const def: TutorialDef = {
      steps: [
        { id: 'info', text: 'lee esto', check: { type: 'elapsed', seconds: 5 } },
        { id: 'select', text: 'selecciona', check: { type: 'selectUnit', unitKind: UnitKind.WORKER } },
      ],
    };
    const tutorial = new Tutorial(gameForSteps() as any, def);
    tutorial.applySave({ idx: 0, stepId: 'info', begun: true, finished: false, delay: 0, base });
    tutorial.update(0);
    tutorial.update(2);
    expect(tutorial.toSave().stepTime).toBeCloseTo(2, 6);

    const loaded = new Tutorial(gameForSteps() as any, def);
    loaded.applySave(tutorial.toSave());
    loaded.update(0);
    expect(loaded.toSave().stepId).toBe('info');
    loaded.update(3.1);
    expect(loaded.toSave().stepId).toBe('select');
  });

  it('advances a positioning step when a unit reaches the tagged entity', () => {
    const game = gameForSteps();
    game.buildings.set(10, {
      owner: 0,
      kind: 'fortress',
      dead: false,
      constructionComplete: true,
      tag: 'puerto',
      pos: { x: 0, z: 0 },
    } as never);
    game.units.set(1, { owner: 0, kind: 'rifleman', dead: false, pos: { x: 12, z: 0 } });
    const def: TutorialDef = {
      steps: [
        {
          id: 'battery',
          text: 'lleva fusileros a la batería',
          check: { type: 'unitNearEntity', entityTag: 'puerto', unitKind: UnitKind.RIFLEMAN, radius: 8 },
        },
        { id: 'next', text: 'siguiente', check: { type: 'elapsed', seconds: 1 } },
      ],
    };
    const tutorial = new Tutorial(game as any, def);
    tutorial.applySave({ idx: 0, stepId: 'battery', begun: true, finished: false, delay: 0, base });
    tutorial.update(0);
    tutorial.update(0.1);
    expect(tutorial.toSave().stepId).toBe('battery');

    game.units.get(1)!.pos = { x: 4, z: 0 };
    tutorial.update(0.1);
    expect(tutorial.toSave().stepId).toBe('next');
  });
});

function gameForSteps() {
  const hud = {
    last: '',
    showTutorialStep(text: string) {
      this.last = text;
    },
    highlightHud() {},
    clearHudHighlight() {},
    hideTutorial() {
      this.last = '';
    },
    folds: 0,
    foldTutorial() {
      this.folds++;
    },
    showToast() {},
    announceObjective() {},
  };
  return {
    hud,
    settings: { hotkeys: DEFAULT_KEYMAP },
    selectedUnits: [] as number[],
    units: new Map<number, { owner: number; kind: string; dead: boolean; pos: { x: number; z: number } }>(),
    buildings: new Map<number, { owner: number; kind: string; dead: boolean; constructionComplete: boolean }>(),
    resourceNodes: new Map<number, { kind: string; dead: boolean; pos: { x: number; z: number } }>(),
    landmark: { position: { x: 100, z: 30 } },
    siteCenter: { x: 100, z: 30 },
    getPaused: () => false,
    isCinematicActive: () => false,
    mission: {
      activeObjectives: [{}],
      getObjectiveState: () => 'activo',
      isAwaitingCall: (_id: string) => false,
    },
  };
}

function tutorialAt(game: ReturnType<typeof gameForSteps>, stepId: string): Tutorial {
  const tutorial = new Tutorial(game as any, tutorialForMission('m1_caral')!);
  tutorial.applySave({ idx: 0, stepId, begun: true, finished: false, delay: 0, base });
  return tutorial;
}

describe('tutorial checks', () => {
  it('folds a hint once it has been read, and opens the next one', () => {
    const game = gameForSteps();
    const tutorial = tutorialAt(game, 'select');
    tutorial.update(0.1);
    const text = game.hud.last;
    tutorial.update(hintReadingTime(text) - 1);
    expect(game.hud.folds).toBe(0);
    tutorial.update(1.1);
    tutorial.update(60);
    expect(game.hud.folds).toBe(1);
    expect(game.hud.last).toBe(text);

    game.units.set(1, { owner: 0, kind: UnitKind.WORKER, dead: false, pos: { x: 0, z: 0 } });
    game.selectedUnits = [1];
    tutorial.update(0.1);
    expect(game.hud.last).not.toBe(text);
    tutorial.update(100);
    expect(game.hud.folds).toBe(2);
  });

  it('advances when a worker is selected', () => {
    const game = gameForSteps();
    game.units.set(1, { owner: 0, kind: 'worker', dead: false, pos: { x: 0, z: 0 } });
    game.selectedUnits.push(1);
    const tutorial = tutorialAt(game, 'select');
    tutorial.update(0);
    tutorial.update(0);
    expect(tutorial.toSave().stepId).toBe('coast');
  });

  it('advances when a scout reaches a fishing ground', () => {
    const game = gameForSteps();
    game.units.set(1, { owner: 0, kind: 'scout', dead: false, pos: { x: 10, z: 10 } });
    game.resourceNodes.set(1, { kind: 'fishing', dead: false, pos: { x: 12, z: 10 } });
    const tutorial = tutorialAt(game, 'coast');
    tutorial.update(0);
    tutorial.update(0);
    expect(tutorial.toSave().stepId).toBe('house');
  });

  it('advances when a completed house is built', () => {
    const game = gameForSteps();
    game.buildings.set(1, { owner: 0, kind: 'house', dead: false, constructionComplete: true });
    const tutorial = tutorialAt(game, 'house');
    tutorial.update(0);
    tutorial.update(0);
    expect(tutorial.toSave().stepId).toBe('cane');
  });

  it('advances from the communal store to the pyramid construction', () => {
    const game = gameForSteps();
    game.buildings.set(1, { owner: 0, kind: 'mill', dead: false, constructionComplete: true });
    const tutorial = tutorialAt(game, 'storage');
    tutorial.update(0);
    tutorial.update(0);
    expect(tutorial.toSave().stepId).toBe('nets');
  });

  it('advances from the first materials to the construction supply step', () => {
    const game = gameForSteps();
    game.mission.getObjectiveState = () => 'completed';
    const tutorial = tutorialAt(game, 'pyramid');
    tutorial.update(0);
    tutorial.update(0);
    expect(tutorial.toSave().stepId).toBe('works');
  });

  it('finishes after its last step, the fair', () => {
    const game = gameForSteps();
    game.mission.getObjectiveState = () => 'completed';
    const tutorial = tutorialAt(game, 'fair');
    tutorial.update(0);
    tutorial.update(0);
    expect(tutorial.toSave().finished).toBe(true);
  });
});

describe('tutorial gates', () => {
  it('fills a missing markets baseline from older saves', () => {
    const tutorial = new Tutorial(stubGame() as any, tutorialForMission('m1_caral')!);
    tutorial.applySave({ idx: 0, stepId: 'select', begun: true, finished: false, delay: 0, base });
    expect(tutorial.toSave().base.markets).toBe(0);
  });

  it('advances when any objective in a strategic group is completed', () => {
    const game = gameForSteps();
    game.mission.activeObjectives = [
      { def: { group: 'victoria' }, state: 'activo' },
      { def: { group: 'victoria' }, state: 'activo' },
    ] as any;
    const def: TutorialDef = {
      steps: [
        {
          id: 'victory',
          text: 'Elige una ruta de victoria',
          check: { type: 'objectiveGroupCompleted', group: 'victoria' },
        },
      ],
    };
    const tutorial = new Tutorial(game as any, def);
    tutorial.applySave({ idx: 0, stepId: 'victory', begun: true, finished: false, delay: 0, base });
    tutorial.update(0);
    expect(tutorial.toSave().finished).toBe(false);
    game.mission.activeObjectives = [
      { def: { group: 'victoria' }, state: 'completed' },
      { def: { group: 'victoria' }, state: 'activo' },
    ] as any;
    tutorial.update(0);
    expect(tutorial.toSave().finished).toBe(true);
  });

  it('waits for a gated step instead of silently skipping it', () => {
    const game = gameForSteps();
    let state = 'activo';
    game.mission.getObjectiveState = () => state;
    const def: TutorialDef = {
      steps: [
        {
          id: 'gated',
          text: 'Paso condicionado',
          gateObjective: 'obj',
          check: { type: 'objectiveCompleted', objectiveId: 'obj' },
        },
      ],
    };
    const tutorial = new Tutorial(game as any, def);
    tutorial.update(2);
    expect(game.hud.last).toBe('Paso condicionado');
    state = 'pendiente';
    tutorial.update(0);
    expect(game.hud.last).toBe('');
    state = 'activo';
    tutorial.update(0);
    expect(game.hud.last).toBe('Paso condicionado');
    state = 'completed';
    tutorial.update(0);
    expect(tutorial.toSave().finished).toBe(true);
  });

  it('shows the start-the-works tip while the work turn only waits for the button', () => {
    const game = gameForSteps();
    const states: Record<string, string> = { stock: 'activo', works: 'pendiente', later: 'activo' };
    let callable = false;
    game.mission.getObjectiveState = ((id: string) => states[id] ?? 'pendiente') as () => string;
    game.mission.isAwaitingCall = (id: string) => callable && id === 'works';
    const def: TutorialDef = {
      steps: [
        {
          id: 'stock',
          text: 'reúne',
          gateObjective: 'stock',
          check: { type: 'objectiveCompleted', objectiveId: 'stock' },
        },
        {
          id: 'works',
          text: 'pulsa «Iniciar construcción»',
          gateObjective: 'works',
          check: { type: 'objectiveCompleted', objectiveId: 'works' },
        },
        {
          id: 'later',
          text: 'después',
          gateObjective: 'later',
          check: { type: 'objectiveCompleted', objectiveId: 'later' },
        },
      ],
    };
    const tutorial = new Tutorial(game as any, def);
    tutorial.update(0);
    tutorial.update(1.3);
    expect(game.hud.last).toBe('reúne');
    // The stockpile is in: the card offers the button, the objective itself is still pending.
    states.stock = 'completed';
    callable = true;
    for (let i = 0; i < 4; i++) tutorial.update(0.5);
    expect(tutorial.toSave().stepId).toBe('works');
    expect(game.hud.last).toBe('pulsa «Iniciar construcción»');
  });

  it('shows the remapped build key in the step text', () => {
    const game = gameForSteps() as any;
    game.settings = { hotkeys: { ...DEFAULT_KEYMAP, buildHouse: 'z' } };
    const tutorial = tutorialAt(game, 'house');
    tutorial.update(0);
    expect(game.hud.last).toContain('Z');
    expect(game.hud.last).not.toContain('{key:');
  });
});

it('walks the player through the canal gate in Caral', () => {
  const canal = tutorialForMission('m1_caral')!.steps.find((step) => step.id === 'canal');
  expect(canal?.gateObjective).toBe('a2_canal');
  expect(canal?.check).toMatchObject({ type: 'objectiveCompleted', objectiveId: 'a2_canal' });
});

describe('tutorial build baselines', () => {
  it('bases every build step on its own building kind', () => {
    const baseline = new Map([
      [BuildingKind.HOUSE, 'houses'],
      [BuildingKind.BARRACKS, 'barracks'],
      [BuildingKind.FARM, 'farms'],
      [BuildingKind.MILL, 'mills'],
      [BuildingKind.MARKET, 'markets'],
    ]);
    for (const [missionId, def] of Object.entries(TUTORIALS)) {
      for (const step of def.steps) {
        if (step.check.type !== 'build') continue;
        expect(step.check.baseline, `${missionId}/${step.id}`).toBe(baseline.get(step.check.buildingKind));
      }
    }
  });
});

describe('tutorial steps left behind', () => {
  const def: TutorialDef = {
    steps: [
      { id: 'scout', text: 'lleva el explorador', check: { type: 'reachFishing', radius: 16 } },
      {
        id: 'side',
        text: 'avituallamiento',
        gateObjective: 'side',
        check: { type: 'objectiveCompleted', objectiveId: 'side' },
      },
      {
        id: 'valley',
        text: 'remonta el río',
        gateObjective: 'valley',
        check: { type: 'objectiveCompleted', objectiveId: 'valley' },
      },
    ],
  };
  const withStates = (states: Record<string, string>) => {
    const game = gameForSteps();
    game.mission.getObjectiveState = ((id: string) => states[id] ?? 'pendiente') as () => string;
    return game;
  };

  it('jumps to the step whose goal turned active while the current tip waited', () => {
    const states: Record<string, string> = { side: 'activo' };
    const game = withStates(states);
    const tutorial = new Tutorial(game as any, def);
    tutorial.update(0);
    tutorial.update(1.3);
    tutorial.update(0.1);
    expect(game.hud.last).toBe('lleva el explorador');
    // The player fished without the scout: the valley goal is now active, the scout tip is behind.
    states.valley = 'activo';
    tutorial.update(0.1);
    expect(tutorial.toSave().stepId).toBe('valley');
    expect(game.hud.last).toBe('remonta el río');
  });

  it('keeps the tip while a goal that was already active runs alongside it', () => {
    const game = withStates({ side: 'activo' });
    const tutorial = new Tutorial(game as any, def);
    tutorial.update(0);
    tutorial.update(1.3);
    for (let i = 0; i < 5; i++) tutorial.update(0.5);
    expect(tutorial.toSave().stepId).toBe('scout');
  });
});

describe('tutorial policy', () => {
  // The missions that open a campaign teach the basics, since any campaign can be played first.
  const openers = new Set(['m1_caral', 'm_tambotoco', 'm_lima', 'm_junta_cusco', 'm_tarapaca']);

  it('gives every released mission an advisor and a first step shown at the start', () => {
    for (const mission of RELEASED_MISSIONS) {
      const tutorial = tutorialForMission(mission.id);
      expect(tutorial, `${mission.id} tutorial`).toBeDefined();
      expect(tutorial!.advisor?.name, `${mission.id} advisor`).toBeTruthy();
      expect(tutorial!.steps.length, `${mission.id} steps`).toBeGreaterThanOrEqual(2);
      expect(tutorial!.steps[0]!.gateObjective, `${mission.id} first step`).toBeUndefined();
    }
  });

  it('teaches the selection basics only in the missions that open a campaign', () => {
    for (const mission of RELEASED_MISSIONS) {
      const basics = tutorialForMission(mission.id)!.steps.filter((step) =>
        /^(Selecciona a|Arrastra un recuadro)/.test(step.text),
      );
      if (!openers.has(mission.id)) expect(basics, `${mission.id} repeats the basics`).toEqual([]);
    }
  });

  it('asks the player to select a unit kind the mission gives at the start', () => {
    // Chimú once asked for a rifleman while Túpac Yupanqui is an Inca warrior: the step never completed and
    // hid the rest of the advice.
    for (const mission of RELEASED_MISSIONS) {
      const kinds = new Set<string>((mission.start.units ?? []).map((u) => u.kind));
      kinds.add(UnitKind.WORKER);
      for (const step of tutorialForMission(mission.id)!.steps) {
        if (step.check.type === 'selectUnit' || (step.check.type === 'unitNearEntity' && step.check.unitKind))
          expect(kinds.has(step.check.unitKind!), `${mission.id}/${step.id} ${step.check.unitKind}`).toBe(true);
      }
    }
  });

  it('gates every step on an objective of its own mission', () => {
    for (const mission of RELEASED_MISSIONS) {
      const ids = new Set(mission.objectives.map((o) => o.id));
      for (const step of tutorialForMission(mission.id)!.steps) {
        if (step.gateObjective) expect(ids.has(step.gateObjective), `${mission.id}/${step.id} gate`).toBe(true);
        if ('objectiveId' in step.check)
          expect(ids.has(step.check.objectiveId), `${mission.id}/${step.id} check`).toBe(true);
      }
    }
  });

  it('keeps Caral’s story and its controls apart', () => {
    const mission = RELEASED_MISSIONS.find((m) => m.id === 'm1_caral')!;
    const tutorial = tutorialForMission('m1_caral')!;
    expect(tutorial.advisor?.name).not.toBe(mission.narrator);
    const story = mission.triggers!.flatMap((tr) => tr.effects.flatMap((e) => (e.type === 'dialogue' ? [e.text] : [])));
    expect(story.length).toBeGreaterThan(20);
    for (const text of story)
      expect(text).not.toMatch(/\bclic\b|pulsa|selecci[oó]na|botón|\bpanel\b|\bficha\b|círculo dorado|en el juego/i);
    // What the story no longer says is taught here, each when its goal opens.
    const taught = tutorial.steps.map((step) => step.text).join(' ');
    for (const control of [
      'Ampliar la huaca',
      'compuerta',
      'Redes de Algodón',
      'Intercambio Interregional',
      'Iniciar construcción',
      'Shicras',
      'Sacerdote',
      'Planificación con Maquetas',
      'Convocar asamblea',
    ])
      expect(taught, control).toContain(control);
  });
});
