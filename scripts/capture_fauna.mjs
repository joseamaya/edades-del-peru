import fs from 'node:fs';
import path from 'node:path';
import { bootMatch, cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Capture the hunt herds by biome, the ambient fauna close-ups and the caravan pack.
 * Usage: node scripts/capture_fauna.mjs [--scene=coast-hunt,coast-hunt-rig,andes-hunt,andes-hunt-rig,jungle-hunt,andes-vicuna,andes-alpaca,caral-deer,caral-bird,andes-condor,coast-pelican,caravan] [--gpu]
 *
 * Each scene opens the real mission (or a free map), focuses the hunt node / ambient animal / caravan,
 * hides the HUD and writes review/fauna-<scene>.png + a JSON summary.
 */
const SCENES = {
  'coast-hunt': { mission: 'm_lima', seed: 1535 },
  'coast-hunt-rig': { mission: 'm_lima', seed: 1535, huntRig: true },
  'andes-hunt': { mission: 'm7_tupac_amaru', seed: 1780 },
  'andes-hunt-rig': { mission: 'm_junta_cusco', seed: 1, huntRig: true },
  'jungle-hunt': { mission: 'm_vilcabamba', seed: 1572 },
  'andes-vicuna': { mission: 'm7_tupac_amaru', seed: 1780, ground: 'vicuna' },
  'andes-alpaca': { mission: 'm_tambotoco', seed: 777, ground: 'alpaca' },
  'caral-deer': { mission: 'm1_caral', seed: 1, ground: 'deer' },
  'caral-bird': { mission: 'm1_caral', seed: 1, bird: 'riparian_bird' },
  'andes-condor': { mission: 'm4_wari', seed: 600, bird: 'condor' },
  'coast-pelican': { map: 'coast', seed: 1780, bird: 'pelican' },
  caravan: { mission: 'm7_tupac_amaru', seed: 1780 },
};
const wanted = cliArg('scene', Object.keys(SCENES).join(','))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const BIRDS = new Set(['condor', 'pelican', 'riparian_bird']);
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
          ({ sceneName, birdSpecies, huntRig, groundSpecies }) => {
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
            if (groundSpecies) {
              const groups = g.scene.children.filter((object) => object.name === `fauna_${groundSpecies}`);
              if (!groups.length) return { error: `no ambient ${groundSpecies}` };
              const group = groups.reduce(
                (best, candidate) => {
                  const distance = Math.hypot(candidate.position.x - 128, candidate.position.z - 128);
                  return distance < best.distance ? { group: candidate, distance } : best;
                },
                { group: groups[0], distance: Infinity },
              ).group;
              g.loop.stop();
              if (g.worldLabels?.root) g.worldLabels.root.style.display = 'none';
              const ground = g.terrain.getHeight(group.position.x, group.position.z);
              const THREE = window.THREE;
              const quaternion = new THREE.Quaternion();
              group.getWorldQuaternion(quaternion);
              const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
              const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
              const cam = g.camera.camera;
              cam.position
                .set(group.position.x, ground + 1.25, group.position.z)
                .addScaledVector(right, 2.4)
                .addScaledVector(forward, 2.6);
              cam.lookAt(group.position.x, ground + 0.8, group.position.z);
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
              const bird =
                birdSpecies === 'riparian_bird'
                  ? // The small birds perch low over the water: prefer the highest one, away from a shaded bank.
                    birds.reduce(
                      (best, candidate) => (candidate.position.y > best.position.y ? candidate : best),
                      birds[0],
                    )
                  : birds.reduce(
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
              const reach = birdSpecies === 'riparian_bird' ? 1.8 : 3.4;
              cam.position.copy(target).addScaledVector(right, reach).addScaledVector(forward, reach);
              cam.position.y += birdSpecies === 'riparian_bird' ? 0.25 : -0.5;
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
            const herd = node.nodeView?.view.getObjectByName('hunt_herd');
            if (huntRig) {
              const rig = herd?.children.find((child) => String(child.name) === 'hunt_animal_0');
              if (!rig || !herd) return { error: 'no rigged hunt animal' };
              // The node view is culled while the camera is at the base; show it for the close-up.
              if (node.nodeView?.view) node.nodeView.view.visible = true;
              g.loop.stop();
              if (g.worldLabels?.root) g.worldLabels.root.style.display = 'none';
              const THREE = window.THREE;
              const at = new THREE.Vector3();
              rig.getWorldPosition(at);
              const quaternion = new THREE.Quaternion();
              rig.getWorldQuaternion(quaternion);
              const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
              const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
              const cam = g.camera.camera;
              cam.position.copy(at).addScaledVector(right, 2.4).addScaledVector(forward, 2.6);
              cam.position.y += 1.4;
              cam.lookAt(at.x, at.y + 0.8, at.z);
              // The herd drops to its instanced meshes when far from the camera; this is the near view.
              node.update(1, cam.position);
              g.renderer.render(g.scene, cam);
              return { x: at.x, y: at.y, z: at.z, mapType: g.settings.mapType, rigged: true, species: rig.name };
            }
            g.camera.moveTo(node.pos.x, node.pos.z, true);
            g.camera.setHeight(28);
            const bodies = herd?.getObjectByName('hunt_bodies');
            return {
              x: node.pos.x,
              z: node.pos.z,
              mapType: g.settings.mapType,
              bodies: bodies?.count ?? null,
              herd: !!herd,
            };
          },
          {
            sceneName: scene,
            birdSpecies: def.bird ?? null,
            huntRig: !!def.huntRig,
            groundSpecies: def.ground ?? null,
          },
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
