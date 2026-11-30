import fs from 'node:fs';
import path from 'node:path';
import { bootMatch, cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Capture the hunt herds by biome, the ambient fauna close-ups and the caravan pack.
 * Usage: node scripts/capture_fauna.mjs [--scene=coast-hunt,andes-hunt,jungle-hunt,andes-vicuna,andes-condor,coast-pelican,caravan] [--gpu]
 *
 * Each scene opens the real mission (or a free map), focuses the hunt node / ambient animal / caravan,
 * hides the HUD and writes review/fauna-<scene>.png + a JSON summary.
 */
const SCENES = {
  'coast-hunt': { mission: 'm_lima', seed: 1535 },
  'andes-hunt': { mission: 'm7_tupac_amaru', seed: 1780 },
  'jungle-hunt': { mission: 'm_vilcabamba', seed: 1572 },
  'andes-vicuna': { mission: 'm7_tupac_amaru', seed: 1780 },
  'andes-condor': { mission: 'm4_wari', seed: 600, bird: 'condor' },
  'coast-pelican': { map: 'coast', seed: 1780, bird: 'pelican' },
  caravan: { mission: 'm7_tupac_amaru', seed: 1780 },
};
const wanted = cliArg('scene', Object.keys(SCENES).join(','))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const BIRDS = new Set(['condor', 'pelican']);
for (const name of wanted) {
  const def = SCENES[name];
  if (!def) throw new Error(`unknown scene ${name}`);
  if (def.bird && !BIRDS.has(def.bird)) throw new Error(`unknown bird ${def.bird}`);
}

const out = reviewDir();

async function openMission(browser, base, def) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push(`page: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`console: ${m.text()}`);
  });
  const query = ['play=1', `seed=${def.seed}`, 'intro=0', 'fog=0', 'low=0'];
  if (def.mission) query.push(`mission=${def.mission}`);
  if (def.map) query.push(`map=${def.map}`);
  await bootMatch(page, base + `/?${query.join('&')}`);
  await page.waitForTimeout(1400);
  await page.addStyleTag({ content: '#ui-root { display: none !important; }' });
  return { context, page, pageErrors, consoleErrors };
}

async function main() {
  const { base, close } = await withViteServer();
  const browser = await launchChromium();
  const results = [];
  try {
    for (const scene of wanted) {
      const def = SCENES[scene];
      const { context, page, pageErrors, consoleErrors } = await openMission(browser, base, def);
      try {
        const state = await page.evaluate(
          ({ sceneName, birdSpecies }) => {
            const g = window.game;
            g.camera.follow(null);
            if (sceneName === 'caravan') {
              const c = g.playerCenter(0);
              // Open ground away from the base trees and centre the llama.
              const unit = g.spawnScriptedUnit('caravan', 0, c.x + 42, c.z + 4);
              g.camera.moveTo(unit.pos.x, unit.pos.z, true);
              g.camera.setHeight(28);
              const view = unit.unitView;
              return {
                x: unit.pos.x,
                z: unit.pos.z,
                variant: view?.rig?.variantId ?? null,
                pack: !!view?.rig?.root.getObjectByName('attire_caravan_pack'),
                mapType: g.settings.mapType,
              };
            }
            if (sceneName === 'andes-vicuna') {
              const groups = g.scene.children.filter((object) => object.name === 'fauna_vicuna');
              if (!groups.length) return { error: 'no ambient vicuña' };
              const group = groups.reduce(
                (best, candidate) => {
                  const distance = Math.hypot(candidate.position.x - 128, candidate.position.z - 128);
                  return distance < best.distance ? { group: candidate, distance } : best;
                },
                { group: groups[0], distance: Infinity },
              ).group;
              g.loop.stop();
              const ground = g.terrain.getHeight(group.position.x, group.position.z);
              const cam = g.camera.camera;
              cam.position.set(group.position.x + 2.2, ground + 1.4, group.position.z + 2.8);
              cam.lookAt(group.position.x, ground + 0.85, group.position.z);
              g.renderer.render(g.scene, cam);
              return {
                x: group.position.x,
                z: group.position.z,
                mapType: g.settings.mapType,
                rigged: group.children.some((child) => child.type === 'Group'),
              };
            }
            if (birdSpecies) {
              const birds = g.scene.children.filter((object) => object.name === `fauna_${birdSpecies}`);
              if (!birds.length) return { error: `no ambient ${birdSpecies}` };
              const bird = birds.reduce(
                (best, candidate) => {
                  const distance = Math.hypot(candidate.position.x - 128, candidate.position.z - 128);
                  return distance < best.distance ? { group: candidate, distance } : best;
                },
                { group: birds[0], distance: Infinity },
              ).group;
              g.loop.stop();
              // Place names are HTML overlays; hide them so the bird is the only subject.
              if (g.worldLabels?.root) g.worldLabels.root.style.display = 'none';
              const cam = g.camera.camera;
              const THREE = window.THREE;
              const quaternion = new THREE.Quaternion();
              bird.getWorldQuaternion(quaternion);
              const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
              const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
              const target = bird.position.clone();
              cam.position.copy(target).addScaledVector(right, 3.4).addScaledVector(forward, 3.4);
              cam.position.y -= 0.5;
              cam.lookAt(target.x, target.y, target.z);
              g.renderer.render(g.scene, cam);
              return {
                x: bird.position.x,
                y: bird.position.y,
                z: bird.position.z,
                mapType: g.settings.mapType,
                species: birdSpecies,
                rigged: !!bird.getObjectByProperty('isSkinnedMesh', true),
              };
            }
            const node = [...g.resourceNodes.values()].find((n) => n.kind === 'hunt' && !n.dead);
            if (!node) return { error: 'no live hunt node' };
            g.camera.moveTo(node.pos.x, node.pos.z, true);
            g.camera.setHeight(28);
            const herd = node.nodeView?.view.getObjectByName('hunt_herd');
            const bodies = herd?.getObjectByName('hunt_bodies');
            return {
              x: node.pos.x,
              z: node.pos.z,
              mapType: g.settings.mapType,
              bodies: bodies?.count ?? null,
              herd: !!herd,
            };
          },
          { sceneName: scene, birdSpecies: def.bird ?? null },
        );
        await page.waitForTimeout(1200);
        const file = path.join(out, `fauna-${scene}.png`);
        await page.screenshot({ path: file });
        results.push({ scene, ...def, state, file, pageErrors, consoleErrors });
        console.log(file, JSON.stringify(state));
        if (state.error || pageErrors.length) process.exitCode = 1;
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await close();
  }
  const summary = path.join(out, 'fauna-capture.json');
  const previous = fs.existsSync(summary) ? JSON.parse(fs.readFileSync(summary, 'utf8')) : [];
  const byScene = new Map((Array.isArray(previous) ? previous : []).map((entry) => [entry.scene, entry]));
  for (const entry of results) byScene.set(entry.scene, entry);
  fs.writeFileSync(summary, JSON.stringify([...byScene.values()], null, 2));
  console.log(summary);
}

await main();
