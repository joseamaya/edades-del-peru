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
}

/**
 * A narrow log deck on dry-stone abutments with rope rails, drawn over the causeway the pathfinder walks: the common
 * Andean form for a short span (Hyslop, *The Inka Road System*). It stands for the bridge of Cotabamba (Sarmiento,
 * ch. LXV) and for Pilpinto's (1780): the sources name both bridges and neither says how they were built. World
 * positions are absolute: the group is added to the scene root.
 */
export function logBridge(heightAt: (x: number, z: number) => number, spec: LogBridgeSpec): THREE.Group {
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
