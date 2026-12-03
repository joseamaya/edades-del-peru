#!/usr/bin/env node
/**
 * Art evidence of the mission briefing cast: boots the briefing (no need to start the match) and screenshots
 * the commander cards so a portrait change can be compared between trees.
 *
 * Usage: node scripts/shots_cast.mjs --mission=m_tambotoco [--out=review/cast] [--scale=2]
 *
 * `--out` is a file prefix; the PNG lands as `<out>.png`. `--scale` raises the device pixel ratio so the
 * 50 px medallions stay legible in a review sheet.
 */
import fs from 'fs';
import path from 'path';
import { cliArg, launchChromium, withViteServer } from './lib.mjs';

const mission = cliArg('mission', 'm_tambotoco');
const out = path.resolve(cliArg('out', 'review/cast'));
const scale = Number(cliArg('scale', '1'));

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: scale });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.goto(`${base}/?mission=${mission}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelectorAll('.ed-portrait').length >= 8, null, {
    timeout: 60_000,
  });
  await page.waitForTimeout(1200);
  const cast = page.locator('.ed-commanders--cast');
  const box = await cast.boundingBox().catch(() => null);
  const clip =
    box && box.width > 100 && box.height > 100 ? box : await page.locator('.ed-overlay').first().boundingBox();
  if (!clip) throw new Error('the briefing cast never rendered');
  await page.screenshot({
    path: `${out}.png`,
    clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height },
  });
  console.log(`[cast] ${mission}: ${out}.png`);
} finally {
  await browser.close();
  await close();
}
