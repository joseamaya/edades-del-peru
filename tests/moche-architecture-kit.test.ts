import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ARCH_SURFACES } from '../src/rendering/architectureKit';
import { layoutBlockers } from '../src/model/defs/architectureKit';
import {
  MOCHE_ADOBE_YARD,
  MOCHE_CITY_ANCHOR,
  MOCHE_CITY_LAYOUT,
  MOCHE_CREWS,
  MOCHE_HUACA_LUNA_ANCHOR,
  MOCHE_HUACA_LUNA_NEW_ANCHOR,
  MOCHE_HUACA_SOL_ANCHOR,
  MOCHE_KIT_FOOTPRINTS,
  MOCHE_PHASE_PLAN,
  mocheCityBlockers,
} from '../src/model/defs/mocheCity';
import { CHIMU_CITY_ANCHOR, CHIMU_CITY_LAYOUT, CHIMU_CIUDADELAS, chimuCityBlockers } from '../src/model/defs/chimuCity';
import { mocheTransectLength } from '../src/model/defs/mocheSite';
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

const ROOT = path.resolve('art-src/blender/exports/moche/architecture');
const names = fs
  .readdirSync(ROOT)
  .filter((file) => file.endsWith('_manifest.json'))
  .map((file) => file.replace('_manifest.json', '').replace('moche_', ''))
  .sort();
const manifests = new Map<string, Manifest>(
  names.map((name) => [
    name,
    JSON.parse(fs.readFileSync(path.join(ROOT, `moche_${name}_manifest.json`), 'utf8')) as Manifest,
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

describe('moche architecture kit', () => {
  it('ships every piece within the §4.2 triangle and material budgets', () => {
    expect(names).toEqual([
      'adobe_yard',
      'audiencia',
      'burial_platform',
      'ciudadela_gate',
      'ciudadela_wall',
      'compound',
      'compound_elite',
      'depositos',
      'fortaleza',
      'huachaque',
      'luna_fill',
      'luna_new',
      'luna_old',
      'niche_wall',
      'plaza',
      'plaza_luna',
      'podium',
      'sol',
      'workshop',
    ]);
    const monuments = new Set(['luna_old', 'luna_fill', 'luna_new', 'sol', 'fortaleza']);
    for (const [name, manifest] of manifests) {
      const budget = monuments.has(name) ? MONUMENT : { LOD0, LOD1 };
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const stats = manifest.lods[lod];
        expect(stats.triangles, `${name} ${lod}`).toBeLessThanOrEqual(budget[lod]);
        expect(stats.materials.length, `${name} ${lod}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('uses eleven materials across the kit', () => {
    const kit = new Set<string>();
    for (const manifest of manifests.values()) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        for (const material of manifest.lods[lod].materials) kit.add(material);
      }
    }
    expect(kit.size).toBe(11);
    for (const material of [
      'MAT-Arch_MocheAdobe',
      'MAT-Arch_MocheAdobeDark',
      'MAT-Arch_MochePlaster',
      'MAT-Arch_MocheFriezeCream',
      'MAT-Arch_MocheFriezeRed',
      'MAT-Arch_MocheEarth',
      'MAT-Arch_MocheWood',
      'MAT-Arch_MocheDark',
      'MAT-Arch_MocheOchre',
      'MAT-Arch_MocheCane',
      'MAT-Arch_MocheWater',
    ]) {
      expect(kit, material).toContain(material);
    }
  });

  it('ships the same materials the manifests declare in the compressed game GLBs', () => {
    for (const [name, manifest] of manifests) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const glb = glbJson(path.resolve(`src/assets/architecture/moche/moche_${name}_lod${lod.slice(-1)}.glb`));
        const shipped = (glb.materials ?? []).map((material: { name?: string }) => material.name).sort();
        expect(shipped, `${name} ${lod}`).toEqual([...manifest.lods[lod].materials].sort());
      }
    }
  });

  it('places every layout asset from the kit and ships both LODs in the game folder', () => {
    for (const layout of [MOCHE_CITY_LAYOUT, CHIMU_CITY_LAYOUT]) {
      for (const placement of layout) {
        expect(names, `${placement.asset} in the kit`).toContain(placement.asset);
        for (const lod of ['lod0', 'lod1'] as const) {
          expect(
            fs.existsSync(path.resolve(`src/assets/architecture/moche/moche_${placement.asset}_${lod}.glb`)),
            `${placement.asset} ${lod}`,
          ).toBe(true);
        }
      }
    }
  });
});

describe('runtime surfaces', () => {
  it('maps the adobe, friezes, earth and openings to the plaster detail set', () => {
    for (const material of [
      'MAT-Arch_MocheAdobe',
      'MAT-Arch_MocheAdobeDark',
      'MAT-Arch_MochePlaster',
      'MAT-Arch_MocheFriezeCream',
      'MAT-Arch_MocheFriezeRed',
      'MAT-Arch_MocheEarth',
      'MAT-Arch_MocheDark',
      'MAT-Arch_MocheOchre',
      'MAT-Arch_MocheCane',
    ]) {
      expect(ARCH_SURFACES[material]?.set, material).toBe('plaster_detail');
      expect(ARCH_SURFACES[material]?.keepColor, material).toBe(true);
    }
    expect(ARCH_SURFACES['MAT-Arch_MocheWood'].set).toBe('wood');
    // The new temple's façade carries the three frieze colours.
    const luna = glbJson(path.resolve('src/assets/architecture/moche/moche_luna_new_lod0.glb'));
    const materials = (luna.materials ?? []).map((material: { name?: string }) => material.name);
    expect(materials).toContain('MAT-Arch_MocheFriezeRed');
    expect(materials).toContain('MAT-Arch_MocheOchre');
    expect(materials).toContain('MAT-Arch_MocheFriezeCream');
  });
});

describe('north-coast layouts', () => {
  it('blocks the two huacas and the urban blocks but keeps the plaza and the south avenue open', () => {
    const blockers = mocheCityBlockers();
    const a = MOCHE_CITY_ANCHOR;
    // Three Luna stages (old, fill, Templo Nuevo), the Sol and fourteen urban buildings; the plaza and
    // the adobe yard stay walkable.
    expect(blockers).toHaveLength(18);
    expect(blockersCover(blockers, MOCHE_HUACA_SOL_ANCHOR.x, MOCHE_HUACA_SOL_ANCHOR.z), 'huaca del Sol').toBe(true);
    expect(blockersCover(blockers, MOCHE_HUACA_LUNA_ANCHOR.x, MOCHE_HUACA_LUNA_ANCHOR.z), 'huaca de la Luna').toBe(
      true,
    );
    expect(
      blockersCover(blockers, MOCHE_HUACA_LUNA_NEW_ANCHOR.x, MOCHE_HUACA_LUNA_NEW_ANCHOR.z),
      'Templo Nuevo east of the old one',
    ).toBe(true);
    expect(MOCHE_HUACA_LUNA_NEW_ANCHOR.x, 'the new temple is east of the old one').toBeGreaterThan(
      MOCHE_HUACA_LUNA_ANCHOR.x,
    );
    expect(blockersCover(blockers, a.x, a.z), 'plaza center').toBe(false);
    // The Luna's fill is the plaza's east edge: its foot, where the works start, is open ground.
    expect(blockersCover(blockers, MOCHE_HUACA_LUNA_ANCHOR.x - 16, a.z), 'façade foot').toBe(false);
    expect(blockersCover(blockers, MOCHE_HUACA_LUNA_ANCHOR.x - 12, a.z), 'façade').toBe(true);
    // The avenue from the south (the approach from the base and the south column) reaches the plaza.
    for (let z = a.z + mocheTransectLength(14); z <= a.z + mocheTransectLength(50); z += 4)
      expect(blockersCover(blockers, mocheTransectLength(160), z), `avenue ${z}`).toBe(false);
    expect(blockersCover(blockers, MOCHE_ADOBE_YARD.x, MOCHE_ADOBE_YARD.z), 'adobe yard').toBe(false);
  });

  it('raises the Luna through its rebuild and the Sol through its own phases', () => {
    expect(MOCHE_PHASE_PLAN.phases).toEqual([
      'old_temple',
      'adobe_yard',
      'new_temple_fill',
      'new_temple',
      'sol_first',
      'sol_second',
      'renovation',
      'late',
    ]);
    const old = MOCHE_CITY_LAYOUT.find((p) => p.asset === 'luna_old')!;
    const fill = MOCHE_CITY_LAYOUT.find((p) => p.asset === 'luna_fill')!;
    const rebuilt = MOCHE_CITY_LAYOUT.find((p) => p.asset === 'luna_new')!;
    expect(old.until).toBe('new_temple_fill');
    expect(fill.since).toBe('new_temple_fill');
    expect(fill.phaseAssets).toBeUndefined();
    expect(fill.grows, 'the fill rises with the work turn').toBe(true);
    // The Templo Nuevo is a separate volume east of the old one, not a renamed same spot.
    expect(rebuilt.since).toBe('new_temple');
    expect(rebuilt.grows, 'the new temple rises with its work turn').toBe(true);
    expect(rebuilt.x).toBeGreaterThan(old.x);
    const sol = MOCHE_CITY_LAYOUT.find((p) => p.asset === 'sol')!;
    expect(sol.since).toBe('sol_first');
    expect(sol.grows, 'the Sol rises with its own work turns').toBe(true);
    expect(MOCHE_CITY_LAYOUT.find((p) => p.asset === 'adobe_yard')?.since).toBe('adobe_yard');
  });

  it('staffs each phase with its crews', () => {
    expect(MOCHE_CREWS.adobeMakers.phases.old_temple ?? 0).toBe(0);
    expect(MOCHE_CREWS.adobeMakers.phases.adobe_yard).toBeGreaterThan(0);
    expect(MOCHE_CREWS.fillCarriers.phases.new_temple_fill).toBeGreaterThan(0);
    expect(MOCHE_CREWS.procession.phases.new_temple).toBeGreaterThan(0);
    const blockers = mocheCityBlockers();
    for (const crew of Object.values(MOCHE_CREWS)) {
      for (const p of crew.route) expect(blockersCover(blockers, p.x, p.z), `${p.x},${p.z}`).toBe(false);
      for (const p of crew.stations) expect(blockersCover(blockers, p.x, p.z), `${p.x},${p.z}`).toBe(false);
    }
  });

  it('lays each ciudadela out in the excavated sectors, from the doorway to the burial platform', () => {
    const blockers = chimuCityBlockers();
    const inside = (asset: string, cx: number) =>
      CHIMU_CITY_LAYOUT.filter((p) => p.asset === asset && Math.abs(p.x - cx) < 19 && p.z < 52);
    for (const cx of CHIMU_CIUDADELAS) {
      const [plaza] = inside('plaza', cx);
      const [podium] = inside('podium', cx);
      const audiencias = inside('audiencia', cx);
      const [burial] = inside('burial_platform', cx);
      expect(audiencias).toHaveLength(2);
      expect(inside('depositos', cx)).toHaveLength(2);
      expect(inside('huachaque', cx)).toHaveLength(1);
      // The doorway is on the north: plaza, ramp, audiencias and, the most secluded, the burial platform.
      expect(plaza!.z).toBeLessThan(podium!.z);
      expect(podium!.z).toBeLessThan(audiencias[0]!.z);
      expect(audiencias[0]!.z).toBeLessThan(burial!.z);
      // One can walk from the doorway to the back.
      for (const [dx, z] of [
        [0, 18],
        [0, 24],
        [6.4, 30.8],
        [0, 38],
        [0, 45],
      ] as const)
        expect(blockersCover(blockers, cx + dx, z), `${cx + dx}, ${z}`).toBe(false);
    }
    // Chan Chan had no pyramid temple: nothing stands on top of another piece.
    expect(CHIMU_CITY_LAYOUT.every((p) => (p.lift ?? 0) < 0.1)).toBe(true);
  });

  it('has no overlapping buildings and ≥2 m gaps, except the storerooms and the Luna stages', () => {
    // The ciudadela's wall stretches join at the corners, and its storerooms stand against the perimeter and
    // the compound as in the excavated plans: they must not overlap the buildings, but no street runs there.
    const perimeter = new Set(['ciudadela_wall', 'ciudadela_gate']);
    const abutting = new Set([...perimeter, 'depositos']);
    for (const layout of [MOCHE_CITY_LAYOUT, CHIMU_CITY_LAYOUT]) {
      // The old temple and its rebuild never stand together: the rebuild replaces it.
      const placed = layout.filter((placement) => !placement.lift && placement.asset !== 'luna_old');
      const solid = layoutBlockers(placed, MOCHE_KIT_FOOTPRINTS);
      const kept = placed.filter((placement) => MOCHE_KIT_FOOTPRINTS[placement.asset]);
      for (let i = 0; i < solid.length; i++) {
        for (let j = i + 1; j < solid.length; j++) {
          const a = solid[i]!;
          const b = solid[j]!;
          const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
          const dz = Math.abs(a.z - b.z) - (a.d + b.d) / 2;
          const pa = kept[i]!.asset;
          const pb = kept[j]!.asset;
          if (perimeter.has(pa) && perimeter.has(pb)) continue;
          // A piece that stands until a phase and one that stands from it never share the ground.
          if ((a.until && a.until === b.since) || (b.until && b.until === a.since)) continue;
          // The Luna's fill and its Templo Nuevo are successive envelopes of the same temple.
          const lunaStages = new Set(['luna_fill', 'luna_new']);
          if (lunaStages.has(pa) && lunaStages.has(pb)) continue;
          expect(dx < 0 && dz < 0, `pieces ${i}/${j} overlap`).toBe(false);
          if (abutting.has(pa) || abutting.has(pb)) continue;
          if (dx >= 0 && dz < 0) expect(dx, `x passage ${i}/${j}`).toBeGreaterThanOrEqual(2);
          if (dz >= 0 && dx < 0) expect(dz, `z passage ${i}/${j}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('is the collision each site uses', () => {
    expect(AUTHORED_SITES.moche_site.blockers).toEqual(mocheCityBlockers());
    expect(AUTHORED_SITES.chimu_site.blockers).toEqual(chimuCityBlockers());
    for (const id of ['moche_site', 'chimu_site'] as const) {
      expect(AUTHORED_SITES[id].simulationCollision, id).toBe(true);
      expect(AUTHORED_SITES[id].style, id).toBe('moche');
      expect(AUTHORED_SITES[id].hideModel, id).toBe(true);
      expect(AUTHORED_SITES[id].wallCollision?.meshPatterns, id).toEqual([]);
    }
    // The heritage cards point at the drawn massing, not at the old GLB bounds.
    const sol = AUTHORED_SITES.moche_site.heritageProxies[0]!;
    expect(sol.id).toBe('moche_huaca_sol');
    expect(sol.x).toBeCloseTo(MOCHE_HUACA_SOL_ANCHOR.x, 6);
    expect([sol.w, sol.d]).toEqual([30, 30]);
    expect(AUTHORED_SITES.moche_site.phases).toBe(MOCHE_PHASE_PLAN);
    expect(AUTHORED_SITES.moche_site.heritageSince?.moche_adobes).toBe('adobe_yard');
    const compound = AUTHORED_SITES.chimu_site.heritageProxies[0]!;
    expect(compound.id).toBe('chimu_compound');
    expect(compound.x).toBeCloseTo(CHIMU_CITY_ANCHOR.x, 6);
  });
});
