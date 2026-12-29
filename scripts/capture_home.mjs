#!/usr/bin/env node
/**
 * Capture the home backdrops (landing and main menu) from the game itself: one scene per campaign, staged with
 * the trailer library. Each is framed with its subject on the right half, because the menu sits on the left, and
 * is written as a 1920x1080 WebP plus a 900x1000 crop for phones into public/media/home/.
 *
 * Usage: node scripts/capture_home.mjs [--gpu] [--only=preinca,inca] [--draft]
 * `--draft` writes JPEGs into review/home/ instead of replacing the shipped files.
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { launchChromium, withViteServer, cliArg, reviewDir } from './lib.mjs';
import { presetShot } from './trailer_stages.mjs';
import { stageShot, filmShot } from './trailer_capture_lib.mjs';

/** The same eye (or target) at both ends of the shot: a still. */
const still = (x, y, z) => [
  [x, y, z],
  [x, y, z],
];

/** `site: true` reads rows, eye and look as offsets from the mission's site; `phone` is the crop's centre (0..1). */
const HOME = {
  preinca: {
    mission: 'm1_caral',
    site: true,
    time: 0.68,
    warmup: 1.5,
    phases: [[0, 'in_use']],
    rows: [
      { kind: 'worker', owner: 0, count: 12, at: [-16, 24], to: [-14, 2], order: 'move' },
      { kind: 'worker', owner: 0, count: 6, at: [-4, 16], to: [-8, 2], order: 'move' },
    ],
    eye: [-26, 3.2, 34],
    look: [-17, 7, -10],
    fov: 50,
    phone: 0.68,
  },
  inca: {
    ...presetShot('yahuar'),
    time: 0.62,
    warmup: 0.8,
    eye: still(113, 2.4, 110),
    look: still(102, 2.8, 98),
    phone: 0.7,
  },
  virreinato: {
    ...presetShot('tupac'),
    time: 0.42,
    rows: [{ kind: 'soldier', owner: 0, count: 26, at: [69, 109], to: [69, 91], order: 'move' }],
    eye: still(71, 2, 91),
    look: still(75, 2.6, 106),
    // The house fronts face away from the sun.
    brightness: 1.14,
    phone: 0.72,
  },
  independencia: {
    ...presetShot('junin'),
    eye: still(129, 1.9, 106),
    look: still(115, 2.2, 91),
    phone: 0.7,
  },
  republica: {
    mission: 'm_brena',
    time: 0.66,
    warmup: 0.8,
    hero: { tag: 'caceres', at: [196, 247], to: [184, 236], order: 'move' },
    rows: [{ kind: 'rifleman', owner: 0, count: 18, at: [200, 250], to: [188, 239], order: 'move' }],
    eye: still(184, 2.1, 240),
    look: still(199, 2.4, 249),
    fov: 42,
    phone: 0.7,
  },
};

const only = cliArg('only', '');
const draft = process.argv.includes('--draft');
const frames = path.join(reviewDir(), 'home');
const out = path.resolve('public/media/home');
fs.mkdirSync(frames, { recursive: true });
fs.mkdirSync(out, { recursive: true });

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  const names = Object.keys(HOME).filter((name) => !only || only.split(',').includes(name));
  // One page per scene, at once: nearly all the time goes into loading each mission.
  await Promise.all(names.map((name) => capture(name, HOME[name])));
} finally {
  await browser.close();
  await close();
}

async function capture(name, spec) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.error(`[home] ${name}`, e.message));
  await page.goto(`${base}/?mission=${spec.mission}&seed=777&fog=0&cine=1&intro=0&noloop=1`, {
    waitUntil: 'networkidle',
  });
  await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 90_000 });
  await page
    .locator('.ed-primary', { hasText: 'COMENZAR' })
    .first()
    .click({ timeout: 8000 })
    .catch(() => {});
  await page.waitForTimeout(2500);
  const shot = { name, frames: 1, ...spec };
  if (spec.site) {
    const site = await page.evaluate(() => {
      const p = window.game.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
      return [p.x, p.z];
    });
    const ground = ([x, z]) => [site[0] + x, site[1] + z];
    shot.rows = shot.rows.map((r) => ({ ...r, at: ground(r.at), to: ground(r.to) }));
    for (const key of ['eye', 'look']) {
      const [x, y, z] = shot[key];
      shot[key] = Array(2).fill([site[0] + x, y, site[1] + z]);
    }
  }
  await stageShot(page, shot, { vertical: false });
  await filmShot(page, shot, frames);
  await page.close();
  const raw = path.join(frames, name, '00000.jpg');
  if (draft) return;
  const graded = await sharp(raw)
    .modulate({ saturation: 1.06, brightness: spec.brightness ?? 1 })
    .toBuffer();
  await sharp(graded)
    .webp({ quality: 76 })
    .toFile(path.join(out, `${name}.webp`));
  const left = Math.round(Math.min(1920 - 972, Math.max(0, spec.phone * 1920 - 486)));
  await sharp(graded)
    .extract({ left, top: 0, width: 972, height: 1080 })
    .resize(900, 1000)
    .webp({ quality: 72 })
    .toFile(path.join(out, `${name}-phone.webp`));
}
