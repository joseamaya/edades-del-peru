import { describe, it, expect } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('independence campaign contract', () => {
  it('shows San Martín from the start and strengthens the Callao column', () => {
    const lima = mission('m_lima_1821');
    const sanMartin = lima.objectives.find((o) => o.id === 'a2_san_martin')!;
    expect(sanMartin.hidden).toBeUndefined();
    expect(sanMartin.requires).toBeUndefined();
    const sitio = lima.triggers.find((tr) => tr.id === 't_acto4');
    const wave = sitio?.effects.find((fx) => fx.type === 'wave');
    expect(wave?.type).toBe('wave');
    if (wave?.type !== 'wave') return;
    expect(wave.units.reduce((sum, unit) => sum + unit.count, 0)).toBeGreaterThanOrEqual(10);
  });

  it('gives the Junta a cabildo card and a full crossing of the Llalli', () => {
    const junta = mission('m_junta_cusco');
    const cabildo = junta.objectives.find((o) => o.id === 'a1_cabildo')!;
    expect(cabildo.kind).toBe('inspect');
    expect(cabildo.heritageIds).toEqual(['cusco_cabildo_1814']);
    for (const id of ['t_flancos', 't_cubrir']) {
      const wave = junta.triggers.find((tr) => tr.id === id)!.effects.find((fx) => fx.type === 'wave');
      if (wave?.type !== 'wave') throw new Error('missing crossing');
      expect(wave.units.reduce((sum, unit) => sum + unit.count, 0)).toBeGreaterThanOrEqual(10);
    }
  });

  it('pays the Cusco and Vilcabamba optional goals', () => {
    for (const [id, objectiveId, triggerId] of [
      ['m_cusco_1536', 'a3_suministros', 't_suministros'],
      ['m_vilcabamba', 'a3_senderos', 't_senderos'],
    ] as const) {
      const trigger = mission(id).triggers.find((tr) => tr.id === triggerId)!;
      expect(trigger.condition).toEqual({ type: 'objective', objectiveId, state: 'completed' });
      expect(trigger.effects.some((fx) => fx.type === 'resources')).toBe(true);
    }
  });

  it('gives the Vilcabamba Act IV card its own image', () => {
    const vilcabamba = mission('m_vilcabamba');
    const act = vilcabamba.triggers.find((tr) => tr.id === 't_evacua')!;
    const card = act.effects.find((fx) => fx.type === 'act');
    if (card?.type !== 'act') throw new Error('missing Act IV card');
    // The burning refuge, not the briefing's cloud-forest still.
    expect(card.image).toBe('media/vilcabamba/cine-llamas.webp');
    const briefing = vilcabamba.intro?.map((beat) => beat.image) ?? [];
    expect(briefing).not.toContain(card.image);
  });
});
