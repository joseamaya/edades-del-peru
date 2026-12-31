import {
  INDEPENDENCE_SITE_LAYOUT,
  QUINUA_CHURCH,
  INDEPENDENCE_HOUSES_LAYOUT,
  QUINUA_MESSES,
  RANCAS_MESSES,
  independenceWorksBlockers,
} from '../src/model/defs/independenceWorks';
import { COLONIAL_KIT_FOOTPRINTS } from '../src/model/defs/colonialCity';
import { WATER_LEVEL } from '../src/model/defs/profiles';
import { planReeds } from '../src/model/defs/props';
import { sampleAuthoredHeight } from '../src/model/defs/authoredTerrain';
import { INDEPENDENCE_HEIGHTFIELD } from '../src/model/defs/independenceHeightmap';
import { INDEPENDENCE_PLACES, INDEPENDENCE_REEDS } from '../src/model/defs/independenceValley';
import { brenaWorksBlockers } from '../src/model/defs/brenaWorks';
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ARCH_SURFACES } from '../src/rendering/architectureKit';
import { layoutBlockers } from '../src/model/defs/architectureKit';
import {
  BRENA_CITY_ANCHOR,
  BRENA_CITY_LAYOUT,
  INDEPENDENCE_KIT_FOOTPRINTS,
  brenaCityBlockers,
} from '../src/model/defs/independenceCity';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { blockersCover } from './site-blockers';

interface LodStats {
  triangles: number;
  draw_calls: number;
  materials: string[];
  bytes: number;
}

interface Manifest {
  asset_id: string;
  budget: { LOD0: number; LOD1: number };
  lods: { LOD0: LodStats; LOD1: LodStats };
}

/** Art-direction §4.2: 5k / 1.5k per building, 8k / 2.4k for a monument, at most 4 materials per piece. */
const LOD0 = 5000;
const LOD1 = 1500;
const MONUMENT = { LOD0: 8000, LOD1: 2400 } as const;

const ROOT = path.resolve('art-src/blender/exports/independence/architecture');
const names = fs
  .readdirSync(ROOT)
  .filter((file) => file.endsWith('_manifest.json'))
  .map((file) => file.replace('_manifest.json', '').replace('independence_', ''))
  .sort();
const manifests = new Map<string, Manifest>(
  names.map((name) => [
    name,
    JSON.parse(fs.readFileSync(path.join(ROOT, `independence_${name}_manifest.json`), 'utf8')) as Manifest,
  ]),
);

function glbJson(file: string): Record<string, any> {
  const data = fs.readFileSync(file);
  let offset = 12;
  while (offset < data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.readUInt32LE(offset + 4);
    offset += 8;
    if (type === 0x4e4f534a) {
      return JSON.parse(
        data
          .subarray(offset, offset + length)
          .toString('utf8')
          .trim(),
      ) as Record<string, any>;
    }
    offset += length;
  }
  throw new Error(`no JSON chunk in ${file}`);
}

describe('independence architecture kit', () => {
  it('ships every piece within the §4.2 triangle and material budgets', () => {
    expect(names).toEqual([
      'camp_wall',
      'chapel',
      'community_house',
      'earthwork',
      'hacienda',
      'parade_ground',
      'tent',
      'well',
    ]);
    for (const [name, manifest] of manifests) {
      const budget = name === 'chapel' ? MONUMENT : { LOD0, LOD1 };
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const stats = manifest.lods[lod];
        expect(stats.triangles, `${name} ${lod}`).toBeLessThanOrEqual(budget[lod]);
        expect(stats.materials.length, `${name} ${lod}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('uses eight materials across the kit', () => {
    const kit = new Set<string>();
    for (const manifest of manifests.values()) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        for (const material of manifest.lods[lod].materials) kit.add(material);
      }
    }
    expect(kit.size).toBe(8);
    for (const material of [
      'MAT-Arch_IndependencePlaster',
      'MAT-Arch_IndependenceAdobe',
      'MAT-Arch_IndependenceTile',
      'MAT-Arch_IndependenceStone',
      'MAT-Arch_IndependenceWood',
      'MAT-Arch_IndependenceCanvas',
      'MAT-Arch_IndependenceEarth',
      'MAT-Arch_IndependenceDark',
    ]) {
      expect(kit, material).toContain(material);
    }
  });

  it('places every layout asset from the kit', () => {
    for (const layout of [INDEPENDENCE_SITE_LAYOUT, BRENA_CITY_LAYOUT]) {
      for (const placement of layout) {
        expect(names, `${placement.asset} in the kit`).toContain(placement.asset);
      }
    }
  });
});

describe('runtime surfaces', () => {
  it('ships the canvas and tile in the game GLBs', () => {
    expect(ARCH_SURFACES['MAT-Arch_IndependenceCanvas'].set).toBe('plaster_detail');
    expect(ARCH_SURFACES['MAT-Arch_IndependenceTile'].saturation).toBeLessThanOrEqual(0.5);
    expect(ARCH_SURFACES['MAT-Arch_IndependenceStone'].lift).toBeGreaterThan(1);
    const tent = glbJson(path.resolve('src/assets/architecture/independence/independence_tent_lod0.glb'));
    expect((tent.materials ?? []).map((material: { name?: string }) => material.name)).toContain(
      'MAT-Arch_IndependenceCanvas',
    );
    const chapel = glbJson(path.resolve('src/assets/architecture/independence/independence_chapel_lod0.glb'));
    expect((chapel.materials ?? []).map((material: { name?: string }) => material.name)).toContain(
      'MAT-Arch_IndependenceTile',
    );
  });
});

describe('independence layouts', () => {
  it('keeps the plaza of Quinua and the review ground open, and the church shut', () => {
    const blockers = independenceWorksBlockers();
    const { quinua, rancas, casa } = INDEPENDENCE_PLACES;
    for (const [dx, dz] of [
      [0, 0],
      [-20, 0],
      [18, 0],
    ] as const)
      expect(blockersCover(blockers, quinua.x + dx, quinua.z + dz), `Quinua ${dx},${dz}`).toBe(false);
    expect(blockersCover(blockers, rancas.x, rancas.z), 'review ground').toBe(false);
    expect(blockersCover(blockers, QUINUA_CHURCH.x, QUINUA_CHURCH.z), 'church').toBe(true);
    expect(blockersCover(blockers, casa.x, casa.z), 'the house on the left').toBe(true);
  });

  it("keeps the four ways into Concepción's plaza open, and its church and barracks shut", () => {
    const blockers = brenaCityBlockers();
    const a = BRENA_CITY_ANCHOR;
    expect(blockersCover(blockers, a.x, a.z), 'plaza').toBe(false);
    for (const [dx, dz] of [
      [9, -21],
      [21, 0],
      [8, 21],
      [-21, 0],
    ] as const)
      for (const t of [0.4, 0.7, 1])
        expect(blockersCover(blockers, a.x + dx * t, a.z + dz * t), `way in ${dx},${dz} at ${t}`).toBe(false);
    expect(blockersCover(blockers, a.x, a.z - 15), 'church').toBe(true);
    expect(blockersCover(blockers, a.x + 13, a.z - 13.5), 'barracks').toBe(true);
  });

  it('has no overlapping buildings and ≥2 m gaps between the solid buildings, except the corral corner', () => {
    for (const layout of [INDEPENDENCE_SITE_LAYOUT, BRENA_CITY_LAYOUT]) {
      const solid = layoutBlockers(
        // What a fire leaves stands where the house stood.
        layout.filter((placement) => placement.asset !== 'parade_ground' && !placement.since),
        INDEPENDENCE_KIT_FOOTPRINTS,
      );
      for (let i = 0; i < solid.length; i++) {
        for (let j = i + 1; j < solid.length; j++) {
          const a = solid[i]!;
          const b = solid[j]!;
          const isWall = (blocker: { w: number; d: number }): boolean =>
            (blocker.w > 5 && blocker.d < 1) || (blocker.d > 5 && blocker.w < 1);
          const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
          const dz = Math.abs(a.z - b.z) - (a.d + b.d) / 2;
          if (dx < 0 && dz < 0) {
            // The two corral walls meet at a corner; a 0.2 m joint is intended.
            expect(isWall(a) && isWall(b), `pieces ${i}/${j} overlap`).toBe(true);
            continue;
          }
          if (dx >= 0 && dz < 0) expect(dx, `x passage ${i}/${j}`).toBeGreaterThanOrEqual(2);
          if (dz >= 0 && dx < 0) expect(dz, `z passage ${i}/${j}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('is the collision each site uses', () => {
    // Ayacucho also blocks with the army's works, in the phases they stand.
    expect(AUTHORED_SITES.independence_site.blockers).toEqual(independenceWorksBlockers());
    // The Breña adds the galgas of Sierralumi, which stand by phase.
    expect(AUTHORED_SITES.brena_site.blockers).toEqual([...brenaCityBlockers(), ...brenaWorksBlockers()]);
    for (const id of ['independence_site', 'brena_site'] as const) {
      expect(AUTHORED_SITES[id].simulationCollision, id).toBe(true);
      expect(AUTHORED_SITES[id].style, id).toBe('independence');
      expect(AUTHORED_SITES[id].hideModel, id).toBe(true);
    }
    // The heritage card points at the drawn church.
    const proxy = AUTHORED_SITES.independence_site.heritageProxies[0]!;
    expect(proxy.id).toBe('independence_chapel');
    expect(proxy.x).toBeCloseTo(QUINUA_CHURCH.x, 6);
    expect(proxy.z).toBeCloseTo(QUINUA_CHURCH.z, 6);
  });
});

describe('the village of Quinua and the lake of Reyes', () => {
  it('stands straw houses round an open square, none on another', () => {
    const solid = layoutBlockers(INDEPENDENCE_HOUSES_LAYOUT, COLONIAL_KIT_FOOTPRINTS);
    solid.forEach((a, i) =>
      solid.slice(i + 1).forEach((b, j) => {
        const over = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
        expect(over, `houses ${i} and ${i + 1 + j}`).toBe(false);
      }),
    );
    expect(blockersCover(solid, INDEPENDENCE_PLACES.quinua.x, INDEPENDENCE_PLACES.quinua.z)).toBe(false);
  });

  it('beds the army down in the open, clear of every wall', () => {
    const solid = independenceWorksBlockers().filter((b) => !b.since);
    for (const p of [...RANCAS_MESSES, ...QUINUA_MESSES])
      expect(blockersCover(solid, p.x, p.z), `mess at ${p.x},${p.z}`).toBe(false);
  });

  it('rings the lake with totora, from the shallows to the wet ground', () => {
    const level = WATER_LEVEL;
    const depth = (x: number, z: number) => level - sampleAuthoredHeight(INDEPENDENCE_HEIGHTFIELD, x, z);
    const reeds = planReeds(7, INDEPENDENCE_REEDS, depth);
    expect(reeds.length).toBeGreaterThan(150);
    for (const r of reeds) expect(Math.abs(depth(r.x, r.z))).toBeLessThanOrEqual(0.75);
    expect(planReeds(7, INDEPENDENCE_REEDS, depth)).toEqual(reeds);
  });
});
