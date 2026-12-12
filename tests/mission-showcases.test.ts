import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CARAL_PHASE_PLAN } from '../src/model/defs/caralPhases';
import PLAN from '../scripts/mission-showcases.json';

/**
 * Contract of `scripts/mission-showcases.json`: the long showcase cut of a mission covers every one of
 * its objectives exactly once, in the mission's own order, with a camera and a caption per beat.
 */

const ANCHORS = new Set(['site', 'kit', 'opening', 'base', 'hero', 'canal', 'departure', 'objective']);

type Shot = {
  name: string;
  caption?: string;
  act?: string;
  seconds: number;
  anchor?: string;
  camera?: { from?: unknown; to?: unknown };
  phases?: [number, string][];
  objectives?: { through?: string; activate?: string; complete?: string[] };
  build?: { kind: string }[];
  rows?: { kind: string }[];
  v?: { eye?: unknown[]; look?: unknown[]; fov?: number };
};

const mission = MISSIONS.find((candidate) => candidate.id === 'm1_caral')!;
const plan = PLAN.missions.m1_caral;
const shots = plan.shots as unknown as Shot[];

describe('mission showcase plan', () => {
  it('stages every objective of the mission exactly once, in its own order', () => {
    const covered = shots.flatMap((shot) => (shot.objectives?.through ? [shot.objectives.through] : []));
    expect(covered).toEqual(mission.objectives.map((objective) => objective.id));
  });

  it('opens and closes with uncaptioned shots', () => {
    expect(shots[0]!.name).toBe('apertura');
    expect(shots[0]!.objectives).toBeUndefined();
    expect(shots[shots.length - 1]!.name).toBe('cierre');
    expect(shots[shots.length - 1]!.objectives).toBeUndefined();
  });

  it('captions every objective beat and groups them into acts', () => {
    for (const shot of shots.filter((candidate) => candidate.objectives?.through)) {
      expect(shot.caption, shot.name).toBeTruthy();
      expect(shot.act, shot.name).toBeTruthy();
    }
  });

  it('films every beat with a known anchor and a camera', () => {
    for (const shot of shots) {
      expect(shot.seconds, shot.name).toBeGreaterThan(0);
      if (shot.anchor) expect(ANCHORS.has(shot.anchor), shot.name).toBe(true);
      expect(shot.camera?.from, `${shot.name}: camera.from`).toBeTruthy();
      expect(shot.camera?.to, `${shot.name}: camera.to`).toBeTruthy();
      for (const [, phase] of shot.phases ?? []) expect(CARAL_PHASE_PLAN.phases, shot.name).toContain(phase);
    }
  });

  it('only builds what the mission allows', () => {
    const allowed = new Set<string>(mission.allowedBuildings ?? []);
    for (const shot of shots) {
      for (const spec of shot.build ?? []) expect(allowed.has(spec.kind), `${shot.name}: ${spec.kind}`).toBe(true);
    }
  });

  it('runs about a minute', () => {
    const total = shots.reduce((sum, shot) => sum + shot.seconds, 0);
    expect(total).toBeGreaterThanOrEqual(45);
    expect(total).toBeLessThanOrEqual(90);
  });
});
