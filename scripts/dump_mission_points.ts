/**
 * Dump what a mission places on its map, for the terrain generators that must leave it as authored: every
 * point in its objectives, triggers and layout, its routes, its site's blockers and build keepouts.
 *
 * Usage: npx tsx scripts/dump_mission_points.ts <mission id> <out.json>
 */
import { writeFileSync } from 'node:fs';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { getAuthoredSite } from '../src/model/defs/sites';

const [id, out] = process.argv.slice(2);
if (!id || !out) throw new Error('usage: npx tsx scripts/dump_mission_points.ts <mission id> <out.json>');
const mission = MISSIONS.find((m) => m.id === id);
if (!mission) throw new Error(`unknown mission ${id}`);

const size = mission.map.size;
const layout = mission.layout!;
const site = layout.site ? getAuthoredSite(layout.site.id) : undefined;
type Point = { x: number; z: number };
const refs: Record<string, Point> = {};
if (layout.base) refs.player = { x: layout.base.x * size, z: layout.base.z * size };
if (layout.enemyBase) refs.enemy = { x: layout.enemyBase.x * size, z: layout.enemyBase.z * size };
if (site) refs.site = site.anchor;

const points: Point[] = Object.values(refs);
const routes: [Point, Point, number][] = [];
const resolve = (p: { ref?: string; dx: number; dz: number }): Point => {
  const origin = p.ref ? refs[p.ref] : undefined;
  if (p.ref && !origin) throw new Error(`unknown mission ref ${p.ref}`);
  return { x: (origin?.x ?? 0) + p.dx, z: (origin?.z ?? 0) + p.dz };
};
const isPoint = (v: unknown): v is { ref?: string; dx: number; dz: number } =>
  typeof v === 'object' && v !== null && typeof (v as { dx?: unknown }).dx === 'number';

/** Every mission point in the objectives and triggers (pos, spawn, from, to...). */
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

// Rectangles (x, z, half width, half depth) in metres: the site's buildings and its build keepouts.
const rects: [number, number, number, number][] = [
  ...(site?.blockers ?? []).map((b): [number, number, number, number] => [b.x, b.z, b.w / 2, b.d / 2]),
  ...(site?.heritageProxies ?? []).map((p): [number, number, number, number] => [p.x, p.z, p.w / 2, p.d / 2]),
  ...(site?.buildKeepout ?? []).map((k): [number, number, number, number] => [
    k.x * size,
    k.z * size,
    k.rx * size,
    k.rz * size,
  ]),
];

const round = (v: number) => Math.round(v * 10) / 10;
writeFileSync(
  out,
  JSON.stringify({
    worldSize: size,
    points: points.map((p) => [round(p.x), round(p.z)]),
    routes: routes.map(([a, b, w]) => [round(a.x), round(a.z), round(b.x), round(b.z), w]),
    rects: rects.map((r) => r.map(round)),
  }),
);
console.log(`wrote ${out}: ${points.length} points, ${routes.length} routes, ${rects.length} rects`);
