import { describe, expect, it } from 'vitest';
import { getMission } from '../src/campaign/defs/campaign';
import { headlessMission } from './headless';

const inside = (missionId: string) => {
  const mission = getMission(missionId)!;
  const game = headlessMission(missionId);
  const size = game.settings.mapSize;
  const areas = mission.layout!.site!.cleared!;
  const nodes = [...game.resourceNodes.values()].filter((n) =>
    areas.some((a) => Math.abs(n.pos.x / size - a.x) < a.rx && Math.abs(n.pos.z / size - a.z) < a.rz),
  );
  return { game, nodes };
};

describe('the Inca missions', () => {
  it.each(['m5_yahuar_pampa', 'm6_chimu_inca', 'm6b_guerra_civil'])('%s has no mines', (id) => {
    const nodes = [...headlessMission(id).resourceNodes.values()];
    expect(nodes.filter((n) => n.kind === 'mine')).toHaveLength(0);
    expect(nodes.filter((n) => n.kind === 'tree').length).toBeGreaterThan(50);
  });

  it.each(['m6_chimu_inca', 'm6b_guerra_civil'])('%s leaves nothing standing on its cleared ground', (id) => {
    const { game, nodes } = inside(id);
    expect(nodes.map((n) => n.kind)).toEqual([]);
    // Loading a save drops what stands there, so the first supplies must be outside.
    const before = game.resourceNodes.size;
    game.dropLeftOutNodes();
    expect(game.resourceNodes.size).toBe(before);
    const camp = game.playerCenter(0);
    const near = [...game.resourceNodes.values()].filter(
      (n) => n.kind === 'tree' && Math.hypot(n.pos.x - camp.x, n.pos.z - camp.z) < 30,
    );
    expect(near.length).toBeGreaterThan(2);
  });

  it.each(['m5_yahuar_pampa', 'm6_chimu_inca'])('%s asks for no goods to build, as none can be dug', (id) => {
    const game = headlessMission(id);
    for (const kind of getMission(id)!.allowedBuildings!)
      expect(game.playerBuildingStats(kind, 0).silver ?? 0, kind).toBe(0);
  });
});
