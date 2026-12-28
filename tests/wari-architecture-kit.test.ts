import { VILCABAMBA_PHASE_PLAN, vilcabambaWorksBlockers } from '../src/model/defs/vilcabambaWorks';
import { YAHUAR_PHASE_PLAN, yahuarCuscoBlockers } from '../src/model/defs/yahuarCusco';
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ARCH_SURFACES } from '../src/rendering/architectureKit';
import { layoutBlockers } from '../src/model/defs/architectureKit';
import {
  CHANCA_CITY_ANCHOR,
  CHANCA_CITY_LAYOUT,
  WARI_CHEQO_WASI,
  WARI_CITY_ANCHOR,
  WARI_CITY_LAYOUT,
  WARI_CREWS,
  WARI_ENCLOSURE,
  WARI_MORADUCHAYUQ,
  WARI_PHASE_PLAN,
  WARI_STONE_YARD,
  WARI_TEMPLE_D,
  VILCABAMBA_REFUGE_ANCHOR,
  VILCABAMBA_REFUGE_LAYOUT,
  WARI_KIT_FOOTPRINTS,
  VILCABAMBA_REFUGE_FIRES,
  chancaCityBlockers,
  vilcabambaRefugeBlockers,
  wariCityBlockers,
} from '../src/model/defs/wariChancaCity';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { citySkirtBlockers } from '../src/model/defs/cityFabric';
import { blockersCover } from './site-blockers';
import { standsIn } from '../src/model/defs/sitePhases';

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
/** A row of three houses; three buildings' worth in one placement (art-direction §4.2). */
const BLOCK = { LOD0: 12000, LOD1: 3600 } as const;

const ROOT = path.resolve('art-src/blender/exports/wari/architecture');
const names = fs
  .readdirSync(ROOT)
  .filter((file) => file.endsWith('_manifest.json'))
  .map((file) => file.replace('_manifest.json', '').replace('wari_', ''))
  .sort();
const manifests = new Map<string, Manifest>(
  names.map((name) => [
    name,
    JSON.parse(fs.readFileSync(path.join(ROOT, `wari_${name}_manifest.json`), 'utf8')) as Manifest,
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

describe('wari architecture kit', () => {
  it('ships every piece within the §4.2 triangle and material budgets', () => {
    expect(names).toEqual([
      'altar',
      'camp_tent',
      'campfire',
      'chambers',
      'corral',
      'd_enclosure',
      'd_temple',
      'gallery',
      'great_wall',
      'idol',
      'mural',
      'patio_foundation',
      'patio_group',
      'plaza',
      'pukara_wall',
      'room',
      'room_row',
      'stone_yard',
      'sunken_temple',
      'terrace',
      'tower',
    ]);
    const monuments = ['d_temple', 'd_enclosure', 'sunken_temple', 'chambers'];
    const blocks = ['room_row', 'patio_foundation', 'patio_group'];
    for (const [name, manifest] of manifests) {
      const budget = monuments.includes(name) ? MONUMENT : blocks.includes(name) ? BLOCK : { LOD0, LOD1 };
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
      'MAT-Arch_WariStone',
      'MAT-Arch_WariCutstone',
      'MAT-Arch_WariPlasterWhite',
      'MAT-Arch_WariPlasterRed',
      'MAT-Arch_WariEarth',
      'MAT-Arch_WariThatch',
      'MAT-Arch_WariWood',
      'MAT-Arch_WariDark',
    ]) {
      expect(kit, material).toContain(material);
    }
  });

  it('ships the same materials the manifests declare in the compressed game GLBs', () => {
    for (const [name, manifest] of manifests) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const glb = glbJson(path.resolve(`src/assets/architecture/wari/wari_${name}_lod${lod.slice(-1)}.glb`));
        const shipped = (glb.materials ?? []).map((material: { name?: string }) => material.name).sort();
        expect(shipped, `${name} ${lod}`).toEqual([...manifest.lods[lod].materials].sort());
      }
    }
  });

  it('places every layout asset from the kit', () => {
    for (const layout of [WARI_CITY_LAYOUT, CHANCA_CITY_LAYOUT, VILCABAMBA_REFUGE_LAYOUT]) {
      for (const placement of layout) {
        expect(names, `${placement.asset} in the kit`).toContain(placement.asset);
      }
    }
  });
});

describe('runtime surfaces', () => {
  it('maps the stone, plaster, thatch and openings', () => {
    expect(ARCH_SURFACES['MAT-Arch_WariStone'].set).toBe('wall_fieldstone');
    expect(ARCH_SURFACES['MAT-Arch_WariStone'].lift).toBeGreaterThan(1);
    expect(ARCH_SURFACES['MAT-Arch_WariCutstone'].set).toBe('wall_cutstone');
    for (const material of ['MAT-Arch_WariPlasterWhite', 'MAT-Arch_WariPlasterRed', 'MAT-Arch_WariEarth']) {
      expect(ARCH_SURFACES[material]?.set, material).toBe('plaster_detail');
      expect(ARCH_SURFACES[material]?.keepColor, material).toBe(true);
    }
    expect(ARCH_SURFACES['MAT-Arch_WariThatch'].set).toBe('roof_thatch');
    const temple = glbJson(path.resolve('src/assets/architecture/wari/wari_d_temple_lod0.glb'));
    const materials = (temple.materials ?? []).map((material: { name?: string }) => material.name);
    expect(materials).toContain('MAT-Arch_WariPlasterRed');
    expect(materials).toContain('MAT-Arch_WariDark');
  });
});

describe('highland layouts', () => {
  it('blocks the temple, the enclosures and the compound but keeps the plaza and its south road open', () => {
    const all = wariCityBlockers();
    const at = (phase: string) => all.filter((b) => standsIn(b.since, b.until, phase, WARI_PHASE_PLAN));
    const a = WARI_CITY_ANCHOR;
    for (const phase of WARI_PHASE_PLAN.phases) {
      const blockers = at(phase);
      expect(blockersCover(blockers, WARI_TEMPLE_D.x, WARI_TEMPLE_D.z - 5), `${phase} D-shaped temple`).toBe(true);
      expect(blockersCover(blockers, WARI_ENCLOSURE.x, WARI_ENCLOSURE.z - 10), `${phase} enclosure wall`).toBe(true);
      expect(blockersCover(blockers, WARI_ENCLOSURE.x, WARI_ENCLOSURE.z + 10), `${phase} enclosure gate`).toBe(false);
      expect(blockersCover(blockers, WARI_CHEQO_WASI.x, WARI_CHEQO_WASI.z), `${phase} Cheqo Wasi`).toBe(true);
      expect(blockersCover(blockers, WARI_MORADUCHAYUQ.x, WARI_MORADUCHAYUQ.z), `${phase} Moraduchayuq`).toBe(true);
      expect(blockersCover(blockers, a.x, a.z), `${phase} plaza floor`).toBe(false);
      expect(blockersCover(blockers, a.x, a.z + 14), `${phase} south road`).toBe(false);
    }
    // The old temple covers less ground than the compound that replaces it; the yard only stands during the works.
    expect(blockersCover(at('capital'), WARI_MORADUCHAYUQ.x, WARI_MORADUCHAYUQ.z - 14)).toBe(false);
    expect(blockersCover(at('patio_works'), WARI_MORADUCHAYUQ.x, WARI_MORADUCHAYUQ.z - 14)).toBe(true);
    expect(blockersCover(at('patio_works'), WARI_STONE_YARD.x, WARI_STONE_YARD.z)).toBe(true);
    expect(blockersCover(at('patio_groups'), WARI_STONE_YARD.x, WARI_STONE_YARD.z)).toBe(false);
  });

  it('runs the Moraduchayuq rebuild with the acts; the pucará follows Yahuar Pampa and Vilcabamba the court works', () => {
    expect(WARI_PHASE_PLAN.phases).toEqual(['capital', 'patio_works', 'patio_groups', 'in_use', 'frontier', 'late']);
    expect(AUTHORED_SITES.wari_site.phases).toBe(WARI_PHASE_PLAN);
    expect(AUTHORED_SITES.chanca_site.phases).toBe(YAHUAR_PHASE_PLAN);
    // The refuge itself stays one composition; the phases are the court's works (`vilcabambaWorks.ts`).
    expect(AUTHORED_SITES.vilcabamba_site.phases).toBe(VILCABAMBA_PHASE_PLAN);
    expect(VILCABAMBA_REFUGE_LAYOUT.every((p) => !p.since && !p.until)).toBe(true);
    const compound = WARI_CITY_LAYOUT.find((p) => p.asset === 'patio_foundation')!;
    expect(compound.phaseAssets).toEqual({ patio_groups: 'patio_group' });
    expect(WARI_CITY_LAYOUT.find((p) => p.asset === 'sunken_temple')?.until).toBe('patio_works');
    for (const crew of Object.values(WARI_CREWS)) {
      for (const phase of Object.keys(crew.phases)) expect(WARI_PHASE_PLAN.phases).toContain(phase);
    }
  });

  it('blocks the pucará walls and towers but keeps both gates open', () => {
    // The camp's solid pieces (walls, towers, altar, image, tents, corral, fires), then Carmenca's works.
    // The image is carried to the pampa on a litter: it blocks nothing there.
    const blockers = chancaCityBlockers();
    const a = CHANCA_CITY_ANCHOR;
    expect(blockers).toHaveLength(20);
    expect(blockersCover(blockers, a.x, a.z - 9), 'north wall').toBe(true);
    expect(blockersCover(blockers, a.x - 9, a.z), 'west wall').toBe(true);
    expect(blockersCover(blockers, a.x, a.z + 6), 'muster ground').toBe(false);
    // The east gate faces Cusco; the south gate opens on the pampa.
    expect(blockersCover(blockers, a.x + 10, a.z), 'east gate').toBe(false);
    expect(blockersCover(blockers, a.x, a.z + 10), 'south gate').toBe(false);
    const east = blockers.filter((b) => b.x > a.x + 7 && b.w < 3 && b.d > 4).sort((l, r) => l.z - r.z);
    const south = blockers.filter((b) => b.z > a.z + 7 && b.d < 3 && b.w > 6).sort((l, r) => l.x - r.x);
    expect(east).toHaveLength(2);
    expect(south).toHaveLength(2);
    expect(east[1]!.z - east[1]!.d / 2 - (east[0]!.z + east[0]!.d / 2), 'east gate width').toBeGreaterThanOrEqual(3);
    expect(south[1]!.x - south[1]!.w / 2 - (south[0]!.x + south[0]!.w / 2), 'south gate width').toBeGreaterThanOrEqual(
      4,
    );
    expect(blockersCover(blockers, a.x - 6, a.z + 9), 'south wall').toBe(true);
    expect(blockersCover(blockers, a.x - 10.8, a.z - 10.8), 'north-west tower').toBe(true);
  });

  it('leaves ≥2 m between buildings; the pucará walls and towers meet at their corners', () => {
    for (const layout of [WARI_CITY_LAYOUT, CHANCA_CITY_LAYOUT, VILCABAMBA_REFUGE_LAYOUT]) {
      const solid = layoutBlockers(
        layout.filter((placement) => !placement.lift),
        WARI_KIT_FOOTPRINTS,
      );
      // The pucará trace: long thin walls and the ~3.7 m round towers.
      const isTrace = (blocker: { w: number; d: number }): boolean =>
        (blocker.w > 5 && blocker.d < 3.5) ||
        (blocker.d > 5 && blocker.w < 3.5) ||
        (Math.abs(blocker.w - 3.7) < 0.8 && Math.abs(blocker.d - 3.7) < 0.8);
      for (let i = 0; i < solid.length; i++) {
        for (let j = i + 1; j < solid.length; j++) {
          const a = solid[i]!;
          const b = solid[j]!;
          const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
          const dz = Math.abs(a.z - b.z) - (a.d + b.d) / 2;
          // Moraduchayuq's old temple gives way to the compound: pieces of different phases share ground.
          const together = WARI_PHASE_PLAN.phases.some(
            (phase) =>
              standsIn(a.since, a.until, phase, WARI_PHASE_PLAN) && standsIn(b.since, b.until, phase, WARI_PHASE_PLAN),
          );
          if (!together) continue;
          if (dx < 0 && dz < 0) {
            expect(isTrace(a) && isTrace(b), `pieces ${i}/${j} overlap`).toBe(true);
            continue;
          }
          // The pucará trace is a chain of walls and towers: their corners can close to a joint.
          const joint = isTrace(a) && isTrace(b);
          if (dx >= 0 && dz < 0) expect(dx, `x passage ${i}/${j}`).toBeGreaterThanOrEqual(joint ? 0 : 2);
          if (dz >= 0 && dx < 0) expect(dz, `z passage ${i}/${j}`).toBeGreaterThanOrEqual(joint ? 0 : 2);
        }
      }
    }
  });

  it('keeps the authored fires on the longhouses, not on the fabric', () => {
    expect(VILCABAMBA_REFUGE_FIRES).toHaveLength(
      VILCABAMBA_REFUGE_LAYOUT.filter((placement) => placement.asset === 'room').length,
    );
    for (const fire of VILCABAMBA_REFUGE_FIRES) {
      const { dx, dz } = fire.pos;
      expect(VILCABAMBA_REFUGE_LAYOUT.some((p) => p.asset === 'room' && p.x === dx && p.z === dz)).toBe(true);
    }
  });

  it('draws the Vilcabamba refuge with its south gate open', () => {
    const blockers = vilcabambaRefugeBlockers();
    const a = VILCABAMBA_REFUGE_ANCHOR;
    expect(blockers).toHaveLength(9);
    expect(blockersCover(blockers, a.x, a.z - 11), 'north wall').toBe(true);
    expect(blockersCover(blockers, a.x - 10.5, a.z), 'west wall').toBe(true);
    expect(blockersCover(blockers, a.x - 4.6, a.z - 5), 'longhouse').toBe(true);
    expect(blockersCover(blockers, a.x, a.z + 2), 'plaza').toBe(false);
    expect(blockersCover(blockers, a.x + 10.5, a.z - 2), 'east wall').toBe(true);
    expect(blockersCover(blockers, a.x - 8.2, a.z + 9), 'south-west wall').toBe(true);
    expect(blockersCover(blockers, a.x + 8.2, a.z + 9), 'south-east wall').toBe(true);
    expect(blockersCover(blockers, a.x, a.z + 9), 'south gate').toBe(false);
  });

  it('is the collision each site uses, the urban fabric included', () => {
    expect(AUTHORED_SITES.wari_site.blockers).toEqual([...wariCityBlockers(), ...citySkirtBlockers('wari_site')]);
    expect(AUTHORED_SITES.chanca_site.blockers).toEqual([
      ...chancaCityBlockers(),
      ...yahuarCuscoBlockers(),
      ...citySkirtBlockers('chanca_site'),
    ]);
    expect(AUTHORED_SITES.vilcabamba_site.blockers).toEqual([
      ...vilcabambaRefugeBlockers(),
      ...vilcabambaWorksBlockers(),
      ...citySkirtBlockers('vilcabamba_site'),
    ]);
    for (const id of ['wari_site', 'chanca_site', 'vilcabamba_site'] as const) {
      expect(AUTHORED_SITES[id].simulationCollision, id).toBe(true);
      expect(AUTHORED_SITES[id].style, id).toBe('wari');
      expect(AUTHORED_SITES[id].hideModel, id).toBe(true);
      expect(AUTHORED_SITES[id].wallCollision?.meshPatterns, id).toEqual([]);
    }
    const temple = AUTHORED_SITES.wari_site.heritageProxies[0]!;
    expect(temple.id).toBe('wari_templo_d');
    expect([temple.w, temple.d]).toEqual([21, 11]);
    const pucara = AUTHORED_SITES.chanca_site.heritageProxies[0]!;
    expect(pucara.id).toBe('chanca_pucara');
    expect(pucara.x).toBeCloseTo(CHANCA_CITY_ANCHOR.x, 6);
  });
});
