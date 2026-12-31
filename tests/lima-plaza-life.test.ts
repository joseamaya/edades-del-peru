import { describe, expect, it } from 'vitest';
import { mLima as m } from '../src/campaign/defs/missions/m_lima';
import {
  LIMA_1535_CREWS,
  LIMA_1535_LAYOUT,
  LIMA_1535_PHASE_PLAN,
  lima1535Blockers,
} from '../src/model/defs/lima1535Works';
import {
  LIMA_1535_LOT_ACEQUIAS,
  LIMA_1535_PLACES as P,
  LIMA_1535_PLAZA_ACEQUIA,
  LIMA_1535_SAPLINGS,
} from '../src/model/defs/lima1535Valley';
import { standsIn } from '../src/model/defs/sitePhases';

const people = (phase: string) =>
  Object.values(LIMA_1535_CREWS).reduce((sum, crew) => sum + ((crew.phases as Record<string, number>)[phase] ?? 0), 0);
const stands = (asset: string, phase: string) =>
  LIMA_1535_LAYOUT.some((p) => p.asset === asset && standsIn(p.since, p.until, phase, LIMA_1535_PHASE_PLAN));
const trigger = (id: string) => m.triggers.find((t) => t.id === id)!;

describe('the square and the streets of Lima', () => {
  it('keeps the post in the middle of the square from the founding through the siege', () => {
    expect(stands('picota', 'valle')).toBe(false);
    for (const phase of ['traza', 'casas', 'pregon', 'ciudad', 'cerco'])
      expect(stands('picota', phase), phase).toBe(true);
    expect(LIMA_1535_LAYOUT.find((p) => p.asset === 'picota')).toMatchObject(P.plaza);
  });

  it('is at work in peace, some twenty people at most, and empty in the siege', () => {
    expect(people('valle')).toBe(0);
    for (const phase of ['traza', 'casas', 'pregon']) {
      expect(people(phase), phase).toBeGreaterThan(8);
      expect(people(phase), phase).toBeLessThanOrEqual(20);
    }
    expect(people('cerco')).toBe(0);
    expect(trigger('t_acto3').effects).toContainEqual({ type: 'site_phase', phase: 'cerco' });
  });

  it('clears the horses’ rail and the adobe yard before anyone fights there', () => {
    for (const asset of ['adobera', 'amarradero']) expect(stands(asset, 'ciudad'), asset).toBe(false);
    const square = lima1535Blockers().filter(
      (b) => !b.until && Math.abs(b.x - P.plaza.x) < 14 && Math.abs(b.z - P.plaza.z) < 14,
    );
    expect(square).toHaveLength(1);
    expect(square[0]!.w).toBeLessThan(1);
  });

  it('takes the water out of the square once the ordinances are cried', () => {
    const inSquare = (p: { x: number; z: number }) => Math.abs(p.x - P.plaza.x) < 15 && Math.abs(p.z - P.plaza.z) < 15;
    expect(LIMA_1535_PLAZA_ACEQUIA.some(inSquare)).toBe(true);
    expect(LIMA_1535_LOT_ACEQUIAS.flat().some(inSquare)).toBe(false);
    const brooks = m.markers!.filter((k) => k.kind === 'brook');
    expect(brooks.find((k) => k.path === LIMA_1535_PLAZA_ACEQUIA)!.until).toBe('a1_orden');
    for (const path of LIMA_1535_LOT_ACEQUIAS) expect(brooks.find((k) => k.path === path)!.from).toBe('a1_orden');
    expect(m.markers!.find((k) => k.kind === 'saplings')).toMatchObject({ at: LIMA_1535_SAPLINGS, from: 'a1_orden' });
    expect(trigger('t_pregon').condition).toMatchObject({ objectiveId: 'a1_obra_hecha' });
  });
});
