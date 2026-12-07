import fs from 'fs';
import path from 'path';
import { cliArg, launchChromium, withViteServer } from './lib.mjs';

/**
 * Evidence for the period battles (docs/design/batallas-de-epoca.md): Yahuar Pampa's Act II, the Carmenca and
 * western Chanca columns fired through `Mission.runTrigger`, photographed at the same seed, light and camera at
 * three beats (the march, the barrage, the clash).
 *
 * `--legacy` stages the pre-change waves instead: the same two triggers with their old wave effects (six and
 * seven men, scattered at random inside the radius, each on his own attack-move), so the before and after
 * differ only in the waves.
 *
 * Usage:
 *   node scripts/capture_period_battle.mjs --out=review/period-battle-after
 *   node scripts/capture_period_battle.mjs --legacy --out=review/period-battle-before
 */
const OUT = path.resolve(cliArg('out', 'review/period-battle'));
const LEGACY = process.argv.includes('--legacy');
const BEATS = [
  ['march', 8],
  ['barrage', 18],
  ['clash', 34],
];
fs.mkdirSync(OUT, { recursive: true });

const { base, close } = await withViteServer({ optimizeDeps: { noDiscovery: true } });
const browser = await launchChromium();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  try {
    await page.goto(base + '/?mission=m5_yahuar_pampa&seed=777&fog=0&noloop=1&intro=0', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.game?.mission !== undefined, null, { timeout: 60_000 });
    await page.evaluate((legacy) => {
      const g = window.game;
      g.loop.stop();
      g.isCinematicActive = () => false;
      const ui = document.getElementById('ui-root');
      if (ui) ui.style.display = 'none';
      for (const el of document.querySelectorAll('.ed-overlay')) el.remove();
      g.mission.started = true;
      // The mission card pauses the match; the capture plays it.
      if (g.getPaused()) g.togglePause();
      const dt = 1 / 30;
      for (let i = 0; i < 30; i++) g.update(dt, i * dt);
      if (legacy) {
        // The waves as they were before the period battles (m5 on main, 2026-12-07): the same triggers, with
        // only their wave effects swapped back.
        const stand = { ref: 'player', dx: -9.6, dz: 6.4 };
        const wave = (units, spawn) => ({
          type: 'wave',
          owner: 1,
          units,
          spawn,
          pos: stand,
          target: stand,
          radius: 9.6,
        });
        const old = {
          t_pircas: wave([{ kind: 'soldier', count: 6 }], { ref: 'player', dx: -54.4, dz: -32 }),
          t_wave_2: wave(
            [
              { kind: 'soldier', count: 5 },
              { kind: 'musketeer', count: 2 },
            ],
            { ref: 'player', dx: -64, dz: 6.4 },
          ),
        };
        for (const tr of g.mission.def.triggers) {
          if (old[tr.id]) tr.effects = tr.effects.map((fx) => (fx.type === 'wave' ? old[tr.id] : fx));
        }
      }
      g.mission.runTrigger('t_pircas');
      g.mission.runTrigger('t_wave_2');
      window.__battleClock = 0;
    }, LEGACY);
    for (const [beat, at] of BEATS) {
      const seen = await page.evaluate((at) => {
        const g = window.game;
        const dt = 1 / 30;
        while (window.__battleClock < at) {
          g.update(dt, window.__battleClock);
          window.__battleClock += dt;
        }
        for (const el of document.querySelectorAll('.ed-overlay')) el.remove();
        // Over the Carmenca approach, between the columns' road and the Cusco stand.
        g.camera.moveTo(132, 152, true);
        g.camera.setHeight(44);
        for (let i = 0; i < 60; i++) g.camera.update(dt, i * dt);
        g.renderer.render(g.scene, g.camera.camera);
        const foes = [...g.units.values()].filter((u) => u.owner === 1 && !u.dead && u.pos.x > 90);
        const mean = (f) => Math.round(foes.reduce((sum, u) => sum + f(u), 0) / Math.max(1, foes.length));
        return {
          foes: foes.length,
          x: mean((u) => u.pos.x),
          z: mean((u) => u.pos.z),
          eye: g.camera.camera.position.toArray().map(Math.round),
        };
      }, at);
      console.log(beat, JSON.stringify(seen));
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `${beat}.png`) });
    }
  } finally {
    await page.close();
  }
} finally {
  await browser.close();
  await close();
}
console.log(`period battle capture (${LEGACY ? 'legacy' : 'formed'}) -> ${OUT}`);
