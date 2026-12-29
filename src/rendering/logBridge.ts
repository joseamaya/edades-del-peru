import * as THREE from 'three';
import { mergeStaticByMaterial } from './mergeStatic';

export interface LogBridgeSpec {
  /** Middle of the deck; it runs north-south. */
  x: number;
  z: number;
  width: number;
  span: number;
  /** Height of the deck, just over the causeway the terrain generator raises for the pathfinder. */
  deck: number;
  /**
   * Rough work: uneven logs lashed together, trodden earth and straw over them and laid stones at both ends, the
   * common Andean log bridge. The middle of the deck keeps `deck` as its level.
   */
  rough?: boolean;
}

/**
 * A narrow log deck on dry-stone abutments with rope rails, drawn over the causeway the pathfinder walks: the common
 * Andean form for a short span (Hyslop, *The Inka Road System*). It stands for the bridge of Cotabamba (Sarmiento,
 * ch. LXV) and for Pilpinto's (1780): the sources name both bridges and neither says how they were built. World
 * positions are absolute: the group is added to the scene root.
 */
export function logBridge(heightAt: (x: number, z: number) => number, spec: LogBridgeSpec): THREE.Group {
  if (spec.rough) return roughLogBridge(heightAt, spec);
  const group = new THREE.Group();
  group.name = 'log-bridge';
  const wood = new THREE.MeshStandardMaterial({ color: '#76593a', roughness: 0.95 });
  const darkWood = new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: 0.95 });
  const stone = new THREE.MeshStandardMaterial({ color: '#8b857a', roughness: 1 });
  const rope = new THREE.MeshStandardMaterial({ color: '#b39a66', roughness: 1 });
  const { x, z, span, deck: deckTop } = spec;
  const width = spec.width + 0.6;
  const add = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  // The deck: logs laid across the span, side by side, with two stringers under them.
  const logs = Math.max(9, Math.ceil(width / 0.42) + 1);
  const log = new THREE.CylinderGeometry(0.22, 0.24, span, 7);
  log.rotateX(Math.PI / 2);
  for (let i = 0; i < logs; i++) {
    const lx = x - width / 2 + (width / (logs - 1)) * i;
    const mesh = new THREE.Mesh(log, i % 3 === 1 ? darkWood : wood);
    mesh.position.set(lx, deckTop - 0.2 + (i % 2) * 0.03, z);
    add(mesh);
  }
  // The abutments: dry-stone blocks on each bank, where the logs rest.
  for (const end of [-1, 1]) {
    const ez = z + end * (span / 2 - 0.9);
    const ground = Math.min(heightAt(x, ez), deckTop - 0.4);
    const h = deckTop - 0.35 - ground + 1.2;
    const block = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, h, 2.2), stone);
    block.position.set(x, ground - 1.2 + h / 2, ez);
    add(block);
    // Posts at the corners that carry the rope rails.
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.5, 6), darkWood);
      post.position.set(x + side * (width / 2 + 0.25), deckTop + 0.6, ez);
      add(post);
    }
  }
  // The rope rails, sagging a little between the posts.
  for (const side of [-1, 1]) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const sag = Math.sin(t * Math.PI) * 0.35;
      points.push(new THREE.Vector3(x + side * (width / 2 + 0.25), deckTop + 1.2 - sag, z + (t - 0.5) * (span - 1.8)));
    }
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 16, 0.05, 5), rope);
    add(rail);
  }
  // One draw call per material (four), not one per log, block, post and rail.
  mergeStaticByMaterial(group);
  return group;
}

/** A repeatable number in 0..1 for piece `i`: the bridge is the same in every match. */
function grain(i: number): number {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}

/** The bridge of Cotabamba: see `LogBridgeSpec.rough`. */
function roughLogBridge(heightAt: (x: number, z: number) => number, spec: LogBridgeSpec): THREE.Group {
  const group = new THREE.Group();
  group.name = 'log-bridge';
  const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
  const woods = [material('#7a5f42'), material('#64503a')];
  const stones = [material('#8f887b'), material('#777063')];
  const rope = material('#b39a66');
  const earth = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, vertexColors: true });
  const straw = material('#a08c5e');
  const { x, z, span, deck } = spec;
  const half = (spec.width + 0.6) / 2;
  const add = (geometry: THREE.BufferGeometry, look: THREE.Material, px: number, py: number, pz: number, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, look);
    mesh.position.set(px, py, pz);
    mesh.rotation.y = ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // The logs: side by side, none of the same girth, length or line, thinner at one end.
  let n = 0;
  for (let lx = -half; lx <= half + 0.05; n++) {
    const girth = 0.19 + grain(n) * 0.09;
    const length = span + (grain(n + 40) - 0.5) * 1.6;
    const log = new THREE.CylinderGeometry(girth * 0.84, girth, length, 7);
    log.rotateX(n % 2 ? Math.PI / 2 : -Math.PI / 2);
    const skew = (grain(n + 80) - 0.5) * 0.014;
    add(log, woods[n % 3 === 1 ? 1 : 0]!, x + lx, deck - 0.06 - girth, z + (grain(n + 120) - 0.5) * 0.7, skew);
    lx += girth * 1.85;
  }
  // The cross poles the logs are tied to, with the turns of rope over them.
  const ties = Math.max(4, Math.round(span / 3.4));
  for (let i = 0; i < ties; i++) {
    const tz = z + (i / (ties - 1) - 0.5) * (span - 4.4);
    const pole = new THREE.CylinderGeometry(0.1, 0.12, half * 2 + 0.9, 6);
    pole.rotateZ(Math.PI / 2);
    add(pole, woods[1]!, x, deck - 0.03, tz, (grain(i + 200) - 0.5) * 0.05);
    for (const side of [-1, 1]) {
      for (const turn of [-0.09, 0.09]) {
        const coil = new THREE.TorusGeometry(0.2, 0.04, 5, 9);
        coil.rotateY(Math.PI / 2);
        add(coil, rope, x + side * (half - 0.12) + turn, deck - 0.06, tz);
      }
    }
  }
  // Earth trodden over the logs, thin at its edges so the timber comes through, and straw scattered in it.
  add(troddenEarth(half * 0.92, span / 2 - 0.3), earth, x, deck, z);
  for (let i = 0; i < 90; i++) {
    const wisp = new THREE.BoxGeometry(0.03, 0.02, 0.25 + grain(i + 300) * 0.35);
    const wx = x + (grain(i + 340) - 0.5) * half * 1.5;
    add(wisp, straw, wx, deck + 0.075, z + (grain(i + 390) - 0.5) * (span - 2), grain(i + 440) * Math.PI);
  }
  // The abutments: rough stones laid in courses on each bank, under the ends of the logs.
  for (const end of [-1, 1]) {
    const ez = z + end * (span / 2 - 0.9);
    const foot = Math.min(heightAt(x - half, ez), heightAt(x + half, ez), deck - 0.6) - 0.5;
    const top = deck - 0.42;
    const courses = Math.max(2, Math.ceil((top - foot) / 0.5));
    const rise = (top - foot) / courses;
    add(new THREE.BoxGeometry(half * 2 + 0.3, top - foot, 1.7), stones[1]!, x, (top + foot) / 2, ez);
    for (let c = 0; c < courses; c++) {
      let sx = -half - 0.35 + (c % 2) * 0.2;
      for (let k = 0; sx < half - 0.3; k++) {
        const id = 500 + (end + 1) * 200 + c * 23 + k;
        const w = 0.55 + grain(id) * 0.55;
        const depth = 2 + grain(id + 7) * 0.35;
        const stone = new THREE.BoxGeometry(w * 0.96, rise * 0.95, depth);
        add(
          stone,
          stones[id % 3 === 0 ? 1 : 0]!,
          x + sx + w / 2,
          foot + rise * (c + 0.5),
          ez,
          (grain(id + 9) - 0.5) * 0.08,
        );
        sx += w;
      }
    }
    for (const side of [-1, 1]) {
      const post = new THREE.CylinderGeometry(0.1, 0.13, 1.7, 6);
      add(post, woods[1]!, x + side * (half + 0.3), deck + 0.5, ez).rotation.z = side * -0.06;
    }
  }
  // The hand ropes hang between the posts.
  for (const side of [-1, 1]) {
    const line = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const sag = Math.sin(t * Math.PI) * 0.45;
      return new THREE.Vector3(x + side * (half + 0.28), deck + 1.15 - sag, z + (t - 0.5) * (span - 1.8));
    });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 18, 0.05, 5), rope, 0, 0, 0);
  }
  mergeStaticByMaterial(group);
  return group;
}

/**
 * Earth over the logs, round the origin: thick down the middle, sinking between the logs at its wandering edges, its
 * colour uneven from dry to damp.
 */
function troddenEarth(half: number, reach: number): THREE.BufferGeometry {
  const strip = new THREE.PlaneGeometry(half * 2, reach * 2, 14, 56);
  strip.rotateX(-Math.PI / 2);
  const at = strip.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const dry = new THREE.Color('#8b7a5c');
  const damp = new THREE.Color('#5f513b');
  const tone = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const across = Math.abs(at.getX(i)) / half;
    const along = Math.abs(at.getZ(i)) / reach;
    const patch = 0.5 + 0.5 * Math.sin(at.getZ(i) * 1.1 + Math.sin(at.getX(i) * 2.3) * 1.4);
    const cover = 1 - Math.max(across, along * along * 0.8);
    at.setY(i, Math.min(0.05, cover * 0.34 - 0.21 + patch * 0.09 + (grain(i + 900) - 0.5) * 0.07));
    tone.lerpColors(damp, dry, 0.25 + patch * 0.35 + grain(i + 1900) * 0.4);
    tone.toArray(colors, i * 3);
  }
  strip.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  strip.computeVertexNormals();
  return strip;
}
