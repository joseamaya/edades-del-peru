/**
 * Dump Yahuar Pampa's base field for `build_yahuar_heightmap.py`: the Cusco relief over the Chanca field, its
 * painted ground, the protection mask (shields, platforms, andenes) and every point and route the mission
 * places on the map, so the generator leaves them as authored.
 *
 * Usage: npx tsx scripts/dump_yahuar_base.ts <out.json>
 */
import { writeFileSync } from 'node:fs';
import { m5YahuarPampa } from '../src/campaign/defs/missions/m5_yahuar_pampa';
import { CHANCA_GROUND_SIZE, CHANCA_HEIGHTMAP_SIZE } from '../src/model/defs/chancaHeightmap';
import { YAHUAR_MAP_SIZE } from '../src/model/defs/chancaSite';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { YAHUAR_PIRCA_NODES } from '../src/model/defs/yahuarCusco';
import { YAHUAR_GROUND, YAHUAR_HEIGHTMAP } from '../src/model/defs/yahuarHeightmap';
import {
  YAHUAR_SITE_GROUND,
  YAHUAR_SITE_HEIGHTMAP,
  yahuarProtection,
  yahuarValeWeight,
  yahuarWestWeight,
} from '../src/model/defs/yahuarRelief';

const mission = m5YahuarPampa;
const size = YAHUAR_MAP_SIZE;
const layout = mission.layout!;
const refs: Record<string, { x: number; z: number }> = {
  player: { x: layout.base!.x * size, z: layout.base!.z * size },
  enemy: { x: layout.enemyBase!.x * size, z: layout.enemyBase!.z * size },
  site: AUTHORED_SITES.chanca_site.anchor,
};

type Point = { x: number; z: number };
const points: Point[] = [refs.player!, refs.enemy!, refs.site!, ...YAHUAR_PIRCA_NODES];
const routes: [Point, Point, number][] = [];

const resolve = (p: { ref?: string; dx: number; dz: number }): Point => {
  const origin = p.ref ? refs[p.ref] : undefined;
  if (p.ref && !origin) throw new Error(`unknown mission ref ${p.ref}`);
  return { x: (origin?.x ?? 0) + p.dx, z: (origin?.z ?? 0) + p.dz };
};
const isPoint = (v: unknown): v is { ref?: string; dx: number; dz: number } =>
  typeof v === 'object' && v !== null && typeof (v as { dx?: unknown }).dx === 'number';

/** Every mission point in the objectives and triggers (pos, spawn, from, to, facing...). */
function walk(value: unknown): void {
  if (Array.isArray(value)) return value.forEach(walk);
  if (typeof value !== 'object' || value === null) return;
  const record = value as Record<string, unknown>;
  if (isPoint(record.from) && isPoint(record.to)) {
    routes.push([resolve(record.from), resolve(record.to), typeof record.width === 'number' ? record.width : 4]);
  }
  for (const [key, child] of Object.entries(record)) {
    if (isPoint(child) && key !== 'facing') points.push(resolve(child));
    else walk(child);
  }
}
walk(mission.objectives);
walk(mission.triggers);
walk(layout);

const n = CHANCA_HEIGHTMAP_SIZE;
const cell = size / (n - 1);
const protect: number[] = [];
const west: number[] = [];
for (let iz = 0; iz < n; iz++) {
  for (let ix = 0; ix < n; ix++) {
    protect.push(Math.round(yahuarProtection(ix * cell, iz * cell) * 1000) / 1000);
    west.push(
      Math.round(Math.max(yahuarWestWeight(ix * cell, iz * cell), yahuarValeWeight(ix * cell, iz * cell)) * 1000) /
        1000,
    );
  }
}

const out = process.argv[2];
if (!out) throw new Error('usage: npx tsx scripts/dump_yahuar_base.ts <out.json>');
writeFileSync(
  out,
  JSON.stringify({
    n,
    worldSize: size,
    groundSize: CHANCA_GROUND_SIZE,
    heights: Array.from(YAHUAR_SITE_HEIGHTMAP, (h) => Math.round(h * 1000) / 1000),
    committed: Array.from(YAHUAR_HEIGHTMAP, (h) => Math.round(h * 1000)),
    ground: Array.from(YAHUAR_SITE_GROUND),
    protect,
    west,
    committedGround: Array.from(YAHUAR_GROUND),
    points: points.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]),
    routes: routes.map(([a, b, w]) => [a.x, a.z, b.x, b.z, w]),
  }),
);
console.log(`wrote ${out}: ${points.length} points, ${routes.length} routes`);
