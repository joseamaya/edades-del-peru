import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CAMPAIGNS,
  CAMPAIGN_SERIES_TITLE,
  RELEASED_MISSIONS,
  campaignIsReleased,
  campaignRoman,
  campaignSteps,
  missionPosition,
  getCampaign,
  getCampaignForMission,
  getReleasedMission,
  nextReleasedMission,
  romanNumeral,
} from '../src/campaign/defs/campaigns';
import {
  INCA_ENDING,
  INDEPENDENCIA_PROLOGUE,
  INCA_PROLOGUE,
  REPUBLICA_ENDING,
  SERIES_ENDING,
  SERIES_INTRO,
  PREINCA_PROLOGUE,
  REPUBLICA_PROLOGUE,
  VIRREINATO_PROLOGUE,
} from '../src/campaign/defs/cinematics';
import { EXPANSION_MISSIONS, PLANNED_MISSIONS } from '../src/campaign/defs/plannedMissions';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { HistoricalPeriod } from '../src/core/types';
import {
  completedMissions,
  isCampaignFinished,
  markMissionComplete,
  missionGate,
  nextSeriesMission,
  parseCampaignProgress,
  seriesMissions,
} from '../src/campaign/progress';
import { OPEN_ALL_MISSIONS } from '../src/core/release';

describe('campaign series', () => {
  it('groups the saga into five campaigns', () => {
    expect(CAMPAIGN_SERIES_TITLE).toBe('La Senda del Sol');
    expect(CAMPAIGNS.map((c) => c.id)).toEqual(['preinca', 'inca', 'virreinato', 'independencia', 'republica']);
    expect(CAMPAIGNS.filter((c) => c.status === 'available').map((c) => c.id)).toEqual([
      'preinca',
      'inca',
      'virreinato',
      'independencia',
      'republica',
    ]);
  });

  it('lays out the four-entry launch catalogue per chapter, released and planned interleaved', () => {
    for (const campaign of CAMPAIGNS) {
      const steps = campaignSteps(campaign);
      // every path entry resolves, and no id appears twice
      expect(steps.map((s) => s.id)).toEqual(campaign.path);
      expect(new Set(campaign.path).size).toBe(campaign.path.length);
      expect(campaign.path).toHaveLength(4);
      // released missions keep their release order inside the path
      expect(steps.filter((s) => s.kind === 'released').map((s) => s.id)).toEqual(campaign.releasedMissionIds);
    }
    const planned = CAMPAIGNS.flatMap((c) =>
      campaignSteps(c)
        .filter((s) => s.kind === 'planned')
        .map((s) => s.id),
    );
    // every planned mission of the launch catalogue is placed exactly once and none is playable
    expect(planned.sort()).toEqual(Object.keys(PLANNED_MISSIONS).sort());
    expect(planned).toHaveLength(0);
    for (const id of planned) expect(getReleasedMission(id)).toBeUndefined();
    expect(CAMPAIGNS.map((c) => c.path.length)).toEqual([4, 4, 4, 4, 4]);
  });

  it('keeps the expansion missions out of the catalogue', () => {
    const catalog = new Set(CAMPAIGNS.flatMap((c) => c.path));
    const expansion = Object.keys(EXPANSION_MISSIONS);
    expect(expansion).toHaveLength(13);
    for (const id of expansion) {
      expect(EXPANSION_MISSIONS[id], id).toBeDefined();
      expect(PLANNED_MISSIONS[id], id).toBeUndefined();
      expect(getReleasedMission(id), id).toBeUndefined();
      expect(catalog.has(id), id).toBe(false);
    }
  });

  it('labels the Inca foundation myth as legend', () => {
    const inca = getCampaign('inca')!;
    expect(inca.path[0]).toBe('m_tambotoco');
    const myth = MISSIONS.find((m) => m.id === 'm_tambotoco')!;
    expect(myth.subtitle).toContain('Leyenda');
    expect(myth.period).toBe(HistoricalPeriod.LATE_INTERMEDIATE);
  });

  it('numbers a mission in its four-entry chapter', () => {
    expect(missionPosition('m1_caral')).toEqual({ n: 1, total: 4 });
    expect(missionPosition('m5_yahuar_pampa')).toEqual({ n: 2, total: 4 });
    expect(missionPosition('m6b_guerra_civil')).toEqual({ n: 4, total: 4 });
    expect(missionPosition('m_lima')).toEqual({ n: 1, total: 4 });
    expect(missionPosition('m_cusco_1536')).toEqual({ n: 2, total: 4 });
    expect(missionPosition('m_vilcabamba')).toEqual({ n: 3, total: 4 });
    expect(missionPosition('m7_tupac_amaru')).toEqual({ n: 4, total: 4 });
    expect(missionPosition('m_lima_1821')).toEqual({ n: 2, total: 4 });
    expect(missionPosition('m_real_felipe')).toEqual({ n: 4, total: 4 });
    expect(missionPosition('m_tarapaca')).toEqual({ n: 1, total: 4 });
    expect(missionPosition('m9_guerra_pacifico')).toEqual({ n: 2, total: 4 });
    expect(missionPosition('m_miraflores')).toEqual({ n: 3, total: 4 });
    expect(missionPosition('m_brena')).toEqual({ n: 4, total: 4 });
    expect(missionPosition('p_inca_collao')).toBeNull();
    expect(missionPosition('p_rep_dos_de_mayo')).toBeNull();
  });

  it('numbers the campaigns in Roman numerals', () => {
    expect(campaignRoman('preinca')).toBe('I');
    expect(campaignRoman('virreinato')).toBe('III');
    expect(campaignRoman('republica')).toBe('V');
    expect(romanNumeral(CAMPAIGNS.length)).toBe('V');
  });

  it('releases the preinca, Inca and colonial chapters in order', () => {
    expect(RELEASED_MISSIONS.map((m) => m.id)).toEqual([
      'm1_caral',
      'm2_chavin',
      'm3_moche_recuay',
      'm4_wari',
      'm_tambotoco',
      'm5_yahuar_pampa',
      'm6_chimu_inca',
      'm6b_guerra_civil',
      'm_lima',
      'm_cusco_1536',
      'm_vilcabamba',
      'm7_tupac_amaru',
      'm_junta_cusco',
      'm_lima_1821',
      'm8_independencia',
      'm_real_felipe',
      'm_tarapaca',
      'm9_guerra_pacifico',
      'm_miraflores',
      'm_brena',
    ]);
    expect(getReleasedMission('m1_caral')?.title).toBe('La Ciudad Sagrada');
    expect(getReleasedMission('m2_chavin')?.title).toBe('Chavín de Huántar: la piedra y el agua');
    expect(getReleasedMission('m5_yahuar_pampa')?.title).toBe('Yahuar Pampa');
    expect(nextReleasedMission('m1_caral')?.id).toBe('m2_chavin');
    expect(nextReleasedMission('m4_wari')).toBeUndefined();
    expect(nextReleasedMission('m_tambotoco')?.id).toBe('m5_yahuar_pampa');
    expect(nextReleasedMission('m5_yahuar_pampa')?.id).toBe('m6_chimu_inca');
    expect(nextReleasedMission('m6_chimu_inca')?.id).toBe('m6b_guerra_civil');
    expect(nextReleasedMission('m6b_guerra_civil')).toBeUndefined();
    expect(nextReleasedMission('m_lima')?.id).toBe('m_cusco_1536');
    expect(nextReleasedMission('m_cusco_1536')?.id).toBe('m_vilcabamba');
    expect(nextReleasedMission('m_vilcabamba')?.id).toBe('m7_tupac_amaru');
    expect(nextReleasedMission('m7_tupac_amaru')).toBeUndefined();
    expect(nextReleasedMission('m_junta_cusco')?.id).toBe('m_lima_1821');
    expect(nextReleasedMission('m_lima_1821')?.id).toBe('m8_independencia');
    expect(nextReleasedMission('m8_independencia')?.id).toBe('m_real_felipe');
    expect(nextReleasedMission('m_real_felipe')).toBeUndefined();
    expect(nextReleasedMission('m_tarapaca')?.id).toBe('m9_guerra_pacifico');
    expect(nextReleasedMission('m9_guerra_pacifico')?.id).toBe('m_miraflores');
    expect(nextReleasedMission('m_miraflores')?.id).toBe('m_brena');
    expect(nextReleasedMission('m_brena')).toBeUndefined();
  });

  it('maps every mission to its campaign', () => {
    expect(getCampaignForMission('m1_caral')?.id).toBe('preinca');
    expect(getCampaignForMission('m5_yahuar_pampa')?.id).toBe('inca');
    expect(getCampaignForMission('m6b_guerra_civil')?.id).toBe('inca');
    expect(getCampaignForMission('m_cusco_1536')?.id).toBe('virreinato');
    expect(getCampaignForMission('m_vilcabamba')?.id).toBe('virreinato');
    expect(getCampaignForMission('m7_tupac_amaru')?.id).toBe('virreinato');
    expect(getCampaignForMission('m_junta_cusco')?.id).toBe('independencia');
    expect(getCampaignForMission('m_lima_1821')?.id).toBe('independencia');
    expect(getCampaignForMission('m8_independencia')?.id).toBe('independencia');
    expect(getCampaignForMission('m_real_felipe')?.id).toBe('independencia');
    expect(getCampaignForMission('m9_guerra_pacifico')?.id).toBe('republica');
    expect(getCampaignForMission('m_tarapaca')?.id).toBe('republica');
    expect(getCampaignForMission('m_miraflores')?.id).toBe('republica');
    expect(getCampaignForMission('m_brena')?.id).toBe('republica');
    expect(getCampaign('preinca')?.releasedMissionIds).toEqual(['m1_caral', 'm2_chavin', 'm3_moche_recuay', 'm4_wari']);
    expect(getCampaignForMission('m_cusco_1536')?.id).toBe('virreinato');
  });

  it('ships the title and chapter prologues with readable beats', () => {
    for (const beat of [
      ...SERIES_INTRO,
      ...PREINCA_PROLOGUE,
      ...INCA_PROLOGUE,
      ...VIRREINATO_PROLOGUE,
      ...INDEPENDENCIA_PROLOGUE,
      ...REPUBLICA_PROLOGUE,
    ]) {
      expect(beat.title.trim()).not.toBe('');
      expect(beat.text.trim().length).toBeGreaterThan(60);
      expect(beat.seconds).toBeGreaterThan(0);
      expect(beat.source).toMatch(/^docs\/historia\//);
    }
    expect(PREINCA_PROLOGUE[0].text).toContain('una de las primeras civilizaciones del mundo');
    expect(PREINCA_PROLOGUE.slice(0, 3).every((beat) => beat.source === 'docs/historia/campanas/caral.md')).toBe(true);
    expect(PREINCA_PROLOGUE[3].source).toBe('docs/historia/periodizacion.md');
    expect(INCA_PROLOGUE).toHaveLength(5);
    expect(INCA_PROLOGUE[0].kicker).toContain('LEYENDA');
    expect(VIRREINATO_PROLOGUE).toHaveLength(7);
    expect(VIRREINATO_PROLOGUE[0].kicker).toBe('CUSCO · 1533');
    expect(VIRREINATO_PROLOGUE.at(-1)?.source).toBe('docs/historia/campanas/tupac_amaru.md');
    expect(INDEPENDENCIA_PROLOGUE).toHaveLength(4);
    expect(INDEPENDENCIA_PROLOGUE.at(-1)?.kicker).toContain('1824–1826');
    expect(REPUBLICA_PROLOGUE).toHaveLength(4);
    expect(REPUBLICA_PROLOGUE[0].kicker).toContain('TARAPACÁ');
    expect(REPUBLICA_PROLOGUE.some((beat) => beat.text.includes('1866'))).toBe(false);
  });
});

describe('campaign endings', () => {
  it('closes El Tahuantinsuyo, La República and the game with scenes that can be read in time', () => {
    expect(getCampaign('inca')?.ending).toBe(INCA_ENDING);
    expect(getCampaign('republica')?.ending).toBe(REPUBLICA_ENDING);
    for (const beat of [...INCA_ENDING, ...REPUBLICA_ENDING, ...SERIES_ENDING]) {
      expect(beat.text.trim()).not.toBe('');
      expect(beat.seconds, beat.title).toBeGreaterThanOrEqual(Math.ceil(beat.text.split(/\s+/).length / 3));
      expect(fs.existsSync(beat.source!), beat.source).toBe(true);
      expect(fs.statSync(`public/${beat.image}`).size, beat.image).toBeLessThanOrEqual(160 * 1024);
    }
  });

  it('waits for the last mission of the campaign', () => {
    const inca = getCampaign('inca')!;
    const early = markMissionComplete(parseCampaignProgress(null), 'inca', 'm_tambotoco');
    expect(isCampaignFinished(early, inca)).toBe(false);
    expect(isCampaignFinished(markMissionComplete(early, 'inca', 'm6b_guerra_civil'), inca)).toBe(true);
  });
});

describe('campaign progress', () => {
  it('migrates the legacy numeric progress to the released mission order', () => {
    expect(completedMissions(parseCampaignProgress('2'), 'preinca')).toEqual(['m1_caral', 'm2_chavin']);
    expect(completedMissions(parseCampaignProgress('9'), 'preinca')).toEqual([
      'm1_caral',
      'm2_chavin',
      'm3_moche_recuay',
      'm4_wari',
    ]);
    // 0.1.0 counted nine missions in one linear path; keep each one in its current chapter.
    const legacyNine = parseCampaignProgress('9');
    expect(completedMissions(legacyNine, 'inca')).toEqual(['m5_yahuar_pampa', 'm6_chimu_inca']);
    expect(completedMissions(legacyNine, 'virreinato')).toEqual(['m7_tupac_amaru']);
    expect(completedMissions(legacyNine, 'independencia')).toEqual(['m8_independencia']);
    expect(completedMissions(legacyNine, 'republica')).toEqual(['m9_guerra_pacifico']);
    // The migrated completions stay recorded on their campaigns; the menu no longer gates missions.
    expect(completedMissions(parseCampaignProgress('0'), 'preinca')).toEqual([]);
  });

  it('reads and writes versioned progress without losing other campaigns', () => {
    const start = markMissionComplete(parseCampaignProgress(null), 'inca', 'm5_yahuar_pampa');
    const next = markMissionComplete(start, 'preinca', 'm1_caral');
    expect(completedMissions(next, 'inca')).toEqual(['m5_yahuar_pampa']);
    expect(completedMissions(next, 'preinca')).toEqual(['m1_caral']);
    expect(completedMissions(parseCampaignProgress(JSON.stringify(next)), 'preinca')).toEqual(['m1_caral']);
  });

  it('is idempotent', () => {
    const once = markMissionComplete(parseCampaignProgress(null), 'preinca', 'm1_caral');
    expect(markMissionComplete(once, 'preinca', 'm1_caral')).toBe(once);
  });

  it('ignores malformed values', () => {
    expect(completedMissions(parseCampaignProgress('not-json'), 'preinca')).toEqual([]);
    expect(completedMissions(parseCampaignProgress('2x'), 'preinca')).toEqual([]);
    expect(completedMissions(parseCampaignProgress('{"version":2,"completed":[]}'), 'preinca')).toEqual([]);
  });
});

describe('campaign availability', () => {
  it('lists the twenty released missions and none of the expansion entries', () => {
    const path = seriesMissions();
    expect(path).toHaveLength(20);
    expect(new Set(path.map((m) => m.missionId)).size).toBe(20);
    for (const id of Object.keys(EXPANSION_MISSIONS)) {
      expect(
        path.some((m) => m.missionId === id),
        id,
      ).toBe(false);
    }
    // All five launch chapters ship missions today; a coming-soon chapter must be an explicit decision.
    expect(CAMPAIGNS.every(campaignIsReleased)).toBe(true);
    expect(nextSeriesMission(parseCampaignProgress(null))?.missionId).toBe('m1_caral');
  });

  it('ships the temporary window on, with the gate behind it', () => {
    const fresh = parseCampaignProgress(null);
    // The shipped build opens everything; the default follows the switch, not a hardcoded true.
    expect(OPEN_ALL_MISSIONS).toBe(true);
    expect(missionGate(fresh, 'm2_chavin').open).toBe(true);
    expect(missionGate(fresh, 'm2_chavin', true)).toEqual({ open: true, requires: null });
    expect(missionGate(fresh, 'm2_chavin', false)).toEqual({ open: false, requires: 'm1_caral' });
    // A chapter opening is always playable; a later mission of that chapter is not.
    expect(missionGate(fresh, 'm_lima', false)).toEqual({ open: true, requires: null });
    expect(missionGate(fresh, 'm_cusco_1536', false)).toEqual({ open: false, requires: 'm_lima' });
    const afterCaral = markMissionComplete(fresh, 'preinca', 'm1_caral');
    expect(missionGate(afterCaral, 'm2_chavin', false)).toEqual({ open: true, requires: null });
    expect(missionGate(afterCaral, 'm3_moche_recuay', false)).toEqual({ open: false, requires: 'm2_chavin' });
  });

  it('never opens expansion ids in either mode (the planned catalogue is empty today)', () => {
    const fresh = parseCampaignProgress(null);
    const planned = [...Object.keys(EXPANSION_MISSIONS), ...Object.keys(PLANNED_MISSIONS)];
    expect(planned.length).toBeGreaterThan(0);
    for (const id of planned) {
      expect(missionGate(fresh, id, true).open, id).toBe(false);
      expect(missionGate(fresh, id, false).open, id).toBe(false);
    }
  });

  it('keeps the recommendation and the ticks, not a gate, tied to progress', () => {
    let progress = markMissionComplete(parseCampaignProgress(null), 'preinca', 'm2_chavin');
    expect(nextSeriesMission(progress)?.missionId).toBe('m1_caral');
    expect(seriesMissions().some((m) => m.missionId === 'm9_guerra_pacifico')).toBe(true);
    progress = markMissionComplete(progress, 'preinca', 'm1_caral');
    expect(nextSeriesMission(progress)?.missionId).toBe('m3_moche_recuay');
    expect(seriesMissions().some((m) => m.missionId === 'm5_yahuar_pampa')).toBe(true);
  });

  it('reports the end of the path', () => {
    let progress = parseCampaignProgress(null);
    for (const m of seriesMissions()) progress = markMissionComplete(progress, m.campaignId, m.missionId);
    expect(nextSeriesMission(progress)).toBeNull();
  });
});
