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
    const control = snapshot(4);
    control.settings = { missionId: 'skirmish', mapSize: 192 } as never;
    expect(migrateSave(control).status).toBe('migrated');
    // m7 moved from 192 m to 256 m on the next version; its old coordinates are not honest either.
    const oldM7 = snapshot(5);
    oldM7.settings = { missionId: 'm7_tupac_amaru' } as never;
    expect(migrateSave(oldM7).status).toBe('too-old');
    // (m9 itself is dropped again at v27, so an untouched mission stands in for it.)
    const controlV5 = snapshot(5);
    controlV5.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV5).status).toBe('migrated');
    // m3 moved from 192 m to 256 m on the next version.
    const oldM3 = snapshot(6);
    oldM3.settings = { missionId: 'm3_moche_recuay' } as never;
    expect(migrateSave(oldM3).status).toBe('too-old');
    // (m7 itself is dropped again at v21, so an untouched mission stands in for it.)
    const controlV6 = snapshot(6);
    controlV6.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV6).status).toBe('migrated');
    // m4 moved from 192 m to 256 m on the next version.
    const oldM4 = snapshot(7);
    oldM4.settings = { missionId: 'm4_wari' } as never;
    expect(migrateSave(oldM4).status).toBe('too-old');
    // (m3 and m4 themselves are dropped again at v12, so an untouched mission stands in for them.)
    const controlV7 = snapshot(7);
    controlV7.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV7).status).toBe('migrated');
    // m5 moved from its 160 m map to 256 m on the next version.
    const oldM5 = snapshot(8);
    oldM5.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldM5).status).toBe('too-old');
    const controlV8 = snapshot(8);
    controlV8.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV8).status).toBe('migrated');
    // m6 moved from 192 m to 256 m on the next version.
    const oldM6 = snapshot(9);
    oldM6.settings = { missionId: 'm6_chimu_inca' } as never;
    expect(migrateSave(oldM6).status).toBe('too-old');
    // (m5 itself is dropped again at v13, so an untouched mission stands in for it.)
    const controlV9 = snapshot(9);
    controlV9.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV9).status).toBe('migrated');
    // m6b moved from 192 m to 256 m on the next version.
    const oldM6b = snapshot(10);
    oldM6b.settings = { missionId: 'm6b_guerra_civil' } as never;
    expect(migrateSave(oldM6b).status).toBe('too-old');
    // (m6 itself is dropped again at v14, so an untouched mission stands in for it.)
    const controlV10 = snapshot(10);
    controlV10.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV10).status).toBe('migrated');
    // m8 moved from 192 m to 256 m on the next version.
    const oldM8 = snapshot(11);
    oldM8.settings = { missionId: 'm8_independencia' } as never;
    expect(migrateSave(oldM8).status).toBe('too-old');
    // (m6b itself is dropped again at v15, so an untouched mission stands in for it.)
    const controlV11 = snapshot(11);
    controlV11.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV11).status).toBe('migrated');
    // m3 and m4 were rebuilt into four acts on the next version.
    for (const missionId of ['m3_moche_recuay', 'm4_wari']) {
      const old = snapshot(12);
      old.settings = { missionId } as never;
      expect(migrateSave(old).status, missionId).toBe('too-old');
    }
    // (m8 itself is dropped again at v24, so an untouched mission stands in for it.)
    const controlV12 = snapshot(12);
    controlV12.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV12).status).toBe('migrated');
    // m5 was rebuilt into four acts on the next version.
    const oldM5Acts = snapshot(13);
    oldM5Acts.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldM5Acts).status).toBe('too-old');
    const controlV13 = snapshot(13);
    controlV13.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV13).status).toBe('migrated');
    // m6 was rebuilt into four acts on the next version.
    const oldM6Acts = snapshot(14);
    oldM6Acts.settings = { missionId: 'm6_chimu_inca' } as never;
    expect(migrateSave(oldM6Acts).status).toBe('too-old');
    // (m6b itself is dropped again at v15, so an untouched mission stands in for it.)
    const controlV14 = snapshot(14);
    controlV14.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV14).status).toBe('migrated');
    // m6b was rebuilt into four acts on the next version.
    const oldM6bActs = snapshot(15);
    oldM6bActs.settings = { missionId: 'm6b_guerra_civil' } as never;
    expect(migrateSave(oldM6bActs).status).toBe('too-old');
    const controlV15 = snapshot(15);
    controlV15.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV15).status).toBe('migrated');
    // Tambotoco was rebuilt with the tambo and Inticancha raised by deliveries and work turns.
    const oldTambotoco = snapshot(16);
    oldTambotoco.settings = { missionId: 'm_tambotoco' } as never;
    expect(migrateSave(oldTambotoco).status).toBe('too-old');
    const controlV16 = snapshot(16);
    controlV16.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV16).status).toBe('migrated');
    // Lima was rebuilt into four acts, with the city raised by deliveries and work turns.
    const oldLima = snapshot(17);
    oldLima.settings = { missionId: 'm_lima' } as never;
    expect(migrateSave(oldLima).status).toBe('too-old');
    const controlV17 = snapshot(17);
    controlV17.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV17).status).toBe('migrated');
    // Cusco 1536 was rebuilt into four acts, with the qollqas and the siege pircas raised by work turns.
    const oldCusco = snapshot(18);
    oldCusco.settings = { missionId: 'm_cusco_1536' } as never;
    expect(migrateSave(oldCusco).status).toBe('too-old');
    const controlV18 = snapshot(18);
    controlV18.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV18).status).toBe('migrated');
    // Vilcabamba was rebuilt into four acts, with the galgas and the court's cargo raised by work turns.
    const oldVilcabamba = snapshot(19);
    oldVilcabamba.settings = { missionId: 'm_vilcabamba' } as never;
    expect(migrateSave(oldVilcabamba).status).toBe('too-old');
    const controlV19 = snapshot(19);
    controlV19.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV19).status).toBe('migrated');
    // La Gran Rebelión was rebuilt into four acts, with the provisions and the siege line raised by work turns.
    const oldAmaru = snapshot(20);
    oldAmaru.settings = { missionId: 'm7_tupac_amaru' } as never;
    expect(migrateSave(oldAmaru).status).toBe('too-old');
    const controlV20 = snapshot(20);
    controlV20.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV20).status).toBe('migrated');
    // La Junta del Cusco was rebuilt into four acts, with the expedition ramada and the battery raised by work turns.
    const oldJunta = snapshot(21);
    oldJunta.settings = { missionId: 'm_junta_cusco' } as never;
    expect(migrateSave(oldJunta).status).toBe('too-old');
    const controlV21 = snapshot(21);
    controlV21.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV21).status).toBe('migrated');
    // El cerco de Lima was rebuilt into four acts, with the provisions and the siege battery raised by work turns.
    const oldLima1821 = snapshot(22);
    oldLima1821.settings = { missionId: 'm_lima_1821' } as never;
    expect(migrateSave(oldLima1821).status).toBe('too-old');
    const controlV22 = snapshot(22);
    controlV22.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV22).status).toBe('migrated');
    // It was rebuilt again, into five acts on its own 320 m valley.
    const oldCerco = snapshot(57);
    oldCerco.settings = { missionId: 'm_lima_1821' } as never;
    expect(migrateSave(oldCerco).status).toBe('too-old');
    const controlV57 = snapshot(57);
    controlV57.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV57).status).toBe('migrated');
    // El último bastión was rebuilt into five acts, with the covered way and the Santa Rosa.
    const oldBastion = snapshot(58);
    oldBastion.settings = { missionId: 'm_real_felipe' } as never;
    expect(migrateSave(oldBastion).status).toBe('too-old');
    const controlV58 = snapshot(58);
    controlV58.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV58).status).toBe('migrated');
    // La Junta del Cusco was rewritten in five acts on its own valley.
    const oldJuntaV60 = snapshot(60);
    oldJuntaV60.settings = { missionId: 'm_junta_cusco' } as never;
    expect(migrateSave(oldJuntaV60).status).toBe('too-old');
    const controlV60 = snapshot(60);
    controlV60.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV60).status).toBe('migrated');
    // Los reductos was rewritten in five acts on its own plain.
    const oldRedoubts = snapshot(61);
    oldRedoubts.settings = { missionId: 'm_miraflores' } as never;
    expect(migrateSave(oldRedoubts).status).toBe('too-old');
    const controlV61 = snapshot(61);
    controlV61.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV61).status).toBe('migrated');
    // La quebrada was rewritten in five acts on its own valley.
    const oldQuebrada = snapshot(62);
    oldQuebrada.settings = { missionId: 'm_tarapaca' } as never;
    expect(migrateSave(oldQuebrada).status).toBe('too-old');
    const controlV62 = snapshot(62);
    controlV62.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV62).status).toBe('migrated');
    // La quebrada got the cuesta of Pachica and a night with other goals.
    const oldNight = snapshot(72);
    oldNight.settings = { missionId: 'm_tarapaca' } as never;
    expect(migrateSave(oldNight).status).toBe('too-old');
    const controlV72 = snapshot(72);
    controlV72.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV72).status).toBe('migrated');
    // El brujo de los Andes was rewritten in five acts on its own valley.
    const oldBrujo = snapshot(63);
    oldBrujo.settings = { missionId: 'm_brena' } as never;
    expect(migrateSave(oldBrujo).status).toBe('too-old');
    const controlV63 = snapshot(63);
    controlV63.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV63).status).toBe('migrated');
    // La Defensa de Arica was rewritten in five acts on its own plaza.
    const oldPlaza = snapshot(64);
    oldPlaza.settings = { missionId: 'm9_guerra_pacifico' } as never;
    expect(migrateSave(oldPlaza).status).toBe('too-old');
    const plazaControl = snapshot(64);
    plazaControl.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(plazaControl).status).toBe('migrated');
    // La Independencia was rewritten in five acts on its own map.
    const oldPampa = snapshot(65);
    oldPampa.settings = { missionId: 'm8_independencia' } as never;
    expect(migrateSave(oldPampa).status).toBe('too-old');
    const pampaControl = snapshot(65);
    pampaControl.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(pampaControl).status).toBe('migrated');
    // La Independencia was rebuilt into four acts, with the review camp and the bivouac raised by work turns.
    const oldM8V23 = snapshot(23);
    oldM8V23.settings = { missionId: 'm8_independencia' } as never;
    expect(migrateSave(oldM8V23).status).toBe('too-old');
    const controlV23 = snapshot(23);
    controlV23.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV23).status).toBe('migrated');
    // El último bastión was rebuilt into four acts, with Salom's two siege batteries raised by work turns.
    const oldRealFelipe = snapshot(24);
    oldRealFelipe.settings = { missionId: 'm_real_felipe' } as never;
    expect(migrateSave(oldRealFelipe).status).toBe('too-old');
    const controlV24 = snapshot(24);
    controlV24.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV24).status).toBe('migrated');
    // La quebrada was rebuilt into four acts, with the rancho and the retreat's convoy raised by work turns.
    const oldTarapaca = snapshot(25);
    oldTarapaca.settings = { missionId: 'm_tarapaca' } as never;
    expect(migrateSave(oldTarapaca).status).toBe('too-old');
    const controlV25 = snapshot(25);
    controlV25.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV25).status).toBe('migrated');
    // La Defensa de Arica was rebuilt into four acts, with the forts' parapets and the Morro raised by work turns.
    const oldArica = snapshot(26);
    oldArica.settings = { missionId: 'm9_guerra_pacifico' } as never;
    expect(migrateSave(oldArica).status).toBe('too-old');
    const controlV26 = snapshot(26);
    controlV26.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV26).status).toBe('migrated');
    const oldMiraflores = snapshot(27);
    oldMiraflores.settings = { missionId: 'm_miraflores' } as never;
    expect(migrateSave(oldMiraflores).status).toBe('too-old');
    const controlV27 = snapshot(27);
    controlV27.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV27).status).toBe('migrated');
    const oldBrena = snapshot(28);
    oldBrena.settings = { missionId: 'm_brena' } as never;
    expect(migrateSave(oldBrena).status).toBe('too-old');
    const controlV28 = snapshot(28);
    controlV28.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV28).status).toBe('migrated');
    // Yahuar Pampa moved onto the 320 m pilot map.
    const oldM5Pilot = snapshot(29);
    oldM5Pilot.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldM5Pilot).status).toBe('too-old');
    const controlV29 = snapshot(29);
    controlV29.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV29).status).toBe('migrated');
    // Caral moved onto a 320 m map.
    const oldM1 = snapshot(30);
    oldM1.settings = { missionId: 'm1_caral' } as never;
    expect(migrateSave(oldM1).status).toBe('too-old');
    const controlV30 = snapshot(30);
    controlV30.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV30).status).toBe('migrated');
    // Chavín moved onto the 320 m map and rebuilt both temple works: an old m2 save cannot be carried over.
    const oldChavin = snapshot(32);
    oldChavin.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(oldChavin).status).toBe('too-old');
    const controlV32 = snapshot(32);
    controlV32.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV32).status).toBe('migrated');
    // Moche moved onto the 320 m map and rebuilt the Luna's works and exchange: an old m3 save is dropped.
    const oldMoche = snapshot(35);
    oldMoche.settings = { missionId: 'm3_moche_recuay' } as never;
    expect(migrateSave(oldMoche).status).toBe('too-old');
    const controlV35 = snapshot(35);
    controlV35.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV35).status).toBe('migrated');
    // Caral's priest leads a new stage burial between the Mayor's turns: an old m1 save is dropped.
    const oldCaral = snapshot(36);
    oldCaral.settings = { missionId: 'm1_caral' } as never;
    expect(migrateSave(oldCaral).status).toBe('too-old');
    const controlV36 = snapshot(36);
    controlV36.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV36).status).toBe('migrated');
    // Caral gains the sacred-fire altar objective and the interregional fair: an old m1 save is dropped.
    const oldCaralFair = snapshot(37);
    oldCaralFair.settings = { missionId: 'm1_caral' } as never;
    expect(migrateSave(oldCaralFair).status).toBe('too-old');
    const controlV37 = snapshot(37);
    controlV37.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV37).status).toBe('migrated');
    // Chavín is rebuilt from the community up: old pilgrim-camp saves are dropped.
    const oldChavinRebuild = snapshot(38);
    oldChavinRebuild.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(oldChavinRebuild).status).toBe('too-old');
    const controlV38 = snapshot(38);
    controlV38.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV38).status).toBe('migrated');
    // Moche is rebuilt around the adobe economy, two phased huacas, the city and the workshops exchange:
    // old m3 saves cannot be placed in the new sequence.
    const oldMocheRebuild = snapshot(39);
    oldMocheRebuild.settings = { missionId: 'm3_moche_recuay' } as never;
    expect(migrateSave(oldMocheRebuild).status).toBe('too-old');
    const controlV39 = snapshot(39);
    controlV39.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV39).status).toBe('migrated');
    // Vilcabamba is rebuilt on the 320 m map with a depot economy and six site phases: old m_vilcabamba
    // saves cannot be placed in the new sequence.
    const oldVilcabamba320 = snapshot(42);
    oldVilcabamba320.settings = { missionId: 'm_vilcabamba' } as never;
    expect(migrateSave(oldVilcabamba320).status).toBe('too-old');
    // Cusco 1536 is rebuilt on the 320 m map with the depot economy and the regrouped withdrawal.
    const oldCuscoRebuild = snapshot(42);
    oldCuscoRebuild.settings = { missionId: 'm_cusco_1536' } as never;
    expect(migrateSave(oldCuscoRebuild).status).toBe('too-old');
    // Cusco en llamas in five acts keeps none of the goals of the siege with its depot.
    const oldCuscoActs = snapshot(66);
    oldCuscoActs.settings = { missionId: 'm_cusco_1536' } as never;
    expect(migrateSave(oldCuscoActs).status).toBe('too-old');
    // La Ciudad de los Reyes was rewritten in five acts on its own valley.
    const oldFounding = snapshot(67);
    oldFounding.settings = { missionId: 'm_lima' } as never;
    expect(migrateSave(oldFounding).status).toBe('too-old');
    const foundingControl = snapshot(67);
    foundingControl.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(foundingControl).status).toBe('migrated');
    const controlV42 = snapshot(42);
    controlV42.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV42).status).toBe('migrated');
    // Yahuar Pampa is rebuilt around the Carmenca posts and gate, the three Chanca approaches, the camp
    // assault and the depot rebuild of the House of the Sun: old m5 saves point at objectives that no longer exist.
    const oldYahuarRebuild = snapshot(43);
    oldYahuarRebuild.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldYahuarRebuild).status).toBe('too-old');
    const controlV43 = snapshot(43);
    controlV43.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV43).status).toBe('migrated');
    // Yahuar Pampa again: the clock, the columns to beat, the image and the open battle replace its goals.
    const oldYahuarClock = snapshot(45);
    oldYahuarClock.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldYahuarClock).status).toBe('too-old');
    // Moche's acts are rebuilt around the shared water, the El Niño rain, the free workshops and the sierra road.
    const oldMocheRoad = snapshot(46);
    oldMocheRoad.settings = { missionId: 'm3_moche_recuay' } as never;
    expect(migrateSave(oldMocheRoad).status).toBe('too-old');
    // The caravan rescue opens at the end of Moche's Act I.
    const oldMocheRescue = snapshot(47);
    oldMocheRescue.settings = { missionId: 'm3_moche_recuay' } as never;
    expect(migrateSave(oldMocheRescue).status).toBe('too-old');
    // Chavín becomes a living city: its later works wait for goals an old m2 save never opened.
    const oldChavinCity = snapshot(50);
    oldChavinCity.settings = { missionId: 'm2_chavin' } as never;
    expect(migrateSave(oldChavinCity).status).toBe('too-old');
    const controlV50 = snapshot(50);
    controlV50.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV50).status).toBe('migrated');
    // Wari becomes a living city with provincial centres.
    const oldWariCity = snapshot(51);
    oldWariCity.settings = { missionId: 'm4_wari' } as never;
    expect(migrateSave(oldWariCity).status).toBe('too-old');
    const controlV51 = snapshot(51);
    controlV51.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV51).status).toBe('migrated');
    // La Guerra del Norte moves to its own valleys (v52), and those valleys then move apart (v53).
    for (const version of [52, 53]) {
      const oldNorth = snapshot(version);
      oldNorth.settings = { missionId: 'm6_chimu_inca' } as never;
      expect(migrateSave(oldNorth).status).toBe('too-old');
      const control = snapshot(version);
      control.settings = { missionId: 'skirmish' } as never;
      expect(migrateSave(control).status).toBe('migrated');
    }
    // La Guerra Civil is rewritten in five acts.
    const oldCivilWar = snapshot(54);
    oldCivilWar.settings = { missionId: 'm6b_guerra_civil' } as never;
    expect(migrateSave(oldCivilWar).status).toBe('too-old');
    const controlV54 = snapshot(54);
    controlV54.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV54).status).toBe('migrated');
    // Yahuar Pampa is rewritten in five acts.
    const oldYahuar = snapshot(56);
    oldYahuar.settings = { missionId: 'm5_yahuar_pampa' } as never;
    expect(migrateSave(oldYahuar).status).toBe('too-old');
    const controlV56 = snapshot(56);
    controlV56.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV56).status).toBe('migrated');
    const controlV45 = snapshot(45);
    controlV45.settings = { missionId: 'skirmish' } as never;
    expect(migrateSave(controlV45).status).toBe('migrated');
  });

  it('drops the saves of Arica from before the Unión, and keeps the rest', () => {
    const answer = snapshot(70);
    answer.settings = { missionId: 'm9_guerra_pacifico' } as never;
    expect(migrateSave(answer).status).toBe('too-old');
    const other = snapshot(70);
    other.settings = { missionId: 'm_miraflores' } as never;
    expect(migrateSave(other).status).toBe('migrated');
  });

  it('drops the saves of the Breña from before its villages, and keeps the rest', () => {
    const april = snapshot(71);
    april.settings = { missionId: 'm_brena' } as never;
    expect(migrateSave(april).status).toBe('too-old');
    const other = snapshot(71);
    other.settings = { missionId: 'm9_guerra_pacifico' } as never;
    expect(migrateSave(other).status).toBe('migrated');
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
