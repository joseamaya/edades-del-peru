import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
// Plain JS shared with `yarn video`: the same reads the capture and the cut make.
import { episodePlan, loadEpisode, missionIds, subtitleCards } from '../video/lib.mjs';

/**
 * Contract of `video/episodios.json` and the guiones in `video/episodios/`: every campaign mission has an
 * episode, each guion block has a shot, and every borrowed shot (`use`) exists in its source plan.
 */
describe('video episodes', () => {
  const ids = missionIds();

  it('covers every trailer mission with an episode, numbered in campaign order', () => {
    expect(Object.keys(episodePlan().episodes)).toEqual(ids);
    ids.forEach((id, i) => expect(episodePlan().episodes[id].number).toBe(i + 1));
    for (const id of ids) expect(MISSIONS.map((m) => m.id)).toContain(id);
  });

  it.each(ids)('%s: guion blocks line up with resolvable shots', (id) => {
    const ep = loadEpisode(id);
    expect(ep.blocks.length).toBeGreaterThan(0);
    expect(ep.closing).toBeTruthy();
    for (const block of ep.blocks) {
      expect(block.label).not.toBe('');
      expect(block.text.length).toBeGreaterThan(20);
      // The shot name is the frame folder: lowercase ASCII.
      expect(block.shot).toMatch(/^[a-z0-9_-]+$/);
    }
    for (const shot of ep.shots) {
      expect(shot.seconds).toBeGreaterThan(0);
      // A shot keeps some staging: a preset, an anchor, fixed eyes, a followed hero or an RTS camera.
      expect(Boolean(shot.preset || shot.anchor || shot.eye || shot.follow || shot.rts)).toBe(true);
    }
    expect(ep.endLine).toBeTruthy();
  });

  it.each(ids)('%s: subtitle cards fit both formats and never flash a lone word', (id) => {
    for (const width of [24, 42]) {
      for (const block of loadEpisode(id).blocks) {
        for (const card of subtitleCards(block.text, width)) {
          expect(card.length).toBeLessThanOrEqual(3);
          expect(card.join(' ').length).toBeGreaterThanOrEqual(8);
          // A single word longer than the line is the only overflow allowed.
          for (const line of card) if (line.includes(' ')) expect(line.length).toBeLessThanOrEqual(width);
        }
      }
    }
  });
});
