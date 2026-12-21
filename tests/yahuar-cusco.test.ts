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
  YAHUAR_CREWS,
  YAHUAR_CUSCO_LAYOUT,
  YAHUAR_INTICANCHA,
  YAHUAR_INTICANCHA_GATE,
  YAHUAR_KANCHAS,
  YAHUAR_KILLKE_LAYOUT,
  YAHUAR_PIRCA_NODES,
  YAHUAR_PIRCA_NODE_RADIUS,
  YAHUAR_PHASE_PLAN,
  kanchaGate,
  yahuarCuscoBlockers,
} from '../src/model/defs/yahuarCusco';
import { chancaCityBlockers } from '../src/model/defs/wariChancaCity';

const m5 = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
const objective = (id: string) => m5.objectives.find((o) => o.id === id)!;
const phasesSet = m5.triggers.flatMap((t) => t.effects.flatMap((e) => (e.type === 'site_phase' ? [e.phase] : [])));

describe('Yahuar Pampa Cusco', () => {
  it('moves the site through the Killke town, the pircas, the dismantling and the House of the Sun by phases', () => {
    expect(YAHUAR_PHASE_PLAN.phases).toEqual([
      'killke',
      'defences',
      'desmonte',
      'acopio',
      'muros',
      'recintos',
      'coricancha',
    ]);
    expect(phasesSet).toEqual(['defences', 'desmonte', 'acopio', 'muros', 'recintos', 'coricancha']);
    const at = (asset: string, phase: string, layout = YAHUAR_CUSCO_LAYOUT) =>
      layout.some(
        (p) =>
          (p.asset === asset || p.phaseAssets?.[phase] === asset) &&
          standsIn(p.since, p.until, phase, YAHUAR_PHASE_PLAN),
      );
    // The old Inticancha stands until the dismantling is done; nothing of the new works appears before it.
    expect(at('shrine', 'killke', YAHUAR_KILLKE_LAYOUT)).toBe(true);
    expect(at('shrine', 'defences', YAHUAR_KILLKE_LAYOUT)).toBe(true);
    expect(at('shrine', 'desmonte', YAHUAR_KILLKE_LAYOUT)).toBe(false);
    expect(at('coricancha_plan', 'desmonte')).toBe(true);
    expect(at('coricancha_plan', 'muros')).toBe(false);
    expect(at('stone_yard', 'acopio')).toBe(true);
    expect(at('stone_yard', 'recintos')).toBe(false);
    expect(at('coricancha_works', 'muros')).toBe(true);
    expect(at('coricancha_works', 'recintos')).toBe(false);
    expect(at('coricancha_halls', 'recintos')).toBe(true);
    expect(at('coricancha_halls', 'coricancha')).toBe(false);
    expect(at('coricancha', 'coricancha')).toBe(true);
    expect(at('plaza', 'recintos')).toBe(true);
    // Never two House-of-the-Sun states at once.
    for (const phase of YAHUAR_PHASE_PLAN.phases) {
      const states = ['coricancha_plan', 'stone_yard', 'coricancha_works', 'coricancha_halls', 'coricancha'].filter(
        (asset) => at(asset, phase),
      );
      expect(states.length, phase).toBeLessThanOrEqual(2);
      expect(states, phase).not.toEqual(expect.arrayContaining(['coricancha_works', 'coricancha']));
      expect(states, phase).not.toEqual(expect.arrayContaining(['coricancha_halls', 'coricancha']));
    }
    // The pircas are the player's to build: the Carmenca layout only has the stone heap, gone once they stand.
    expect(m5.triggers.some((t) => t.effects.some((e) => e.type === 'site_phase' && e.phase === 'defences'))).toBe(
      true,
    );
    for (const crew of Object.values(YAHUAR_CREWS)) {
      for (const phase of Object.keys(crew.phases)) expect(YAHUAR_PHASE_PLAN.phases).toContain(phase);
    }
  });

  it('ships every Cusco kit piece of the rebuild', () => {
    for (const asset of ['coricancha', 'coricancha_works', 'coricancha_plan', 'coricancha_halls', 'stone_yard']) {
      for (const lod of [0, 1]) {
        expect(fs.existsSync(`src/assets/architecture/cusco/cusco_${asset}_lod${lod}.glb`), `${asset} LOD${lod}`).toBe(
          true,
        );
      }
    }
  });

  it('keeps the work points reachable: the gateway, the pirca posts, the gate, the depot and the court', () => {
    const blockers = [...yahuarCuscoBlockers(), ...chancaCityBlockers()];
    const open = (x: number, z: number, pad = 0.8) => !blockers.some((b) => insideSiteBlocker(b, x, z, pad));
    expect(open(YAHUAR_INTICANCHA_GATE.x, YAHUAR_INTICANCHA_GATE.z), 'House of the Sun gateway').toBe(true);
    expect(open(YAHUAR_INTICANCHA.x, YAHUAR_INTICANCHA.z), 'the compound blocks').toBe(false);
    // Every pirca post can take its wall segment, and the gate gap stays open.
    for (const [k, node] of YAHUAR_PIRCA_NODES.entries()) {
      expect(open(node.x, node.z, 2), `Carmenca post ${k} at ${node.x.toFixed(1)}, ${node.z.toFixed(1)}`).toBe(true);
    }
    expect(open(YAHUAR_CARMENCA.x, YAHUAR_CARMENCA.z, 2), 'the gate gap').toBe(true);
    // The depot of the works and the court where the city gathers are clear of the town.
    expect(open(226, 212, 6), 'stone depot').toBe(true);
    expect(open(228, 192, 2), 'court').toBe(true);
    // Authored at (139, 142) on the shared 256 m field, stretched onto the 320 m pilot map.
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
    // Clear of the opening base, its fortresses, the three columns' entries and targets, and the allies.
    const size = YAHUAR_MAP_SIZE;
    const base = { x: m5.layout!.base!.x * size, z: m5.layout!.base!.z * size };
    const points: { x: number; z: number; r: number; what: string }[] = [{ ...base, r: 12, what: 'base' }];
    for (const b of m5.start?.buildings ?? []) points.push({ x: base.x + b.dx, z: base.z + b.dz, r: 6, what: b.kind });
    for (const t of m5.triggers) {
      for (const e of t.effects) {
        if (e.type !== 'wave') continue;
        for (const [what, p] of [
          ['spawn', e.spawn],
          ['target', e.target],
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

  it('plays four acts: the pirca posts, the gate, the defence, Ichupampa and the House of the Sun from the depot', () => {
    // Act I: the workers raise the pircas post by post, then a controlled access.
    expect(objective('a1_carmenca')).toMatchObject({ kind: 'reach' });
    expect(objective('a1_pircas')).toMatchObject({
      kind: 'network',
      buildingKind: 'wall',
      count: YAHUAR_PIRCA_NODES.length,
    });
    expect(objective('a1_pircas').radius).toBe(YAHUAR_PIRCA_NODE_RADIUS);
    expect(objective('a1_pircas').nodes).toHaveLength(YAHUAR_PIRCA_NODES.length);
    expect(objective('a1_acceso')).toMatchObject({ kind: 'build', buildingKind: 'gate', requires: 'a1_pircas' });
    expect(m5.labouredBuildings).toContain('wall');
    expect(m5.labouredBuildings).toContain('gate');
    expect(m5.buildingNames?.wall).toBe('Pirca');
    expect(m5.allowedBuildings).toContain('wall');
    // Act II: two short defences at different approaches, then the allies' counterattack.
    expect(objective('obj_defend')).toMatchObject({ kind: 'defend', time: 60, requires: 'a1_acceso' });
    expect(objective('a2_oeste')).toMatchObject({ kind: 'defend', requires: 'obj_defend' });
    expect(objective('a2_cerros')).toMatchObject({
      kind: 'hold',
      requires: 'a2_oeste',
      clearEnemies: true,
      minUnits: 3,
    });
    // Act III: a march, the camp assault and the route out, not an open-ended pursuit.
    expect(objective('a3_marcha')).toMatchObject({ kind: 'reach', requires: 'a2_cerros' });
    expect(objective('obj_kill')).toMatchObject({ kind: 'destroy', entityTag: 'centro_chanca', requires: 'a3_marcha' });
    expect(objective('a3_ruta')).toMatchObject({ kind: 'reach', requires: 'obj_kill' });
    expect(objective('a3_reconocer')?.optional).toBe(true);
    // Act IV: dismantle, depot, stockpile, then three work turns that consume the store.
    expect(objective('a4_desmonte')).toMatchObject({ requires: 'a3_ruta', afterPhase: 'desmonte' });
    expect(objective('a4_deposito')).toMatchObject({ kind: 'build', buildingKind: 'mill' });
    expect(objective('a4_acopio')).toMatchObject({ kind: 'gather' });
    expect(objective('a4_acopio').stockpile).toMatchObject({ stone: 300 });
    expect(objective('a4_muros')).toMatchObject({
      kind: 'hold',
      requires: 'a4_acopio',
      awaitsCall: true,
      raisesPhase: 'muros',
      afterPhase: 'muros',
    });
    expect(objective('a4_muros').startsAt?.heritageId).toBe('cusco_inticancha');
    expect(objective('a4_muros').consume?.store).toBe('mill');
    expect(objective('a4_muros').consume?.materials).toMatchObject({ stone: 120 });
    expect(objective('a4_recintos')).toMatchObject({ requires: 'a4_muros', raisesPhase: 'recintos' });
    expect(objective('a4_casa')).toMatchObject({ requires: 'a4_recintos', raisesPhase: 'coricancha' });
    expect(objective('a4_plaza')).toMatchObject({ kind: 'hold', requires: 'a4_casa' });
    // No hand-over of stone at the monument, anywhere in the mission.
    expect(m5.objectives.some((o) => o.kind === 'deliver')).toBe(false);
    // The Chancas join the Inca after the route out, and their host only attacks in authored columns.
    const route = m5.triggers.find((t) => t.id === 't_ruta')!;
    expect(route.effects.some((e) => e.type === 'truce')).toBe(true);
    expect(m5.enemy.attacks).toBe(false);
    // The townspeople who stayed carry the stone.
    expect(m5.start?.units?.some((u) => u.kind === 'worker' && (u.count ?? 1) >= 4)).toBe(true);
  });

  it('keeps the Huacaypata open: no plots or props round the seat, the pucarás on its rim', () => {
    expect(m5.openPlaza).toBe(true);
    const seat = { x: 0.64 * YAHUAR_MAP_SIZE, z: 0.62 * YAHUAR_MAP_SIZE };
    const pucaras = (m5.start?.buildings ?? []).filter((b) => b.kind === 'fortress');
    expect(pucaras).toHaveLength(4);
    for (const b of pucaras) {
      const x = seat.x + b.dx;
      const z = seat.z + b.dz;
      // Off the plaza (more than ~20 m from the seat) and out of the Carmenca line the pircas go in.
      expect(Math.hypot(x - seat.x, z - seat.z)).toBeGreaterThan(20);
      expect(Math.hypot(x - YAHUAR_CARMENCA.x, z - YAHUAR_CARMENCA.z)).toBeGreaterThan(22);
    }
  });

  it('lets the works depot take every material Act IV stockpiles', () => {
    // The centre can fall in Act II; the depot the player raises in Act IV must then receive the whole haul.
    expect(objective('a4_deposito')).toMatchObject({ kind: 'build', buildingKind: 'mill' });
    const drops = m5.buildingDropTypes?.mill ?? [];
    for (const resource of Object.keys(objective('a4_acopio').stockpile ?? {})) expect(drops).toContain(resource);
  });
});
