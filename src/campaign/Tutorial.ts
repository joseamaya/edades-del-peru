import type { MissionContext } from './MissionContext';
import { BuildingKind, UnitKind } from '../core/types';
import { t } from '../i18n';
import { DEFAULT_KEYMAP, keyFor, type HotkeyAction, type HotkeyMap } from '../core/hotkeys';
import { distance2D } from '../util/math';
import type { TutorialSave, TutorialBase } from '../game/saveTypes';
import type { TutorialDef, TutorialStepDef } from './types';

/**
 * Replace `{key:action}` placeholders with the player's current binding. Tutorial steps name the
 * configured key, not the default one (issue 387).
 */
export function tutorialText(text: string, hotkeys: HotkeyMap = DEFAULT_KEYMAP): string {
  return text.replace(/\{key:(\w+)\}/g, (placeholder, action: string) => {
    if (!(action in DEFAULT_KEYMAP)) return placeholder;
    const key = keyFor(action as HotkeyAction, hotkeys);
    if (!key) return placeholder;
    return key === ' ' ? '␣' : key.toUpperCase();
  });
}

/** Seconds a hint stays open: time to read it twice, and never a glance. Then only its header is left. */
export function hintReadingTime(text: string): number {
  return Math.max(14, text.length / 8);
}

/**
 * Data-driven guided tutorial. It observes the game state and advances when the
 * player performs each action. It is independent of mission objectives and
 * respects the «Pistas» setting.
 */
export class Tutorial {
  private game: MissionContext;
  private pasos: TutorialStepDef[];
  private advisor: TutorialDef['advisor'];
  private idx = 0;
  private begun = false;
  private finished = false;
  private delay = 0;
  private visible = false;
  /** Time the current step has been on screen, for informational `elapsed` steps. */
  private stepTime = 0;
  /** Seconds left before the open hint folds; null once it has. */
  private foldIn: number | null = null;
  /** The step whose starting goals `stepGates` holds, and the later steps' goals already active then. */
  private stepGatesAt = -1;
  private stepGates = new Set<string>();
  private base: TutorialBase;

  constructor(game: MissionContext, def: TutorialDef) {
    this.game = game;
    const countB = (kind: BuildingKind): number =>
      [...game.buildings.values()].filter((b) => b.owner === 0 && b.kind === kind && !b.dead).length;
    const countU = (kind: UnitKind): number =>
      [...game.units.values()].filter((u) => u.owner === 0 && u.kind === kind && !u.dead).length;
    this.base = {
      houses: countB(BuildingKind.HOUSE),
      barracks: countB(BuildingKind.BARRACKS),
      soldiers: countU(UnitKind.SOLDIER),
      farms: countB(BuildingKind.FARM),
      mills: countB(BuildingKind.MILL),
      markets: countB(BuildingKind.MARKET),
    };
    this.pasos = def.steps;
    this.advisor = def.advisor;
  }

  /** Advance the tutorial; shown after the briefing closes and the match resumes. */
  update(dt: number): void {
    if (this.finished) return;
    if (this.game.isCinematicActive()) {
      if (this.visible) this.game.hud.hideTutorial();
      this.visible = false;
      return;
    }
    if (!this.begun) {
      if (this.game.getPaused() || !this.game.mission || this.game.mission.activeObjectives.length === 0) return;
      this.delay += dt;
      if (this.delay < 1.2) return;
      this.begun = true;
      this.show();
      return;
    }
    if (this.skipStale()) {
      this.stepTime = 0;
      this.show();
      return;
    }
    const paso = this.pasos[this.idx];
    if (!this.gateOpen(paso)) {
      if (this.visible) this.game.hud.hideTutorial();
      this.visible = false;
      return;
    }
    if (!this.visible) {
      this.show();
      return;
    }
    this.stepTime += dt;
    if (this.foldIn !== null && (this.foldIn -= dt) <= 0) {
      this.foldIn = null;
      this.game.hud.foldTutorial();
    }
    if (this.checkStep(paso)) {
      this.idx++;
      this.stepTime = 0;
      if (this.idx >= this.pasos.length) {
        this.finish();
        return;
      }
      this.show();
    }
  }

  private countBuilt(kind: BuildingKind): number {
    return [...this.game.buildings.values()].filter(
      (b) => b.owner === 0 && b.kind === kind && b.constructionComplete && !b.dead,
    ).length;
  }

  private checkStep(paso: TutorialStepDef): boolean {
    const game = this.game;
    switch (paso.check.type) {
      case 'selectUnit': {
        const kind = paso.check.unitKind;
        return game.selectedUnits.some((id) => {
          const unit = game.units.get(id);
          return unit?.owner === 0 && unit.kind === kind;
        });
      }
      case 'reachFishing': {
        const radius = paso.check.radius;
        const scouts = [...game.units.values()].filter((u) => u.owner === 0 && !u.dead && u.kind === UnitKind.SCOUT);
        const fish = [...game.resourceNodes.values()].filter((n) => n.kind === 'fishing' && !n.dead);
        return scouts.some((u) => fish.some((n) => distance2D(u.pos.x, u.pos.z, n.pos.x, n.pos.z) < radius));
      }
      case 'build': {
        const baseline = this.base[paso.check.baseline] ?? 0;
        return this.countBuilt(paso.check.buildingKind) > baseline;
      }
      case 'objectiveCompleted':
        return game.mission?.getObjectiveState(paso.check.objectiveId) === 'completed';
      case 'objectiveGroupCompleted': {
        const group = paso.check.group;
        return (
          game.mission?.activeObjectives.some(({ def, state }) => def.group === group && state === 'completed') ?? false
        );
      }
      case 'elapsed':
        return this.stepTime >= paso.check.seconds;
      case 'unitNearEntity': {
        const check = paso.check;
        const target = [...game.units.values(), ...game.buildings.values()].find(
          (e) => e.tag === check.entityTag && !e.dead,
        );
        if (!target) return false;
        const kind = check.unitKind;
        return [...game.units.values()].some(
          (u) =>
            u.owner === 0 &&
            !u.dead &&
            (!kind || u.kind === kind) &&
            distance2D(u.pos.x, u.pos.z, target.pos.x, target.pos.z) < check.radius,
        );
      }
      case 'approachSite': {
        const landmark = game.landmark;
        if (!landmark) return false;
        const target = game.siteCenter ?? { x: landmark.position.x, z: landmark.position.z };
        const unitKind = paso.check.unitKind;
        const radius = paso.check.radius;
        const units = [...game.units.values()].filter(
          (u) => u.owner === 0 && !u.dead && (!unitKind || u.kind === unitKind),
        );
        return units.some((u) => distance2D(u.pos.x, u.pos.z, target.x, target.z) < radius);
      }
      default:
        return false;
    }
  }

  /**
   * Move past a step the mission has left behind, as a campaign advisor does: when the player reached a
   * later goal another way (fished without the scout, say), the current tip would never be met and would
   * hide every one after it. The tutorial jumps to the first later step whose goal turned active while this
   * one was waiting, or to any later step with an active goal once this step's own goal is over. Goals
   * already active when the step began do not count: they run alongside it (Túpac Amaru's supply goal).
   */
  private skipStale(): boolean {
    const mission = this.game.mission;
    const paso = this.pasos[this.idx];
    if (!mission || !paso) return false;
    const state = (id: string) => this.gateState(id);
    const later = this.pasos.slice(this.idx + 1).map((step) => step.gateObjective);
    if (this.stepGatesAt !== this.idx) {
      this.stepGatesAt = this.idx;
      this.stepGates = new Set(later.filter((gate): gate is string => !!gate && state(gate) === 'activo'));
      return false;
    }
    if (paso.gateObjective && state(paso.gateObjective) === 'pendiente') return false;
    const own = paso.gateObjective ? state(paso.gateObjective) : undefined;
    const ownOver = own === 'completed' || own === 'failed';
    if (own === 'activo') return false;
    for (let k = 0; k < later.length; k++) {
      const gate = later[k];
      if (gate && state(gate) === 'activo' && (ownOver || !this.stepGates.has(gate))) {
        this.idx += k + 1;
        return true;
      }
    }
    return false;
  }

  /**
   * A goal's state as the tutorial reads it: a work turn that only waits for «Iniciar construcción» counts as
   * under way, so the tip that explains the button shows before the player has found it.
   */
  private gateState(id: string): string {
    const mission = this.game.mission;
    if (!mission) return 'pendiente';
    const state = mission.getObjectiveState(id);
    return state === 'pendiente' && mission.isAwaitingCall(id) ? 'activo' : state;
  }

  private gateOpen(paso: TutorialStepDef): boolean {
    if (!paso.gateObjective) return true;
    return this.gateState(paso.gateObjective) !== 'pendiente';
  }

  private show(): void {
    const paso = this.pasos[this.idx];
    if (!paso || !this.gateOpen(paso)) {
      this.visible = false;
      this.game.hud.hideTutorial();
      return;
    }
    this.visible = true;
    const text = tutorialText(paso.text, this.game.settings.hotkeys);
    this.foldIn = hintReadingTime(text);
    this.game.hud.showTutorialStep(text, this.idx, this.pasos.length, () => this.finish(true), this.advisor);
    if (paso.highlight) this.game.hud.highlightHud(paso.highlight);
    else this.game.hud.clearHudHighlight();
  }

  private finish(skipped = false): void {
    if (this.finished) return;
    this.finished = true;
    this.visible = false;
    this.game.hud.hideTutorial();
    if (skipped) {
      const key = keyFor('objectives', this.game.settings.hotkeys).toUpperCase();
      this.game.hud.showToast(t('hud.tutorial.skipped', { key }), 'info');
    } else this.game.hud.showToast(t('hud.tutorial.done'), 'success');
  }

  /** Snapshot the tutorial progress (used by save/load). */
  toSave(): TutorialSave {
    return {
      idx: this.idx,
      stepId: this.pasos[this.idx]?.id,
      begun: this.begun,
      finished: this.finished,
      delay: this.delay,
      base: { ...this.base },
      stepTime: this.stepTime,
    };
  }

  applySave(s: TutorialSave): void {
    // Saves written before step ids existed used: select, house, farm, market,
    // explore. Map those positions to their closest current step.
    const legacyIds = ['select', 'house', 'farm', 'coast', 'landmark'];
    const stepId = s.stepId ?? legacyIds[s.idx];
    const found = stepId ? this.pasos.findIndex((p) => p.id === stepId) : -1;
    // A finished tutorial saves its position past the last step, with no step id: keep it there instead of
    // reading it as a legacy index.
    if (s.finished) this.idx = this.pasos.length;
    else this.idx = found >= 0 ? found : Math.min(s.idx, this.pasos.length - 1);
    this.begun = s.begun;
    this.finished = s.finished;
    this.delay = s.delay;
    this.stepTime = s.stepTime ?? 0;
    this.base = {
      ...s.base,
      farms: s.base.farms ?? 0,
      mills: s.base.mills ?? 0,
      markets: s.base.markets ?? 0,
    };
    // `update()` only re-renders when the card is hidden, so a save that lands on another step would
    // leave the previous step's text on screen until the player finished it.
    if (this.finished || !this.begun) {
      this.visible = false;
      this.game.hud.hideTutorial();
    } else if (this.visible) {
      this.show();
    }
  }
}
