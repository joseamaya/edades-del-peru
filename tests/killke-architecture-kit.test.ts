import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ARCH_SURFACES } from '../src/rendering/architectureKit';
import { layoutBlockers } from '../src/model/defs/architectureKit';
import {
  KILLKE_KIT_FOOTPRINTS,
  KILLKE_SHRINE_TOP,
  TAMBOTOCO_KIT_LAYOUT,
  hutApex,
  hutPieceId,
  hutPlacement,
  hutWorksPlacement,
  tambotocoBlockers,
} from '../src/model/defs/tambotocoCity';
import {
  TAMBOTOCO_CANCHAS,
  TAMBOTOCO_INTICANCHA,
  TAMBOTOCO_INTICANCHA_HUTS,
  TAMBOTOCO_SHRINE,
  TAMBOTOCO_SHRINE_HUTS,
  TAMBOTOCO_SUN_HOUSE,
  TAMBOTOCO_TAMBO_HUTS,
  TAMBOTOCO_VILLAGES,
  canchaYaw,
  type AylluHut,
} from '../src/model/defs/tambotocoLayout';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { blockersCover } from './site-blockers';

interface LodStats {
  triangles: number;
  draw_calls: number;
  materials: string[];
  bytes: number;
  bounds: { min: number[]; max: number[]; size: number[] };
}

interface Manifest {
  asset_id: string;
  confidence: string;
  reviewed: boolean;
  budget: { LOD0: number; LOD1: number };
  lods: { LOD0: LodStats; LOD1: LodStats };
}

/** Art-direction §4.2: 5k / 1.5k per building and at most 4 materials per piece. */
const LOD0 = 5000;
const LOD1 = 1500;

const ROOT = path.resolve('art-src/blender/exports/killke/architecture');
const names = fs
  .readdirSync(ROOT)
  .filter((file) => file.endsWith('_manifest.json'))
  .map((file) => file.replace('_manifest.json', '').replace('killke_', ''))
  .sort();
const manifests = new Map<string, Manifest>(
  names.map((name) => [
    name,
    JSON.parse(fs.readFileSync(path.join(ROOT, `killke_${name}_manifest.json`), 'utf8')) as Manifest,
  ]),
);

const HUTS: readonly AylluHut[] = [
  ...TAMBOTOCO_SHRINE_HUTS,
  ...TAMBOTOCO_VILLAGES.flatMap((village) => village.huts),
  ...TAMBOTOCO_TAMBO_HUTS,
  ...TAMBOTOCO_INTICANCHA_HUTS,
];
/** Huts of the tambo: each has a works piece before its finished piece. */
const RAISED: readonly AylluHut[] = TAMBOTOCO_TAMBO_HUTS;
const isWorks = (p: { asset: string }) => p.asset === 'hut_works';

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

describe('killke architecture kit', () => {
  it('ships the twelve pieces within the §4.2 triangle and material budgets', () => {
    expect(names).toEqual([
      'house',
      'house_earth',
      'hut_apse',
      'hut_oval',
      'hut_straight',
      'hut_works',
      'kancha_wall',
      'qollqa',
      'ramada',
      'shrine',
      'store_round',
      'sun_house',
    ]);
    for (const [name, manifest] of manifests) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const stats = manifest.lods[lod];
        expect(stats.triangles, `${name} ${lod}`).toBeLessThanOrEqual(lod === 'LOD0' ? LOD0 : LOD1);
        // A Killke building is a domestic piece, not a monument: four materials is the cap.
        expect(stats.materials.length, `${name} ${lod}`).toBeLessThanOrEqual(4);
      }
      expect(manifest.reviewed, name).toBe(false);
      expect(manifest.confidence, name).toBeTruthy();
    }
  });

  it('uses seven materials across the kit', () => {
    const kit = new Set<string>();
    for (const manifest of manifests.values()) {
      for (const lod of ['LOD0', 'LOD1'] as const)
        for (const material of manifest.lods[lod].materials) kit.add(material);
    }
    expect(kit.size).toBe(7);
    for (const material of [
      'MAT-Arch_KillkeStone',
      'MAT-Arch_KillkeCutstone',
      'MAT-Arch_KillkePlaster',
      'MAT-Arch_KillkeEarth',
      'MAT-Arch_KillkeThatch',
      'MAT-Arch_KillkeWood',
      'MAT-Arch_KillkeDark',
    ]) {
      expect(kit, material).toContain(material);
    }
  });

  it('ships the same materials the manifests declare in the compressed game GLBs', () => {
    for (const [name, manifest] of manifests) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const glb = glbJson(path.resolve(`src/assets/architecture/killke/killke_${name}_lod${lod.slice(-1)}.glb`));
        const shipped = (glb.materials ?? []).map((material: { name?: string }) => material.name).sort();
        expect(shipped, `${name} ${lod}`).toEqual([...manifest.lods[lod].materials].sort());
      }
    }
  });

  it('maps every authored hut to a kit piece and keeps the shrine on its anchor', () => {
    expect(TAMBOTOCO_KIT_LAYOUT).toHaveLength(HUTS.length + RAISED.length + 2);
    for (const hut of HUTS) {
      const placement = hutPlacement(hut);
      expect(placement.asset, `${hut.x},${hut.z}`).toBe(hutPieceId(hut));
      expect(placement.seat).toBe('centre');
      // The piece is scaled to the authored dimensions, so the silhouette and the blocker agree.
      const blocker = layoutBlockers([placement], KILLKE_KIT_FOOTPRINTS)[0]!;
      expect(blocker.w, `${hut.x},${hut.z} width`).toBeGreaterThan(hut.w);
      expect(blocker.w, `${hut.x},${hut.z} width`).toBeLessThan(hut.w + 2.5);
      expect(blocker.d, `${hut.x},${hut.z} depth`).toBeGreaterThan(hut.d);
      expect(blocker.d, `${hut.x},${hut.z} depth`).toBeLessThan(hut.d + 2.5);
    }
    // The shrine and the House of the Sun are the two pieces that are not huts.
    const shrine = TAMBOTOCO_KIT_LAYOUT[0]!;
    expect(shrine.asset).toBe('shrine');
    expect(shrine.x).toBe(TAMBOTOCO_SHRINE.x);
    expect(shrine.z).toBe(TAMBOTOCO_SHRINE.z);
  });

  it("raises the tambo from a works piece in each hut's frame", () => {
    for (const hut of RAISED) {
      const works = TAMBOTOCO_KIT_LAYOUT.find((p) => isWorks(p) && p.x === hut.x && p.z === hut.z)!;
      const done = TAMBOTOCO_KIT_LAYOUT.find((p) => !isWorks(p) && p.x === hut.x && p.z === hut.z)!;
      expect(works, `${hut.x},${hut.z} works`).toBeDefined();
      // The works leave in the phase the finished hut arrives, so the two never stand together.
      expect(works.until, `${hut.x},${hut.z}`).toBe(done.since);
      expect(works.rotY).toBe(done.rotY);
      // Inside the finished hut's blocker: the works never block ground the hut leaves open.
      const [wb] = layoutBlockers([{ ...works, since: undefined, until: undefined }], KILLKE_KIT_FOOTPRINTS);
      const [hb] = layoutBlockers([{ ...done, since: undefined }], KILLKE_KIT_FOOTPRINTS);
      expect(wb!.w).toBeLessThanOrEqual(hb!.w + 0.01);
      expect(wb!.d).toBeLessThanOrEqual(hb!.d + 0.01);
    }
    expect(hutWorksPlacement(TAMBOTOCO_TAMBO_HUTS[0]!, undefined, 'tambo').since).toBeUndefined();
  });

  it('starts each hut smoke at the modelled roof apex', () => {
    for (const hut of HUTS) {
      const placement = hutPlacement(hut);
      const apex = manifests.get(placement.asset)!.lods.LOD0.bounds.max[2];
      expect(hutApex(hut), `${hut.x},${hut.z}`).toBeCloseTo(apex * placement.scale[1], 5);
    }
    // The huaca sits on the shrine's summit slab, which both LODs carry; LOD0 adds the corner stones.
    const shrine = manifests.get('shrine')!.lods;
    expect(KILLKE_SHRINE_TOP).toBeCloseTo(shrine.LOD1.bounds.max[2], 5);
    expect(shrine.LOD0.bounds.max[2]).toBeGreaterThan(KILLKE_SHRINE_TOP);
  });

  it('gives every hut a solid blocker and leaves the plaza and the yards open', () => {
    const blockers = tambotocoBlockers();
    expect(blockers).toEqual(AUTHORED_SITES.tambotoco_site.blockers);
    expect(AUTHORED_SITES.tambotoco_site.simulationCollision).toBe(true);
    // The hill keeps its own three boxes; every other solid piece comes from the layout.
    expect(blockers).toHaveLength(layoutBlockers(TAMBOTOCO_KIT_LAYOUT, KILLKE_KIT_FOOTPRINTS).length + 3);
    for (const hut of HUTS) {
      expect(blockersCover(blockers, hut.x, hut.z), `hut at ${hut.x},${hut.z}`).toBe(true);
    }
    expect(blockersCover(blockers, TAMBOTOCO_SHRINE.x, TAMBOTOCO_SHRINE.z), 'the shrine platform').toBe(true);
    expect(blockersCover(blockers, TAMBOTOCO_INTICANCHA.x, TAMBOTOCO_INTICANCHA.z), 'plaza centre').toBe(false);
    for (const cancha of TAMBOTOCO_CANCHAS) {
      expect(blockersCover(blockers, cancha.dx, cancha.dz), `cancha at ${cancha.dx},${cancha.dz}`).toBe(false);
    }
  });

  it('raises each cancha as an open quarter of houses, in any order', () => {
    const tambo = TAMBOTOCO_KIT_LAYOUT.filter(
      (p) => !isWorks(p) && TAMBOTOCO_TAMBO_HUTS.some((h) => h.x === p.x && h.z === p.z),
    );
    for (const placement of tambo) expect(placement.since).toBe('tambo');
    // Sarmiento's canchas are quarters of the town; a walled compound would be a later look.
    expect(TAMBOTOCO_KIT_LAYOUT.some((p) => p.asset === 'kancha_wall')).toBe(false);
    for (const cancha of TAMBOTOCO_CANCHAS) {
      const pieces = TAMBOTOCO_KIT_LAYOUT.filter((p) => p.build === cancha.build);
      expect(pieces.length, cancha.name).toBeGreaterThanOrEqual(2);
      for (const p of pieces) {
        expect([p.since, p.grows], cancha.name).toEqual(['inticancha', true]);
        expect(Math.hypot(p.x - cancha.dx, p.z - cancha.dz), cancha.name).toBeLessThan(5.5);
      }
      // Its blockers wait for that same build, and leave the yard and the way to the plaza open.
      const blockers = tambotocoBlockers().filter((b) => b.build === cancha.build);
      expect(blockers).toHaveLength(pieces.length);
      const yaw = canchaYaw(cancha.dx, cancha.dz);
      for (let step = 0; step <= 7; step += 0.5) {
        const [x, z] = [cancha.dx + Math.sin(yaw) * step, cancha.dz + Math.cos(yaw) * step];
        expect(blockersCover(blockers, x, z), `${cancha.name} way out at ${step} m`).toBe(false);
      }
    }
  });

  it('stands the House of the Sun from the moment Inticancha is traced', () => {
    const [house, ...rest] = TAMBOTOCO_KIT_LAYOUT.filter((p) => p.asset === 'sun_house');
    expect(rest).toEqual([]);
    expect([house!.since, house!.build]).toEqual(['inticancha', undefined]);
    expect(blockersCover(tambotocoBlockers(), house!.x, house!.z)).toBe(true);
    // A small house (Cieza), not a temple: no larger than twice a dwelling.
    expect(TAMBOTOCO_SUN_HOUSE.w * TAMBOTOCO_SUN_HOUSE.d).toBeLessThan(2 * 3.3 * 2.7);
  });
});

describe('runtime surfaces', () => {
  it('maps the highland fieldstone, plaster, thatch and openings', () => {
    expect(ARCH_SURFACES['MAT-Arch_KillkeStone'].set).toBe('wall_fieldstone');
    expect(ARCH_SURFACES['MAT-Arch_KillkeStone'].lift).toBeGreaterThan(1);
    expect(ARCH_SURFACES['MAT-Arch_KillkeCutstone'].set).toBe('wall_cutstone');
    for (const material of ['MAT-Arch_KillkePlaster', 'MAT-Arch_KillkeEarth', 'MAT-Arch_KillkeDark']) {
      expect(ARCH_SURFACES[material]?.set, material).toBe('plaster_detail');
      expect(ARCH_SURFACES[material]?.keepColor, material).toBe(true);
    }
    expect(ARCH_SURFACES['MAT-Arch_KillkeThatch'].set).toBe('roof_thatch');
    expect(ARCH_SURFACES['MAT-Arch_KillkeWood'].set).toBe('wood');
  });
});
