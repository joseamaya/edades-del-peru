import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { YAHUAR_MAP_SIZE, YAHUAR_STRETCH } from '../src/model/defs/chancaSite';
import { insideSiteBlocker } from '../src/model/defs/sites';
import { layoutBlockers } from '../src/model/defs/architectureKit';
import { KILLKE_KIT_FOOTPRINTS } from '../src/model/defs/tambotocoCity';
import { standsIn } from '../src/model/defs/sitePhases';
import {
  YAHUAR_CARMENCA,
  YAHUAR_CARMENCA_LAYOUT,
  YAHUAR_CREWS,
  YAHUAR_CUSCO_LAYOUT,
  YAHUAR_INTICANCHA,
  YAHUAR_INTICANCHA_GATE,
  YAHUAR_KANCHAS,
  YAHUAR_KILLKE_LAYOUT,
  kanchaGate,
  YAHUAR_PHASE_PLAN,
  yahuarCuscoBlockers,
} from '../src/model/defs/yahuarCusco';
import { chancaCityBlockers } from '../src/model/defs/wariChancaCity';

const m5 = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
const objective = (id: string) => m5.objectives.find((o) => o.id === id)!;
const phasesSet = m5.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'site_phase' ? [e.phase] : [])));

describe('Yahuar Pampa Cusco', () => {
  it('moves the site through the Killke town, the pircas and the House of the Sun', () => {
    expect(YAHUAR_PHASE_PLAN.phases).toEqual(['killke', 'defences', 'rebuild_works', 'coricancha']);
    expect(phasesSet).toEqual(['defences', 'rebuild_works', 'coricancha']);
    const at = (asset: string, phase: string, layout = YAHUAR_CUSCO_LAYOUT) =>
      layout.some(
        (p) =>
          (p.asset === asset || p.phaseAssets?.[phase] === asset) &&
          standsIn(p.since, p.until, phase, YAHUAR_PHASE_PLAN) &&
          (p.phaseAssets?.[phase] ?? p.asset) === asset,
      );
    // The old Inticancha stands until it is taken down; the works then the finished House of the Sun replace it.
    expect(at('shrine', 'killke', YAHUAR_KILLKE_LAYOUT)).toBe(true);
    expect(at('shrine', 'rebuild_works', YAHUAR_KILLKE_LAYOUT)).toBe(false);
    expect(at('coricancha_works', 'defences')).toBe(false);
    expect(at('coricancha_works', 'rebuild_works')).toBe(true);
    expect(at('coricancha', 'coricancha')).toBe(true);
    expect(at('stone_yard', 'rebuild_works')).toBe(true);
    expect(at('stone_yard', 'coricancha')).toBe(false);
    // The pircas stand from the Act I work turn until the rebuild years later.
    expect(at('pukara_wall', 'killke', YAHUAR_CARMENCA_LAYOUT)).toBe(false);
    expect(at('pukara_wall', 'defences', YAHUAR_CARMENCA_LAYOUT)).toBe(true);
    expect(at('pukara_wall', 'rebuild_works', YAHUAR_CARMENCA_LAYOUT)).toBe(false);
    for (const crew of Object.values(YAHUAR_CREWS)) {
      for (const phase of Object.keys(crew.phases)) expect(YAHUAR_PHASE_PLAN.phases).toContain(phase);
    }
  });

  it('ships the new Cusco kit pieces', () => {
    for (const asset of ['coricancha', 'coricancha_works', 'stone_yard']) {
      for (const lod of [0, 1]) {
        expect(fs.existsSync(`src/assets/architecture/cusco/cusco_${asset}_lod${lod}.glb`), `${asset} LOD${lod}`).toBe(
          true,
        );
      }
    }
  });

  it('keeps the work points reachable: the gateway, the pirca gaps and the Carmenca stone', () => {
    const blockers = [...yahuarCuscoBlockers(), ...chancaCityBlockers()];
    const open = (x: number, z: number) => !blockers.some((b) => insideSiteBlocker(b, x, z, 0.8));
    expect(open(YAHUAR_INTICANCHA_GATE.x, YAHUAR_INTICANCHA_GATE.z), 'House of the Sun gateway').toBe(true);
    expect(open(YAHUAR_INTICANCHA.x, YAHUAR_INTICANCHA.z), 'the compound blocks').toBe(false);
    // Between two pirca segments the line stays open, so the defenders can sally.
    const pircas = YAHUAR_CARMENCA_LAYOUT.filter((p) => p.asset === 'pukara_wall');
    expect(pircas).toHaveLength(3);
    for (let i = 0; i < pircas.length - 1; i++) {
      const gap = { x: (pircas[i]!.x + pircas[i + 1]!.x) / 2, z: (pircas[i]!.z + pircas[i + 1]!.z) / 2 };
      const pircaBlockers = chancaCityBlockers().slice(-pircas.length);
      expect(
        pircaBlockers.some((b) => insideSiteBlocker(b, gap.x, gap.z, 0.8)),
        `gap ${i}`,
      ).toBe(false);
    }
    // Authored at (139, 142) on the 256 m map, stretched onto the 320 m pilot map.
    expect(Math.hypot(YAHUAR_CARMENCA.x - 139 * YAHUAR_STRETCH, YAHUAR_CARMENCA.z - 142 * YAHUAR_STRETCH)).toBeLessThan(
      1,
    );
  });

  it('rings the pampa with the Killke town: kanchas with open gateways, clear of the base, the waves and the works', () => {
    expect(YAHUAR_KANCHAS.length).toBeGreaterThanOrEqual(7);
    const town = YAHUAR_KILLKE_LAYOUT.filter((p) => p.asset !== 'shrine' && !p.until);
    expect(town.filter((p) => p.asset === 'kancha_wall').length).toBeGreaterThanOrEqual(YAHUAR_KANCHAS.length * 10);
    expect(town.filter((p) => p.asset === 'house' || p.asset === 'house_earth').length).toBeGreaterThanOrEqual(
      YAHUAR_KANCHAS.length * 3,
    );
    const townBlockers = layoutBlockers(town, KILLKE_KIT_FOOTPRINTS);
    const blockers = [...yahuarCuscoBlockers(), ...chancaCityBlockers()];
    const open = (x: number, z: number) => !blockers.some((b) => insideSiteBlocker(b, x, z, 0.6));
    for (const k of YAHUAR_KANCHAS) {
      const gate = kanchaGate(k.centre, k.rotY);
      const out = { x: gate.x + (gate.x - k.centre.x) * 0.25, z: gate.z + (gate.z - k.centre.z) * 0.25 };
      expect(open(gate.x, gate.z), `gateway of the kancha at ${k.centre.x}, ${k.centre.z}`).toBe(true);
      expect(open(out.x, out.z), `street before the kancha at ${k.centre.x}, ${k.centre.z}`).toBe(true);
    }
    // Clear of the opening base, its fortresses, the Chanca columns' entries and stand, and the allies.
    const size = YAHUAR_MAP_SIZE;
    const base = { x: m5.layout!.base!.x * size, z: m5.layout!.base!.z * size };
    const points: { x: number; z: number; r: number; what: string }[] = [{ ...base, r: 12, what: 'base' }];
    for (const b of m5.start?.buildings ?? []) points.push({ x: base.x + b.dx, z: base.z + b.dz, r: 6, what: b.kind });
    for (const t of m5.triggers) {
      for (const e of t.effects) {
        if (e.type !== 'wave') continue;
        for (const [what, p] of [
          ['spawn', e.spawn],
          ['stand', e.pos],
        ] as const) {
          if (p && 'ref' in p && p.ref === 'player') points.push({ x: base.x + p.dx, z: base.z + p.dz, r: 10, what });
          else if (p && !('ref' in p)) points.push({ x: p.dx, z: p.dz, r: 10, what });
        }
      }
    }
    for (const p of points) {
      expect(
        townBlockers.some((b) => insideSiteBlocker(b, p.x, p.z, p.r)),
        `${p.what} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`,
      ).toBe(false);
    }
    // No compound stands on the House of the Sun, its works or the masons' yard.
    const overlaps = (a: { x: number; z: number; w: number; d: number }, b: typeof a) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
    const works = yahuarCuscoBlockers().filter((b) => b.since);
    expect(works.length).toBeGreaterThan(0);
    for (const b of townBlockers) for (const w of works) expect(overlaps(b, w)).toBe(false);
    // Trees, stone and the player's buildings keep off the town: every piece sits in a keepout.
    const keepout = m5.layout!.site!.keepout!;
    const kept = (x: number, z: number) =>
      keepout.some((r) => Math.abs(x - r.x * size) <= r.rx * size && Math.abs(z - r.z * size) <= r.rz * size);
    for (const b of townBlockers) {
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        expect(
          kept(b.x + (dx * b.w) / 2, b.z + (dz * b.d) / 2),
          `town piece at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`,
        ).toBe(true);
      }
    }
  });

  it('plays four acts: the pircas, the defence, Ichupampa and the House of the Sun', () => {
    expect(objective('a1_piedra').kind).toBe('deliver');
    expect(objective('a1_piedra').heritageId).toBe('yahuar_carmenca');
    expect(objective('a1_pircas')).toMatchObject({ kind: 'hold', requires: 'a1_piedra', afterPhase: 'defences' });
    expect(objective('a1_pircas').consume?.resource).toBe('food');
    expect(objective('obj_defend').requires).toBe('a1_pircas');
    expect(objective('a2_cerros').requires).toBe('obj_defend');
    expect(objective('obj_kill').requires).toBe('a2_cerros');
    expect(objective('a4_desmonte')).toMatchObject({ requires: 'obj_persecucion', afterPhase: 'rebuild_works' });
    expect(objective('a4_piedra')).toMatchObject({ kind: 'deliver', heritageId: 'cusco_inticancha', count: 200 });
    expect(objective('a4_obra')).toMatchObject({ kind: 'hold', requires: 'a4_piedra', afterPhase: 'coricancha' });
    // The Chancas join the Inca after the pursuit, and their host only attacks in authored columns.
    const pursuit = m5.triggers.find((t) => t.id === 't_persecucion')!;
    expect(pursuit.effects.some((e) => e.type === 'truce')).toBe(true);
    expect(m5.enemy.attacks).toBe(false);
    // The townspeople who stayed carry the stone.
    expect(m5.start?.units?.some((u) => u.kind === 'worker' && (u.count ?? 1) >= 4)).toBe(true);
  });
});
