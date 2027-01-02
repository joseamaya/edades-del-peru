import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CANAL_CROSSING_HALF, canalEdgeHalfWidth } from '../model/defs/canal';

/** Height of the water surface above the channel's base (m). */
export const CANAL_WATER_LIFT = 0.2;
/** Height of the channel bed above its base (m). */
export const CANAL_BED_LIFT = 0.03;
/** Height of the berm crests above the channel's base (m). */
export const CANAL_BANK_LIFT = 0.36;
/** Horizontal run of the inner wall, from the crest down to the bed (m). */
const WALL_RUN = 0.22;
/** Width of the flat berm crest (m). */
const CREST_WIDTH = 0.3;
/** The outer foot sinks this far into the ground so the berm meets the relief without a seam (m). */
const FOOT_SINK = 0.06;
/** The roof slabs of a covered stretch lie this far above the ground (m), below any paving laid over them. */
const SLAB_LIFT = 0.04;
/** Spacing of the resampled trace (m): the terrain is read at every cross-section. */
const STEP = 0.9;

/** Lining of an acequia's inner walls: packed earth, or fitted stone (Chavín, Wari, the Inca valleys). */
export type CanalLining = 'earth' | 'stone';

/** Ribbon geometries for an authored irrigation channel (no boxes). */
export interface CanalMeshGeometry {
  /** The channel floor between the inner walls. */
  bed: THREE.BufferGeometry;
  /** The level water surface between the walls. */
  water: THREE.BufferGeometry;
  /** Both berms: group 0 the earth (outer slopes and crests), group 1 the inner walls (the lining). */
  banks: THREE.BufferGeometry;
  /** The slab that shuts the intake; hidden while the water flows. */
  gate: THREE.BufferGeometry;
  /** The two stone jambs that hold the slab, always standing. */
  jambs: THREE.BufferGeometry;
  /** What people walk over: group 0 the slabs or the logs, group 1 the earth trodden on the logs. */
  crossings: THREE.BufferGeometry | null;
  /** A short ribbon of white water just below the intake, shown while it flows. */
  foam: THREE.BufferGeometry;
}

/**
 * A small near-white streak texture for the flowing acequia. The water UVs run along the channel, so
 * scrolling the map offset reads as visible flow even when the normal-map shimmer is too subtle.
 */
export function canalFlowTexture(downstream: 'u' | 'v' = 'v'): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      // Broken, irregular streaks: two incommensurate waves so the tile does not read as stripes.
      const streak = 0.5 + 0.25 * Math.sin(u * 3 + Math.sin(v * 2) * 1.6) + 0.25 * Math.sin(u * 7 + v * 3.1);
      const value = Math.round((0.9 + streak * 0.1) * 255);
      const i = (downstream === 'v' ? y * size + x : x * size + y) * 4;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Foam alpha: white water bunched at the intake, thinning downstream and towards the walls. */
export function canalFoamTexture(): THREE.DataTexture {
  const w = 64;
  const h = 16;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const along = x / (w - 1);
      const across = Math.abs(y / (h - 1) - 0.5) * 2;
      const fleck = 0.6 + 0.4 * Math.sin(x * 1.7 + Math.sin(y * 2.3) * 2);
      const alpha = Math.max(0, (1 - along) ** 1.5 * (1 - across * across) * fleck);
      const i = (y * w + x) * 4;
      data.set([255, 255, 255, Math.round(alpha * 235)], i);
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

interface Section {
  x: number;
  z: number;
  /** Unit normal to the left of the direction of travel. */
  nx: number;
  nz: number;
  /** Distance along the trace (m). */
  along: number;
  /** Base height of the channel at this section: the water, bed and crests are level across it. */
  base: number;
  /** Runs under a slab roof here: no open water, only the slabs, flush with the ground. */
  covered: boolean;
}

/** Resample a polyline at a fixed step and round its corners (two Chaikin passes, ends kept). */
export function smoothCanalTrace(path: readonly { x: number; z: number }[], step = STEP): { x: number; z: number }[] {
  let pts = path.map((p) => ({ x: p.x, z: p.z }));
  for (let pass = 0; pass < 2 && pts.length > 2; pass++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (i > 0) next.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
      if (i < pts.length - 2) next.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  const out = [pts[0]];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    let t = step - carry;
    while (t < len) {
      out.push({ x: a.x + ((b.x - a.x) * t) / len, z: a.z + ((b.z - a.z) * t) / len });
      t += step;
    }
    carry = len - (t - step);
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.z - tail.z) > step * 0.3) out.push(last);
  else out[out.length - 1] = last;
  return out;
}

/** Cross-sections along the trace, each with the level the channel is cut to. */
function sections(
  trace: { x: number; z: number }[],
  width: number,
  heightAt: (x: number, z: number) => number,
  covered: (x: number, z: number) => boolean,
): Section[] {
  const half = width / 2;
  let along = 0;
  const raw = trace.map((p, i) => {
    const prev = trace[i - 1] ?? p;
    const next = trace[i + 1] ?? p;
    const len = Math.hypot(next.x - prev.x, next.z - prev.z) || 1;
    const nx = -(next.z - prev.z) / len;
    const nz = (next.x - prev.x) / len;
    if (i > 0) along += Math.hypot(p.x - trace[i - 1].x, p.z - trace[i - 1].z);
    // The channel sits on the highest ground under it, so the relief never pokes through the bed; on a
    // cross-slope the low side's berm simply stands taller.
    let base = heightAt(p.x, p.z);
    for (const d of [-1, -0.5, 0.5, 1]) {
      const r = d * (half + WALL_RUN);
      base = Math.max(base, heightAt(p.x + nx * r, p.z + nz * r));
    }
    return { x: p.x, z: p.z, nx, nz, along, base, covered: covered(p.x, p.z) };
  });
  // A short running mean (never lower than the ground it covers) keeps the water from stepping.
  return raw.map((s, i) => {
    const window = raw.slice(Math.max(0, i - 2), i + 3);
    const mean = window.reduce((sum, w) => sum + w.base, 0) / window.length;
    return { ...s, base: Math.max(s.base, mean) };
  });
}

/** A strip between two lateral offsets of every section, at the heights `lift(section, side)` returns. */
function strip(
  secs: Section[],
  dA: number,
  dB: number,
  yA: (s: Section) => number,
  yB: (s: Section) => number,
  /** Metres across the strip, for the texture; a bank on falling ground is taller than it is wide. */
  vSpan: number | ((s: Section) => number),
  uScale: number,
  /** Draw the covered stretches instead of the open ones. */
  roofed = false,
): THREE.BufferGeometry {
  const n = secs.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  secs.forEach((s, i) => {
    positions.set([s.x + s.nx * dA, yA(s), s.z + s.nz * dA], 2 * i * 3);
    positions.set([s.x + s.nx * dB, yB(s), s.z + s.nz * dB], (2 * i + 1) * 3);
    uvs.set([s.along / uScale, 0], 2 * i * 2);
    const across = typeof vSpan === 'number' ? vSpan : vSpan(s);
    uvs.set([s.along / uScale, across / uScale], (2 * i + 1) * 2);
  });
  const indices: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    if ((secs[i].covered || secs[i + 1].covered) !== roofed) continue;
    const a = 2 * i;
    // Wound so the face looks up/inwards whichever side of the trace the strip lies on.
    if (dA > dB) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build an acequia along a polyline as a real channel: two berms with an outer slope that meets the
 * ground, a flat crest and an inner wall down to the bed, and a level sheet of water between the walls.
 * The trace is resampled and its corners rounded; each cross-section is cut to the highest ground under
 * it, so the channel follows the relief downstream without the terrain showing through the bed. The
 * berms stay inside `canalEdgeHalfWidth`, the footprint placement already keeps clear.
 */
export function buildCanalGeometry(
  path: { x: number; z: number }[],
  width: number,
  heightAt: (x: number, z: number) => number,
  /** The map's water plane: an intake that starts in the river gets its sluice where the bank begins. */
  waterLevel = -Infinity,
  /** Where the channel runs under slabs (a drain below a building or a paved plaza). */
  covered: (x: number, z: number) => boolean = () => false,
  /** Points of the trace where people walk over the channel: on slabs where it is lined with stone, else on logs. */
  crossings: readonly { x: number; z: number }[] = [],
  lining: CanalLining = 'earth',
  /**
   * Natural look: the last section closes with a rounded berm where the channel ends on dry ground, instead of a
   * sawn cut, and a stone channel is roofed with single slabs.
   */
  natural = false,
): CanalMeshGeometry | null {
  if (path.length < 2) return null;
  const trace = smoothCanalTrace(path);
  if (trace.length < 2) return null;
  const crossed = (x: number, z: number) =>
    crossings.some((c) => Math.hypot(c.x - x, c.z - z) < CANAL_CROSSING_HALF - STEP / 2);
  const all = sections(trace, width, heightAt, (x, z) => covered(x, z) || crossed(x, z));
  // An intake that starts in the river is the river itself: the channel begins where the bank does,
  // instead of a trough floating over the water.
  const dry = all.findIndex((sec, i) => i > 0 && heightAt(sec.x, sec.z) > waterLevel + 0.15);
  const secs = dry > 1 ? all.slice(dry - 1) : all;
  if (secs.length < 2) return null;
  const half = width / 2;
  const wall = half + WALL_RUN;
  const crest = wall + CREST_WIDTH;
  // The outer foot stops short of the reserved edge: the rounded corners drift a hair off the trace.
  const foot = canalEdgeHalfWidth(width) - 0.2;
  const at = (lift: number) => (s: Section) => s.base + lift;
  const ground = (d: number) => (s: Section) =>
    Math.min(s.base + CANAL_BANK_LIFT, heightAt(s.x + s.nx * d, s.z + s.nz * d) - FOOT_SINK);
  // The water meets each wall where the wall passes the water's height.
  const wetHalf = half + (WALL_RUN * (CANAL_WATER_LIFT - CANAL_BED_LIFT)) / (CANAL_BANK_LIFT - CANAL_BED_LIFT);

  const openBed = strip(secs, half, -half, at(CANAL_BED_LIFT), at(CANAL_BED_LIFT), width, 2);
  const openWater = waterSheet(secs, wetHalf, at(CANAL_WATER_LIFT));
  const earth: THREE.BufferGeometry[] = [];
  const walls: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const outer = ground(side * foot);
    const slope = (s: Section) => Math.hypot(foot - crest, s.base + CANAL_BANK_LIFT - outer(s));
    earth.push(strip(secs, side * foot, side * crest, outer, at(CANAL_BANK_LIFT), slope, 2));
    earth.push(strip(secs, side * crest, side * wall, at(CANAL_BANK_LIFT), at(CANAL_BANK_LIFT), CREST_WIDTH, 2));
    walls.push(strip(secs, side * wall, side * half, at(CANAL_BANK_LIFT), at(CANAL_BED_LIFT), WALL_RUN * 1.6, 1.2));
  }
  if (secs.some((s) => s.covered)) {
    const slab = (d: number) => (s: Section) => heightAt(s.x + s.nx * d, s.z + s.nz * d) + SLAB_LIFT;
    // Under a crossing there is no roof: the earth shows between its slabs.
    const roof = secs.map((s) => ({ ...s, covered: covered(s.x, s.z) }));
    if (natural && lining === 'stone') walls.push(...roofSlabs(roof, wall, heightAt));
    else {
      walls.push(strip(roof, wall, 0, slab(wall), slab(0), wall, 1.2, true));
      walls.push(strip(roof, 0, -wall, slab(0), slab(-wall), wall, 1.2, true));
    }
  }
  const last = secs[secs.length - 1]!;
  const pool = natural && !last.covered && heightAt(last.x, last.z) > waterLevel + 0.15;
  if (pool) {
    const rim = (r: number, lift: number) => ({ r, y: () => last.base + lift });
    const outside = {
      r: foot,
      y: (x: number, z: number) => Math.min(last.base + CANAL_BANK_LIFT, heightAt(x, z) - FOOT_SINK),
    };
    earth.push(endRing(last, outside, rim(crest, CANAL_BANK_LIFT), 2));
    earth.push(endRing(last, rim(crest, CANAL_BANK_LIFT), rim(wall, CANAL_BANK_LIFT), 2));
    walls.push(endRing(last, rim(wall, CANAL_BANK_LIFT), rim(half, CANAL_BED_LIFT), 1.2));
  }
  const flat = (r: number, lift: number) => ({ r, y: () => last.base + lift });
  const bed = pool ? joined(openBed, endRing(last, flat(half, CANAL_BED_LIFT), flat(TIP, CANAL_BED_LIFT), 2)) : openBed;
  const water = pool
    ? joined(openWater, shadedEnd(endRing(last, flat(wetHalf, CANAL_WATER_LIFT), flat(TIP, CANAL_WATER_LIFT), 4)))
    : openWater;
  const earthMerged = mergeGeometries(earth, false);
  const liningMerged = mergeGeometries(walls, false);
  const banks = earthMerged && liningMerged ? mergeGeometries([earthMerged, liningMerged], true) : null;
  for (const geo of [...earth, ...walls, earthMerged, liningMerged]) geo?.dispose();
  // The sluice stands on the first dry section, so an intake that starts in the river keeps its jambs on
  // the bank; the white water runs just below it.
  const gateAt = Math.min(dry > 1 ? 2 : 1, secs.length - 1);
  const sluice = buildCanalSluice(secs[gateAt], width);
  const foam = buildFoam(secs.slice(gateAt), wetHalf);
  if (!banks || !sluice || !foam) {
    for (const geo of [bed, water, banks, sluice?.gate, sluice?.jambs, foam]) geo?.dispose();
    return null;
  }
  const spots = crossings.map((c) => {
    const by = (s: Section) => Math.hypot(s.x - c.x, s.z - c.z);
    return secs.reduce((best, next) => (by(next) < by(best) ? next : best));
  });
  return {
    bed,
    water,
    banks,
    gate: sluice.gate,
    jambs: sluice.jambs,
    foam,
    crossings: buildCrossings(spots, foot, heightAt, lining),
  };
}

/** Radius left at the centre of a closed end, so that no triangle there is without a face. */
const TIP = 0.02;

interface EndRim {
  r: number;
  y(x: number, z: number): number;
}

/** Half a ring round the last section, from its left bank over the end to its right one. */
function endRing(end: Section, outer: EndRim, inner: EndRim, uScale: number): THREE.BufferGeometry {
  const steps = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  // (nx, nz) points to the left bank; the direction of travel is a quarter turn from it.
  const [tx, tz] = [end.nz, -end.nx];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    const [dx, dz] = [end.nx * Math.cos(a) + tx * Math.sin(a), end.nz * Math.cos(a) + tz * Math.sin(a)];
    for (const rim of [outer, inner]) {
      const [x, z] = [end.x + dx * rim.r, end.z + dz * rim.r];
      positions.push(x, rim.y(x, z), z);
      uvs.push((end.along + a * outer.r) / uScale, (outer.r - rim.r) / uScale);
    }
    if (i < steps) indices.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** The water of the end keeps the sheet's shading: light at the rim, deep in the middle. */
function shadedEnd(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const count = geo.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.fill(i % 2 === 0 ? CANAL_EDGE_SHADE : 1, i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function joined(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const merged = mergeGeometries([a, b], false)!;
  a.dispose();
  b.dispose();
  return merged;
}

/** Water depth shade at the edges of the sheet against its centre line (vertex colour, multiplies the tint). */
export const CANAL_EDGE_SHADE = 1.25;

/**
 * The water sheet in two halves that share a centre line, so a vertex colour can darken the deep middle
 * against the shallow edges; the UVs run along the channel (u) for the scrolling ripples.
 */
function waterSheet(secs: Section[], wetHalf: number, y: (s: Section) => number): THREE.BufferGeometry {
  const left = strip(secs, wetHalf, 0, y, y, wetHalf, 4);
  const right = strip(secs, 0, -wetHalf, y, y, wetHalf, 4);
  for (const [geo, edgeFirst] of [
    [left, true],
    [right, false],
  ] as const) {
    const count = geo.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const edge = i % 2 === 0 ? edgeFirst : !edgeFirst;
      colors.fill(edge ? CANAL_EDGE_SHADE : 1, i * 3, i * 3 + 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  const merged = mergeGeometries([left, right], false)!;
  left.dispose();
  right.dispose();
  return merged;
}

/** White water over the first metres below the intake, just above the water sheet. */
function buildFoam(secs: Section[], wetHalf: number): THREE.BufferGeometry | null {
  const length = 3.2;
  const start = secs[0]?.along ?? 0;
  const head = secs.filter((s) => s.along - start <= length);
  if (head.length < 2) return null;
  const geo = strip(
    head,
    wetHalf,
    -wetHalf,
    (s) => s.base + CANAL_WATER_LIFT + 0.015,
    (s) => s.base + CANAL_WATER_LIFT + 0.015,
    1,
    1,
  );
  // The foam texture runs along u (0 at the gate) and across v: remap the strip's UVs to the patch.
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (head[Math.floor(i / 2)].along - start) / length, i % 2);
  uv.needsUpdate = true;
  return geo;
}

/** How far a raised slab is drawn up into the sluice's lintel while the gate stands open. */
export const CANAL_SLAB_RAISE = 0.5;

/** Texture scale of a dressed stone: one tile of the stone map per this many metres. */
const STONE_TILE = 0.7;

/**
 * A dressed block with its UVs in metres, so the stone map keeps its scale on every face (a raw box
 * stretches one tile over each face, whatever its size).
 */
function stoneBlock(w: number, h: number, d: number): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(w, h, d);
  const uv = box.getAttribute('uv');
  // Face order: +x, -x, +y, -y, +z, -z, four vertices each.
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let face = 0; face < 6; face++) {
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[face][0]) / STONE_TILE, (uv.getY(i) * dims[face][1]) / STONE_TILE);
    }
  }
  uv.needsUpdate = true;
  return box;
}

/** Long slabs laid side by side from bank to bank, flush with the ground, each a little out of true. */
function crossingSlabs(s: Section, reach: number, heightAt: (x: number, z: number) => number): THREE.BufferGeometry[] {
  const yaw = Math.atan2(-s.nz, s.nx);
  const count = 4;
  const each = (CANAL_CROSSING_HALF * 2) / count;
  return Array.from({ length: count }, (_, i) => {
    const along = (i - (count - 1) / 2) * each;
    const uneven = ((i * 0.618034) % 1) - 0.5;
    const at = (d: number) => heightAt(s.x + s.nx * d + s.nz * along, s.z + s.nz * d - s.nx * along);
    const y = Math.max(at(0), at(reach), at(-reach)) + 0.03 + uneven * 0.06;
    const block = stoneBlock(reach * 2 + 0.5 + uneven * 0.5, 0.18, each - 0.12);
    return placeBlock(block, s, yaw, uneven * 0.3, along, y, uneven * 0.05);
  });
}

/**
 * The roof of a covered stretch as stones: one slab across the channel after another, no two alike in width, reach
 * or level, with the earth showing in the joints.
 */
function roofSlabs(
  roof: readonly Section[],
  reach: number,
  heightAt: (x: number, z: number) => number,
): THREE.BufferGeometry[] {
  const slabs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < roof.length - 1; i++) {
    const a = roof[i]!;
    const b = roof[i + 1]!;
    if (!a.covered && !b.covered) continue;
    const roll = Math.abs(Math.sin((i + 1) * 91.7) * 43758.5453);
    const uneven = (roll % 1) - 0.5;
    const s = { ...a, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const at = (d: number) => heightAt(s.x + s.nx * d, s.z + s.nz * d);
    const wide = Math.hypot(b.x - a.x, b.z - a.z);
    const thick = 0.24;
    const top = Math.max(at(0), at(reach), at(-reach)) + SLAB_LIFT + uneven * 0.03;
    const block = stoneBlock(reach * 1.7 + uneven * 0.5, thick, wide * (0.9 + uneven * 0.08));
    const placed = placeBlock(block, s, Math.atan2(-s.nz, s.nx), uneven * 0.2, 0, top - thick / 2, uneven * 0.06);
    slabs.push(placed);
  }
  return slabs;
}

/** Logs laid side by side from bank to bank, uneven at the ends, and the trodden earth over their middle. */
function crossingLogs(
  s: Section,
  reach: number,
  heightAt: (x: number, z: number) => number,
): { logs: THREE.BufferGeometry[]; earth: THREE.BufferGeometry } {
  const yaw = Math.atan2(-s.nz, s.nx);
  const count = 11;
  const each = (CANAL_CROSSING_HALF * 2) / count;
  const at = (d: number, along: number) => heightAt(s.x + s.nx * d + s.nz * along, s.z + s.nz * d - s.nx * along);
  const level = Math.max(at(0, 0), at(reach, 0), at(-reach, 0));
  const logs = Array.from({ length: count }, (_, i) => {
    const uneven = ((i * 0.618034) % 1) - 0.5;
    const thick = each * (0.5 + uneven * 0.12);
    const long = reach * 2 + 0.5 + uneven * 0.7;
    const log = new THREE.CylinderGeometry(thick * 0.9, thick, long, 7).rotateZ(Math.PI / 2);
    return placeBlock(log, s, yaw, uneven * 0.35, (i - (count - 1) / 2) * each, level - 0.05, uneven * 0.05);
  });
  const across = reach * 2 - 0.1;
  const along = CANAL_CROSSING_HALF * 2 - 0.2;
  const earth = new THREE.PlaneGeometry(across, along, 10, 8).rotateX(-Math.PI / 2);
  const pos = earth.getAttribute('position');
  const uv = earth.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rim = Math.max(Math.abs(x) / (across / 2), Math.abs(z) / (along / 2));
    const lump = Math.sin(x * 5.1 + z * 2.3) * Math.cos(z * 6.7 - x * 1.9);
    // It thins out to nothing between the logs before it reaches their ends.
    pos.setY(i, 0.11 - 0.2 * rim ** 4 + lump * 0.025);
    uv.setXY(i, x / 2, z / 2);
  }
  earth.computeVertexNormals();
  return { logs, earth: placeBlock(earth, s, yaw, 0, 0, level) };
}

function buildCrossings(
  spots: readonly Section[],
  reach: number,
  heightAt: (x: number, z: number) => number,
  lining: CanalLining,
): THREE.BufferGeometry | null {
  if (!spots.length) return null;
  if (lining === 'stone') {
    const slabs = spots.flatMap((s) => crossingSlabs(s, reach, heightAt));
    const merged = mergeGeometries([mergeGeometries(slabs, false)], true);
    slabs.forEach((geo) => geo.dispose());
    return merged;
  }
  const laid = spots.map((s) => crossingLogs(s, reach, heightAt));
  const logs = laid.flatMap((c) => c.logs);
  const earth = laid.map((c) => c.earth);
  const merged = mergeGeometries([mergeGeometries(logs, false), mergeGeometries(earth, false)], true);
  [...logs, ...earth].forEach((geo) => geo.dispose());
  return merged;
}

/** Place a block at `(lateral, along, y)` of a section, turned `yaw` plus its own small twist. */
function placeBlock(
  block: THREE.BufferGeometry,
  s: Section,
  yaw: number,
  lateral: number,
  along: number,
  y: number,
  twist = 0,
): THREE.BufferGeometry {
  block.rotateY(yaw + twist);
  // Along the trace is the normal turned a quarter: (nz, -nx).
  block.translate(s.x + s.nx * lateral + s.nz * along, y, s.z + s.nz * lateral - s.nx * along);
  return block;
}

/**
 * The intake sluice: on each berm a jamb of three dressed blocks, set a little out of true like hand-laid
 * stone, a lintel across the top that frames the gate, and the stone slab that shuts the channel.
 * Deterministic, so screenshots and replays match.
 */
function buildCanalSluice(
  s: Section,
  width: number,
): { gate: THREE.BufferGeometry; jambs: THREE.BufferGeometry } | null {
  // Box x runs across the channel (along the section's normal).
  const yaw = Math.atan2(-s.nz, s.nx);
  const half = width / 2;
  const foot = s.base + CANAL_BED_LIFT;
  const pieces: THREE.BufferGeometry[] = [];
  const courses = [
    { w: 0.5, h: 0.34, d: 0.56, shift: 0.0, twist: 0.0 },
    { w: 0.44, h: 0.3, d: 0.5, shift: 0.025, twist: 0.05 },
    { w: 0.47, h: 0.3, d: 0.52, shift: -0.02, twist: -0.04 },
  ];
  let jambTop = foot;
  for (const side of [-1, 1]) {
    const d = side * (half + 0.24);
    let y = foot;
    courses.forEach((c, i) => {
      const twist = c.twist * side;
      pieces.push(
        placeBlock(stoneBlock(c.w, c.h, c.d), s, yaw, d + c.shift * side, c.shift * (i - 1), y + c.h / 2, twist),
      );
      y += c.h + 0.01;
    });
    jambTop = y;
  }
  // The lintel bridges both jambs: the frame that reads as a gate from the RTS camera.
  const span = width + 0.48 + 0.5;
  pieces.push(placeBlock(stoneBlock(span, 0.2, 0.46), s, yaw, 0, 0, jambTop + 0.1, 0.01));
  const jambs = mergeGeometries(pieces, false);
  pieces.forEach((geo) => geo.dispose());
  // The slab sits in the jambs' groove, from the bed to just over the water.
  const slabHeight = CANAL_WATER_LIFT - CANAL_BED_LIFT + 0.28;
  const slab = placeBlock(stoneBlock(width + 0.36, slabHeight, 0.1), s, yaw, 0, 0.02, foot + slabHeight / 2);
  // Merged into a plain BufferGeometry: the canal is built from ribbons and dressed stone, never boxes.
  const gate = mergeGeometries([slab], false);
  slab.dispose();
  if (!jambs || !gate) {
    jambs?.dispose();
    gate?.dispose();
    return null;
  }
  return { gate, jambs };
}
