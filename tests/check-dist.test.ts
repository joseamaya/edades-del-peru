import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const CHECK_DIST = fileURLToPath(new URL('../scripts/check-dist.mjs', import.meta.url));
const temporaryDirectories: string[] = [];

function createDist(heroNames: string[]): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'edp-check-dist-'));
  temporaryDirectories.push(root);
  const dist = path.join(root, 'dist');
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(dist, 'og'), { recursive: true });
  fs.mkdirSync(path.join(dist, 'acerca'), { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), '<script type="module" src="/assets/index.js"></script>');
  fs.writeFileSync(path.join(dist, 'assets', 'index.js'), '');
  for (const required of [
    'LICENSE',
    'ATTRIBUTION.md',
    'favicon.svg',
    'robots.txt',
    'sitemap.xml',
    'og/edades-del-peru.jpg',
    'acerca/index.html',
  ]) {
    fs.writeFileSync(path.join(dist, required), '');
  }
  for (const name of heroNames) {
    fs.writeFileSync(path.join(dist, 'assets', name), Buffer.alloc(1.5 * 1024 * 1024 + 1));
  }
  return root;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});

describe('distribution hero-model guard', () => {
  it('detects the committed *_hero.glb names and applies the per-file limit', () => {
    const root = createDist([
      'tupac_amaru_hero-BpIP90B_.glb',
      'manco_inca_hero-ZAEQT4Z7.glb',
      'manco_capac_hero-BAjd3XzB.glb',
    ]);
    const result = spawnSync(process.execPath, [CHECK_DIST], { cwd: root, encoding: 'utf8' });

    expect(result.status).toBe(1);
    for (const name of [
      'tupac_amaru_hero-BpIP90B_.glb',
      'manco_inca_hero-ZAEQT4Z7.glb',
      'manco_capac_hero-BAjd3XzB.glb',
    ]) {
      expect(result.stderr).toContain(`hero ${name}`);
    }
  });

  it('fails instead of silently passing when the distribution has no hero models', () => {
    const root = createDist([]);
    const result = spawnSync(process.execPath, [CHECK_DIST], { cwd: root, encoding: 'utf8' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no hero GLB files found');
  });
});
