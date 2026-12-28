import * as THREE from 'three';
import { DEFAULT_KEYMAP, keyFor, type HotkeyMap } from './hotkeys';
import { damp, smoothstep } from '../util/math';
import { isTypingTarget } from '../util/dom';
import {
  CAMERA_CONFIG,
  CAMERA_FOV_RAD,
  CAMERA_PITCH,
  clampFocusToMap,
  edgeSpeedFactor,
  edgeVector,
  groundOffsetAtNdc,
  keyPanVector,
  maxZoomForMap,
  rotateToWorld,
  focusHeight,
  viewGroundQuad,
  type Vec2,
} from './cameraMath';

export interface CameraTarget {
  x: number;
  z: number;
}

/**
 * RTS camera: orbits a ground point with zoom, Z/X rotation,
 * WASD/edge-scroll/middle-drag panning, and smoothed follow.
 *
 * Inputs move `desiredTarget` and the camera interpolates toward it (damping). The scripted
 * `flyTo` (intro) and the middle-drag are the exceptions: both set the framing directly, the
 * latter so the map follows the hand without lag.
 */
export class RTSCamera {
  readonly camera: THREE.PerspectiveCamera;
  private target = new THREE.Vector3(0, 0, 0);
  private desiredTarget = new THREE.Vector3(0, 0, 0);
  private zoom = 34;
  private desiredZoom = 34;
  private yaw = 0;
  private pitch = CAMERA_PITCH;
  private shake = 0;
  private followId: number | null = null;
  private followResolver: ((id: number) => CameraTarget | null | undefined) | null = null;
  private edgeScroll = true;
  /** Seconds the pointer has been held in the edge zone, for the start delay and ramp. */
  private edgeHeldSeconds = 0;
  private rotationEnabled = false;
  /** While true (a blocking menu/modal is open) panning is suppressed. */
  private uiCaptured = false;
  /** While true (the pointer is over a HUD control) edge scrolling is suppressed. */
  private pointerOverUi = false;
  /** Multiplier for keyboard/edge pan speed (user setting). */
  private speedScale = 1;
  private keymap: HotkeyMap = DEFAULT_KEYMAP;
  /** Scripted camera flight (intro or a mission beat), overriding the damp while active. */
  private fly: {
    fromX: number;
    fromZ: number;
    fromZoom: number;
    toX: number;
    toZ: number;
    toZoom: number;
    startTime: number | null;
    dur: number;
    /** The opening flight holds the mission clock; a presentation beat does not. */
    holdClock: boolean;
    /** While it returns true the flight waits at its first frame. */
    waitWhile?: () => boolean;
  } | null = null;

  private groundHeight: ((x: number, z: number) => number) | null = null;
  /** Height of the focus point; null until the next frame takes the ground's as it is. */
  private focusY: number | null = null;

  private mapSize: number;
  private viewportH: number;
  private readonly fovRad = CAMERA_FOV_RAD;

  private keys = new Set<string>();
  private canvas: HTMLCanvasElement;
  private dragging = false;
  private dragLast = new THREE.Vector2();
  private dragStart = new THREE.Vector2();

  readonly minZoom = CAMERA_CONFIG.minZoom;
  private zoomLimit: number = CAMERA_CONFIG.maxZoom;

  constructor(canvas: HTMLCanvasElement, mapSize = 256) {
    this.canvas = canvas;
    this.mapSize = mapSize;
    this.viewportH = canvas.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 6000);
    this.camera.position.set(120, 160, 120);
    this.refreshZoomLimit();
    this.attach();
  }

  private onContextMenu = (e: Event): void => e.preventDefault();

  private attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  /**
   * A lost `keyup`/`mouseup` (alt-tab, releasing outside the window) used to leave a key held —
   * the camera drifted — or `dragging` true, which disabled edge scrolling and made plain mouse
   * moves pan. Drop every held input when the page loses focus.
   */
  private onBlur = (): void => {
    this.keys.clear();
    this.dragging = false;
    this.edgeHeldSeconds = 0;
    this.hasMousePos = false;
  };

  private onVisibility = (): void => {
    if (document.hidden) this.onBlur();
  };

  /** Resolve the entity to follow by id (units or buildings). */
  setFollowResolver(fn: (id: number) => CameraTarget | null | undefined): void {
    this.followResolver = fn;
  }

  /** The terrain under the focus: on a hillside the camera looks at the slope, not at the plain below it. */
  setGroundHeight(fn: (x: number, z: number) => number): void {
    this.groundHeight = fn;
    this.focusY = null;
  }

  /** Terrain size, used to keep the viewport over the map. */
  setMapSize(size: number): void {
    this.mapSize = size;
    this.refreshZoomLimit();
  }

  get maxZoom(): number {
    return this.zoomLimit;
  }

  /** Recompute the zoom-out limit from the map size, aspect and yaw. */
  private refreshZoomLimit(): void {
    this.zoomLimit = Math.max(this.minZoom, maxZoomForMap(this.mapSize, this.camera.aspect, this.yaw));
    if (this.desiredZoom > this.zoomLimit) this.desiredZoom = this.zoomLimit;
    if (this.zoom > this.zoomLimit) this.zoom = this.zoomLimit;
  }

  /** Suppress panning while a blocking UI (menu/modal/codex) is open. */
  setUiCaptured(on: boolean): void {
    this.uiCaptured = on;
  }

  /** Suppress edge scrolling while the pointer is over a HUD control (0 A.D.-style). */
  setPointerOverUi(on: boolean): void {
    this.pointerOverUi = on;
  }

  /** Enable/disable edge scrolling from the player settings. */
  setEdgeScroll(enabled: boolean): void {
    this.edgeScroll = enabled;
    if (!enabled) this.edgeHeldSeconds = 0;
  }

  /** Scale keyboard/edge pan speed (the middle-drag is direct manipulation). */
  setSpeedScale(scale: number): void {
    this.speedScale = scale;
  }

  setKeymap(map: HotkeyMap): void {
    this.keymap = map;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isTypingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (!this.rotationEnabled) return;
    const dir = k === keyFor('rotateLeft', this.keymap) ? 1 : k === keyFor('rotateRight', this.keymap) ? -1 : 0;
    if (dir === 0) return;
    this.yaw += dir * 0.045;
    this.refreshZoomLimit();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (this.uiCaptured) return;
    // Anchor on the previous *desired* zoom so consecutive events (trackpads) telescope: each
    // step assumes the previous target already applies the previous zoom.
    const before = this.groundOffsetAt(e.clientX, e.clientY, this.desiredZoom);
    const next = clamp(this.desiredZoom + e.deltaY * CAMERA_CONFIG.zoomWheelStep, this.minZoom, this.maxZoom);
    if (next === this.desiredZoom) return;
    const after = this.groundOffsetAt(e.clientX, e.clientY, next);
    this.panGroundOffsets(before, after);
    this.desiredZoom = next;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 1) {
      this.dragging = true;
      this.dragStart.set(e.clientX, e.clientY);
      this.dragLast.set(e.clientX, e.clientY);
      e.preventDefault();
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.dragging) return;
    const fromX = this.dragLast.x;
    const fromY = this.dragLast.y;
    this.dragLast.set(e.clientX, e.clientY);
    if (this.uiCaptured) return;
    // A middle click with a 1 px jiggle is not a pan: keep the follow until the hand actually moves.
    if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) < 2) return;
    // Dragging the map is a manual pan: stop following and cancel a presentation beat.
    this.noteManualPan();
    // The map follows the hand exactly: move the target by the ground offset between both cursor
    // positions (perspective included), not by a per-pixel approximation.
    const from = this.groundOffsetAt(fromX, fromY, this.zoom);
    const to = this.groundOffsetAt(e.clientX, e.clientY, this.zoom);
    this.panGroundOffsets(from, to);
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 1) this.dragging = false;
  };

  /** Move the target so the ground point under `to` takes the place of the one under `from`. */
  private panGroundOffsets(from: Vec2, to: Vec2): void {
    this.desiredTarget.x += from.x - to.x;
    this.desiredTarget.z += from.y - to.y;
  }

  /** Ground point under a client-space position, as an XZ offset from the target. */
  private groundOffsetAt(clientX: number, clientY: number, zoom: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || this.canvas.clientWidth || 1;
    const h = rect.height || this.viewportH || 1;
    const nx = ((clientX - rect.left) / w) * 2 - 1;
    const ny = 1 - ((clientY - rect.top) / h) * 2;
    return groundOffsetAtNdc(nx, ny, this.camera.aspect, this.pitch, this.yaw, this.fovRad, zoom);
  }

  getTarget(): CameraTarget {
    return { x: this.desiredTarget.x, z: this.desiredTarget.z };
  }

  /** Move the camera to a map point; manual map movement releases any follow and presentation beat. */
  moveTo(x: number, z: number, immediate = false): void {
    this.noteManualPan();
    this.desiredTarget.x = x;
    this.desiredTarget.z = z;
    if (immediate) {
      this.target.copy(this.desiredTarget);
      this.focusY = null;
    }
  }

  focusOn(x: number, z: number): void {
    this.moveTo(x, z);
  }

  follow(id: number | null): void {
    this.followId = id;
  }

  isFollowing(id: number): boolean {
    return this.followId === id;
  }

  addShake(amount: number): void {
    this.shake = Math.min(this.shake + amount, 1.6);
  }

  setHeight(h: number): void {
    this.desiredZoom = clamp(h, this.minZoom, this.maxZoom);
  }

  /**
   * Cinematic flight from the current framing to `(x,z,zoom)` over `seconds`. `holdClock` keeps the mission
   * clock paused for the flight (the opening hold); a mid-mission beat passes false so gameplay keeps running.
   * `waitWhile` keeps the flight at its first frame until it returns false.
   */
  flyTo(x: number, z: number, zoom: number, seconds: number, holdClock = true, waitWhile?: () => boolean): void {
    this.followId = null;
    this.fly = {
      fromX: this.desiredTarget.x,
      fromZ: this.desiredTarget.z,
      fromZoom: this.desiredZoom,
      toX: x,
      toZ: z,
      toZoom: clamp(zoom, this.minZoom, this.maxZoom),
      startTime: null,
      dur: Math.max(0.01, seconds),
      holdClock,
      waitWhile,
    };
  }

  /** True while a scripted flight is running, whether it holds the mission clock or not. */
  isFlying(): boolean {
    return this.fly !== null;
  }

  /** True only for the opening flight that holds the mission clock (not a mid-mission camera beat). */
  isOpeningFlight(): boolean {
    return this.fly?.holdClock === true;
  }

  /** A presentation beat yields to a manual pan; the opening flight keeps the camera until it ends. */
  private cancelPresentationFlight(): void {
    if (this.fly && !this.fly.holdClock) this.fly = null;
  }

  /** A real manual pan or map move releases the follow and cancels a presentation beat. */
  private noteManualPan(): void {
    this.followId = null;
    this.cancelPresentationFlight();
  }

  /** Enable camera rotation (Z/X). Off by default (fixed camera, SC2 style). */
  setRotationEnabled(on: boolean): void {
    this.rotationEnabled = on;
  }

  private edgePan(dt: number): void {
    if (!this.edgeScroll || this.dragging || this.uiCaptured || this.pointerOverUi) {
      this.edgeHeldSeconds = 0;
      return;
    }
    if (!this.hasMousePos) return;
    // The trigger is the physical screen edge (0 A.D./OpenRA-style), even where a pointer-events:none
    // HUD panel is drawn: real controls still block it through `pointerOverUi`, and the delay keeps a
    // pass-through on the way to a button from panning.
    const rect = this.canvas.getBoundingClientRect();
    const ev = edgeVector(this.lastMouseX, this.lastMouseY, rect, CAMERA_CONFIG.edgeBand);
    if (ev.x === 0 && ev.y === 0) {
      this.edgeHeldSeconds = 0;
      return;
    }
    this.edgeHeldSeconds += dt;
    const factor = edgeSpeedFactor(this.edgeHeldSeconds, CAMERA_CONFIG.edgeDelay, CAMERA_CONFIG.edgeRampTime);
    if (factor <= 0) return;
    // The band actually moved the camera: a real pan, so stop following and cancel a presentation beat.
    this.noteManualPan();
    const w = rotateToWorld(ev.x, ev.y, this.yaw);
    const speed = this.zoom * CAMERA_CONFIG.edgeSpeed * this.speedScale * factor;
    this.desiredTarget.x += w.x * speed * dt;
    this.desiredTarget.z += w.y * speed * dt;
  }

  private lastMouseX = 0;
  private lastMouseY = 0;
  private hasMousePos = false;

  /** Call in the input to follow the mouse at the edges. */
  updateMouse(x: number, y: number): void {
    this.lastMouseX = x;
    this.lastMouseY = y;
    this.hasMousePos = true;
  }

  private keyboardPan(dt: number): void {
    if (this.uiCaptured) return;
    const kv = keyPanVector(this.keys);
    if (kv.x === 0 && kv.y === 0) return;
    // WASD/arrows are a manual pan: stop following and cancel a presentation beat.
    this.noteManualPan();
    const w = rotateToWorld(kv.x, kv.y, this.yaw);
    const speed = this.zoom * CAMERA_CONFIG.keySpeed * this.speedScale;
    this.desiredTarget.x += w.x * speed * dt;
    this.desiredTarget.z += w.y * speed * dt;
  }

  /** Keep the focus point near the terrain edge (0 A.D.-style). */
  private clampTarget(): void {
    const c = clampFocusToMap(this.desiredTarget.x, this.desiredTarget.z, this.mapSize, CAMERA_CONFIG.edgeMargin);
    this.desiredTarget.x = c.x;
    this.desiredTarget.z = c.y;
  }

  update(dt: number, time: number): void {
    this.keyboardPan(dt);
    this.edgePan(dt);

    // Follow entity; a dead or removed unit releases the camera instead of pinning it to a corpse.
    if (this.followId !== null && this.followResolver) {
      const ent = this.followResolver(this.followId);
      if (ent) {
        this.desiredTarget.x = ent.x;
        this.desiredTarget.z = ent.z;
      } else {
        this.followId = null;
      }
    }

    if (this.fly) {
      const f = this.fly;
      if (f.startTime === null && !f.waitWhile?.()) f.startTime = time;
      // real time, so the flight lasts `dur` seconds regardless of game speed/FPS
      const k = f.startTime === null ? 0 : clamp((time - f.startTime) / f.dur, 0, 1);
      const e = smoothstep(0, 1, k);
      this.desiredTarget.x = f.fromX + (f.toX - f.fromX) * e;
      this.desiredTarget.z = f.fromZ + (f.toZ - f.fromZ) * e;
      this.desiredZoom = f.fromZoom + (f.toZoom - f.fromZoom) * e;
    }

    this.clampTarget();

    if (this.fly) {
      // the scripted flight (already eased) sets the framing directly, no damping
      this.zoom = this.desiredZoom;
      this.target.x = this.desiredTarget.x;
      this.target.z = this.desiredTarget.z;
      if (this.fly.startTime !== null && (time - this.fly.startTime) / this.fly.dur >= 1) this.fly = null;
    } else {
      this.zoom = damp(this.zoom, this.desiredZoom, CAMERA_CONFIG.zoomLambda, dt);
      if (this.dragging) {
        // Direct manipulation: the map follows the hand instead of lagging behind the damping.
        this.target.x = this.desiredTarget.x;
        this.target.z = this.desiredTarget.z;
      } else {
        this.target.x = damp(this.target.x, this.desiredTarget.x, CAMERA_CONFIG.panLambda, dt);
        this.target.z = damp(this.target.z, this.desiredTarget.z, CAMERA_CONFIG.panLambda, dt);
      }
    }

    const ground = this.groundHeight ? focusHeight(this.groundHeight, this.target.x, this.target.z) : 0;
    if (this.focusY === null) this.focusY = ground;
    // The map follows the hand exactly while it is dragged: the height waits until it lets go.
    else if (!this.dragging) this.focusY = damp(this.focusY, ground, CAMERA_CONFIG.heightLambda, dt);

    const dist = this.zoom;
    const y = Math.sin(this.pitch) * dist;
    const horiz = Math.cos(this.pitch) * dist;
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);

    const px = this.target.x + sinY * horiz;
    const pz = this.target.z + cosY * horiz;

    // Shake for explosions
    let sx = 0;
    let sy = 0;
    if (this.shake > 0.001) {
      const s = this.shake * 0.9;
      sx = (Math.sin(time * 61.2) + Math.sin(time * 37.7) * 0.6) * s;
      sy = (Math.cos(time * 53.1) + Math.sin(time * 29.9) * 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }

    this.camera.position.set(px + sx, this.focusY + Math.max(1.5, y + sy), pz);
    this.camera.lookAt(this.target.x, this.focusY, this.target.z);
  }

  /** Viewing angle for UI/minimap. */
  getYaw(): number {
    return this.yaw;
  }

  setYaw(yaw: number): void {
    this.yaw = yaw;
    this.refreshZoomLimit();
  }

  /** Height of the ground the camera looks at. */
  getFocusHeight(): number {
    return this.focusY ?? 0;
  }

  /** Current zoom distance (for LOD). */
  getZoom(): number {
    return this.zoom;
  }

  /** Rotated ground footprint of the view, in world XZ (for the minimap). */
  getGroundQuad(): Vec2[] {
    return viewGroundQuad(
      this.target.x,
      this.target.z,
      this.zoom,
      this.camera.aspect,
      this.yaw,
      this.pitch,
      this.fovRad,
    );
  }

  /** Axis-aligned bounds of the ground footprint (compatibility helper). */
  getGroundRect(): { x: number; z: number; w: number; d: number } {
    const quad = this.getGroundQuad();
    const xs = quad.map((p) => p.x);
    const zs = quad.map((p) => p.y);
    const x = Math.min(...xs);
    const z = Math.min(...zs);
    return { x, z, w: Math.max(...xs) - x, d: Math.max(...zs) - z };
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewportH = h;
    this.refreshZoomLimit();
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
