import { describe, expect, it } from 'vitest';
import { BRIEFING_MAPS, briefingMapFor } from '../src/campaign/defs/briefingMaps';
import { CAMPAIGNS, campaignSteps } from '../src/campaign/defs/campaigns';
import { MAP_H, MAP_W, project, targetView } from '../src/ui/briefingMap';

const missionIds = CAMPAIGNS.flatMap((c) => campaignSteps(c).flatMap((s) => (s.kind === 'released' ? [s.id] : [])));

describe('briefing campaign maps', () => {
  it('cover every campaign mission', () => {
    expect(missionIds.length).toBe(20);
    for (const id of missionIds) expect(briefingMapFor(id), id).toBeDefined();
    expect(Object.keys(BRIEFING_MAPS).sort()).toEqual([...missionIds].sort());
  });

  it('keep every place and route stop on the drawn map', () => {
    for (const [id, map] of Object.entries(BRIEFING_MAPS)) {
      const pts = [map.site, ...(map.places ?? [])].map((p) => project(p.lat, p.lon));
      for (const r of map.routes ?? []) {
        expect(r.points.length, `${id} route`).toBeGreaterThanOrEqual(2);
        for (const [a, b] of r.points) pts.push(project(a, b));
      }
      for (const [x, y] of pts) {
        expect(x, id).toBeGreaterThan(0);
        expect(x, id).toBeLessThan(MAP_W);
        expect(y, id).toBeGreaterThan(0);
        expect(y, id).toBeLessThan(MAP_H);
      }
    }
  });

  it('frames the site inside the free part of the screen', () => {
    const free = { x0: 480, x1: 1040, y0: 50, y1: 230 };
    for (const [id, map] of Object.entries(BRIEFING_MAPS)) {
      const v = targetView(map, 1600, 900, free);
      const [x, y] = project(map.site.lat, map.site.lon);
      const sx = ((x - v.x) / v.w) * 1600;
      const sy = ((y - v.y) / v.h) * 900;
      expect(sx, id).toBeGreaterThanOrEqual(free.x0 - 1);
      expect(sx, id).toBeLessThanOrEqual(free.x1 + 1);
      expect(sy, id).toBeGreaterThanOrEqual(free.y0 - 1);
      expect(sy, id).toBeLessThanOrEqual(free.y1 + 1);
    }
  });
});
