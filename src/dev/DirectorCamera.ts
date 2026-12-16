import * as THREE from 'three';
import type { Game } from '../core/Game';
import { checkCamera, describeProblems } from './cameraCheck';

/**
 * Director camera for framing trailer shots in the live game (`?director=1`).
 *
 * A free-flying lens replaces the RTS camera: fly to a framing, press C for the start of the shot and C again
 * for its end, and the shot's `eye`/`look`/`fov` lines are copied in the format of `video/trailers.json`
 * (heights above the ground, as the capture places them). V copies a still shot. The collision check of the
 * capture runs live, so a lens inside a temple shows a warning before anything is filmed. F8 switches between
 * the RTS camera (the game as usual, where it starts) and the director, which takes over from the RTS view.
 */
type Pose = { eye: [number, number, number]; look: [number, number, number]; fov: number };

const HELP = [
  'WASD mover · R/F subir/bajar · Shift rápido',
  'arrastrar con el ratón o flechas: mirar · rueda: zoom',
  'C: inicio y final de la toma · V: toma fija · X: borrar inicio',
  ', y . : fase anterior / siguiente del sitio',
  'G: guía vertical 9:16 · H: ocultar panel · F8: volver al juego',
];

const round = (v: number) => Math.round(v * 10) / 10;

export function mountDirector(game: Game): void {
  if (game.headless) return;
  const cam = game.camera.camera;
  const canvas = game.renderer.domElement;
  const ground = (x: number, z: number) => game.terrain.getHeight(x, z);

  // Starts handed to the RTS camera: the mission places it once the briefing closes, and F8 takes over from there.
  let active = false;
  const pos = cam.position.clone();
  const dir = new THREE.Vector3();
  cam.getWorldDirection(dir);
  let yaw = Math.atan2(dir.x, dir.z);
  let pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
  let fov = cam.fov;
  const keys = new Set<string>();
  let dragging = false;
  let start: Pose | null = null;
  let warnings: string[] = [];
  let lastCheck = 0;
  let lastFrame: number | null = null;
  let message = '';

  // --- overlay ---
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:12px;bottom:12px;z-index:99999;max-width:440px;padding:10px 12px;border-radius:8px;' +
    'background:rgba(10,10,10,0.78);color:#f3ead7;font:12px/1.45 ui-monospace,monospace;pointer-events:none;';
  const guide = document.createElement('div');
  guide.style.cssText =
    'position:fixed;top:0;bottom:0;left:50%;z-index:99998;pointer-events:none;display:none;' +
    'border-left:2px dashed rgba(255,214,120,0.85);border-right:2px dashed rgba(255,214,120,0.85);';
  document.body.append(panel, guide);
  const layoutGuide = () => {
    const width = (window.innerHeight * 9) / 16;
    guide.style.width = `${width}px`;
    guide.style.marginLeft = `${-width / 2}px`;
  };
  layoutGuide();

  const pose = (): Pose => {
    const forward = new THREE.Vector3();
    cam.getWorldDirection(forward);
    // The look point is where the view ray meets the ground (any point on the ray keeps the same framing).
    let look = pos.clone().addScaledVector(forward, 120);
    for (let d = 2; d < 260; d += 0.5) {
      const p = pos.clone().addScaledVector(forward, d);
      if (p.y <= ground(p.x, p.z)) {
        look = p;
        break;
      }
    }
    return {
      eye: [round(pos.x), round(pos.y - ground(pos.x, pos.z)), round(pos.z)],
      look: [round(look.x), round(Math.max(0, look.y - ground(look.x, look.z))), round(look.z)],
      fov: Math.round(fov),
    };
  };

  const phases = (): readonly string[] => game.sitePhasePlan?.phases ?? [];
  // The phase goes with the shot: a framing of the apogee temple means nothing over the bare terrace.
  const snippet = (a: Pose, b: Pose) =>
    (phases().length > 1 ? `"phases": [[0, "${game.sitePhase}"]],\n` : '') +
    `"eye": [${JSON.stringify(a.eye)}, ${JSON.stringify(b.eye)}],\n` +
    `"look": [${JSON.stringify(a.look)}, ${JSON.stringify(b.look)}],\n` +
    `"fov": ${a.fov}`;

  const copy = (text: string, done: string) => {
    console.log(`[director]\n${text}`);
    const ok = () => (message = `${done} — copiado al portapapeles`);
    if (navigator.clipboard?.writeText)
      navigator.clipboard.writeText(text).then(ok, () => (message = `${done} — cópialo de la consola (F12)`));
    else message = `${done} — cópialo de la consola (F12)`;
  };

  const render = () => {
    if (panel.dataset.hidden === '1') return void (panel.style.display = 'none');
    panel.style.display = '';
    if (!active) {
      panel.innerHTML = '<b>DIRECTOR</b> · F8: cámara libre desde esta vista';
      return;
    }
    const p = pose();
    const lines = [
      `<b>DIRECTOR</b> · fov ${p.fov}${phases().length > 1 ? ` · fase ${game.sitePhase}` : ''}`,
      `ojo ${p.eye.join(', ')} · mira ${p.look.join(', ')}`,
      start ? `<span style="color:#ffd678">inicio marcado: pulsa C en el encuadre final</span>` : '',
      ...warnings.map((w) => `<span style="color:#ff7a6b">⚠ ${w}</span>`),
      message ? `<span style="color:#9fe0a0">${message}</span>` : '',
      ...HELP.map((h) => `<span style="opacity:0.7">${h}</span>`),
    ];
    panel.innerHTML = lines.filter(Boolean).join('<br>');
  };

  // --- camera ---
  const rtsUpdate = game.camera.update.bind(game.camera);
  game.camera.update = (dt: number, time: number) => {
    if (!active) return rtsUpdate(dt, time);
    // Real seconds since the last frame (the loop's own step is clamped), so flight speed ignores the frame rate.
    dt = lastFrame === null ? dt : Math.min(0.25, Math.max(0, time - lastFrame));
    lastFrame = time;
    const speed = (keys.has('shift') ? 60 : 16) * dt;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    if (keys.has('w')) pos.add(new THREE.Vector3(fx * speed, 0, fz * speed));
    if (keys.has('s')) pos.add(new THREE.Vector3(-fx * speed, 0, -fz * speed));
    if (keys.has('a')) pos.add(new THREE.Vector3(fz * speed, 0, -fx * speed));
    if (keys.has('d')) pos.add(new THREE.Vector3(-fz * speed, 0, fx * speed));
    if (keys.has('r')) pos.y += speed;
    if (keys.has('f')) pos.y -= speed;
    const turn = 1.4 * dt;
    if (keys.has('arrowleft')) yaw += turn;
    if (keys.has('arrowright')) yaw -= turn;
    if (keys.has('arrowup')) pitch += turn;
    if (keys.has('arrowdown')) pitch -= turn;
    pitch = THREE.MathUtils.clamp(pitch, -1.5, 1.2);
    pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 0.6);
    cam.position.copy(pos);
    cam.lookAt(
      pos.x + Math.sin(yaw) * Math.cos(pitch),
      pos.y + Math.sin(pitch),
      pos.z + Math.cos(yaw) * Math.cos(pitch),
    );
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    if (time - lastCheck > 0.4) {
      lastCheck = time;
      warnings = describeProblems(checkCamera(game.scene, cam, ground));
    }
    render();
  };

  // The match HUD (objectives, tutorial, minimap) and the place names cover the framing; the trailer films the
  // bare canvas.
  const overlays = () =>
    ['ui-root', 'ed-world-labels'].map((id) => document.getElementById(id)).filter((el) => el !== null);
  const leave = () => {
    active = false;
    for (const el of overlays()) el.style.visibility = '';
    keys.clear();
    // The RTS camera resumes over the ground the director was looking at.
    const p = pose();
    game.camera.moveTo(p.look[0], p.look[2], true);
    cam.fov = fov = 50;
    cam.updateProjectionMatrix();
    render();
  };
  const enter = () => {
    active = true;
    for (const el of overlays()) el.style.visibility = 'hidden';
    lastFrame = null;
    pos.copy(cam.position);
    cam.getWorldDirection(dir);
    yaw = Math.atan2(dir.x, dir.z);
    pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    fov = cam.fov;
  };

  // --- input: captured before the game's own handlers while the director flies ---
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'f8') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (active) leave();
      else enter();
      return;
    }
    if (!active) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'c') {
      const now = pose();
      if (!start) {
        start = now;
        message = 'inicio marcado';
      } else {
        copy(snippet(start, now), 'toma copiada');
        start = null;
      }
    } else if (k === 'v') {
      const now = pose();
      copy(snippet(now, now), 'toma fija copiada');
      start = null;
    } else if (k === 'x') {
      start = null;
      message = 'inicio borrado';
    } else if (k === ',' || k === '.') {
      const list = phases();
      const i = list.indexOf(game.sitePhase);
      const next = list[Math.max(0, Math.min(list.length - 1, i + (k === '.' ? 1 : -1)))];
      if (next && next !== game.sitePhase) game.setSitePhase(next);
    } else if (k === 'g') {
      guide.style.display = guide.style.display === 'none' ? '' : 'none';
    } else if (k === 'h') {
      panel.dataset.hidden = panel.dataset.hidden === '1' ? '0' : '1';
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.key.toLowerCase());
    if (e.key === 'Shift') keys.delete('shift');
  };
  const swallow = (e: Event) => {
    if (!active) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const onDown = (e: MouseEvent) => {
    if (!active) return;
    swallow(e);
    dragging = true;
  };
  const onUp = (e: MouseEvent) => {
    if (!dragging) return;
    swallow(e);
    dragging = false;
  };
  const onMove = (e: MouseEvent) => {
    if (!active) return;
    e.stopImmediatePropagation();
    if (!dragging) return;
    yaw -= e.movementX * 0.0035;
    pitch -= e.movementY * 0.0035;
  };
  const onWheel = (e: WheelEvent) => {
    if (!active) return;
    swallow(e);
    fov = THREE.MathUtils.clamp(fov + Math.sign(e.deltaY) * 2, 20, 80);
  };
  const onBlur = () => keys.clear();

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', layoutGuide);
  canvas.addEventListener('mousedown', onDown, true);
  window.addEventListener('mouseup', onUp, true);
  window.addEventListener('mousemove', onMove, true);
  canvas.addEventListener('wheel', onWheel, { capture: true, passive: false });
  canvas.addEventListener('contextmenu', swallow, true);

  game.onDestroy(() => {
    game.camera.update = rtsUpdate;
    for (const el of overlays()) el.style.visibility = '';
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', layoutGuide);
    canvas.removeEventListener('mousedown', onDown, true);
    window.removeEventListener('mouseup', onUp, true);
    window.removeEventListener('mousemove', onMove, true);
    canvas.removeEventListener('wheel', onWheel, true);
    canvas.removeEventListener('contextmenu', swallow, true);
    panel.remove();
    guide.remove();
  });
  render();
}
