import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { archKitUrl } from '../src/rendering/architectureKit';
import { AUTHORED_SITES } from '../src/model/defs/sites';
import {
  CHAVIN_CITY_BLOCKERS,
  CHAVIN_CITY_LAYOUT,
  CHAVIN_HERITAGE_SINCE,
  CHAVIN_MAP_SIZE,
  CHAVIN_PHASE_PLAN,
} from '../src/model/defs/chavinCity';

function glbJson(file: string): Record<string, any> {
  const data = fs.readFileSync(file);
  let offset = 12;
  while (offset < data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.readUInt32LE(offset + 4);
    offset += 8;
    if (type === 0x4e4f534a)
      return JSON.parse(
        data
          .subarray(offset, offset + length)
          .toString('utf8')
          .trim(),
      );
    offset += length;
  }
  throw new Error(`no JSON chunk in ${file}`);
}

const assets = [
  ...new Set(CHAVIN_CITY_LAYOUT.flatMap((p) => [p.asset, ...(Object.values(p.phaseAssets ?? {}) as string[])])),
];

describe('Chavín architecture kit', () => {
  it('resolves every phase asset as LOD0 and LOD1', () => {
    for (const asset of assets) {
      for (const lod of [0, 1] as const) {
        expect(archKitUrl('chavin', asset, lod), `${asset} LOD${lod}`).toBeTruthy();
      }
    }
  });

  it('ships the cleaned materials without the CyArk Lanzón scan', () => {
    for (const asset of assets) {
      for (const lod of [0, 1] as const) {
        const file = path.resolve(`src/assets/architecture/chavin/chavin_${asset}_lod${lod}.glb`);
        const json = glbJson(file);
        const text = JSON.stringify(json);
        expect(text, `${asset} LOD${lod}`).not.toMatch(/CC BY-NC|CyArk|Lanzon_Scan/i);
        for (const material of json.materials ?? []) {
          expect(String(material.name), `${asset} LOD${lod}`).toMatch(/^MAT-Arch_/);
        }
      }
    }
  });

  it('keeps the kit, the heritage proxies and the blockers in the same site frame', () => {
    const site = AUTHORED_SITES.chavin_site;
    const origin = site.origin!;
    expect(origin).toEqual({ x: 160, z: 160 });
    for (const proxy of site.heritageProxies) {
      expect(Math.abs(proxy.x - origin.x), `${proxy.id} x offset`).toBeLessThan(20);
      expect(Math.abs(proxy.z - origin.z), `${proxy.id} z offset`).toBeLessThan(22);
    }
    // Each temple card sits on the piece the kit draws for it, and that piece blocks its own footprint.
    const at = (asset: string) => CHAVIN_CITY_LAYOUT.filter((p) => p.asset === asset);
    const proxy = (id: string) => site.heritageProxies.find((p) => p.id === id)!;
    for (const [id, asset] of [
      ['chavin_edificio_b', 'edificio_b_foundation'],
      ['chavin_edificio_a', 'edificio_a_foundation'],
      ['chavin_portada', 'portada'],
      ['chavin_plaza_circular', 'plaza_circular'],
    ] as const) {
      const piece = at(asset)[0]!;
      expect({ x: piece.x, z: piece.z }, id).toEqual({ x: proxy(id).x, z: proxy(id).z });
    }
    for (const asset of ['edificio_b_foundation', 'edificio_a_foundation', 'portada']) {
      const piece = at(asset)[0]!;
      expect(
        CHAVIN_CITY_BLOCKERS.some((b) => Math.abs(b.x - piece.x) < 2 && Math.abs(b.z - piece.z) < 2),
        `${asset} blocks`,
      ).toBe(true);
    }
    // The plazas stay open: the pilgrims are hosted inside the Plaza Circular.
    const plaza = proxy('chavin_plaza_circular');
    expect(
      CHAVIN_CITY_BLOCKERS.some((b) => Math.abs(b.x - plaza.x) < b.w / 2 && Math.abs(b.z - plaza.z) < b.d / 2),
    ).toBe(false);
    // The apogee ramadas are solid.
    expect(CHAVIN_CITY_BLOCKERS.filter((b) => b.since === 'apogee')).toHaveLength(4);
  });

  it('follows the documented plan: the U opens east and the New Temple is the south wing', () => {
    const site = AUTHORED_SITES.chavin_site;
    const proxy = (id: string) => site.heritageProxies.find((p) => p.id === id)!;
    const b = proxy('chavin_edificio_b');
    const a = proxy('chavin_edificio_a');
    const plaza = proxy('chavin_plaza_circular');
    const portada = proxy('chavin_portada');
    // North is -z (the Huachecsa runs north of the terrace).
    expect(plaza.x, 'the Plaza Circular is east of Edificio B').toBeGreaterThan(b.x);
    expect(a.z, 'the New Temple lies south of the Old Temple').toBeGreaterThan(b.z);
    expect(portada.x, 'the Portada is on the New Temple east face').toBeGreaterThan(a.x);
    expect(Math.abs(portada.z - a.z)).toBeLessThan(2);
  });

  it('keeps La Banda east of the Mosna', () => {
    // The site frame lands at (source + 32) × 1.25; the old source x ~160 sat on the temple bank.
    const houses = CHAVIN_CITY_LAYOUT.filter((p) => (p.asset === 'house' || p.asset.startsWith('house_')) && p.x > 240);
    expect(houses).toHaveLength(3);
    for (const house of houses) expect(house.x).toBeGreaterThan(0.79 * CHAVIN_MAP_SIZE);
  });

  it('paints the valley ground and reserves the highland flora', () => {
    const site = AUTHORED_SITES.chavin_site;
    expect(site.heightField?.ground?.size).toBeGreaterThan(0);
    expect(site.heightField?.ground?.weights.length).toBeGreaterThan(0);
    expect(site.life?.fireHeight).toBeGreaterThan(0);
    expect(site.environs?.suppressPropIds).toContain('cactus');
  });

  it('grows from a community through the five-stage sequence', () => {
    expect(CHAVIN_PHASE_PLAN.phases).toEqual([
      'community',
      'separate_mound',
      'expansion',
      'consolidation',
      'plazas',
      'black_white',
      'apogee',
      'support',
      'decline',
    ]);
    expect(CHAVIN_PHASE_PLAN.initial).toBe('community');
    // Nothing of the temple stands at the opening; only the community's dwellings have no phase.
    const isHouse = (asset: string) => asset === 'house' || asset === 'house_long';
    expect(CHAVIN_CITY_LAYOUT.filter((p) => !isHouse(p.asset)).every((p) => p.since !== undefined)).toBe(true);
    expect(CHAVIN_HERITAGE_SINCE.chavin_edificio_b).toBe('community');
    expect(CHAVIN_HERITAGE_SINCE.chavin_plaza_circular).toBe('plazas');
    expect(CHAVIN_HERITAGE_SINCE.chavin_edificio_a).toBe('black_white');
    expect(CHAVIN_HERITAGE_SINCE.chavin_portada).toBe('black_white');
    // The Circular Plaza is late in Kembel's model; the portada arrives with the Black and White stage.
    expect(CHAVIN_CITY_BLOCKERS.some((b) => b.since === 'black_white')).toBe(true);
  });

  it('keeps every phase name used by the layout inside the plan', () => {
    const phases = new Set(CHAVIN_PHASE_PLAN.phases);
    for (const piece of CHAVIN_CITY_LAYOUT) {
      if (piece.since) expect(phases, `${piece.asset} since ${piece.since}`).toContain(piece.since);
      if (piece.until) expect(phases, `${piece.asset} until ${piece.until}`).toContain(piece.until);
      for (const phase of Object.keys(piece.phaseAssets ?? {})) {
        expect(phases, `${piece.asset} phase asset ${phase}`).toContain(phase);
      }
    }
    for (const [id, phase] of Object.entries(CHAVIN_HERITAGE_SINCE)) {
      expect(phases, `${id} heritage since ${phase}`).toContain(phase);
    }
  });

  it('records every piece unreviewed until the human art gate', () => {
    const pieces = new Set(CHAVIN_CITY_LAYOUT.flatMap((p) => [p.asset, ...Object.values(p.phaseAssets ?? {})]));
    for (const asset of pieces) {
      const file = path.resolve(`art-src/blender/exports/chavin/architecture/chavin_${asset}_manifest.json`);
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
      expect(manifest.reviewed, asset).toBe(false);
      expect(['documented', 'inferred', 'assumed']).toContain(manifest.confidence);
      expect(manifest.license).toMatch(/project-owned/);
    }
  });
});
