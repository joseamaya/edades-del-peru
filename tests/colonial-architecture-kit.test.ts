import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { ARCH_SURFACES } from '../src/rendering/architectureKit';
import { applyFow, createFowUniforms } from '../src/rendering/FowMaterial';
import { LIMA_1535_BUILDS, LIMA_1535_LAYOUT, lima1535Blockers } from '../src/model/defs/lima1535Works';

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

/** Art-direction §4.2: 5k / 1.5k per building, 8k / 2.4k for a monument, at most 4 materials. */
const LOD0 = 5000;
const LOD1 = 1500;
const MONUMENT = { LOD0: 8000, LOD1: 2400 } as const;
/** A row of three houses, or the four sides of a block (art-direction §4.2). */
const BLOCK = { LOD0: 12000, LOD1: 3600 } as const;

const MONUMENTS = ['catedral', 'catedral_cusco', 'compania', 'merced'];
const BLOCKS = ['casona_row', 'portales', 'manzana', 'manzana_adobe'];

const ROOT = path.resolve('art-src/blender/exports/colonial/architecture');
const names = fs
  .readdirSync(ROOT)
  .filter((file) => file.endsWith('_manifest.json'))
  .map((file) => file.replace('_manifest.json', '').replace('colonial_', ''))
  .sort();
const manifests = new Map<string, Manifest>(
  names.map((name) => [
    name,
    JSON.parse(fs.readFileSync(path.join(ROOT, `colonial_${name}_manifest.json`), 'utf8')) as Manifest,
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

describe('colonial architecture kit', () => {
  it('ships every piece within the §4.2 triangle and material budgets', () => {
    expect(names).toEqual([
      'acequia',
      'adobera',
      'almacen',
      'amarradero',
      'caballeriza',
      'cabildo',
      'casa_curaca',
      'casa_paja',
      'casas_paja',
      'casona',
      'casona_row',
      'catedral',
      'catedral_cusco',
      'compania',
      'crujia',
      'galeria',
      'iglesia',
      'manzana',
      'manzana_adobe',
      'merced',
      'patio_wall',
      'picota',
      'pileta',
      'plaza',
      'plaza_cusco',
      'plaza_regocijo',
      'portal',
      'portales',
      'rancho',
      'solar',
      'traza',
      'valle_paja',
      'valle_patio_paja',
      'valle_patio_teja',
      'valle_ruina',
      'valle_teja',
    ]);
    for (const [name, manifest] of manifests) {
      const budget = MONUMENTS.includes(name) ? MONUMENT : BLOCKS.includes(name) ? BLOCK : { LOD0, LOD1 };
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const stats = manifest.lods[lod];
        expect(stats.triangles, `${name} ${lod}`).toBeLessThanOrEqual(budget[lod]);
        expect(stats.materials.length, `${name} ${lod}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('uses at most ten materials across the kit and includes the paving split', () => {
    const kit = new Set<string>();
    for (const manifest of manifests.values()) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        for (const material of manifest.lods[lod].materials) kit.add(material);
      }
    }
    expect(kit.size).toBeLessThanOrEqual(10);
    for (const material of [
      'MAT-Arch_ColonialPaving',
      'MAT-Arch_ColonialStone',
      'MAT-Arch_ColonialTile',
      'MAT-Arch_ColonialPlaster',
      'MAT-Arch_ColonialDark',
    ]) {
      expect(kit, material).toContain(material);
    }
    expect(manifests.get('plaza')!.lods.LOD0.materials).toEqual(['MAT-Arch_ColonialPaving', 'MAT-Arch_ColonialStone']);
    for (const name of ['catedral', 'cabildo', 'casona', 'portal', 'pileta', 'patio_wall']) {
      expect(manifests.get(name)!.lods.LOD0.materials, name).not.toContain('MAT-Arch_ColonialPaving');
    }
  });
});

describe('runtime surfaces', () => {
  it('ships the paving in the game GLB and keeps the tile below the desaturation ceiling', () => {
    expect(ARCH_SURFACES['MAT-Arch_ColonialPaving'].set).toBe('ground_plaza');
    expect(ARCH_SURFACES['MAT-Arch_ColonialStone'].lift).toBeGreaterThan(1);
    expect(ARCH_SURFACES['MAT-Arch_ColonialTile'].saturation).toBeLessThanOrEqual(0.5);
    const json = glbJson(path.resolve('src/assets/architecture/colonial/colonial_plaza_lod0.glb'));
    expect((json.materials ?? []).map((material: { name?: string }) => material.name)).toContain(
      'MAT-Arch_ColonialPaving',
    );
  });

  it('uses the same fired-clay mapping as the independence kit', () => {
    for (const tile of [ARCH_SURFACES['MAT-Arch_ColonialTile'], ARCH_SURFACES['MAT-Arch_IndependenceTile']]) {
      expect(tile.set).toBe('tile');
      expect(tile.tint).toBe(0xf2d3a6);
      expect(tile.saturation).toBe(0.5);
      expect(tile.hue).toBe(12);
    }
  });
});

describe('fog material program keys', () => {
  it('keeps a material’s own shader variant when the fog is applied', () => {
    const material = new THREE.MeshStandardMaterial();
    material.customProgramCacheKey = () => 'arch-saturation-0.55';
    applyFow(material, createFowUniforms());
    expect(material.customProgramCacheKey()).toBe('arch-saturation-0.55|fow-v4');
  });
});

describe('the founding of Lima', () => {
  const works = ['adobera', 'amarradero', 'picota', 'traza'];
  const pieces = ['almacen', 'caballeriza', 'casa_curaca', 'iglesia', 'rancho', 'solar'];

  it('is adobe under cane mats: no tile, whitewash, paving or stone', () => {
    for (const name of [...pieces, ...works])
      for (const lod of ['LOD0', 'LOD1'] as const)
        for (const late of ['Tile', 'Plaster', 'Paving', 'Stone'])
          expect(manifests.get(name)!.lods[lod].materials, name).not.toContain(`MAT-Arch_Colonial${late}`);
    for (const name of pieces) expect(manifests.get(name)!.lods.LOD0.materials, name).toContain('MAT-Arch_ColonialMat');
    expect(ARCH_SURFACES['MAT-Arch_ColonialMat'].set).toBe('roof_thatch');
  });

  it('draws only founding pieces, and blocks the ground of each lot and house', () => {
    const drawn = new Set(LIMA_1535_LAYOUT.flatMap((p) => [p.asset, ...Object.values(p.phaseAssets ?? {})]));
    expect([...drawn].sort()).toEqual([...pieces, ...works].sort());
    const solid = LIMA_1535_LAYOUT.filter((p) => p.asset !== 'traza');
    expect(lima1535Blockers().length).toBeGreaterThanOrEqual(solid.length);
  });

  it('raises the three lots the player can choose by his own work', () => {
    const builds = LIMA_1535_LAYOUT.filter((p) => p.build);
    expect(builds.map((p) => p.build).sort()).toEqual(Object.values(LIMA_1535_BUILDS).sort());
    for (const p of builds) expect(p.grows, p.asset).toBe(true);
  });
});
