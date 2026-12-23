import { describe, expect, it } from 'vitest';
import { DialogueQueue, dialogueSeconds } from '../src/ui/dialogueQueue';

const line = (text: string, duration = 5) => ({ name: 'Voz del valle', text, duration });

describe('dialogue queue', () => {
  it('reads two lines of the same moment in order instead of losing the first', () => {
    const queue = new DialogueQueue();
    queue.push(line('primera'));
    queue.push(line('segunda'));
    expect(queue.current?.text).toBe('primera');
    expect(queue.update(4.9)).toBe(false);
    expect(queue.update(0.2)).toBe(true);
    expect(queue.current?.text).toBe('segunda');
    queue.update(6);
    expect(queue.current).toBeUndefined();
  });

  it('keeps a long line for as long as it takes to read', () => {
    expect(dialogueSeconds(line('a'.repeat(340)))).toBeCloseTo(22, 5);
    expect(dialogueSeconds(line('corta', 8))).toBe(8);
  });

  it('skips to the next line and then closes', () => {
    const queue = new DialogueQueue();
    queue.push(line('primera'));
    queue.push(line('segunda'));
    queue.next();
    expect(queue.current?.text).toBe('segunda');
    queue.next();
    expect(queue.current).toBeUndefined();
  });

  it('hurries the line on screen when a later event speaks, and ignores a repeated one', () => {
    const queue = new DialogueQueue();
    queue.push(line('a'.repeat(340)));
    queue.update(1);
    queue.push(line('¡Atacan el paso!'));
    queue.push(line('¡Atacan el paso!'));
    expect(queue.waiting).toBe(1);
    queue.update(3);
    expect(queue.current?.text).toBe('¡Atacan el paso!');
  });
});
