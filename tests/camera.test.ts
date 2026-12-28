import { describe, it, expect } from 'vitest';
import {
  clampFocusToMap,
  dragToWorld,
  edgeFactor,
  edgeSpeedFactor,
  edgeVector,
  focusHeight,
  groundOffsetAtNdc,
  keyPanVector,
  maxZoomForMap,
  normalize2D,
  rotateToWorld,
  viewGroundQuad,
  viewHalfExtents,
  worldPerPixel,
  CAMERA_FOV_RAD,
  CAMERA_PITCH,
} from '../src/core/cameraMath';
import { CAMERA_SPEED_SCALE } from '../src/core/Config';
import { CAMERA_CONFIG, type EdgeBand } from '../src/core/cameraMath';

const rect = { left: 0, top: 0, right: 800, bottom: 600 };
const fullBand = (px: number): EdgeBand => ({ sides: px, top: px, bottom: px });
const mag = (v: { x: number; y: number }): number => Math.hypot(v.x, v.y);

describe('camera keyboard pan', () => {
  it('moves along a single axis for cardinal keys', () => {
    expect(keyPanVector(['w'])).toEqual({ x: 0, y: -1 });
    expect(keyPanVector(['s'])).toEqual({ x: 0, y: 1 });
    expect(keyPanVector(['a'])).toEqual({ x: -1, y: 0 });
    expect(keyPanVector(['d'])).toEqual({ x: 1, y: 0 });
    // arrows are aliases
    expect(keyPanVector(['arrowup'])).toEqual({ x: 0, y: -1 });
    expect(keyPanVector(['arrowright'])).toEqual({ x: 1, y: 0 });
  });

  it('normalizes diagonals so W+A is not faster than W', () => {
    const w = keyPanVector(['w']);
    const wa = keyPanVector(['w', 'a']);
    expect(mag(wa)).toBeCloseTo(1, 6);
    expect(mag(wa)).toBeCloseTo(mag(w), 6);
  });

  it('is zero with no keys', () => {
    expect(keyPanVector([])).toEqual({ x: 0, y: 0 });
  });
});

describe('camera focus height', () => {
  it('looks at the slope, not at the plain below it', () => {
    expect(focusHeight(() => 18, 50, 50)).toBeCloseTo(18, 6);
    expect(focusHeight((x) => x * 0.3, 100, 40)).toBeCloseTo(30, 6);
  });

  it('softens a bank and never sinks into a river bed', () => {
    const bank = focusHeight((x) => (x > 50 ? 12 : 0), 50.1, 50);
    expect(bank).toBeGreaterThan(0);
    expect(bank).toBeLessThan(12);
    expect(focusHeight(() => -4, 50, 50)).toBe(0);
  });
});

describe('edge scrolling', () => {
  it('is zero outside the edge zone', () => {
    expect(edgeVector(400, 300, rect, fullBand(36))).toEqual({ x: 0, y: 0 });
  });

  it('is non-zero inside the zone', () => {
    const v = edgeVector(10, 300, rect, fullBand(36)); // left edge
    expect(v.x).toBeLessThan(0);
    expect(Math.abs(v.y)).toBeLessThan(1e-6);
  });

  it('is at full speed anywhere inside the zone, not only at the border pixel', () => {
    const near = edgeVector(rect.left + 16, 300, rect, fullBand(18));
    const at = edgeVector(rect.left, 300, rect, fullBand(18));
    expect(Math.abs(near.x)).toBeCloseTo(1, 6);
    expect(Math.abs(at.x)).toBeCloseTo(1, 6);
  });

  it('is zero just outside the zone', () => {
    expect(edgeVector(rect.left + 22, 300, rect, fullBand(18))).toEqual({ x: 0, y: 0 });
  });

  it('keeps the top band narrower than the sides', () => {
    expect(edgeVector(400, rect.top + 12, rect, CAMERA_CONFIG.edgeBand)).toEqual({ x: 0, y: 0 });
    expect(Math.abs(edgeVector(rect.left + 12, 300, rect, CAMERA_CONFIG.edgeBand).x)).toBeCloseTo(1, 6);
  });

  it('normalizes a corner (not faster than an edge)', () => {
    const corner = edgeVector(rect.left, rect.top, rect, fullBand(36));
    const edge = edgeVector(rect.left, 300, rect, fullBand(36));
    expect(mag(corner)).toBeCloseTo(1, 6);
    expect(mag(edge)).toBeCloseTo(1, 6);
  });

  it('returns full speed inside the zone and zero outside', () => {
    expect(edgeFactor(-100, 0, 800, 36)).toBe(-1);
    expect(edgeFactor(900, 0, 800, 36)).toBe(1);
    expect(edgeFactor(400, 0, 800, 36)).toBe(0);
    expect(edgeFactor(10, 0, 800, 18)).toBe(-1);
    expect(edgeFactor(25, 0, 800, 18)).toBe(0);
  });
});

describe('ground point under the cursor', () => {
  const aspect = 1280 / 800;
  const pitch = CAMERA_PITCH;
  const fov = CAMERA_FOV_RAD;

  it('is the target at the screen centre', () => {
    const o = groundOffsetAtNdc(0, 0, aspect, pitch, 0, fov, 34);
    expect(o.x).toBeCloseTo(0, 6);
    expect(o.y).toBeCloseTo(0, 6);
  });

  it('grows with distance from the centre and mirrors left/right', () => {
    const right = groundOffsetAtNdc(0.5, 0, aspect, pitch, 0, fov, 34);
    const left = groundOffsetAtNdc(-0.5, 0, aspect, pitch, 0, fov, 34);
    expect(right.x).toBeGreaterThan(0);
    expect(right.x).toBeCloseTo(-left.x, 6);
    expect(right.y).toBeCloseTo(0, 6);
  });

  it('looks farther north at the top of the screen', () => {
    const up = groundOffsetAtNdc(0, 0.5, aspect, pitch, 0, fov, 34);
    expect(up.y).toBeLessThan(0);
    expect(up.x).toBeCloseTo(0, 6);
  });

  it('stretches the vertical offset (same pixel count) by the pitch', () => {
    const right = groundOffsetAtNdc((2 * 100) / 1280, 0, aspect, pitch, 0, fov, 34);
    const up = groundOffsetAtNdc(0, (2 * 100) / 800, aspect, pitch, 0, fov, 34);
    expect(Math.abs(up.y)).toBeGreaterThan(right.x);
  });

  it('rotates with the yaw', () => {
    const north = groundOffsetAtNdc(0, 0.5, aspect, pitch, 0, fov, 34);
    const rotated = groundOffsetAtNdc(0, 0.5, aspect, pitch, Math.PI / 2, fov, 34);
    expect(rotated.x).toBeCloseTo(north.y, 5);
    expect(rotated.y).toBeCloseTo(0, 5);
  });

  it('scales linearly with zoom', () => {
    const near = groundOffsetAtNdc(0.4, -0.3, aspect, pitch, 0.6, fov, 34);
    const far = groundOffsetAtNdc(0.4, -0.3, aspect, pitch, 0.6, fov, 68);
    expect(far.x).toBeCloseTo(near.x * 2, 5);
    expect(far.y).toBeCloseTo(near.y * 2, 5);
  });
});

describe('edge-scroll ramp', () => {
  it('stays still during the delay', () => {
    expect(edgeSpeedFactor(0, 0.25, 0.4)).toBe(0);
    expect(edgeSpeedFactor(0.25, 0.25, 0.4)).toBe(0);
  });

  it('accelerates smoothly to full speed', () => {
    const mid = edgeSpeedFactor(0.45, 0.25, 0.4);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(edgeSpeedFactor(0.65, 0.25, 0.4)).toBe(1);
    expect(edgeSpeedFactor(5, 0.25, 0.4)).toBe(1);
  });
});

describe('middle-drag (grab the map)', () => {
  it('scales the screen delta by world-per-pixel', () => {
    const d = dragToWorld(100, 0, 0, 0.05);
    expect(d.x).toBeCloseTo(-100 * 0.05, 6);
    expect(d.y).toBeCloseTo(0, 6);
  });

  it('inverts direction relative to a camera-follow pan', () => {
    const wpp = 0.04;
    const grab = dragToWorld(50, 20, 0.7, wpp);
    const cameraFollow = rotateToWorld(50 * wpp, 20 * wpp, 0.7);
    expect(grab.x).toBeCloseTo(-cameraFollow.x, 6);
    expect(grab.y).toBeCloseTo(-cameraFollow.y, 6);
  });

  it('rotates with the camera yaw', () => {
    const straight = dragToWorld(0, 100, 0, 0.05);
    const rotated = dragToWorld(0, 100, Math.PI / 2, 0.05);
    expect(straight.x).toBeCloseTo(0, 6);
    expect(Math.abs(rotated.x)).toBeGreaterThan(0.1);
  });
});

describe('zoom-dependent speed', () => {
  it('world-per-pixel grows with zoom', () => {
    const fov = (48 * Math.PI) / 180;
    const near = worldPerPixel(28, fov, 800);
    const mid = worldPerPixel(100, fov, 800);
    const far = worldPerPixel(210, fov, 800);
    expect(near).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(near);
    expect(far).toBeGreaterThan(mid);
  });

  it('is zero for a degenerate viewport', () => {
    expect(worldPerPixel(50, 1, 0)).toBe(0);
  });
});

describe('map focus bounds', () => {
  it('clamps the focus to the edge margin, not to half a viewport', () => {
    const c = clampFocusToMap(-100, 999, 192, 8);
    expect(c.x).toBeCloseTo(8, 6);
    expect(c.y).toBeCloseTo(184, 6);
  });

  it('lets the focus reach a map corner', () => {
    const c = clampFocusToMap(0, 0, 192, 8);
    expect(c).toEqual({ x: 8, y: 8 });
  });

  it('leaves an in-bounds focus untouched', () => {
    expect(clampFocusToMap(96, 96, 192, 8)).toEqual({ x: 96, y: 96 });
  });

  it('centers a map smaller than twice the margin', () => {
    expect(clampFocusToMap(0, 0, 12, 8)).toEqual({ x: 6, y: 6 });
  });
});

describe('vector helpers', () => {
  it('normalize2D keeps direction, unit length; zero stays zero', () => {
    const v = normalize2D(3, 4);
    expect(mag(v)).toBeCloseTo(1, 6);
    expect(v.x).toBeCloseTo(0.6, 6);
    expect(normalize2D(0, 0)).toEqual({ x: 0, y: 0 });
  });
});

describe('camera speed presets', () => {
  it('are ordered slow < normal < fast, with normal = 1', () => {
    expect(CAMERA_SPEED_SCALE.slow).toBeLessThan(CAMERA_SPEED_SCALE.normal);
    expect(CAMERA_SPEED_SCALE.normal).toBeLessThan(CAMERA_SPEED_SCALE.fast);
    expect(CAMERA_SPEED_SCALE.normal).toBe(1);
  });
});

// The camera sits at `target + (sin yaw, cos yaw)*horiz` and looks at the target,
// so its ground basis is forward=(-sin, -cos) and right=(cos, -sin). Panning must
// follow that basis — the regression that made WASD/edge move sideways.
describe('pan direction matches the camera basis', () => {
  type V = { x: number; y: number };
  const forward = (yaw: number): V => ({ x: -Math.sin(yaw), y: -Math.cos(yaw) });
  const right = (yaw: number): V => ({ x: Math.cos(yaw), y: -Math.sin(yaw) });
  const dot = (a: V, b: V): number => a.x * b.x + a.y * b.y;
  const expectVec = (a: V, b: V): void => {
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.y).toBeCloseTo(b.y, 6);
  };
  const key = (k: string, yaw: number): V => {
    const v = keyPanVector([k]);
    return rotateToWorld(v.x, v.y, yaw);
  };

  it('at yaw=0, W moves north (-z) and D moves east (+x)', () => {
    expectVec(key('w', 0), { x: 0, y: -1 });
    expectVec(key('s', 0), { x: 0, y: 1 });
    expectVec(key('a', 0), { x: -1, y: 0 });
    expectVec(key('d', 0), { x: 1, y: 0 });
  });

  for (const yaw of [0, Math.PI / 4, 1.2, -0.5]) {
    it(`W/A/S/D follow the camera basis at yaw=${yaw.toFixed(2)}`, () => {
      const f = forward(yaw);
      const r = right(yaw);
      expectVec(key('w', yaw), f);
      expectVec(key('s', yaw), { x: -f.x, y: -f.y });
      expectVec(key('d', yaw), r);
      expectVec(key('a', yaw), { x: -r.x, y: -r.y });
    });
  }

  it('edge at the bottom pans toward the bottom of the screen', () => {
    for (const yaw of [0, Math.PI / 4, 1.2]) {
      const v = edgeVector(400, 600, rect, fullBand(36)); // bottom edge -> (0, +1)
      const w = rotateToWorld(v.x, v.y, yaw);
      // mostly backward (-forward), not sideways
      expect(dot(w, forward(yaw))).toBeLessThan(-0.9);
      expect(Math.abs(dot(w, right(yaw)))).toBeLessThan(0.05);
    }
  });
});

describe('ground footprint', () => {
  it('is a north-up trapezoid at yaw 0 and rotates with the camera', () => {
    const northUp = viewGroundQuad(100, 100, 50, 2, 0, CAMERA_PITCH, CAMERA_FOV_RAD);
    const topMid = {
      x: (northUp[2].x + northUp[3].x) / 2,
      y: (northUp[2].y + northUp[3].y) / 2,
    };
    const bottomMid = {
      x: (northUp[0].x + northUp[1].x) / 2,
      y: (northUp[0].y + northUp[1].y) / 2,
    };
    expect(topMid.x).toBeCloseTo(100, 6);
    expect(topMid.y).toBeLessThan(100);
    expect(bottomMid.y).toBeGreaterThan(100);
    expect(northUp[2].x - northUp[3].x).toBeGreaterThan(northUp[1].x - northUp[0].x);

    const diagonal = viewGroundQuad(100, 100, 50, 2, Math.PI / 4, CAMERA_PITCH, CAMERA_FOV_RAD);
    const diagonalTopMid = {
      x: (diagonal[2].x + diagonal[3].x) / 2,
      y: (diagonal[2].y + diagonal[3].y) / 2,
    };
    expect(diagonalTopMid.x).toBeLessThan(100);
    expect(diagonalTopMid.y).toBeLessThan(100);
    expect(diagonal[0].x).not.toBeCloseTo(diagonal[3].x);
  });
});

describe('map coverage', () => {
  it('limits zoom so the rotated footprint stays inside the map', () => {
    const size = 128;
    const aspect = 16 / 9;
    const north = maxZoomForMap(size, aspect, 0);
    const diagonal = maxZoomForMap(size, aspect, Math.PI / 4);
    expect(north).toBeLessThan(210);
    expect(diagonal).toBeLessThan(north);

    for (const [yaw, zoom] of [
      [0, north],
      [Math.PI / 4, diagonal],
    ] as const) {
      const extents = viewHalfExtents(zoom, aspect, yaw, CAMERA_PITCH, CAMERA_FOV_RAD);
      expect(extents.x).toBeLessThanOrEqual(size / 2 + 1e-6);
      expect(extents.y).toBeLessThanOrEqual(size / 2 + 1e-6);
    }
  });
});
