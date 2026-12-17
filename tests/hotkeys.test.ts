import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYMAP, HOTKEYS, formatHotkeys, keyFor, keymapConflicts, normalizeKeymap } from '../src/core/hotkeys';

describe('hotkey map', () => {
  it('never binds the same key to two actions', () => {
    const seen = new Map<string, string>();
    for (const hotkey of HOTKEYS) {
      expect(
        seen.get(hotkey.key),
        `${hotkey.key} is bound to ${seen.get(hotkey.key)} and ${hotkey.action}`,
      ).toBeUndefined();
      seen.set(hotkey.key, hotkey.action);
    }
  });

  it('keeps camera rotation separate from army selection', () => {
    expect(keyFor('selectArmy')).toBe('e');
    expect(keyFor('command1')).toBe('u');
    expect(keyFor('rotateLeft')).not.toBe('e');
    expect(keyFor('rotateRight')).not.toBe('e');
    expect(keyFor('rotateLeft')).not.toBe(keyFor('rotateRight'));
  });

  it('binds orders by name instead of by their position in the panel', () => {
    expect(keyFor('orderStop')).toBe('backspace');
    expect(keyFor('orderFormation')).toBe('r');
    expect(keyFor('orderAttackMove')).toBe('t');
    expect(keyFor('stanceAggressive')).toBe('q');
    expect(keyFor('stanceDefensive')).toBe('c');
    expect(keyFor('stancePassive')).toBe('n');
    expect(keyFor('orderPatrol')).toBe('y');
    expect(keyFor('orderVolley')).toBe('b');
    expect(keyFor('orderRally')).toBe('j');
  });

  it('avoids keys that need AltGr on Spanish and Latin-American layouts', () => {
    const awkward = [';', "'", '[', ']', '\\', '`'];
    for (const hotkey of HOTKEYS) expect(awkward, hotkey.action).not.toContain(hotkey.key);
  });

  it('matches the actions handled by the game and the camera', () => {
    expect(keyFor('centerBase')).toBe('h');
    expect(keyFor('followUnit')).toBe('f');
    expect(keyFor('buildFarm')).toBe('g');
    expect(keyFor('buildHouse')).toBe('v');
    expect(keyFor('pause')).toBe('p');
    expect(keyFor('lastBattle')).toBe(' ');
    expect(keyFor('speedDown')).toBe('<');
    expect(keyFor('speedUp')).toBe('>');
  });

  it('rejects duplicate remaps and fills missing actions from defaults', () => {
    const remapped = normalizeKeymap({ ...DEFAULT_KEYMAP, buildFarm: 'e' });
    expect(remapped.buildFarm).toBe(DEFAULT_KEYMAP.buildFarm);
    expect(keymapConflicts({ ...DEFAULT_KEYMAP, buildFarm: 'e' })).toContain('buildFarm');
    expect(keymapConflicts({ ...DEFAULT_KEYMAP, buildFarm: 'u' })).toContain('buildFarm');
    expect(normalizeKeymap(undefined)).toEqual(DEFAULT_KEYMAP);
    expect(normalizeKeymap({ ...DEFAULT_KEYMAP, command1: 'w' }).command1).not.toBe('w');
  });

  it('builds the help text from the same table', () => {
    const help = formatHotkeys();
    expect(help).toContain('Z: Rotar cámara a la izquierda');
    expect(help).toContain('X: Rotar cámara a la derecha');
    expect(help).toContain('H: Centrar la ciudad');
    expect(help).not.toContain('H/F/G/V: edificios');
  });
});
