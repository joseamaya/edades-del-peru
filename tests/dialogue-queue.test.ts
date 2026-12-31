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

describe('what cannot wait', () => {
  it('puts an urgent line on screen at once and forgets what was being told', () => {
    const queue = new DialogueQueue();
    queue.push(line('a'.repeat(340)));
    queue.push(line('b'.repeat(340)));
    queue.update(1);
    queue.push(line('¡Tiembla la tierra!'), true);
    expect(queue.current?.text).toBe('¡Tiembla la tierra!');
    expect(queue.waiting).toBe(0);
    // It keeps its whole reading time.
    expect(queue.update(4.9)).toBe(false);
  });

  it('keeps only the line spoken as the match ends', () => {
    const queue = new DialogueQueue();
    queue.push(line('vieja'));
    queue.update(1);
    expect(queue.keepClosing()).toBe(false);
    queue.push(line('la que cierra la historia'));
    expect(queue.keepClosing()).toBe(true);
    expect(queue.current?.text).toBe('la que cierra la historia');
    expect(queue.waiting).toBe(0);
  });
});

describe('a new act', () => {
  const say = (text: string) => ({ name: 'Voz del valle', text, duration: 5 });

  it('drops what was said earlier and keeps the lines of its own moment', () => {
    const queue = new DialogueQueue();
    queue.push(say('Que un explorador remonte el río.'));
    queue.update(1);
    queue.push(say('El valle es fértil.'));
    queue.startAct();
    expect(queue.current?.text).toBe('El valle es fértil.');
    expect(queue.waiting).toBe(0);
  });

  it('leaves nothing on screen when only old lines were left', () => {
    const queue = new DialogueQueue();
    queue.push(say('Una línea vieja.'));
    queue.update(0.1);
    queue.startAct();
    expect(queue.current).toBeUndefined();
  });

  it('drops the advice events have overtaken, and hurries it if it is on screen', () => {
    const queue = new DialogueQueue();
    let won = false;
    queue.push(line('a'.repeat(340)));
    queue.push({ ...line('Rodead el monte'), stale: () => won });
    queue.push(line('Al Cusco'));
    won = true;
    queue.next();
    expect(queue.current?.text).toBe('Al Cusco');
    queue.push({ ...line('b'.repeat(340)), stale: () => won });
    won = false;
    queue.next();
    expect(queue.current?.text).toBe('b'.repeat(340));
    queue.update(1);
    won = true;
    queue.update(0.1);
    queue.update(3.1);
    expect(queue.current).toBeUndefined();
  });
});
