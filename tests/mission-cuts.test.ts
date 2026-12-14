import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CARAL_PHASE_PLAN } from '../src/model/defs/caralPhases';
import { CHAVIN_PHASE_PLAN } from '../src/model/defs/chavinCity';
import PLAN from '../scripts/mission-cuts.json';

/**
 * Contract of `scripts/mission-cuts.json`: the short director's cuts are a handful of long,
 * caption-free shots per mission, each filmable by the capture scripts.
 */

const ANCHORS = new Set(['site', 'kit', 'opening', 'base', 'hero', 'canal', 'departure', 'objective']);
const PHASES: Record<string, readonly string[]> = {
  m1_caral: CARAL_PHASE_PLAN.phases,
  m2_chavin: CHAVIN_PHASE_PLAN.phases,
};

type Shot = {
  name: string;
  seconds: number;
  anchor?: string;
  caption?: string;
  subtitle?: string;
  camera?: { from?: unknown; to?: unknown };
  phases?: [number, string][];
  objectives?: { through?: string };
  build?: { kind: string }[];
  v?: { keep?: boolean; eye?: unknown[]; look?: unknown[]; fov?: number };
};

type Plan = { number: number; title: string; act: string; shots: Shot[] };

const missions = Object.entries(PLAN.missions) as unknown as [string, Plan][];

/** Every shot but the closing one: the end card carries its own text. */
const shotsExceptEnd = (plan: Plan) => plan.shots.slice(0, -1);

describe.each(missions)('%s director cut', (id, plan) => {
  const mission = MISSIONS.find((candidate) => candidate.id === id)!;

  it('is a short cut told by subtitles, not objective labels', () => {
    // No objective captions or act cards: a narrative subtitle per shot carries the story.
    shotsExceptEnd(plan).forEach((shot) => expect(shot.subtitle, shot.name).toBeTruthy());
    for (const shot of plan.shots) {
      expect(shot.caption, shot.name).toBeUndefined();
      expect((shot as { act?: string }).act, shot.name).toBeUndefined();
    }
    const total = plan.shots.reduce((sum, shot) => sum + shot.seconds, 0);
    expect(total).toBeGreaterThanOrEqual(40);
    expect(total).toBeLessThanOrEqual(60);
  });

  it('has 8-14 shots of at least 3 s, with a camera each', () => {
    expect(plan.shots.length).toBeGreaterThanOrEqual(8);
    expect(plan.shots.length).toBeLessThanOrEqual(14);
    for (const shot of plan.shots) {
      expect(shot.seconds, shot.name).toBeGreaterThanOrEqual(3);
      if (shot.anchor) expect(ANCHORS.has(shot.anchor), shot.name).toBe(true);
      expect(shot.camera?.from, `${shot.name}: camera.from`).toBeTruthy();
      expect(shot.camera?.to, `${shot.name}: camera.to`).toBeTruthy();
      // `v.keep` holds the wide eye/look in tall; a hand camera would silently win over it.
      if (shot.v?.keep) expect(shot.v.eye, shot.name).toBeUndefined();
      for (const [, phase] of shot.phases ?? []) expect(PHASES[id], shot.name).toContain(phase);
      if (shot.objectives?.through) {
        expect(
          mission.objectives.some((objective) => objective.id === shot.objectives?.through),
          shot.name,
        ).toBe(true);
      }
    }
  });

  it('only builds what the mission allows', () => {
    const allowed = new Set<string>(mission.allowedBuildings ?? []);
    for (const shot of plan.shots) {
      for (const spec of shot.build ?? []) expect(allowed.has(spec.kind), `${shot.name}: ${spec.kind}`).toBe(true);
    }
  });
});
