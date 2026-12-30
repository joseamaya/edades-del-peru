import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Projectile } from '../src/entities/Projectile';
import { ProjectileView } from '../src/rendering/ProjectileView';

function shot(kind: string, dead: boolean): Projectile {
  const at = { x: 0, y: 1, z: 0 };
  return { pos: at, dir: { x: 1, y: 0, z: 0 }, kind, dead, impact: dead, area: 0 } as unknown as Projectile;
}

describe('projectile glows', () => {
  it('never hide what lies behind them: the burst and the trail write no depth', () => {
    const scene = new THREE.Scene();
    new ProjectileView(scene, shot('sling_stone', true)).sync(0.1);
    expect(scene.children).toHaveLength(1);
    const tracer = new ProjectileView(scene, shot('tracer', false));
    tracer.sync(0.1);
    tracer.dispose();
    const glows = scene.children.map((o) => (o as THREE.Mesh).material as THREE.MeshBasicMaterial);
    expect(glows).toHaveLength(2);
    for (const glow of glows) expect([glow.transparent, glow.depthWrite]).toEqual([true, false]);
  });
});
