import * as THREE from 'three';

/**
 * Paint the shared body under garments in the garment's colour.
 *
 * Sleeves, breeches, coats, tunics and skirts are shells over the skinned body, while the body under them
 * bulges as a limb bends. Where the body breaks through a shell it showed bare skin in patches over the
 * cloth. With the covered region painted, whatever pokes through is the garment's colour.
 *
 * Each vertex takes the colour of the region its strongest covered bone belongs to. The caller classifies
 * the vertex's posed, world-space position at dressing time (the bind pose for both the uniform and the
 * Andean tunic).
 *
 * The painted geometry shares every attribute with the asset's body and adds one `paint` attribute; it is
 * cached per body, key and colours for the session and never disposed, because disposing it would release
 * the shared buffers.
 */
export type PaintRegion = 'coat' | 'trousers' | 'boots' | null;

export interface BodyPaintHandle<R extends string = string> {
  /** Re-paint with new garment colours (a hero retint after the rig was dressed). */
  setColors(colors: Record<R, number>): void;
}

export interface BodyPaintOptions {
  /**
   * Classify by the vertex's overall dominant bone instead of the strongest *covered* bone. The Andean
   * shells use it: a hip vertex that the skirt does not cover must stay skin even when a spine weight would
   * otherwise pull it into the tunic's box.
   */
  dominant?: boolean;
  /**
   * Metres the covered skin draws in, by region. Under a patterned cloth no single colour hides the thigh that breaks
   * through in a stride, so there it stays inside the cloth instead.
   */
  sink?: Partial<Record<string, number>>;
}

/** Metres per unit of a geometry's own positions, measured between its two most distant corners in height. */
function metresPerUnit(body: THREE.SkinnedMesh, position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const raw = [new THREE.Vector3(), new THREE.Vector3()];
  const posed = [new THREE.Vector3(), new THREE.Vector3()];
  const ends = [0, 0];
  for (let i = 1; i < position.count; i++) {
    if (position.getY(i) < position.getY(ends[0]!)) ends[0] = i;
    if (position.getY(i) > position.getY(ends[1]!)) ends[1] = i;
  }
  ends.forEach((index, k) => {
    raw[k]!.fromBufferAttribute(position, index);
    body.getVertexPosition(index, posed[k]!).applyMatrix4(body.matrixWorld);
  });
  return posed[0]!.distanceTo(posed[1]!) / raw[0]!.distanceTo(raw[1]!);
}

const geometryCache = new Map<string, THREE.BufferGeometry>();
const materialCache = new WeakMap<THREE.Material, THREE.Material>();
const sourceGeometries = new WeakMap<THREE.SkinnedMesh, THREE.BufferGeometry>();
const sourceMaterials = new WeakMap<THREE.SkinnedMesh, THREE.Material | THREE.Material[]>();

function paintedMaterial(source: THREE.Material): THREE.Material {
  const cached = materialCache.get(source);
  if (cached) return cached;
  const material = source.clone();
  material.name = `${source.name}:painted`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 paint;\nvarying vec4 vPaint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPaint = paint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vPaint;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vPaint.rgb, vPaint.a);',
      );
  };
  material.customProgramCacheKey = () => 'body-paint';
  materialCache.set(source, material);
  return material;
}

function originalGeometry(body: THREE.SkinnedMesh): THREE.BufferGeometry {
  let geometry = sourceGeometries.get(body);
  if (!geometry) {
    geometry = body.geometry;
    sourceGeometries.set(body, geometry);
  }
  return geometry;
}

function originalMaterial(body: THREE.SkinnedMesh): THREE.Material | THREE.Material[] {
  let material = sourceMaterials.get(body);
  if (!material) {
    material = body.material;
    sourceMaterials.set(body, material);
  }
  return material;
}

function colorKey(colors: Record<string, number>): string {
  return Object.entries(colors)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([region, value]) => `${region}:${value.toString(16)}`)
    .join(',');
}

/**
 * Replace `body`'s geometry and material with the painted ones. `regionOf` gets the vertex's strongest
 * covered bone and its posed, world-space position at dressing time, and returns the region key, or null
 * for skin.
 */
export function paintBodyUnderGarments<R extends string>(
  body: THREE.SkinnedMesh,
  key: string,
  colors: Record<R, number>,
  regionOf: (bone: string, position: THREE.Vector3) => R | null,
  options: BodyPaintOptions = {},
): BodyPaintHandle<R> {
  const source = originalGeometry(body);
  const { sink } = options;
  const cacheKey = `${source.uuid}|${key}|${colorKey(colors)}|${sink ? JSON.stringify(sink) : ''}`;
  let geometry = geometryCache.get(cacheKey);
  if (!geometry) {
    const skinIndex = source.getAttribute('skinIndex');
    const skinWeight = source.getAttribute('skinWeight');
    const count = source.getAttribute('position').count;
    const paint = new Float32Array(count * 4);
    const bones = body.skeleton.bones;
    const linear: Record<string, THREE.Color> = {};
    for (const [region, value] of Object.entries(colors) as [string, number][]) {
      linear[region] = new THREE.Color(value);
    }
    body.updateMatrixWorld(true);
    body.skeleton.update();
    const surface = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const sunk = sink ? new Float32Array(count * 3) : null;
    const perMetre = sink ? 1 / metresPerUnit(body, surface) : 0;
    const position = new THREE.Vector3();
    if (sunk) for (let i = 0; i < count; i++) position.fromBufferAttribute(surface, i).toArray(sunk, i * 3);
    for (let i = 0; i < count; i++) {
      let best: R | null = null;
      body.getVertexPosition(i, position).applyMatrix4(body.matrixWorld);
      if (options.dominant) {
        let strongest = -1;
        let bestWeight = 0;
        for (let k = 0; k < 4; k++) {
          const weight = skinWeight.getComponent(i, k);
          if (weight > bestWeight) {
            bestWeight = weight;
            strongest = skinIndex.getComponent(i, k);
          }
        }
        best = regionOf(bones[strongest]?.name ?? '', position);
      } else {
        // Strongest bone among those that carry a garment.
        let bestWeight = 0;
        let covered = 0;
        for (let k = 0; k < 4; k++) {
          const weight = skinWeight.getComponent(i, k);
          if (weight <= 0) continue;
          const bone = bones[skinIndex.getComponent(i, k)]?.name ?? '';
          const region = regionOf(bone, position);
          if (!region) continue;
          covered += weight;
          if (weight > bestWeight) {
            bestWeight = weight;
            best = region;
          }
        }
        // A vertex mostly on an uncovered bone (neck, hand, head) stays skin.
        if (!best || covered < 0.5) continue;
      }
      if (!best) continue;
      const c = linear[best];
      paint.set([c.r, c.g, c.b, 1], i * 4);
      const depth = (sink?.[best] ?? 0) * perMetre;
      if (sunk && depth) {
        sunk[i * 3]! -= normal.getX(i) * depth;
        sunk[i * 3 + 1]! -= normal.getY(i) * depth;
        sunk[i * 3 + 2]! -= normal.getZ(i) * depth;
      }
    }
    geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
    if (sunk) geometry.setAttribute('position', new THREE.BufferAttribute(sunk, 3));
    geometry.setAttribute('paint', new THREE.BufferAttribute(paint, 4));
    geometry.setIndex(source.index);
    for (const group of source.groups) geometry.addGroup(group.start, group.count, group.materialIndex);
    geometry.boundingBox = source.boundingBox;
    geometry.boundingSphere = source.boundingSphere;
    geometryCache.set(cacheKey, geometry);
  }
  body.geometry = geometry;
  const material = originalMaterial(body);
  body.material = Array.isArray(material) ? material.map(paintedMaterial) : paintedMaterial(material);
  return {
    setColors(next: Record<R, number>): void {
      paintBodyUnderGarments(body, key, next, regionOf, options);
    },
  };
}
