import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { CAMPAIGNS } from '../src/campaign/defs/campaigns';
import PLAN from '../scripts/mission-trailers.json';
import { AYLLU_HERD } from '../src/model/defs/aylluHerd';
// The staging table is plain JS shared with the capture scripts; the plan only stores preset names.
import { SHOTS } from '../scripts/trailer_stages.mjs';

/**
 * Contract of `scripts/mission-trailers.json`: the per-mission trailer plan must cover every campaign
 * mission exactly once and describe shots the capture scripts can actually film.
 */

const ANCHORS = new Set(['site', 'kit', 'opening', 'base', 'hero']);

type Shot = {
  name?: string;
  preset?: string;
  seconds: number;
  hud?: boolean;
  fauna?: boolean;
  anchor?: string;
  look?: unknown;
  eye?: unknown;
  rts?: { anchor?: string };
  camera?: { from?: { azimuth?: number }; to?: { azimuth?: number } };
  v?: {
    eye?: unknown[];
    look?: unknown[];
    fov?: number;
    rts?: { at?: unknown[]; height?: unknown[] };
  };
};

const missions = Object.entries(PLAN.missions) as [string, (typeof PLAN.missions)[string]][];

describe('per-mission trailer plan', () => {
  it('covers every campaign mission exactly once, in campaign order', () => {
    const order = CAMPAIGNS.flatMap((campaign) => campaign.releasedMissionIds);
    expect(Object.keys(PLAN.missions)).toEqual(order);
    expect(order.sort()).toEqual(MISSIONS.map((mission) => mission.id).sort());
  });

  it('numbers the missions 1..20 in campaign order', () => {
    missions.forEach(([, plan], index) => expect(plan.number).toBe(index + 1));
  });

  it('takes the mission title and campaign name from the game data', () => {
    for (const [id, plan] of missions) {
      const mission = MISSIONS.find((candidate) => candidate.id === id);
      const campaign = CAMPAIGNS.find((candidate) => candidate.releasedMissionIds.includes(id));
      expect(plan.title, id).toBe(mission?.title);
      expect(plan.act.toUpperCase(), id).toBe(campaign?.title.toUpperCase());
      expect(plan.place.trim(), id).not.toBe('');
      expect(plan.hero, id).toBeTypeOf('string');
    }
  });

  it('describes 3-5 shots of 15-30 s, each with a camera', () => {
    for (const [id, plan] of missions) {
      const shots = plan.shots as Shot[];
      expect(shots.length, id).toBeGreaterThanOrEqual(3);
      expect(shots.length, id).toBeLessThanOrEqual(5);
      expect(new Set(shots.map((shot) => shot.name)).size, id).toBe(shots.length);
      for (const shot of shots) {
        expect(shot.name, id).toBeTruthy();
        expect(shot.seconds, `${id}/${shot.name}`).toBeGreaterThan(0);
        const filmable = shot.preset || shot.eye || shot.rts || shot.anchor;
        expect(filmable, `${id}/${shot.name} has no camera`).toBeTruthy();
        if (shot.anchor) expect(ANCHORS.has(shot.anchor), `${id}/${shot.name}`).toBe(true);
        if (shot.rts?.anchor) expect(ANCHORS.has(shot.rts.anchor), `${id}/${shot.name}`).toBe(true);
        if (shot.preset) expect(SHOTS[shot.preset], `${id}/${shot.name}: ${shot.preset}`).toBeTruthy();
      }
      const total = shots.reduce((sum, shot) => sum + shot.seconds, 0);
      expect(total, id).toBeGreaterThanOrEqual(15);
      expect(total, id).toBeLessThanOrEqual(30);
    }
  });

  it('gives every trailer a gameplay beat with the HUD', () => {
    for (const [id, plan] of missions) {
      const shots = plan.shots as Shot[];
      const hud = shots.filter((shot) => shot.hud || SHOTS[shot.preset ?? '']?.hud);
      expect(hud.length, id).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps the tall-format overrides on shots the capture can stage', () => {
    for (const [id, plan] of missions) {
      for (const shot of plan.shots as Shot[]) {
        const where = `${id}/${shot.name}`;
        const v = shot.v;
        if (!v) continue;
        // `v.eye` and `v.look` are three-component terrain-relative points, first and last frame, in pairs:
        // half a pair would silently mix a hand camera with the default look.
        expect(Boolean(v.eye), `${where}: v.eye and v.look come in a pair`).toBe(Boolean(v.look));
        for (const [key, pair] of [
          ['eye', v.eye],
          ['look', v.look],
        ] as const) {
          if (!pair) continue;
          expect(pair, `${where}/v.${key}`).toHaveLength(2);
          for (const point of pair) expect(point as unknown[], `${where}/v.${key}`).toHaveLength(3);
        }
        if (v.fov !== undefined) expect(v.fov, `${where}/v.fov`).toBeGreaterThan(0);
        if (v.rts) {
          expect(shot.rts, `${where}: v.rts needs an rts camera`).toBeTruthy();
          expect(v.rts.at, `${where}/v.rts.at`).toHaveLength(2);
          expect(v.rts.height, `${where}/v.rts.height`).toHaveLength(2);
          // An absolute tall centre replaces the anchor instead of silently losing to it.
          expect(shot.rts?.anchor, `${where}: v.rts.at and rts.anchor are exclusive`).toBeUndefined();
        }
      }
    }
  });

  it('keeps the fauna flag on the shots that frame the herd', () => {
    const faunaShots = missions.flatMap(([id, plan]) =>
      (plan.shots as Shot[]).filter((shot) => shot.fauna).map((shot) => `${id}/${shot.name}`),
    );
    expect(faunaShots).toEqual(['m_tambotoco/rebano']);
    // The shot frames AYLLU_HERD by hand: if the herd moves, the test says so instead of filming grass.
    const shot = (PLAN.missions.m_tambotoco.shots as Shot[]).find((candidate) => candidate.name === 'rebano')!;
    const look = (shot.look as number[][])[0];
    const nearest = Math.min(...AYLLU_HERD.map((animal) => Math.hypot(animal.x - look[0], animal.z - look[2])));
    expect(nearest).toBeLessThan(4);
  });

  it('leaves room for the end card', () => {
    expect(PLAN.end.seconds).toBeGreaterThan(0);
    for (const [id, plan] of missions) {
      const shots = plan.shots as Shot[];
      expect(PLAN.end.seconds <= shots[shots.length - 1].seconds, id).toBe(true);
    }
  });
});
