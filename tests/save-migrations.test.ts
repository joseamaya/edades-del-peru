import { describe, expect, it } from 'vitest';
import { saveIncompatible, validateSave } from '../src/game/SaveGame';
import { migrateSave, missingMigrationSteps, OLDEST_MIGRATABLE_VERSION } from '../src/game/saveMigrations';
import { SAVE_VERSION } from '../src/game/saveTypes';

function snapshot(version: number, units: unknown[] = []) {
  return {
    version,
    settings: {},
    rngState: 0,
    camera: { x: 0, z: 0, zoom: 100, yaw: 0 },
    fog: '',
    players: [],
    units,
    buildings: [],
    resourceNodes: [],
  };
}

describe('save migrations', () => {
  it('has an upgrade step for every version a player can still hold', () => {
    expect(missingMigrationSteps()).toEqual([]);
  });

  it('upgrades a v3 save to the current version instead of dropping it', () => {
    const result = migrateSave(snapshot(3));
    expect(result.status).toBe('migrated');
    expect(validateSave(snapshot(3))?.version).toBe(SAVE_VERSION);
  });

  it('drops the removed sci-fi unit when it upgrades a v2 save', () => {
    const units = [
      { id: 1, kind: 'worker' },
      { id: 2, kind: 'mech' },
    ];
    const result = migrateSave(snapshot(2, units));
    expect(result.status).toBe('migrated');
    if (result.status !== 'migrated') return;
    expect((result.save.units as { kind: string }[]).map((u) => u.kind)).toEqual(['worker']);
    expect(result.save.version).toBe(SAVE_VERSION);
  });

  it('reports saves it cannot carry over instead of guessing', () => {
    expect(migrateSave(snapshot(OLDEST_MIGRATABLE_VERSION - 1)).status).toBe('too-old');
    expect(migrateSave(snapshot(SAVE_VERSION + 1)).status).toBe('too-new');
    expect(migrateSave({ nope: true }).status).toBe('invalid');
    expect(validateSave(snapshot(1))).toBeNull();
    // m9 moved from 192 m to 256 m: its old coordinates are not honest to keep.
    const oldM9 = snapshot(4);
    oldM9.settings = { missionId: 'm9_guerra_pacifico' } as never;
    expect(migrateSave(oldM9).status).toBe('too-old');
    const other = snapshot(4);
    other.settings = { missionId: 'm2_chavin', mapSize: 192 } as never;
    expect(migrateSave(other).status).toBe('migrated');
    // m7 moved from 192 m to 256 m on the next version; its old coordinates are not honest either.
    const oldM7 = snapshot(5);
    oldM7.settings = { missionId: 'm7_tupac_amaru' } as never;
    expect(migrateSave(oldM7).status).toBe('too-old');
    // (m9 itself is dropped again at v27, so an untouched mission stands in for it.)
    const m2V5 = snapshot(5);
    m2V5.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V5).status).toBe('migrated');
    // m3 moved from 192 m to 256 m on the next version.
    const oldM3 = snapshot(6);
    oldM3.settings = { missionId: 'm3_moche_recuay' } as never;
    expect(migrateSave(oldM3).status).toBe('too-old');
    // (m7 itself is dropped again at v21, so an untouched mission stands in for it.)
    const m2V6 = snapshot(6);
    m2V6.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V6).status).toBe('migrated');
    // m4 moved from 192 m to 256 m on the next version.
    const oldM4 = snapshot(7);
    oldM4.settings = { missionId: 'm4_wari' } as never;
    expect(migrateSave(oldM4).status).toBe('too-old');
    // (m3 and m4 themselves are dropped again at v12, so an untouched mission stands in for them.)
    const m2V7 = snapshot(7);
    m2V7.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V7).status).toBe('migrated');
    // m5 moved from its 160 m map to 256 m on the next version.
    const oldM5 = snapshot(8);
    oldM5.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldM5).status).toBe('too-old');
    const m2V8 = snapshot(8);
    m2V8.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V8).status).toBe('migrated');
    // m6 moved from 192 m to 256 m on the next version.
    const oldM6 = snapshot(9);
    oldM6.settings = { missionId: 'm6_chimu_inca' } as never;
    expect(migrateSave(oldM6).status).toBe('too-old');
    // (m5 itself is dropped again at v13, so an untouched mission stands in for it.)
    const m2V9 = snapshot(9);
    m2V9.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V9).status).toBe('migrated');
    // m6b moved from 192 m to 256 m on the next version.
    const oldM6b = snapshot(10);
    oldM6b.settings = { missionId: 'm6b_guerra_civil' } as never;
    expect(migrateSave(oldM6b).status).toBe('too-old');
    // (m6 itself is dropped again at v14, so an untouched mission stands in for it.)
    const m2V10 = snapshot(10);
    m2V10.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V10).status).toBe('migrated');
    // m8 moved from 192 m to 256 m on the next version.
    const oldM8 = snapshot(11);
    oldM8.settings = { missionId: 'm8_independencia' } as never;
    expect(migrateSave(oldM8).status).toBe('too-old');
    // (m6b itself is dropped again at v15, so an untouched mission stands in for it.)
    const m2V11 = snapshot(11);
    m2V11.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V11).status).toBe('migrated');
    // m3 and m4 were rebuilt into four acts on the next version.
    for (const missionId of ['m3_moche_recuay', 'm4_wari']) {
      const old = snapshot(12);
      old.settings = { missionId } as never;
      expect(migrateSave(old).status, missionId).toBe('too-old');
    }
    // (m8 itself is dropped again at v24, so an untouched mission stands in for it.)
    const m2V12 = snapshot(12);
    m2V12.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V12).status).toBe('migrated');
    // m5 was rebuilt into four acts on the next version.
    const oldM5Acts = snapshot(13);
    oldM5Acts.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldM5Acts).status).toBe('too-old');
    const m2V13 = snapshot(13);
    m2V13.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V13).status).toBe('migrated');
    // m6 was rebuilt into four acts on the next version.
    const oldM6Acts = snapshot(14);
    oldM6Acts.settings = { missionId: 'm6_chimu_inca' } as never;
    expect(migrateSave(oldM6Acts).status).toBe('too-old');
    // (m6b itself is dropped again at v15, so an untouched mission stands in for it.)
    const m2V14 = snapshot(14);
    m2V14.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V14).status).toBe('migrated');
    // m6b was rebuilt into four acts on the next version.
    const oldM6bActs = snapshot(15);
    oldM6bActs.settings = { missionId: 'm6b_guerra_civil' } as never;
    expect(migrateSave(oldM6bActs).status).toBe('too-old');
    const m2V15 = snapshot(15);
    m2V15.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V15).status).toBe('migrated');
    // Tambotoco was rebuilt with the tambo and Inticancha raised by deliveries and work turns.
    const oldTambotoco = snapshot(16);
    oldTambotoco.settings = { missionId: 'm_tambotoco' } as never;
    expect(migrateSave(oldTambotoco).status).toBe('too-old');
    const m2V16 = snapshot(16);
    m2V16.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V16).status).toBe('migrated');
    // Lima was rebuilt into four acts, with the city raised by deliveries and work turns.
    const oldLima = snapshot(17);
    oldLima.settings = { missionId: 'm_lima' } as never;
    expect(migrateSave(oldLima).status).toBe('too-old');
    const m2V17 = snapshot(17);
    m2V17.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V17).status).toBe('migrated');
    // Cusco 1536 was rebuilt into four acts, with the qollqas and the siege pircas raised by work turns.
    const oldCusco = snapshot(18);
    oldCusco.settings = { missionId: 'm_cusco_1536' } as never;
    expect(migrateSave(oldCusco).status).toBe('too-old');
    const m2V18 = snapshot(18);
    m2V18.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V18).status).toBe('migrated');
    // Vilcabamba was rebuilt into four acts, with the galgas and the court's cargo raised by work turns.
    const oldVilcabamba = snapshot(19);
    oldVilcabamba.settings = { missionId: 'm_vilcabamba' } as never;
    expect(migrateSave(oldVilcabamba).status).toBe('too-old');
    const m2V19 = snapshot(19);
    m2V19.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V19).status).toBe('migrated');
    // La Gran Rebelión was rebuilt into four acts, with the provisions and the siege line raised by work turns.
    const oldAmaru = snapshot(20);
    oldAmaru.settings = { missionId: 'm7_tupac_amaru' } as never;
    expect(migrateSave(oldAmaru).status).toBe('too-old');
    const m2V20 = snapshot(20);
    m2V20.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V20).status).toBe('migrated');
    // La Junta del Cusco was rebuilt into four acts, with the expedition ramada and the battery raised by work turns.
    const oldJunta = snapshot(21);
    oldJunta.settings = { missionId: 'm_junta_cusco' } as never;
    expect(migrateSave(oldJunta).status).toBe('too-old');
    const m2V21 = snapshot(21);
    m2V21.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V21).status).toBe('migrated');
    // El cerco de Lima was rebuilt into four acts, with the provisions and the siege battery raised by work turns.
    const oldLima1821 = snapshot(22);
    oldLima1821.settings = { missionId: 'm_lima_1821' } as never;
    expect(migrateSave(oldLima1821).status).toBe('too-old');
    const m2V22 = snapshot(22);
    m2V22.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V22).status).toBe('migrated');
    // La Independencia was rebuilt into four acts, with the review camp and the bivouac raised by work turns.
    const oldM8V23 = snapshot(23);
    oldM8V23.settings = { missionId: 'm8_independencia' } as never;
    expect(migrateSave(oldM8V23).status).toBe('too-old');
    const m2V23 = snapshot(23);
    m2V23.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V23).status).toBe('migrated');
    // El último bastión was rebuilt into four acts, with Salom's two siege batteries raised by work turns.
    const oldRealFelipe = snapshot(24);
    oldRealFelipe.settings = { missionId: 'm_real_felipe' } as never;
    expect(migrateSave(oldRealFelipe).status).toBe('too-old');
    const m2V24 = snapshot(24);
    m2V24.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V24).status).toBe('migrated');
    // La quebrada was rebuilt into four acts, with the rancho and the retreat's convoy raised by work turns.
    const oldTarapaca = snapshot(25);
    oldTarapaca.settings = { missionId: 'm_tarapaca' } as never;
    expect(migrateSave(oldTarapaca).status).toBe('too-old');
    const m2V25 = snapshot(25);
    m2V25.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V25).status).toBe('migrated');
    // La Defensa de Arica was rebuilt into four acts, with the forts' parapets and the Morro raised by work turns.
    const oldArica = snapshot(26);
    oldArica.settings = { missionId: 'm9_guerra_pacifico' } as never;
    expect(migrateSave(oldArica).status).toBe('too-old');
    const m2V26 = snapshot(26);
    m2V26.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V26).status).toBe('migrated');
    const oldMiraflores = snapshot(27);
    oldMiraflores.settings = { missionId: 'm_miraflores' } as never;
    expect(migrateSave(oldMiraflores).status).toBe('too-old');
    const m2V27 = snapshot(27);
    m2V27.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V27).status).toBe('migrated');
    const oldBrena = snapshot(28);
    oldBrena.settings = { missionId: 'm_brena' } as never;
    expect(migrateSave(oldBrena).status).toBe('too-old');
    const m2V28 = snapshot(28);
    m2V28.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V28).status).toBe('migrated');
    // Yahuar Pampa moved onto the 320 m pilot map.
    const oldM5Pilot = snapshot(29);
    oldM5Pilot.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldM5Pilot).status).toBe('too-old');
    const m2V29 = snapshot(29);
    m2V29.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V29).status).toBe('migrated');
    // Caral moved onto a 320 m map.
    const oldM1 = snapshot(30);
    oldM1.settings = { missionId: 'm1_caral' } as never;
    expect(migrateSave(oldM1).status).toBe('too-old');
    const m2V30 = snapshot(30);
    m2V30.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(m2V30).status).toBe('migrated');
  });

  it('reports a stored save the current build cannot load', () => {
    const raw = JSON.stringify({ version: 4, settings: { missionId: 'm9_guerra_pacifico' } });
    const store = { getItem: () => raw, removeItem: () => {}, setItem: () => {} };
    const previous = (globalThis as { localStorage?: unknown }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true });
    try {
      expect(saveIncompatible()).toBe(true);
      store.getItem = () => null;
      expect(saveIncompatible()).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: previous, configurable: true });
    }
  });

  it('leaves a current save untouched', () => {
    const save = snapshot(SAVE_VERSION);
    const result = migrateSave(save);
    expect(result.status).toBe('current');
    if (result.status === 'current') expect(result.save).toBe(save);
  });
});
