import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { describe, expect, it } from 'vitest';
import { citySkirtBlockers, citySkirtPlacements, insideCitySkirt } from '../src/model/defs/cityFabric';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import {
  CLEARANCE,
  computeSkirts,
  CONTIGUITY,
  EDGE_MARGIN,
  MAP_SIZE,
  siteMapSize,
  MAX_RELIEF,
  missionFields,
  missionKeepouts,
  PLANS,
  reliefOf,
  renderSkirts,
  riverDistance,
  ROWS,
  manzanaRect,
} from '../scripts/city_skirts';
import { blockersCover } from './site-blockers';

function overlaps(
  a: { x: number; z: number; w: number; d: number },
  b: { x: number; z: number; w: number; d: number },
  gap = 0,
): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;
}

/** Each block of a site as the plan laid it: the pair of rows and the manzana rectangle around them. */
function blocksOf(id: (typeof PLANS)[number]['id']) {
  const plan = PLANS.find((entry) => entry.id === id)!;
  const placements = citySkirtPlacements(id);
  const blocks = [];
  for (let i = 0; i < placements.length; i += 2) {
    const a = placements[i]!;
    const b = placements[i + 1]!;
    if (!b) throw new Error(`${id}: an odd number of rows`);
    const axis = Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? ('z' as const) : ('x' as const);
    blocks.push({
      since: a.since,
      rect: manzanaRect(plan.kit, (a.x + b.x) / 2, (a.z + b.z) / 2, axis),
    });
  }
  return blocks;
}

describe('city skirts', () => {
  it('is exactly what the generator renders, so the file cannot drift', async () => {
    const path = fileURLToPath(new URL('../src/model/defs/citySkirts.ts', import.meta.url));
    const config = (await prettier.resolveConfig(path)) ?? {};
    const rendered = await prettier.format(renderSkirts(computeSkirts()), { ...config, parser: 'typescript' });
    expect(readFileSync(path, 'utf8')).toBe(rendered);
  });

  it('gives every pilot site at least two manzanas, never more than its plan asks', () => {
    for (const plan of PLANS) {
      const rows = citySkirtPlacements(plan.id).length;
      expect(rows % 2, plan.id).toBe(0);
      // A war camp authors its own pieces and asks for no residential fabric.
      if (plan.target === 0) {
        expect(rows, plan.id).toBe(0);
        continue;
      }
      expect(rows, plan.id).toBeGreaterThanOrEqual(4);
      expect(rows, plan.id).toBeLessThanOrEqual(plan.target * 2);
    }
  });

  it('keeps the fabric clear of the authored composition and of itself', () => {
    for (const plan of PLANS) {
      const fabric = citySkirtBlockers(plan.id);
      for (const blocker of fabric) {
        for (const existing of plan.baseBlockers) {
          expect(overlaps(blocker, existing, CLEARANCE), `${plan.id} @ ${blocker.x},${blocker.z}`).toBe(false);
        }
      }
      for (let i = 0; i < fabric.length; i++) {
        for (let j = i + 1; j < fabric.length; j++) {
          expect(overlaps(fabric[i]!, fabric[j]!, CLEARANCE), `${plan.id} rows ${i}/${j}`).toBe(false);
        }
      }
    }
  });

  it('keeps the mission bases, objectives and roads walkable', () => {
    for (const plan of PLANS) {
      const keepouts = missionKeepouts(plan.id, plan.clearWaveSpawns);
      for (const blocker of citySkirtBlockers(plan.id)) {
        for (const keepout of keepouts) {
          expect(overlaps(blocker, keepout, CLEARANCE), `${plan.id} @ ${blocker.x},${blocker.z}`).toBe(false);
        }
      }
    }
  });

  it('stays inside the map and on ground a house can sit on', () => {
    for (const plan of PLANS) {
      const fields = missionFields(plan.id);
      const mapSize = siteMapSize(plan.id);
      for (const blocker of citySkirtBlockers(plan.id)) {
        expect(blocker.x - blocker.w / 2).toBeGreaterThanOrEqual(EDGE_MARGIN);
        expect(blocker.x + blocker.w / 2).toBeLessThanOrEqual(mapSize - EDGE_MARGIN);
        expect(blocker.z - blocker.d / 2).toBeGreaterThanOrEqual(EDGE_MARGIN);
        expect(blocker.z + blocker.d / 2).toBeLessThanOrEqual(mapSize - EDGE_MARGIN);
      }
      for (const block of blocksOf(plan.id)) {
        for (const field of fields) {
          expect(reliefOf(field, block.rect), `${plan.id} @ ${block.rect.x},${block.rect.z}`).toBeLessThanOrEqual(
            MAX_RELIEF,
          );
        }
      }
    }
  });

  it('never stands across a field from the city or in the river', () => {
    for (const plan of PLANS) {
      const fields = missionFields(plan.id);
      const reach = plan.contiguity ?? CONTIGUITY;
      for (const block of blocksOf(plan.id)) {
        const gap = Math.min(
          ...plan.baseBlockers.map((b) =>
            Math.hypot(
              Math.max(0, Math.abs(block.rect.x - b.x) - (block.rect.w + b.w) / 2),
              Math.max(0, Math.abs(block.rect.z - b.z) - (block.rect.d + b.d) / 2),
            ),
          ),
        );
        expect(gap, `${plan.id} @ ${block.rect.x},${block.rect.z}`).toBeLessThanOrEqual(reach);
        for (const field of fields) {
          expect(riverDistance(field, block.rect), `${plan.id} @ ${block.rect.x},${block.rect.z}`).toBeGreaterThan(6);
        }
      }
    }
  });

  it('keeps every mission base and enemy base out of the houses', () => {
    for (const plan of PLANS) {
      const fabric = citySkirtBlockers(plan.id);
      for (const mission of MISSIONS) {
        const site = mission.layout?.site;
        if (site?.id !== plan.id) continue;
        const size = mission.map?.size ?? MAP_SIZE;
        for (const anchor of [mission.layout?.base, mission.layout?.enemyBase]) {
          if (!anchor) continue;
          const x = anchor.x * size;
          const z = anchor.z * size;
          const covered = fabric.some((blocker) => overlaps(blocker, { x, z, w: 0, d: 0 }));
          expect(covered, `${mission.id} base @ ${x},${z}`).toBe(false);
        }
      }
    }
  });

  it('knows the ground a house occupies, so scatter can hide what stands there', () => {
    const blocker = citySkirtBlockers('lima_site')[0]!;
    // The pad grows the wall outward: four metres off the wall is inside, twenty are outside.
    expect(insideCitySkirt('lima_site', blocker.x, blocker.z + blocker.d / 2 + 4, 5)).toBe(true);
    expect(insideCitySkirt('lima_site', blocker.x, blocker.z + blocker.d / 2 + 20, 5)).toBe(false);
    expect(insideCitySkirt('caral_site', 0, 0)).toBe(false);
  });

  it('blocks in the site definition too, phased like the placement', () => {
    for (const plan of PLANS) {
      const site = AUTHORED_SITES[plan.id];
      for (const blocker of citySkirtBlockers(plan.id)) {
        expect(blockersCover(site.blockers, blocker.x, blocker.z), `${plan.id} @ ${blocker.x},${blocker.z}`).toBe(true);
      }
    }
  });

  it('draws the rows the kit owns, all at unit scale and on a quarter turn', () => {
    for (const plan of PLANS) {
      const row = ROWS[plan.kit];
      for (const placement of citySkirtPlacements(plan.id)) {
        expect(placement.asset).toBe(row.asset);
        expect(placement.scale).toEqual([1, 1, 1]);
        expect([0, Math.PI, Math.PI / 2, -Math.PI / 2]).toContain(placement.rotY);
      }
    }
  });

  it('only tags phases its site actually has', () => {
    for (const plan of PLANS) {
      const phases = AUTHORED_SITES[plan.id].phases?.phases ?? [];
      for (const block of blocksOf(plan.id)) {
        if (!block.since) continue;
        expect(phases, `${plan.id} ${block.since}`).toContain(block.since);
      }
    }
  });

  it('opens Lima on the traza and builds the rest with the ciudad phase', () => {
    const blocks = blocksOf('lima_site');
    const early = blocks.filter((block) => !block.since);
    const later = blocks.filter((block) => block.since === 'ciudad');
    // Two founding solares stand from the opening; the dense fabric waits for the built city.
    expect(early).toHaveLength(2);
    expect(later).toHaveLength(blocks.length - 2);
    const blockers = citySkirtBlockers('lima_site');
    expect(blockers.filter((blocker) => !blocker.since)).toHaveLength(4);
  });
});
