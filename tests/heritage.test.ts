import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { HERITAGE_BUILDINGS, getHeritageBuilding } from '../src/model/defs/heritage';

describe('campaign heritage buildings', () => {
  it('registers every modular Caral structure with a stable id', () => {
    const ids = Object.keys(HERITAGE_BUILDINGS);
    expect(ids).toEqual([
      'aspero_huaca_idolos',
      'caral_lurihuasi',
      'caral_pyramid_mayor',
      'caral_pyramid_central',
      'caral_pyramid_quarry',
      'caral_pyramid_lesser',
      'caral_pyramid_gallery',
      'caral_pyramid_huanca',
      'caral_canal',
      'caral_anfiteatro',
      'chavin_plaza_circular',
      'chavin_edificio_a',
      'chavin_edificio_b',
      'chavin_portada',
      'chavin_galeria',
      'chavin_canal',
      'moche_huaca_sol',
      'moche_huaca_luna',
      'moche_templo_nuevo',
      'moche_plaza',
      'moche_frisos',
      'moche_nucleo_urbano',
      'moche_adobes',
      'wari_templo_d',
      'wari_plaza',
      'wari_galeria',
      'wari_mural',
      'wari_moraduchayuq',
      'wari_cheqo_wasi',
      'wari_conchopata_d',
      'wari_cerro_baul',
      'wari_tiahuanaco_sector',
      'wari_canal',
      'moche_canal',
      'chanca_pucara',
      'cusco_inticancha',
      'yahuar_carmenca',
      'chimu_compound',
      'chimu_canal',
      'chimu_paramonga',
      'colonial_church',
      'cusco_cabildo_1814',
      'cusco_catedral',
      'independence_chapel',
      'arica_battery',
      'cusco_ushnu',
      'quipaipan_qollqas',
      'quiuipay',
      'tambotoco_huanacaure',
      'lima_plaza',
      'suntur_huasi',
      'sacsayhuaman',
      'ollantaytambo',
      'vilcabamba_galgas',
      'vilcabamba_casa_inca',
      'tupac_viveres',
      'tupac_obraje',
      'tupac_muro',
      'junta_cuartel',
      'junta_fundicion',
      'lima_bateria_callao',
      'rancas_viveres',
      'quinua_vivac',
      'bellavista_bateria',
      'callao_bateria_avanzada',
      'tarapaca_visagra',
      'tarapaca_san_lorenzo',
      'miraflores_reducto',
      'brena_galgas',
      'brena_puente',
      'brena_concepcion',
      'arica_fuertes',
      'arica_morro',
      'tambotoco_acequia',
      'tambotoco_inticancha',
    ]);
    for (const id of ids) {
      expect(HERITAGE_BUILDINGS[id as keyof typeof HERITAGE_BUILDINGS].id).toBe(id);
    }
  });

  it('keeps every citation resolvable in the repository', () => {
    for (const record of Object.values(HERITAGE_BUILDINGS)) {
      expect(record.sources.length).toBeGreaterThan(0);
      for (const source of record.sources) {
        expect(source.startsWith('docs/historia/'), source).toBe(true);
        expect(fs.existsSync(source), source).toBe(true);
      }
    }
  });

  it('keeps the Chavín offering as a mission deliver goal, not a silver field-card action', () => {
    // The mission hands over food through the active delivery button; the temple card has no generic
    // silver offer (silver is not documented as an offering).
    expect(HERITAGE_BUILDINGS.chavin_edificio_b.operation).toBeUndefined();
    expect(HERITAGE_BUILDINGS.chavin_edificio_b.operationResource).toBeUndefined();
  });

  it('keeps the Moche exchange at the urban core, not the temple, and the canal actions', () => {
    expect(HERITAGE_BUILDINGS.moche_huaca_luna.operation).toBeUndefined();
    expect(HERITAGE_BUILDINGS.moche_huaca_luna.operationResource).toBeUndefined();
    expect(HERITAGE_BUILDINGS.moche_nucleo_urbano.role).toContain('intercambio');
    expect(HERITAGE_BUILDINGS.moche_canal.operation).toBe('toggle-canal');
    expect(HERITAGE_BUILDINGS.chimu_canal.operation).toBe('toggle-canal');
  });

  it('distinguishes the documented hero structures from plausible readings', () => {
    expect(HERITAGE_BUILDINGS.caral_pyramid_mayor.confidence).toContain('documentado');
    expect(HERITAGE_BUILDINGS.caral_anfiteatro.confidence).toContain('documentado');
    expect(HERITAGE_BUILDINGS.caral_pyramid_central.confidence).toBe('plausible');
  });

  it('returns null for an unknown id', () => {
    expect(getHeritageBuilding('unknown')).toBeNull();
    expect(getHeritageBuilding(null)).toBeNull();
  });
});
