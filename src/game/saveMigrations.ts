import { SAVE_VERSION } from './saveTypes';

/**
 * Upgrade a stored snapshot to the current `SAVE_VERSION` one step at a time, instead of dropping a
 * player's save whenever the format moves. A version bump must add its step here, with a fixture test
 * in `tests/save-migrations.test.ts`. A step returns `null` when the old data cannot be carried over
 * honestly (the save is then reported as incompatible, not silently replaced).
 */
type Snapshot = Record<string, unknown> & { version: number };
type Step = (save: Snapshot) => Snapshot | null;

/** Oldest version that can still be upgraded. v1 predates the map-profile rework, so its terrain can't be rebuilt. */
export const OLDEST_MIGRATABLE_VERSION = 2;

const STEPS: Record<number, Step> = {
  // v2 → v3 removed the sci-fi `mech` unit (chronology audit); a v2 save may still hold one.
  2: (save) => ({
    ...save,
    units: Array.isArray(save.units)
      ? save.units.filter((u) => (u as { kind?: unknown } | null)?.kind !== 'mech')
      : save.units,
    version: 3,
  }),
  // v3 → v4 changed how farm reserves follow the drought, not the snapshot's shape; farms rebase on load.
  3: (save) => ({ ...save, version: 4 }),
  // v4 → v5 moved m9 to the 256 m transect: its 192 m unit and camera positions cannot be carried over.
  4: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm9_guerra_pacifico') return null;
    return { ...save, version: 5 };
  },
  // v5 → v6 moved m7 to the 256 m transect: its 192 m unit and camera positions cannot be carried over.
  5: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm7_tupac_amaru') return null;
    return { ...save, version: 6 };
  },
  // v6 → v7 moved m3 to the 256 m transect: its 192 m coordinates cannot be carried over either.
  6: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay') return null;
    return { ...save, version: 7 };
  },
  // v7 → v8 moved m4 to the 256 m transect for the same reason.
  7: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm4_wari') return null;
    return { ...save, version: 8 };
  },
  // v8 → v9 moved m5 from its 160 m map to the 256 m transect.
  8: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm5_yahuar_pampa') return null;
    return { ...save, version: 9 };
  },
  // v9 → v10 moved m6 to the 256 m transect for the same reason.
  9: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6_chimu_inca') return null;
    return { ...save, version: 10 };
  },
  // v10 → v11 moved m6b to the 256 m transect.
  10: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6b_guerra_civil') return null;
    return { ...save, version: 11 };
  },
  // v11 → v12 moved m8 to the 256 m transect.
  11: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm8_independencia') return null;
    return { ...save, version: 12 };
  },
  // v12 → v13 rebuilt m3 and m4 into four acts with new hidden objectives and a moved site: a mid-mission
  // save points at objectives and positions that no longer mean the same thing.
  12: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay' || settings?.missionId === 'm4_wari') return null;
    return { ...save, version: 13 };
  },
  // v13 → v14 rebuilt m5 into four acts (the Carmenca pircas, the defence, Ichupampa and the House of the Sun)
  // with new hidden objectives and site phases: a mid-mission save points at objectives that no longer exist.
  13: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm5_yahuar_pampa') return null;
    return { ...save, version: 14 };
  },
  // v14 → v15 rebuilt m6 into four acts (Paramonga, the canal bank, the capitulation and the Inca centre)
  // with new hidden objectives and site phases: a mid-mission save points at objectives that no longer exist.
  14: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6_chimu_inca') return null;
    return { ...save, version: 15 };
  },
  // v15 → v16 rebuilt m6b into four acts (the qollqas, the pampa, the capture and the camp at Quiuipay) on its
  // own site with phases: a mid-mission save points at objectives and a site that no longer exist.
  15: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6b_guerra_civil') return null;
    return { ...save, version: 16 };
  },
  // v16 → v17 rebuilt Tambotoco with the tambo at Tambo Quiro and Inticancha raised by deliveries and work
  // turns: a mid-mission save points at objectives and site phases that no longer exist.
  16: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_tambotoco') return null;
    return { ...save, version: 17 };
  },
  // La Ciudad de los Reyes was rebuilt into four acts, with the city raised by deliveries and work turns.
  17: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_lima') return null;
    return { ...save, version: 18 };
  },
  // v18 → v19 rebuilt m_cusco_1536 into four acts (the qollqas, Sacsayhuamán, the pircas and the siege, the
  // withdrawal) with site phases: a mid-mission save points at objectives and phases that no longer exist.
  18: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_cusco_1536') return null;
    return { ...save, version: 19 };
  },
  // v19 → v20 rebuilt m_vilcabamba into four acts (the galgas, Huayna Pucará, the court's cargo and the
  // evacuation, the flight) with site phases: a mid-mission save points at objectives that no longer exist.
  19: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_vilcabamba') return null;
    return { ...save, version: 20 };
  },
  // v20 → v21 rebuilt m7_tupac_amaru into four acts (the provisions at Tungasuca, Sangarará, the siege line,
  // the retreat) with site phases: a mid-mission save points at objectives that no longer exist.
  20: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm7_tupac_amaru') return null;
    return { ...save, version: 21 };
  },
  // v21 → v22 rebuilt m_junta_cusco into four acts (the expedition ramada, La Apacheta, the Llalli battery,
  // Umachiri) with site phases: a mid-mission save points at objectives that no longer exist.
  21: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_junta_cusco') return null;
    return { ...save, version: 22 };
  },
  // v22 → v23 rebuilt m_lima_1821 into four acts (the roads, the proclamation, the siege battery, Canterac)
  // with site phases: a mid-mission save points at objectives that no longer exist.
  22: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_lima_1821') return null;
    return { ...save, version: 23 };
  },
  // v23 → v24 rebuilt m8_independencia into four acts (the review at Rancas, Junín, the march and the bivouac,
  // Ayacucho) with site phases: a mid-mission save points at objectives that no longer exist.
  23: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm8_independencia') return null;
    return { ...save, version: 24 };
  },
  // v24 → v25 rebuilt m_real_felipe into four acts (the Bellavista battery, the blockade, the advanced battery
  // under the sorties, the capitulation) with site phases: a mid-mission save points at objectives that no
  // longer exist.
  24: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_real_felipe') return null;
    return { ...save, version: 25 };
  },
  // v25 → v26 rebuilt m_tarapaca into four acts (the village, the heights, the midday rancho and the afternoon,
  // the retreat's convoy) with site phases and the army's train: a mid-mission save points at objectives that no
  // longer exist.
  25: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_tarapaca') return null;
    return { ...save, version: 26 };
  },
  // v26 → v27 rebuilt m9_guerra_pacifico into four acts (the parley and the forts' parapets, the bombardment, the
  // Morro's last line, the assault) with site phases: a mid-mission save points at objectives that no longer
  // exist.
  26: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm9_guerra_pacifico') return null;
    return { ...save, version: 27 };
  },
  // v27 → v28 rebuilt m_miraflores into four acts (the redoubts, the truce's fascine trench, the line, the field
  // ambulance and Cáceres' return to Lima) with site phases: a mid-mission save points at objectives that no
  // longer exist.
  27: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_miraflores') return null;
    return { ...save, version: 28 };
  },
  // v28 → v29 rebuilt m_brena into four acts (the communities, the galgas above the pass and the ambush, Concepción,
  // the communities' depot and La Oroya) with site phases: a mid-mission save points at objectives that no
  // longer exist.
  28: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_brena') return null;
    return { ...save, version: 29 };
  },
  // v29 → v30 moved m5 onto the 320 m pilot map: its 256 m unit and camera positions cannot be carried over.
  29: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm5_yahuar_pampa') return null;
    return { ...save, version: 30 };
  },
  // v30 → v31 moved m1 (Caral) onto a 320 m map: its 256 m unit and camera positions cannot be carried over.
  30: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 31 };
  },
  // v31 → v32 rebuilt m1's acts III and IV: Caral opens on an empty terrace (`terrace`) and the Pyramid Mayor is
  // raised from the communal store's stock instead of hand-overs, so a mid-mission save points at objectives
  // that no longer exist.
  31: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 32 };
  },
  // v32 → v33 moved m2 to the 320 m map and rebuilt both temple works: the old hand-over objectives and the
  // 256 m unit and camera positions cannot be carried over.
  32: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm2_chavin') return null;
    return { ...save, version: 33 };
  },
  // v33 → v34 opened m1 with Áspero's Huaca before its act I enlargement (the new `aspero` site phase) and
  // replaced the Huaca visit with its provisioning and work turn: an m1 save cannot place its act I there.
  33: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 34 };
  },
  // v34 → v35 raised Caral's five smaller complexes one by one (their own work turns, `siteBuilds`) and left
  // the city's dwellings to the player: an m1 save in act III has the old automatic city.
  34: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 35 };
  },
  // v35 → v36 moved m3 to the 320 m map and rebuilt the Luna's works and exchange: the 256 m unit and camera
  // positions and the old hand-over objectives cannot be carried over.
  35: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay') return null;
    return { ...save, version: 36 };
  },
  // v36 → v37 put Caral's priest in the rites: the stage burial before the Mayor's walls is a new objective
  // between two turns, and an m1 save past the fill would never reach it.
  36: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 37 };
  },
  // v37 → v38 adds Caral's sacred-fire altar objective and the interregional fair before the drought: an m1
  // save past either point would never reach them.
  37: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 38 };
  },
  // v38 → v39 rebuilds m2 from the community up: the phases, objectives and the drainage canal are new, so an
  // old pilgrim-camp save cannot be placed in the new sequence.
  38: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm2_chavin') return null;
    return { ...save, version: 39 };
  },
  // v39 → v40 rebuilds m3 around the adobe economy, two phased huacas, the city and the workshops exchange:
  // its objectives and site phases are new, so a mid-mission save cannot be placed honestly.
  39: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay') return null;
    return { ...save, version: 40 };
  },
  // v40 → v41 rebuilds m4 on the 320 m map: Conchopata, the capital's sectors, the caravan supply and the
  // Cerro Baúl enclave replace the 256 m acts, so an old m4 save's coordinates and sequence cannot be placed.
  40: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm4_wari') return null;
    return { ...save, version: 41 };
  },
  // v41 → v42 rebuilds Tambotoco on the 320 m map, south-west to north-east: its coordinates, phases and
  // objective sequence are new, so a mid-mission save cannot be placed honestly.
  41: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_tambotoco') return null;
    return { ...save, version: 42 };
  },
  // v42 → v43 rebuilds Vilcabamba on the 320 m map with a depot economy and six site phases, and
  // m_cusco_1536 with the army depot economy, the documented Sacsayhuamán sequence and the regrouped
  // withdrawal: their coordinates, objectives and phases are new, so a mid-mission save cannot be
  // placed honestly.
  42: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_vilcabamba') return null;
    if (settings?.missionId === 'm_cusco_1536') return null;
    return { ...save, version: 43 };
  },
  // v43 → v44 rebuilds Yahuar Pampa's acts around the Carmenca posts and gate, the three Chanca approaches,
  // the camp assault and the depot rebuild of the House of the Sun: its objectives and site phases are new.
  43: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm5_yahuar_pampa') return null;
    return { ...save, version: 44 };
  },
  // v44 → v45 moves the civil war onto its own 320 m map (Curahuasi, the Cotabamba, Huanacu-pampa, the
  // ravine and the houses of Quiuipay) with new acts: its positions, objectives and site phases are new.
  44: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6b_guerra_civil') return null;
    return { ...save, version: 45 };
  },
  // v45 → v46 redesigns Yahuar Pampa: a timed preparation, columns to beat, the image of Uscovilca, the open
  // battle against the two sinchis and the spoils. Its objectives, tags and triggers are new.
  45: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm5_yahuar_pampa') return null;
    return { ...save, version: 46 };
  },
  // v46 → v47 rebuilds Moche's acts around the shared water, the El Niño rain, the three free workshops and
  // the sierra road: its objectives are new.
  46: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay') return null;
    return { ...save, version: 47 };
  },
  // v47 → v48 adds Moche's caravan rescue, which Act I's end opens: a save past that point could not finish it.
  47: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay') return null;
    return { ...save, version: 48 };
  },
  // v48 → v49 turns Moche into a living city: its goals, workshops and raids are new.
  48: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm3_moche_recuay') return null;
    return { ...save, version: 49 };
  },
  // v49 → v50 turns Caral into a living city: an m1 save past the Mayor's walls would never receive the
  // families and workshops that the fire offering now waits for.
  49: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm1_caral') return null;
    return { ...save, version: 50 };
  },
  // v50 → v51 turns Chavín into a living city: an m2 save past Act II's opening would never receive the dwellings,
  // workshops and visitors that its later works now wait for.
  50: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm2_chavin') return null;
    return { ...save, version: 51 };
  },
  // v51 → v52 turns Wari into a living city: an m4 save would keep goals that no longer exist and never receive
  // the dwellings, the workshops and the bonds of its centres.
  51: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm4_wari') return null;
    return { ...save, version: 52 };
  },
  // v52 → v53 moves La Guerra del Norte to its own four valleys, with other acts: an m6 save would stand on ground
  // that is no longer there.
  52: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6_chimu_inca') return null;
    return { ...save, version: 53 };
  },
  // v53 → v54 sets those valleys apart on a 400 m map, with a pause before each fight: the ground moves again.
  53: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6_chimu_inca') return null;
    return { ...save, version: 54 };
  },
  // v54 → v55 rewrites La Guerra Civil in five acts on a deeper ravine: an old save's goals no longer exist.
  54: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm6b_guerra_civil') return null;
    return { ...save, version: 55 };
  },
  // v55 → v56 rewrites Los hijos de Tambotoco in five acts and moves its canchas: an old save's goals no longer exist.
  55: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_tambotoco') return null;
    return { ...save, version: 56 };
  },
  // v56 → v57 rewrites Yahuar Pampa in five acts: an old save's goals no longer exist.
  56: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm5_yahuar_pampa') return null;
    return { ...save, version: 57 };
  },
  // v57 → v58 rewrites El cerco de Lima in five acts on its own 320 m valley: an old save's goals no longer exist.
  57: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_lima_1821') return null;
    return { ...save, version: 58 };
  },
  // v58 → v59 rewrites El último bastión in five acts and lays its covered way: an old save's goals no longer exist.
  58: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_real_felipe') return null;
    return { ...save, version: 59 };
  },
  // v59 → v60 rewrites La Gran Rebelión in five acts on its own 320 m valley: an old save's goals no longer exist.
  59: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm7_tupac_amaru') return null;
    return { ...save, version: 60 };
  },
  // v60 → v61 rewrites La Junta del Cusco in five acts on its own 320 m valley: an old save's goals no longer exist.
  60: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_junta_cusco') return null;
    return { ...save, version: 61 };
  },
  // v61 → v62 rewrites Los reductos in five acts on its own 320 m plain: an old save's goals no longer exist.
  61: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_miraflores') return null;
    return { ...save, version: 62 };
  },
  // v62 → v63 rewrites La quebrada in five acts on its own 320 m valley: an old save's goals no longer exist.
  62: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_tarapaca') return null;
    return { ...save, version: 63 };
  },
  // v63 → v64 rewrites El brujo de los Andes in five acts on its own 320 m valley: an old save's goals no longer exist.
  63: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_brena') return null;
    return { ...save, version: 64 };
  },
  // v64 → v65 rewrites La Defensa de Arica in five acts on its own 320 m plaza: an old save's goals no longer exist.
  64: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm9_guerra_pacifico') return null;
    return { ...save, version: 65 };
  },
  // v65 → v66 rebuilt La Independencia into five acts on its own 320 m map: a mid-mission save points at objectives
  // and ground that no longer exist.
  65: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm8_independencia') return null;
    return { ...save, version: 66 };
  },
  // Cusco en llamas in five acts, with Ollantaytambo on its own map: none of the old goals is left.
  66: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_cusco_1536') return null;
    return { ...save, version: 67 };
  },
  // La Ciudad de los Reyes in five acts on its own 320 m valley: neither the ground nor the goals are the same.
  67: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_lima') return null;
    return { ...save, version: 68 };
  },
  // El último Inca in five acts on its own road, from Cuyauchaca to the river: ground, goals and people are new.
  68: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_vilcabamba') return null;
    return { ...save, version: 69 };
  },
  // Los reductos opens with the works of December: its goals were renumbered and Cáceres arrives in Act II.
  69: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_miraflores') return null;
    return { ...save, version: 70 };
  },
  // Arica opens with the Unión in March: the answer of June moved to Act II and its goals were renamed.
  70: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm9_guerra_pacifico') return null;
    return { ...save, version: 71 };
  },
  // El brujo de los Andes: two more villages on its ground, and an Act II with other goals and another captain.
  71: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_brena') return null;
    return { ...save, version: 72 };
  },
  // La quebrada de Tarapacá: the cuesta of Pachica on its ground, and a night with other goals.
  72: (save) => {
    const settings = save.settings as { missionId?: unknown } | undefined;
    if (settings?.missionId === 'm_tarapaca') return null;
    return { ...save, version: 73 };
  },
};

export type MigrationResult =
  | { status: 'current' | 'migrated'; save: Snapshot; from: number }
  | { status: 'too-old' | 'too-new' | 'invalid'; from: number | null };

export function migrateSave(raw: unknown): MigrationResult {
  if (!raw || typeof raw !== 'object' || typeof (raw as { version?: unknown }).version !== 'number') {
    return { status: 'invalid', from: null };
  }
  let save = raw as Snapshot;
  const from = save.version;
  if (from > SAVE_VERSION) return { status: 'too-new', from };
  if (from === SAVE_VERSION) return { status: 'current', save, from };
  if (from < OLDEST_MIGRATABLE_VERSION) return { status: 'too-old', from };
  while (save.version < SAVE_VERSION) {
    const step = STEPS[save.version];
    const next = step ? step(save) : null;
    if (!next) return { status: 'too-old', from };
    save = next;
  }
  return { status: 'migrated', save, from };
}

/** Every version between the oldest migratable one and the current has a step (tests assert it). */
export function missingMigrationSteps(): number[] {
  const missing: number[] = [];
  for (let v = OLDEST_MIGRATABLE_VERSION; v < SAVE_VERSION; v++) if (!STEPS[v]) missing.push(v);
  return missing;
}
