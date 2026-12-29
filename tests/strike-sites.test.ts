import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe('prepared strikes', () => {
  it('sets off two of the Arica mines, which hurt and do not stop a column', () => {
    const mines = mission('m9_guerra_pacifico').triggers.filter((tr) => /^t_mina_\d$/.test(tr.id));
    expect(mines).toHaveLength(2);
    for (const mine of mines) {
      expect(mine.condition.type).toBe('enemy_in_area');
      expect(mine.repeat).toBeUndefined();
      expect(mine.effects.some((fx) => fx.type === 'strike' && fx.damage < 30)).toBe(true);
    }
  });

  it('drops the Breña galgas on the pass', () => {
    const galgas = mission('m_brena').triggers.find((tr) => tr.id === 't_galgas')!;
    expect(galgas.condition).toMatchObject({ type: 'objective', objectiveId: 'a1_ahora' });
    expect(galgas.effects.some((fx) => fx.type === 'strike' && fx.damage === 110)).toBe(true);
  });
});
