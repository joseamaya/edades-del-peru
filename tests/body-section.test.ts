import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ellipticalShell } from '../src/rendering/bodySection';

describe('ellipticalShell', () => {
  const section = { cx: 0.01, cz: 0.02, hw: 0.1, hd: 0.12 };

  it('closes a ring with no gap and keeps every vertex on its ellipse', () => {
    const geometry = ellipticalShell(
      [
        { y: 0, section },
        { y: 0.03, section },
      ],
      16,
    );
    const position = geometry.getAttribute('position');
    expect(position.count).toBe(32);
    expect(geometry.index!.count).toBe(16 * 6);
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      expect(Math.hypot((v.x - section.cx) / section.hw, (v.z - section.cz) / section.hd)).toBeCloseTo(1, 5);
    }
  });

  it("leaves the front open by each row's own gap and drops the back", () => {
    const geometry = ellipticalShell(
      [
        { y: 0.2, section, gap: Math.PI * 0.5 },
        { y: 0, section, gap: Math.PI },
      ],
      8,
      0,
      0.04,
    );
    const position = geometry.getAttribute('position');
    expect(position.count).toBe(18);
    const v = new THREE.Vector3();
    let backY = Infinity;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      // Nothing crosses the opening in front of +Z.
      const theta = Math.atan2((v.x - section.cx) / section.hw, (v.z - section.cz) / section.hd);
      expect(Math.abs(theta)).toBeGreaterThanOrEqual(Math.PI * 0.25 - 1e-6);
      if (i >= 9 && Math.abs(Math.abs(theta) - Math.PI) < 1e-6) backY = v.y;
    }
    expect(backY).toBeCloseTo(-0.04, 5);
  });
});
