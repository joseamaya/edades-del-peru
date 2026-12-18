import * as THREE from 'three';

const cache = new Map<string, THREE.Color>();

/**
 * The render-side colour of a player, from the simulation's `colorHex`.
 * Shared per hex and read-only: callers copy or clone it, never mutate it.
 */
export function playerColor(colorHex: string): THREE.Color {
  let color = cache.get(colorHex);
  if (!color) {
    color = new THREE.Color(colorHex);
    cache.set(colorHex, color);
  }
  return color;
}
