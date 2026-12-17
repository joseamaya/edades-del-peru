import * as THREE from 'three';

/**
 * A horizontal cross-section of the skinned body, as the smallest axis-aligned ellipse (centre and
 * half-axes) that holds every sampled vertex. Garments that wrap the body (a headband, a mantle) are
 * fitted to it instead of to hand-tuned radii, so they hug the mesh they dress instead of floating
 * around it.
 */
export interface BodySection {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  /**
   * With `outline`, the reach from the centre angle by angle ({@link OUTLINE_BINS} bins, angle 0 at +Z and
   * π/2 at +X): a shell built on it follows a boxy head instead of the ellipse that holds it, which stood 2–3
   * cm off the sides, the brow and the nape.
   */
  radii?: number[];
}

export const OUTLINE_BINS = 48;

/** A section's reach at angle `theta` (0 at +Z, π/2 at +X): its outline if it has one, else its ellipse. */
export function sectionReach(section: BodySection, theta: number): [number, number] {
  if (!section.radii) return [Math.sin(theta) * section.hw, Math.cos(theta) * section.hd];
  const turn = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
  const at = turn * OUTLINE_BINS;
  const k = Math.floor(at) % OUTLINE_BINS;
  const f = at - Math.floor(at);
  const r = section.radii[k] * (1 - f) + section.radii[(k + 1) % OUTLINE_BINS] * f;
  return [Math.sin(theta) * r, Math.cos(theta) * r];
}

const sectionCache = new Map<string, BodySection | null>();

/**
 * Measures the visible skinned meshes in `names` at height `y` of `frame`'s local space (or of a frame
 * that only translates by `origin`, when `frame` is null), from the vertices within `tolerance` of it.
 * `keep` filters vertices by their dominant bone. The result is cached per geometry and query: every
 * unit of an asset shares the geometry, so the scan runs once per asset, gender and garment.
 */
export function bodySection(
  root: THREE.Object3D,
  names: readonly string[],
  frame: THREE.Object3D | null,
  origin: THREE.Vector3,
  y: number,
  tolerance: number,
  keep?: (bone: string) => boolean,
  tag = '',
  outline?: { backDrop: number },
): BodySection | null {
  const meshes = names
    .map((name) => root.getObjectByName(name) as THREE.SkinnedMesh | undefined)
    .filter((mesh): mesh is THREE.SkinnedMesh => !!mesh?.isSkinnedMesh && mesh.visible);
  if (!meshes.length) return null;
  const key = `${meshes.map((mesh) => mesh.geometry.uuid).join('+')}|${frame?.name ?? '-'}|${y.toFixed(3)}|${tag}`;
  if (sectionCache.has(key)) return sectionCache.get(key) ?? null;

  root.updateMatrixWorld(true);
  const toFrame = frame
    ? frame.matrixWorld.clone().invert()
    : new THREE.Matrix4().makeTranslation(origin.clone().negate());
  // With an outline, a vertex counts at the height the ring has over it: `y` at the front, `backDrop` lower
  // over the back (see `ellipticalShell`), so a tilted band is measured where it actually sits.
  const drop = outline?.backDrop ?? 0;
  const candidates: [number, number, number][] = [];
  const v = new THREE.Vector3();
  // With an outline, every vertex in the frame (null where `keep` drops it), to slice the triangles.
  const framed: (Float32Array | null)[] = [];
  const kept: (Uint8Array | null)[] = [];
  for (const mesh of meshes) {
    const all = outline ? new Float32Array(mesh.geometry.attributes.position.count * 3) : null;
    const ok = outline ? new Uint8Array(mesh.geometry.attributes.position.count) : null;
    framed.push(all);
    kept.push(ok);
    const position = mesh.geometry.attributes.position;
    const skinIndex = mesh.geometry.attributes.skinIndex;
    const skinWeight = mesh.geometry.attributes.skinWeight;
    const bones = mesh.skeleton.bones;
    for (let i = 0; i < position.count; i++) {
      if (keep && skinIndex && skinWeight) {
        let best = 0;
        for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
        if (!keep(bones[skinIndex.getComponent(i, best)]?.name ?? '')) continue;
      }
      mesh.getVertexPosition(i, v);
      v.applyMatrix4(mesh.matrixWorld).applyMatrix4(toFrame);
      if (all && ok) {
        all[i * 3] = v.x;
        all[i * 3 + 1] = v.y;
        all[i * 3 + 2] = v.z;
        ok[i] = 1;
      }
      if (v.y >= y - drop - tolerance && v.y <= y + tolerance) candidates.push([v.x, v.y, v.z]);
    }
  }
  let points: [number, number][] = candidates
    .filter(([, py]) => Math.abs(py - y) <= tolerance)
    .map(([x, , z]) => [x, z]);
  if (drop > 0 && candidates.length) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, , z] of candidates) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const ox = (minX + maxX) / 2;
    const oz = (minZ + maxZ) / 2;
    points = candidates
      .filter(([x, py, z]) => {
        const ringY = y - (drop * (1 - Math.cos(Math.atan2(x - ox, z - oz)))) / 2;
        return Math.abs(py - ringY) <= tolerance;
      })
      .map(([x, , z]) => [x, z]);
  }
  if (outline && candidates.length) {
    // The exact cross-section: where each triangle edge crosses the (tilted) ring height. The vertices near
    // that height overstated it on a flaring hair shell, whose vertices a centimetre lower stand well out.
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, , z] of candidates) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const ox = (minX + maxX) / 2;
    const oz = (minZ + maxZ) / 2;
    const ringY = (x: number, z: number): number => y - (drop * (1 - Math.cos(Math.atan2(x - ox, z - oz)))) / 2;
    const slice: [number, number][] = [];
    meshes.forEach((mesh, m) => {
      const all = framed[m]!;
      const ok = kept[m]!;
      const index = mesh.geometry.index;
      const count = index ? index.count : all.length / 3;
      const at = (n: number): number => (index ? index.getX(n) : n);
      for (let t = 0; t + 2 < count; t += 3) {
        const tri = [at(t), at(t + 1), at(t + 2)];
        if (!tri.every((i) => ok[i])) continue;
        for (let e = 0; e < 3; e++) {
          const a = tri[e];
          const b = tri[(e + 1) % 3];
          const fa = all[a * 3 + 1] - ringY(all[a * 3], all[a * 3 + 2]);
          const fb = all[b * 3 + 1] - ringY(all[b * 3], all[b * 3 + 2]);
          if (fa === 0) slice.push([all[a * 3], all[a * 3 + 2]]);
          if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
            const k = fa / (fa - fb);
            slice.push([
              all[a * 3] + (all[b * 3] - all[a * 3]) * k,
              all[a * 3 + 2] + (all[b * 3 + 2] - all[a * 3 + 2]) * k,
            ]);
          }
        }
      }
    });
    // A band is taut: it bridges the hollows between hair strands instead of dipping into them, so it
    // follows the section's convex hull, sampled densely so every outline bin lands on it.
    if (slice.length >= 6) points = densify(convexHull(slice), 0.003);
  }
  let section: BodySection | null = null;
  if (points.length >= 6) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, z] of points) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    let hw = (maxX - minX) / 2;
    let hd = (maxZ - minZ) / 2;
    // The box's inscribed ellipse cuts its corners: grow it until it holds every point.
    let k = 0;
    for (const [x, z] of points) k = Math.max(k, Math.hypot((x - cx) / hw, (z - cz) / hd));
    hw *= k;
    hd *= k;
    section = { cx, cz, hw, hd };
    if (outline) {
      const reach = new Array<number>(OUTLINE_BINS).fill(0);
      for (const [x, z] of points) {
        const turn = (((Math.atan2(x - cx, z - cz) / (Math.PI * 2)) % 1) + 1) % 1;
        const bin = Math.round(turn * OUTLINE_BINS) % OUTLINE_BINS;
        const r = Math.hypot(x - cx, z - cz);
        reach[bin] = Math.max(reach[bin], r);
      }
      // A bin still empty takes the nearest filled ones; then a smoothing that never cuts inside a vertex.
      for (let j = 0; j < OUTLINE_BINS; j++) {
        if (reach[j] > 0) continue;
        let a = 1;
        while (a < OUTLINE_BINS && reach[(j - a + OUTLINE_BINS) % OUTLINE_BINS] === 0) a++;
        let b = 1;
        while (b < OUTLINE_BINS && reach[(j + b) % OUTLINE_BINS] === 0) b++;
        const ra = reach[(j - a + OUTLINE_BINS) % OUTLINE_BINS];
        const rb = reach[(j + b) % OUTLINE_BINS];
        reach[j] = ra + ((rb - ra) * a) / (a + b);
      }
      for (let pass = 0; pass < 2; pass++) {
        const prev = reach.slice();
        for (let j = 0; j < OUTLINE_BINS; j++) {
          const avg = (prev[(j + OUTLINE_BINS - 1) % OUTLINE_BINS] + prev[j] * 2 + prev[(j + 1) % OUTLINE_BINS]) / 4;
          reach[j] = Math.max(prev[j], avg);
        }
      }
      section.radii = reach;
    }
  }
  sectionCache.set(key, section);
  return section;
}

/** One ring of {@link ellipticalShell}: its height, its ellipse and, optionally, its own front opening. */
export interface ShellRow {
  y: number;
  section: BodySection;
  gap?: number;
}

/**
 * An elliptical band of rings, one per row, spanning the angles from `gap / 2` to `2π - gap / 2` around +Z
 * (the face), so a front opening of `gap` radians stays open; a row's own `gap` overrides it, so a mantle
 * can close at the neck and open toward its hem. `backDrop` lowers the back of every ring by up to that
 * much (a headband sits lower over the nape than on the brow). Double-sided materials see both faces.
 */
export function ellipticalShell(
  rows: readonly ShellRow[],
  segments: number,
  gap = 0,
  backDrop = 0,
): THREE.BufferGeometry {
  const closed = gap <= 0 && rows.every((row) => !row.gap);
  const columns = closed ? segments : segments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let r = 0; r < rows.length; r++) {
    const { y, section } = rows[r];
    const rowGap = rows[r].gap ?? gap;
    for (let c = 0; c < columns; c++) {
      const t = c / segments;
      const theta = rowGap / 2 + t * (Math.PI * 2 - rowGap);
      const ringY = y - (backDrop * (1 - Math.cos(theta))) / 2;
      const [dx, dz] = sectionReach(section, theta);
      positions.push(section.cx + dx, ringY, section.cz + dz);
      uvs.push(t, r / Math.max(1, rows.length - 1));
    }
  }
  const index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < segments; c++) {
      const a = r * columns + c;
      const b = r * columns + ((c + 1) % columns);
      const d = (r + 1) * columns + c;
      const e = (r + 1) * columns + ((c + 1) % columns);
      index.push(a, d, b, b, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Andrew's monotone chain: the convex hull of 2D points, counter-clockwise. */
function convexHull(points: readonly [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]): number =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** A closed polygon with extra points every `step` along its edges. */
function densify(polygon: readonly [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
