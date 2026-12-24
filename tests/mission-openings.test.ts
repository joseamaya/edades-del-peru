import { describe, expect, it } from 'vitest';
import { getMission } from '../src/campaign/defs/campaign';
import type { MissionPoint } from '../src/campaign/types';
import { WARI_BAUL, WARI_CITY_ANCHOR, WARI_CONCHOPATA } from '../src/model/defs/wariChancaCity';

function opening(id: string) {
  const mission = getMission(id)!;
  const at = (p: MissionPoint) => p as { dx: number; dz: number };
  const known = ({ dx, dz }: { dx: number; dz: number }): boolean =>
    (mission.start!.explored ?? []).some(({ pos, radius }) => Math.hypot(dx - at(pos).dx, dz - at(pos).dz) <= radius);
  const goal = (goalId: string) => at(mission.objectives.find((o) => o.id === goalId)!.pos!);
  return { mission, known, goal, at };
}

describe('Chavín opening', () => {
  it('knows its dwellings and the Wacheqsa, and leaves the terrace and the quarry to act I', () => {
    const { mission, known, goal } = opening('m2_chavin');
    const size = mission.map!.size!;
    const { base, site } = mission.layout!;
    expect(known({ dx: base!.x * size, dz: base!.z * size })).toBe(true);
    expect(known({ dx: 0.36 * size, dz: 0.2 * size })).toBe(true);
    expect(known(goal('a1_canteras'))).toBe(false);
    expect(known({ dx: site!.focus!.x * size, dz: site!.focus!.z * size })).toBe(false);
  });
});

describe('Wari opening', () => {
  it('knows Conchopata, its fields and the capital, and none of the provincial centres', () => {
    const { mission, known, goal, at } = opening('m4_wari');
    expect(known({ dx: WARI_CONCHOPATA.x, dz: WARI_CONCHOPATA.z })).toBe(true);
    expect(known(goal('a1_andenes'))).toBe(true);
    expect(known({ dx: WARI_CITY_ANCHOR.x, dz: WARI_CITY_ANCHOR.z })).toBe(true);
    expect(known({ dx: WARI_BAUL.x, dz: WARI_BAUL.z })).toBe(false);
    for (const centre of mission.city!.provinces!.centres) expect(known(at(centre.at)), centre.id).toBe(false);
  });

  it('offers no Act II work before its patios stand', () => {
    const { mission } = opening('m4_wari');
    for (const id of ['a2_sector', 'a2_cheqo'])
      expect(mission.objectives.find((o) => o.id === id)!.requires, id).toBe('a2_obra');
  });
});
