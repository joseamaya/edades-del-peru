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
  const points: [number, number][] = [];
  const v = new THREE.Vector3();
  for (const mesh of meshes) {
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
      if (Math.abs(v.y - y) <= tolerance) points.push([v.x, v.z]);
    }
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
      positions.push(section.cx + Math.sin(theta) * section.hw, ringY, section.cz + Math.cos(theta) * section.hd);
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
