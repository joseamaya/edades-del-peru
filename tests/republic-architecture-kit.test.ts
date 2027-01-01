import { mirafloresWorksBlockers } from '../src/model/defs/mirafloresWorks';
import { describe, it, expect } from 'vitest';
import { realFelipeWorksBlockers } from '../src/model/defs/realFelipeWorks';
import { BRENA_HOUSES_LAYOUT } from '../src/model/defs/independenceCity';
import { ARICA_FARMS, ARICA_PLACES, ARICA_RAILWAY } from '../src/model/defs/aricaPlaza';
import { BRENA_PLOTS } from '../src/model/defs/brenaValley';
import { MIRAFLORES_PLOTS, MIRAFLORES_RAILWAY } from '../src/model/defs/mirafloresValley';
import { TARAPACA_PLOTS, TARAPACA_STREAM } from '../src/model/defs/tarapacaValley';
import { aricaWorksBlockers } from '../src/model/defs/aricaWorks';
import fs from 'node:fs';
import path from 'node:path';
import { ARCH_SURFACES } from '../src/rendering/architectureKit';
import { layoutBlockers } from '../src/model/defs/architectureKit';
import {
  ARICA_CITY_LAYOUT,
  MIRAFLORES_CITY_LAYOUT,
  REAL_FELIPE_CITY_LAYOUT,
  SAN_MIGUEL_ANCHOR,
  SANTA_ROSA_ANCHOR,
  REPUBLIC_KIT_FOOTPRINTS,
  TARAPACA_CITY_LAYOUT,
  aricaCityBlockers,
  realFelipeCityBlockers,
  mirafloresCityBlockers,
  tarapacaCityBlockers,
} from '../src/model/defs/republicCity';
import { citySkirtBlockers } from '../src/model/defs/cityFabric';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import { blockersCover } from './site-blockers';
import { setAutoStart } from '../src/core/Game';
import { headlessMission } from './headless';
import { tarapacaScree } from '../src/model/defs/tarapacaValley';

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

const ROOT = path.resolve('art-src/blender/exports/republic/architecture');
const names = fs
  .readdirSync(ROOT)
  .filter((file) => file.endsWith('_manifest.json'))
  .map((file) => file.replace('_manifest.json', '').replace('republic_', ''))
  .sort();
const manifests = new Map<string, Manifest>(
  names.map((name) => [
    name,
    JSON.parse(fs.readFileSync(path.join(ROOT, `republic_${name}_manifest.json`), 'utf8')) as Manifest,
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

describe('republican architecture kit', () => {
  it('ships every piece within the §4.2 triangle and material budgets', () => {
    expect(names).toEqual([
      'adobe_house',
      'adobe_row',
      'aduana',
      'apron',
      'bastion',
      'bateria_sacos',
      'battery',
      'calle_a',
      'calle_b',
      'casa_gobernador',
      'casa_mojinete',
      'casa_plana',
      'chapel',
      'corral_wall',
      'curtain',
      'fort_plaza',
      'foso',
      'magazine',
      'outcrop',
      'parapet',
      'pier',
      'sacos',
      'san_marcos',
      'tapia',
      'torreon',
      'warehouse',
      'well',
    ]);
    for (const [name, manifest] of manifests) {
      const budget = ['chapel', 'bastion', 'torreon', 'casa_gobernador', 'san_marcos', 'aduana'].includes(name)
        ? MONUMENT
        : ['adobe_row', 'calle_a', 'calle_b'].includes(name)
          ? BLOCK
          : { LOD0, LOD1 };
      for (const lod of ['LOD0', 'LOD1'] as const) {
        const stats = manifest.lods[lod];
        expect(stats.triangles, `${name} ${lod}`).toBeLessThanOrEqual(budget[lod]);
        expect(stats.materials.length, `${name} ${lod}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('uses at most ten materials across the kit', () => {
    const kit = new Set<string>();
    for (const manifest of manifests.values()) {
      for (const lod of ['LOD0', 'LOD1'] as const) {
        for (const material of manifest.lods[lod].materials) kit.add(material);
      }
    }
    expect(kit.size).toBeLessThanOrEqual(10);
    for (const material of [
      'MAT-Arch_RepublicBrick',
      'MAT-Arch_RepublicStone',
      'MAT-Arch_RepublicAdobe',
      'MAT-Arch_RepublicEarth',
      'MAT-Arch_RepublicWood',
      'MAT-Arch_RepublicPaving',
      'MAT-Arch_RepublicPlaza',
      'MAT-Arch_RepublicDark',
      'MAT-Arch_RepublicSmooth',
      'MAT-Arch_RepublicSack',
    ]) {
      expect(kit, material).toContain(material);
    }
    // The earth apron and the stone plaza have their own floor materials; no building inherits either.
    expect(manifests.get('apron')!.lods.LOD0.materials).toContain('MAT-Arch_RepublicPaving');
    expect(manifests.get('fort_plaza')!.lods.LOD0.materials).toContain('MAT-Arch_RepublicPlaza');
    for (const name of ['battery', 'warehouse', 'curtain', 'bastion', 'magazine', 'chapel', 'adobe_house']) {
      expect(manifests.get(name)!.lods.LOD0.materials, name).not.toContain('MAT-Arch_RepublicPaving');
      expect(manifests.get(name)!.lods.LOD0.materials, name).not.toContain('MAT-Arch_RepublicPlaza');
    }
  });

  it('places every layout asset from the kit', () => {
    for (const layout of [ARICA_CITY_LAYOUT, REAL_FELIPE_CITY_LAYOUT, TARAPACA_CITY_LAYOUT]) {
      for (const placement of layout) {
        expect(names, `${placement.asset} in the kit`).toContain(placement.asset);
      }
    }
  });
});

describe('runtime surfaces', () => {
  it('ships the paved apron in the game GLB and textures the kit sets', () => {
    expect(ARCH_SURFACES['MAT-Arch_RepublicPaving'].set).toBe('plaster_detail');
    expect(ARCH_SURFACES['MAT-Arch_RepublicPlaza'].set).toBe('ground_plaza');
    // The courtyard is the one Republican floor seen at dusk: warmed and lifted, with flatter joints.
    expect(ARCH_SURFACES['MAT-Arch_RepublicPlaza'].tint).toBe(0xf2e2c4);
    expect(ARCH_SURFACES['MAT-Arch_RepublicPlaza'].normal).toBeLessThan(0.5);
    expect(ARCH_SURFACES['MAT-Arch_RepublicPlaza'].lift).toBeGreaterThan(1.5);
    expect(ARCH_SURFACES['MAT-Arch_RepublicBrick'].set).toBe('wall_brick');
    expect(ARCH_SURFACES['MAT-Arch_RepublicStone'].lift).toBeGreaterThan(1);
    expect(ARCH_SURFACES['MAT-Arch_RepublicAdobe'].keepColor).toBe(true);
    const apron = glbJson(path.resolve('src/assets/architecture/republic/republic_apron_lod0.glb'));
    expect((apron.materials ?? []).map((material: { name?: string }) => material.name)).toContain(
      'MAT-Arch_RepublicPaving',
    );
    const plaza = glbJson(path.resolve('src/assets/architecture/republic/republic_fort_plaza_lod0.glb'));
    expect((plaza.materials ?? []).map((material: { name?: string }) => material.name)).toContain(
      'MAT-Arch_RepublicPlaza',
    );
  });
});

describe('republican layouts', () => {
  it('blocks the houses of Arica but leaves the street, the church door and the pier walkable', () => {
    const arica = aricaCityBlockers();
    expect(arica.length).toBe(ARICA_CITY_LAYOUT.length - 1);
    const { casa, pueblo } = ARICA_PLACES;
    expect(blockersCover(arica, casa.x, casa.z), "before Bolognesi's house").toBe(false);
    expect(blockersCover(arica, pueblo.x + 6, 162), 'the street').toBe(false);
    expect(blockersCover(arica, 98, 145), 'San Marcos').toBe(true);
    const walkable = ARICA_CITY_LAYOUT.filter((p) => !REPUBLIC_KIT_FOOTPRINTS[p.asset]).map((p) => p.asset);
    expect(walkable).toEqual(['pier']);
  });

  it('closes the pentagonal Real Felipe curtains and keeps the sally gates open', () => {
    const blockers = realFelipeCityBlockers();
    const anchor = AUTHORED_SITES.real_felipe_site.anchor;
    // A pentagon with five bastions (Rey, Reina, San Felipe, San Carlos, San José), not a square.
    const near = (p: { x: number; z: number }) => Math.hypot(p.x - anchor.x, p.z - anchor.z) < 22;
    expect(REAL_FELIPE_CITY_LAYOUT.filter((p) => p.asset === 'bastion' && near(p))).toHaveLength(5);
    expect(blockersCover(blockers, SANTA_ROSA_ANCHOR.x, SANTA_ROSA_ANCHOR.z + 7), 'Santa Rosa gate').toBe(false);
    expect(blockersCover(blockers, SANTA_ROSA_ANCHOR.x, SANTA_ROSA_ANCHOR.z - 12), 'Santa Rosa salient').toBe(true);
    // The other two castles: a triangle on the shore and a square to the north.
    const bastions = (p: { x: number; z: number }) =>
      REAL_FELIPE_CITY_LAYOUT.filter((b) => b.asset === 'bastion' && Math.hypot(b.x - p.x, b.z - p.z) < 16).length;
    expect([bastions(SANTA_ROSA_ANCHOR), bastions(SAN_MIGUEL_ANCHOR)]).toEqual([3, 4]);
    // Two round towers over the bay, to the west, and the governor's house on the bastion opposite.
    const towers = REAL_FELIPE_CITY_LAYOUT.filter((p) => p.asset === 'torreon');
    expect(towers).toHaveLength(2);
    for (const t of towers) expect(t.x).toBeLessThan(anchor.x - 8);
    expect(REAL_FELIPE_CITY_LAYOUT.find((p) => p.asset === 'casa_gobernador')!.x).toBeGreaterThan(anchor.x + 8);
    expect(blockersCover(blockers, anchor.x, anchor.z - 16), 'north bastion').toBe(true);
    expect(blockersCover(blockers, anchor.x, anchor.z + 12.9), 'south gate').toBe(false);
    expect(blockersCover(blockers, anchor.x + 12.3, anchor.z + 4), 'east-south-east gate').toBe(false);
    expect(blockersCover(blockers, anchor.x - 12.3, anchor.z + 4), 'west-south-west curtain').toBe(true);
  });

  it('draws every Tarapacá cluster and blocks the houses, not the plaza', () => {
    const blockers = tarapacaCityBlockers();
    expect(blockersCover(blockers, 178, 128), 'village plaza').toBe(false);
    expect(blockersCover(blockers, 190, 128), 'east street').toBe(false);
    expect(blockersCover(blockers, 180, 115), 'village house').toBe(true);
    expect(blockersCover(blockers, 149, 237), 'San Lorenzo chapel').toBe(true);
    expect(TARAPACA_CITY_LAYOUT.filter((p) => p.asset.startsWith('casa_'))).toHaveLength(8);
    expect(TARAPACA_CITY_LAYOUT.filter((p) => p.asset.startsWith('calle_'))).toHaveLength(2);
    // The houses and the chapel keep ≥2 m passages between them (AABBs, so the rotated houses are
    // measured conservatively); no house overlaps another.
    const village = layoutBlockers(TARAPACA_CITY_LAYOUT, REPUBLIC_KIT_FOOTPRINTS);
    for (let i = 0; i < village.length; i++) {
      for (let j = i + 1; j < village.length; j++) {
        const a = village[i]!;
        const b = village[j]!;
        const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
        const dz = Math.abs(a.z - b.z) - (a.d + b.d) / 2;
        expect(dx < 0 && dz < 0, `houses ${i}/${j} overlap`).toBe(false);
        if (dx >= 0 && dz < 0) expect(dx, `x passage ${i}/${j}`).toBeGreaterThanOrEqual(2);
        if (dz >= 0 && dx < 0) expect(dz, `z passage ${i}/${j}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('keeps the houses out of the fields and of the stream', () => {
    const sites = [
      ['tarapaca_site', TARAPACA_PLOTS],
      ['arica_site', ARICA_FARMS],
      ['miraflores_site', MIRAFLORES_PLOTS],
      ['brena_site', BRENA_PLOTS],
    ] as const;
    for (const [id, plots] of sites)
      for (const plot of plots) {
        const [c, s] = [Math.cos(plot.yaw), Math.sin(plot.yaw)];
        for (let u = -0.5; u <= 0.5; u += 0.05)
          for (let v = -0.5; v <= 0.5; v += 0.05) {
            const [x, z] = [plot.x + u * plot.w * c + v * plot.d * s, plot.z - u * plot.w * s + v * plot.d * c];
            expect(blockersCover(AUTHORED_SITES[id].blockers, x, z), `${id}, field ${plot.x},${plot.z}`).toBe(false);
          }
      }
    for (let i = 1; i < TARAPACA_STREAM.length; i++)
      for (let t = 0; t <= 1; t += 0.02) {
        const [a, b] = [TARAPACA_STREAM[i - 1]!, TARAPACA_STREAM[i]!];
        const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
        expect(blockersCover(tarapacaCityBlockers(), x, z), `stream at ${x},${z}`).toBe(false);
      }
  });

  it('keeps the railways clear of buildings', () => {
    for (const [id, path] of [
      ['miraflores_site', MIRAFLORES_RAILWAY],
      ['arica_site', ARICA_RAILWAY],
    ] as const)
      for (let i = 1; i < path.length; i++)
        for (let t = 0; t <= 1; t += 0.01) {
          const [a, b] = [path[i - 1]!, path[i]!];
          const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
          expect(blockersCover(AUTHORED_SITES[id].blockers, x, z), `${id} rails at ${x},${z}`).toBe(false);
        }
  });

  it('stands every house on level ground', () => {
    for (const [mission, layout] of [
      ['m_tarapaca', TARAPACA_CITY_LAYOUT],
      ['m9_guerra_pacifico', ARICA_CITY_LAYOUT],
      ['m_miraflores', MIRAFLORES_CITY_LAYOUT],
      ['m_brena', BRENA_HOUSES_LAYOUT],
    ] as const) {
      const game = headlessMission(mission);
      try {
        for (const p of layout.filter((q) => q.asset !== 'pier')) {
          const heights = [-3, 0, 3].flatMap((dx) =>
            [-3, 0, 3].map((dz) => game.terrain.getHeight(p.x + dx, p.z + dz)),
          );
          expect(Math.max(...heights) - Math.min(...heights), `${mission} ${p.asset} ${p.x},${p.z}`).toBeLessThan(1);
        }
      } finally {
        game.destroy();
        setAutoStart(true);
      }
    }
  });

  it('is the collision each site uses', () => {
    // Arica adds the works of the plaza, which fall by phase.
    expect(AUTHORED_SITES.arica_site.blockers).toEqual([...aricaCityBlockers(), ...aricaWorksBlockers()]);
    // The Real Felipe adds Salom's siege batteries, which stand by phase.
    expect(AUTHORED_SITES.real_felipe_site.blockers).toEqual([
      ...realFelipeCityBlockers(),
      ...realFelipeWorksBlockers(),
    ]);
    // Tarapacá adds the scree on both sides of the cuesta, which nobody climbs.
    expect(AUTHORED_SITES.tarapaca_site.blockers).toEqual([...tarapacaCityBlockers(), ...tarapacaScree()]);
    expect(AUTHORED_SITES.miraflores_site.blockers).toEqual([
      ...mirafloresCityBlockers(),
      ...citySkirtBlockers('miraflores_site'),
      ...mirafloresWorksBlockers(),
    ]);
    for (const id of ['arica_site', 'real_felipe_site', 'tarapaca_site', 'miraflores_site'] as const) {
      expect(AUTHORED_SITES[id].simulationCollision, id).toBe(true);
      expect(AUTHORED_SITES[id].style, id).toBe('republic');
    }
  });

  it('spawns the Real Felipe garrison clear of the kit pieces and keeps the gate wide', () => {
    const game = headlessMission('m_real_felipe');
    try {
      const site = AUTHORED_SITES.real_felipe_site;
      const garrison = [...game.buildings.values()].filter((building) => building.owner === 1 && !building.dead);
      expect(garrison.length).toBeGreaterThan(0);
      for (const building of garrison) {
        expect(
          blockersCover(site.blockers, building.pos.x, building.pos.z),
          `${building.kind} at ${building.pos.x.toFixed(1)},${building.pos.z.toFixed(1)}`,
        ).toBe(false);
      }
      // The 4 m sally gate loses one blockerPadding on each side to the navigation expansion.
      expect(4 - 2 * site.blockerPadding).toBeGreaterThanOrEqual(2);
    } finally {
      game.destroy();
      setAutoStart(true);
    }
  });
});
