import { QUIPAIPAN_CUSCO, QUIPAIPAN_FIELD } from '../src/model/defs/quipaipanCamp';
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { tutorialForMission } from '../src/campaign/defs/tutorials';
import { AUTHORED_SITES, LIMA_SITE_ORIGIN, getAuthoredSite, isLatePeriod } from '../src/model/defs/sites';
import { sampleAuthoredGround } from '../src/model/defs/authoredTerrain';
import { MOCHE_COMPOSITION_SCALE, mocheTransectLength } from '../src/model/defs/mocheSite';
import { WARI_COMPOSITION_SCALE } from '../src/model/defs/wariSite';
import { CHANCA_COMPOSITION_SCALE, YAHUAR_STRETCH } from '../src/model/defs/chancaSite';
import { CHIMU_COMPOSITION_SCALE } from '../src/model/defs/chimuSite';
import { CUSCO_INCA_COMPOSITION_SCALE } from '../src/model/defs/cuscoIncaSite';
import { INDEPENDENCE_COMPOSITION_SCALE } from '../src/model/defs/independenceSite';
import { COLONIAL_KIT_FOOTPRINTS, colonialLayoutAt } from '../src/model/defs/colonialCity';
import { LIMA_COLONIAL } from '../src/model/defs/colonialLayout';
import { citySkirtBlockers } from '../src/model/defs/cityFabric';

describe('authored campaign sites', () => {
  it('resolves every site referenced by a mission layout', () => {
    for (const mission of MISSIONS) {
      const id = mission.layout?.site?.id;
      if (!id) continue;
      expect(getAuthoredSite(id), `${mission.id} references an unknown site`).toBeDefined();
    }
  });

  it('keeps Caral on its source-backed transform, terrain and collision data', () => {
    const caral = getAuthoredSite('caral_site')!;
    expect(caral.scale).toBe(0.25);
    // The city sits on the east of the Supe transect (former 192 m layout shifted 64 m east), authored on
    // 256 m and stretched onto the 320 m map.
    expect(caral.anchor).toEqual({ x: 205, z: 37.5 });
    expect(caral.heightField?.worldSize).toBe(320);
    // 1.25 m per texel: the paint follows the gullies and crests of the eroded hills.
    expect(caral.heightField?.ground?.size).toBe(256);
    expect(caral.heritageProxies.map((p) => p.id)).toContain('caral_pyramid_mayor');
    expect(caral.buildKeepout.length).toBe(4);
    // The city in use (architecture kit) blocks through its own house footprints, not the hidden ruins.
    expect(caral.wallCollision.meshPatterns).toEqual([]);
    expect(caral.terrain.palette).toBe('caral');
    expect(caral.environs?.valley).toBe('caral');
  });

  it('gives the Chavín, Moche and Wari sites their own authored heightfields', () => {
    const chavin = getAuthoredSite('chavin_site')!;
    expect(chavin.heightField?.worldSize, 'chavin_site heightfield world size').toBe(320);
    expect(chavin.heightField?.size, 'chavin_site heightfield sample grid').toBe(257);
    expect(chavin.heightField?.ground?.size, 'chavin_site painted ground grid').toBe(128);
    const moche = getAuthoredSite('moche_site')!;
    expect(moche.heightField?.worldSize, 'moche_site heightfield world size').toBe(320);
    expect(moche.heightField?.size, 'moche_site heightfield sample grid').toBe(257);
    expect(moche.heightField?.ground?.size, 'moche_site painted ground grid').toBe(128);
    expect(moche.heightField?.heights.length, 'moche_site heightfield samples').toBe(257 * 257);
    const wari = getAuthoredSite('wari_site')!;
    expect(wari.heightField?.worldSize, 'wari_site heightfield world size').toBe(320);
    expect(wari.heightField?.size, 'wari_site heightfield sample grid').toBe(257);
    expect(wari.heightField?.ground?.size, 'wari_site painted ground grid').toBe(128);
    expect(wari.heightField?.heights.length, 'wari_site heightfield samples').toBe(257 * 257);
  });

  it('keeps Yahuar Pampa on its authored Chanca site and heightfield', () => {
    const site = getAuthoredSite('chanca_site')!;
    expect(site.scale).toBeCloseTo(0.7 * CHANCA_COMPOSITION_SCALE, 3);
    // Mirrored east-west (the Chancas came from the west): x 112.4 in the authored 160 m frame becomes 47.6,
    // then the 320 m pilot stretches the 256 m map by YAHUAR_STRETCH.
    expect(site.anchor.x).toBeCloseTo((160 - 112.4) * CHANCA_COMPOSITION_SCALE * YAHUAR_STRETCH, 3);
    expect(site.anchor.z).toBeCloseTo(60.8 * CHANCA_COMPOSITION_SCALE * YAHUAR_STRETCH, 3);
    expect(site.heightField?.worldSize).toBe(320);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heightField?.ground?.weights.length).toBe(128 * 128 * 4);
    const painted = sampleAuthoredGround(site.heightField!, site.anchor.x, site.anchor.z)!;
    expect(painted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(painted[1], 'the pucará terrace is painted dirt').toBeGreaterThan(0.2);
    const pampa = sampleAuthoredGround(site.heightField!, 40 * YAHUAR_STRETCH, 140 * YAHUAR_STRETCH)!;
    expect(pampa[0], 'the pampa is painted grass').toBeGreaterThan(0.2);
    const ridge = sampleAuthoredGround(site.heightField!, 12 * YAHUAR_STRETCH, 20 * YAHUAR_STRETCH)!;
    expect(ridge[3], 'the Andean ridges are painted rock').toBeGreaterThan(0.35);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['chanca_pucara', 'cusco_inticancha', 'yahuar_carmenca']);
    expect(site.heritageProxies[0]?.w).toBeCloseTo(22, 3);
    expect(site.walkableCorridor?.width).toBeCloseTo(12.8, 3);
    const mission = MISSIONS.find((m) => m.id === 'm5_yahuar_pampa')!;
    expect(mission.layout?.site?.id).toBe('chanca_site');
  });

  it('keeps the Chimú mission on its authored site and heightfield', () => {
    const site = getAuthoredSite('chimu_site')!;
    expect(site.scale).toBeCloseTo(0.7 * CHIMU_COMPOSITION_SCALE, 3);
    // The anchor is the walkable plaza point south of the platform, not the platform centre.
    expect(site.anchor.x).toBeCloseTo(142.8 * CHIMU_COMPOSITION_SCALE, 3);
    expect(site.anchor.z).toBeCloseTo(86.667 + 4.5, 3);
    expect(site.heightField?.worldSize).toBe(256);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heightField?.ground?.weights.length).toBe(128 * 128 * 4);
    const painted = sampleAuthoredGround(site.heightField!, site.anchor.x, site.anchor.z)!;
    expect(painted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(painted[1], 'the Chan Chan terrace is painted dirt').toBeGreaterThan(0.2);
    // The beach above the surf (the seabed under the waterline is painted dark, as Moche's).
    const beachSand = Math.max(
      ...Array.from({ length: 16 }, (_, i) => sampleAuthoredGround(site.heightField!, 20 + i * 1.5, 128)![2]),
    );
    expect(beachSand, 'the Pacific shore is painted sand').toBeGreaterThan(0.6);
    // Only the canal's plots and the wachaques behind the beach are green; the plain is desert.
    const greenest = (x0: number, z0: number, x1: number, z1: number) => {
      let best = 0;
      for (let x = x0; x <= x1; x += 2) {
        for (let z = z0; z <= z1; z += 2) best = Math.max(best, sampleAuthoredGround(site.heightField!, x, z)![0]);
      }
      return best;
    };
    expect(greenest(90, 116, 200, 140), 'the canal waters its plots').toBeGreaterThan(0.6);
    expect(greenest(36, 64, 60, 140), 'the wachaques are green').toBeGreaterThan(0.6);
    const desert = sampleAuthoredGround(site.heightField!, 150, 40)!;
    expect(desert[0], 'the open plain is desert').toBeLessThan(0.1);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['chimu_compound', 'chimu_tambo']);
    expect(site.heritageProxies[0]?.w).toBeCloseTo(24, 3);
    expect(site.walkableCorridor?.width).toBeCloseTo(10.667, 3);
    const mission = MISSIONS.find((m) => m.id === 'm6_chimu_inca')!;
    expect(mission.layout?.site?.id).toBe('chimu_site');
  });

  it('keeps the colonial mission on its authored site and heightfield', () => {
    const site = getAuthoredSite('colonial_site')!;
    expect(site.scale).toBeCloseTo(0.8667, 3);
    // The field is mirrored east-west so Cusco lies north-west of Tinta: x 134.8 becomes 192 - 134.8.
    expect(site.anchor.x).toBeCloseTo(76.267, 3);
    expect(site.anchor.z).toBeCloseTo(97.333, 3);
    expect(site.heightField?.worldSize).toBe(256);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heightField?.ground?.weights.length).toBe(128 * 128 * 4);
    const painted = sampleAuthoredGround(site.heightField!, site.anchor.x, site.anchor.z)!;
    expect(painted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(painted[1], 'the Cusco plaza is painted dirt').toBeGreaterThan(0.2);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['colonial_church', 'tupac_viveres', 'tupac_trincheras']);
    expect(site.heritageProxies[0]?.w).toBeCloseTo(25, 3);
    expect(site.heritageProxies[0]?.d).toBeCloseTo(13.5, 3);
    expect(site.heritageProxies[0]?.h).toBeCloseTo(15, 3);
    expect(site.walkableCorridor?.width).toBeCloseTo(10.667, 3);
    const mission = MISSIONS.find((m) => m.id === 'm7_tupac_amaru')!;
    expect(mission.layout?.site?.id).toBe('colonial_site');
  });

  it('keeps the independence mission on its authored site and heightfield', () => {
    const site = getAuthoredSite('independence_site')!;
    expect(site.scale).toBeCloseTo(0.65 * INDEPENDENCE_COMPOSITION_SCALE, 3);
    expect(site.anchor.x).toBeCloseTo(134.8 * INDEPENDENCE_COMPOSITION_SCALE, 3);
    // The field is mirrored north-south so Ayacucho lies south-east of Junín: z 71 becomes 192 - 71.
    expect(site.anchor.z).toBeCloseTo(121 * INDEPENDENCE_COMPOSITION_SCALE, 3);
    expect(site.heightField?.worldSize).toBe(256);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heightField?.ground?.weights.length).toBe(128 * 128 * 4);
    const painted = sampleAuthoredGround(site.heightField!, site.anchor.x, site.anchor.z)!;
    expect(painted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(painted[1], 'the Ayacucho terrace is painted dirt').toBeGreaterThan(0.2);
    const pampa = sampleAuthoredGround(site.heightField!, 80, 60)!;
    expect(pampa[0], 'the high pampa is painted grass').toBeGreaterThan(0.2);
    const ridge = sampleAuthoredGround(site.heightField!, 12 * YAHUAR_STRETCH, 20 * YAHUAR_STRETCH)!;
    expect(ridge[3], 'the Andean ridges are painted rock').toBeGreaterThan(0.35);
    // The chapel, then the army's rations (Act I) and the bivouac on the pampa (Act III).
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['independence_chapel', 'rancas_viveres', 'quinua_vivac']);
    expect(site.heritageProxies[0]?.w).toBeCloseTo(14.8, 3);
    expect(site.heritageProxies[0]?.d).toBeCloseTo(9.3, 3);
    expect(site.heritageProxies[0]?.h).toBeCloseTo(11.6, 3);
    expect(site.heritageProxies[0]?.z).toBeCloseTo(site.anchor.z - 12.2, 3);
    expect(site.style).toBe('independence');
    expect(site.simulationCollision).toBe(true);
    expect(site.walkableCorridor?.width).toBeCloseTo(10.667, 3);
    const mission = MISSIONS.find((m) => m.id === 'm8_independencia')!;
    expect(mission.layout?.site?.id).toBe('independence_site');
  });

  it('keeps Lima on its own 256 m coast transect and the Plaza Mayor', () => {
    const site = getAuthoredSite('lima_site')!;
    expect(site.scale).toBe(0.65);
    expect(site.anchor).toEqual({ x: 90, z: 150 });
    expect(site.heightField?.worldSize).toBe(256);
    expect(site.heightField?.size).toBe(129);
    expect(site.heightField?.ground?.size).toBe(128);
    // The 1821 siege battery is only pickable from its works phase on, which the founding never reaches.
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['lima_plaza', 'lima_bateria_callao']);
    expect(site.heritageSince).toEqual({ lima_bateria_callao: 'sitio_obras' });
    expect(site.style).toBe('colonial');
    expect(site.phases?.phases).toEqual(['traza', 'obras', 'ciudad', 'sitio_obras', 'sitio']);
    expect(site.phases?.initial).toBe('traza');
    expect(site.modelSince).toBe('ciudad');
    // The kit's plaza frontage and its two residential manzanas go up after Act I's work turn (as works that
    // already block) and stand in Act II; the procedural houses behind the cathedral are always there.
    const solid = colonialLayoutAt(LIMA_SITE_ORIGIN, 'ciudad').filter((p) => COLONIAL_KIT_FOOTPRINTS[p.asset]);
    const skirt = citySkirtBlockers('lima_site');
    const phased = solid.length + LIMA_COLONIAL.houses.length + skirt.filter((b) => b.since === 'ciudad').length;
    expect(site.blockers.filter((b) => b.since === 'ciudad' || b.since === 'obras').length).toBe(phased);
    expect(site.blockers.filter((b) => b.since === 'obras').length).toBe(14);
    // Plus the 1821 siege works, which block only in the phases the founding never reaches.
    const siege = site.blockers.filter((b) => b.since === 'sitio_obras' || b.since === 'sitio');
    expect(siege).toHaveLength(6);
    expect(site.blockers.length).toBe(phased + skirt.filter((b) => !b.since).length + siege.length);
    const mission = MISSIONS.find((m) => m.id === 'm_lima')!;
    expect(mission.layout?.site?.id).toBe('lima_site');
  });

  it('keeps Tambotoco on its own 320 m transect and the Huanacaure huaca', () => {
    const site = getAuthoredSite('tambotoco_site')!;
    expect(site.scale).toBe(0.7);
    expect(site.anchor).toEqual({ x: 170, z: 170 });
    expect(site.heightField?.worldSize).toBe(320);
    expect(site.heightField?.size).toBe(321);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heightField?.river?.halfWidth).toBe(3.5);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['tambotoco_huanacaure', 'tambotoco_inticancha']);
    expect(site.walkableCorridor?.width).toBe(8);
    expect(site.modelName).toBe('ayllu_site');
    expect(site.phases?.phases).toEqual([
      'cave',
      'tambo',
      'huanacaure',
      'inticancha',
      'cancha_q',
      'cancha_ch',
      'cancha_s',
      'cancha_y',
      'fundada',
    ]);
    expect(site.phases?.initial).toBe('cave');
    expect(site.openingHeight).toBe(30);
    expect(site.blockers.filter((b) => b.since === 'cancha_q')).toHaveLength(3);
    expect(site.blockers.filter((b) => b.since === 'cancha_ch')).toHaveLength(3);
    expect(site.blockers.filter((b) => b.since === 'cancha_s')).toHaveLength(3);
    expect(site.blockers.filter((b) => b.since === 'cancha_y')).toHaveLength(3);
    const mission = MISSIONS.find((m) => m.id === 'm_tambotoco')!;
    expect(mission.layout?.site?.id).toBe('tambotoco_site');
  });

  it('keeps La Junta del Cusco on its own 256 m transect and the colonial cabildo', () => {
    const site = getAuthoredSite('cusco_junta_site')!;
    expect(site.scale).toBe(0.65);
    expect(site.anchor).toEqual({ x: 72, z: 58 });
    expect(site.heightField?.worldSize).toBe(256);
    expect(site.heightField?.size).toBe(257);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heightField?.river?.halfWidth).toBe(4.5);
    expect(site.heritageProxies.map((p) => p.id)).toEqual([
      'colonial_church',
      'cusco_cabildo_1814',
      'junta_viveres',
      'junta_bateria',
    ]);
    expect(site.walkableCorridor?.width).toBe(8);
    expect(site.style).toBe('colonial');
    const mission = MISSIONS.find((m) => m.id === 'm_junta_cusco')!;
    expect(mission.layout?.site?.id).toBe('cusco_junta_site');
  });

  it('keeps the Inca civil war on its authored Cusco site and mission heightfield', () => {
    const site = getAuthoredSite('cusco_inca_site')!;
    expect(site.scale).toBeCloseTo(0.7 * CUSCO_INCA_COMPOSITION_SCALE, 3);
    expect(site.anchor.x).toBeCloseTo(124.8 * CUSCO_INCA_COMPOSITION_SCALE, 3);
    expect(site.anchor.z).toBeCloseTo(130.6 * CUSCO_INCA_COMPOSITION_SCALE, 3);
    // Both missions on this site supply their own field: the site itself no longer carries one.
    expect(site.heightField).toBeUndefined();
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['cusco_ushnu', 'cusco_qollqas', 'cusco_pircas']);
    // The pick volume matches the drawn 3/4 ushnu (15.2 x 11.4 m), not the old full-size footprint.
    expect(site.heritageProxies[0]?.w).toBeCloseTo(15.2, 3);
    expect(site.heritageProxies[0]?.d).toBeCloseTo(11.4, 3);
    expect(site.heritageProxies[0]?.h).toBeCloseTo(5.2, 3);
    expect(site.walkableCorridor?.width).toBeCloseTo(10.667, 3);

    const quipaipan = MISSIONS.find((m) => m.id === 'm6b_guerra_civil')!;
    // m6b draws the same city under its own id, with the army's works by phase.
    expect(quipaipan.layout?.site?.id).toBe('quipaipan_site');
    const own = getAuthoredSite('quipaipan_site')!;
    // The same composition moved as a whole to the north-east of the 320 m map, at its own scale.
    expect(own.anchor).toEqual(QUIPAIPAN_CUSCO);
    expect(own.scale).toBeCloseTo(site.scale, 6);
    expect(own.heritageProxies.map((p) => p.id)).toEqual(['cusco_ushnu', 'quipaipan_qollqas', 'quiuipay']);
    const pampaField = quipaipan.layout!.site!.heightField!;
    expect(pampaField.worldSize).toBe(320);
    expect(pampaField.ground?.size).toBe(128);
    expect(pampaField.ground?.weights.length).toBe(128 * 128 * 4);
    const pampa = sampleAuthoredGround(pampaField, QUIPAIPAN_FIELD.x, QUIPAIPAN_FIELD.z)!;
    expect(pampa.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(pampa[0], 'Huanacu-pampa is painted grass').toBeGreaterThan(0.5);
    const bed = sampleAuthoredGround(pampaField, 104, 280)!;
    expect(bed[2], 'the Cotabamba runs over cobbles').toBeGreaterThan(0.35);
    // The Caral look: regional ground variants and rocks from the eroded relief (build_quipaipan_heightmap.py).
    expect(pampaField.ground?.variant?.length).toBe(128 * 128 * 4);
    expect(pampaField.rocks?.length).toBeGreaterThan(6 * 100);
    expect(own.terrain?.flatNormals).toBe(false);

    const cusco = MISSIONS.find((m) => m.id === 'm_cusco_1536')!;
    const cityField = cusco.layout!.site!.heightField!;
    expect(cityField.ground?.size).toBe(128);
    const plaza = sampleAuthoredGround(cityField, site.anchor.x, site.anchor.z)!;
    expect(plaza[1], 'the Cusco basin is painted dirt').toBeGreaterThan(0.5);
    const sacsay = sampleAuthoredGround(cityField, 158, 141)!;
    expect(sacsay[3], 'Sacsayhuamán is painted rock').toBeGreaterThan(0.35);
  });

  it('keeps the Arica mission on its authored port site and heightfield', () => {
    const site = getAuthoredSite('arica_site')!;
    expect(site.scale).toBeCloseTo(1.0667, 3);
    expect(site.anchor.x).toBeCloseTo(179.733, 3);
    expect(site.anchor.z).toBeCloseTo(97.333, 3);
    expect(site.heightField?.worldSize).toBe(256);
    expect(site.heightField?.ground?.size).toBe(128);
    expect(site.heritageProxies.map((p) => p.id)).toEqual(['arica_battery', 'arica_fuertes', 'arica_morro']);
    expect(site.heritageProxies[0]?.x).toBeCloseTo(site.anchor.x - 7, 3);
    expect(site.heritageProxies[0]?.w).toBeCloseTo(8, 3);
    expect(site.heritageProxies[0]?.d).toBeCloseTo(13.333, 3);
    expect(site.heritageProxies[0]?.h).toBeCloseTo(6, 3);
    expect(site.style).toBe('republic');
    expect(site.simulationCollision).toBe(true);
    expect(site.walkableCorridor?.width).toBeCloseTo(10.667, 3);
    const mission = MISSIONS.find((m) => m.id === 'm9_guerra_pacifico')!;
    expect(mission.layout?.site?.id).toBe('arica_site');
  });

  it('keeps Moche on its authored site and canal layout', () => {
    const moche = getAuthoredSite('moche_site')!;
    expect(moche.scale).toBeCloseTo(0.25 * MOCHE_COMPOSITION_SCALE, 3);
    expect(moche.anchor.x).toBeCloseTo(123 * MOCHE_COMPOSITION_SCALE, 3);
    expect(moche.anchor.z).toBeCloseTo(81 * MOCHE_COMPOSITION_SCALE, 3);
    expect(moche.heightField?.ground?.weights.length).toBe(128 * 128 * 4);
    const painted = sampleAuthoredGround(moche.heightField!, moche.anchor.x, moche.anchor.z)!;
    expect(painted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(painted[1], 'the huacas terrace is painted dirt').toBeGreaterThan(0.2);
    // The former 256 m sample points stretch with the 320 m map.
    const at = (x: number, z: number) => ({ x: mocheTransectLength(x), z: mocheTransectLength(z) });
    // The dry beach above the waterline (the sea bed under the water is painted dark, as in Caral).
    const beachAt = at(32, 128);
    const beach = sampleAuthoredGround(moche.heightField!, beachAt.x, beachAt.z)!;
    expect(beach[2], 'the Pacific shore is painted sand').toBeGreaterThan(0.6);
    // The irrigated valley is a grid of plots with earth borders and fallow plots: on average it is grass,
    // while the desert plain around the huacas is not.
    const meanGrass = (x0: number, z0: number) => {
      let sum = 0;
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++)
          sum += sampleAuthoredGround(
            moche.heightField!,
            x0 + mocheTransectLength(i * 5),
            z0 + mocheTransectLength(j * 5),
          )![0];
      return sum / 25;
    };
    const valley = at(70, 90);
    const desert = at(150, 135);
    expect(meanGrass(valley.x, valley.z), 'the irrigated valley is painted grass').toBeGreaterThan(0.4);
    expect(meanGrass(desert.x, desert.z), 'the desert plain south of the huacas').toBeLessThan(0.1);
    expect(moche.heritageProxies.map((p) => p.id)).toEqual([
      'moche_huaca_sol',
      'moche_huaca_luna',
      'moche_templo_nuevo',
      'moche_plaza',
      'moche_frisos',
      'moche_nucleo_urbano',
      'moche_adobes',
    ]);
    expect(moche.heritageProxies[0]?.w).toBeCloseTo(30, 3);
    expect(moche.phases?.initial).toBe('old_temple');
    expect(moche.blockers.length).toBeGreaterThanOrEqual(8);
    expect(moche.walkableCorridor?.width).toBeCloseTo(13.333, 3);
    const mission = MISSIONS.find((m) => m.id === 'm3_moche_recuay')!;
    expect(mission.layout?.site?.id).toBe('moche_site');
    expect(mission.layout?.canal?.heritageId).toBe('moche_canal');
  });

  it('keeps Wari on its authored site and network layout', () => {
    const wari = getAuthoredSite('wari_site')!;
    expect(wari.scale).toBeCloseTo(0.25 * WARI_COMPOSITION_SCALE, 3);
    // The anchor frames the capital's kit composition, in world metres on the 320 m map.
    expect(wari.anchor.x).toBeCloseTo(179.167, 3);
    expect(wari.anchor.z).toBeCloseTo(144, 3);
    expect(wari.heritageProxies.map((p) => p.id)).toEqual([
      'wari_templo_d',
      'wari_plaza',
      'wari_galeria',
      'wari_mural',
      'wari_moraduchayuq',
      'wari_cheqo_wasi',
      'wari_conchopata_d',
      'wari_cerro_baul',
      'wari_tiahuanaco_sector',
    ]);
    expect(wari.heritageProxies[0]?.w).toBeCloseTo(21, 3);
    expect(wari.phases?.phases).toEqual(['capital', 'patio_works', 'patio_groups', 'in_use', 'frontier', 'late']);
    expect(wari.blockers.length).toBeGreaterThanOrEqual(20);
    expect(wari.walkableCorridor?.width).toBeCloseTo(13.333, 3);
    const painted = sampleAuthoredGround(wari.heightField!, wari.anchor.x, wari.anchor.z)!;
    expect(painted.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 2);
    expect(painted[1], 'the Wari complex is painted dirt').toBeGreaterThan(0.2);
    const basin = sampleAuthoredGround(wari.heightField!, 110, 180)!;
    expect(basin[0], 'the Ayacucho basin is painted grass').toBeGreaterThan(0.2);
    const ridge = sampleAuthoredGround(wari.heightField!, 12, 12)!;
    expect(ridge[3], 'the highland ridges are painted rock').toBeGreaterThan(0.3);
    const mission = MISSIONS.find((m) => m.id === 'm4_wari')!;
    expect(mission.layout?.site?.id).toBe('wari_site');
    expect(mission.objectives.find((o) => o.id === 'a3_red')?.kind).toBe('network');
  });

  it('does not resolve a missing site id', () => {
    expect(getAuthoredSite(null)).toBeUndefined();
    expect(getAuthoredSite(undefined)).toBeUndefined();
  });

  it('gives the first mission a stable, serializable tutorial definition', () => {
    const tutorial = tutorialForMission('m1_caral');
    expect(tutorial?.steps.map((s) => s.id)).toEqual([
      'select',
      'coast',
      'house',
      'cane',
      'huaca',
      'valley',
      'farm',
      'canal',
      'storage',
      'nets',
      'trade',
      'homes',
      'pyramid',
      'works',
      'shicras',
      'altar',
      'priest',
      'planning',
      'workshops',
      'complexes',
      'fire',
      'fair',
    ]);
    expect(tutorialForMission('m2_chavin')?.steps.map((s) => s.id)).toEqual([
      'site',
      'depot',
      'stone',
      'mound',
      'chacras',
      'homes',
      'water',
      'gallery',
      'workshops',
      'plaza',
      'visitors',
      'bone',
      'lanzon',
      'patios',
      'offering',
    ]);
    expect(tutorialForMission('m3_moche_recuay')?.steps.map((s) => s.id)).toEqual([
      'canal',
      'reparto',
      'rescate',
      'ciudad',
      'lluvia',
      'luna',
      'talleres',
      'ruta',
      'sol',
      'batalla',
      'renovacion',
    ]);
    expect(tutorialForMission('m4_wari')?.steps.map((s) => s.id)).toEqual([
      'andenes',
      'canal',
      'homes',
      'talleres',
      'obra',
      'sector',
      'banquete',
      'network',
      'caravana',
      'drought',
      'frontier',
      'feast',
    ]);
  });

  it('marks only the Caral drought as the site late period', () => {
    expect(isLatePeriod('caral_site', { drought: 1 })).toBe(true);
    expect(isLatePeriod('caral_site', { drought: 0.1 })).toBe(true);
    expect(isLatePeriod('caral_site', { wet_season: 1 })).toBe(false);
    expect(isLatePeriod('caral_site', {})).toBe(false);
    expect(isLatePeriod('chavin_site', { drought: 1 })).toBe(false);
    expect(isLatePeriod(undefined, { drought: 1 })).toBe(false);
  });

  it('registers sites with unique ids and sensible defaults', () => {
    for (const [id, site] of Object.entries(AUTHORED_SITES)) {
      expect(site.id).toBe(id);
      expect(site.label.trim().length).toBeGreaterThan(0);
      expect(site.scale).toBeGreaterThan(0);
      expect(site.cameraHeight).toBeGreaterThan(0);
      expect(site.pathCellSize).toBeGreaterThan(0);
    }
  });
});
