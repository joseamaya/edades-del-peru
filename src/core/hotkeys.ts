import { t } from '../i18n';

/** Single source of truth for in-match keyboard shortcuts. */
export type CommandHotkeyAction =
  | 'command1'
  | 'command2'
  | 'command3'
  | 'command4'
  | 'command5'
  | 'command6'
  | 'command7'
  | 'command8'
  | 'command9'
  | 'command10';

/** Orders keep a named key so they never move when a card is unlocked before them. */
export type OrderHotkeyAction =
  | 'orderStop'
  | 'orderFormation'
  | 'orderAttackMove'
  | 'stanceAggressive'
  | 'stanceDefensive'
  | 'stancePassive'
  | 'orderPatrol'
  | 'orderVolley'
  | 'orderRally';

export type HotkeyAction =
  | 'toggleHelp'
  | 'nextIdleWorker'
  | 'pause'
  | 'lastBattle'
  | 'centerBase'
  | 'followUnit'
  | 'selectArmy'
  | 'buildFarm'
  | 'buildHouse'
  | 'techTree'
  | 'objectives'
  | 'speedDown'
  | 'speedUp'
  | 'rotateLeft'
  | 'rotateRight'
  | OrderHotkeyAction
  | CommandHotkeyAction;

export type HotkeyMap = Record<HotkeyAction, string>;

export interface HotkeyDef {
  action: HotkeyAction;
  key: string;
  label: string;
  group: 'game' | 'camera' | 'commands';
}

/**
 * Generic card slots. They are reused across panels (a worker's build cards, a
 * building's training cards), so ten safe keys cover every panel. Speed uses `<`
 * and `>`, keeping the punctuation row free for cards.
 */
export const COMMAND_SLOT_COUNT = 10;

/**
 * Defaults for the generic slots, in Latin-American/Spanish-layout-safe order:
 * no `[ ] ' ; \` or dead keys (those need AltGr or sit elsewhere on those keyboards).
 */
const COMMAND_KEYS = ['u', 'i', 'o', 'l', 'm', ',', '/', '-', '=', '0'];

const COMMAND_DEFAULTS = Object.fromEntries(COMMAND_KEYS.map((key, index) => [`command${index + 1}`, key])) as Pick<
  HotkeyMap,
  CommandHotkeyAction
>;

export const DEFAULT_KEYMAP: HotkeyMap = {
  toggleHelp: '?',
  nextIdleWorker: '.',
  pause: 'p',
  lastBattle: ' ',
  centerBase: 'h',
  followUnit: 'f',
  selectArmy: 'e',
  buildFarm: 'g',
  buildHouse: 'v',
  techTree: 'k',
  // Every letter is taken by an order or a card, and F1-F4 by the help and the camera marks.
  objectives: 'f9',
  speedDown: '<',
  speedUp: '>',
  rotateLeft: 'z',
  rotateRight: 'x',
  // Named orders: stable regardless of how many cards precede them.
  orderStop: 'backspace',
  orderFormation: 'r',
  orderAttackMove: 't',
  stanceAggressive: 'q',
  stanceDefensive: 'c',
  stancePassive: 'n',
  orderPatrol: 'y',
  orderVolley: 'b',
  orderRally: 'j',
  ...COMMAND_DEFAULTS,
};

const NAMED_LABELS: { action: HotkeyAction; label: string; group: HotkeyDef['group'] }[] = [
  { action: 'toggleHelp', label: t('hotkey.toggleHelp'), group: 'game' },
  { action: 'nextIdleWorker', label: t('hotkey.nextIdleWorker'), group: 'game' },
  { action: 'pause', label: t('hotkey.pause'), group: 'game' },
  { action: 'lastBattle', label: t('hotkey.lastBattle'), group: 'game' },
  { action: 'centerBase', label: t('hotkey.centerBase'), group: 'game' },
  { action: 'followUnit', label: t('hotkey.followUnit'), group: 'game' },
  { action: 'selectArmy', label: t('hotkey.selectArmy'), group: 'game' },
  { action: 'buildFarm', label: t('hotkey.buildFarm'), group: 'game' },
  { action: 'buildHouse', label: t('hotkey.buildHouse'), group: 'game' },
  { action: 'techTree', label: t('hotkey.techTree'), group: 'game' },
  { action: 'objectives', label: t('hotkey.objectives'), group: 'game' },
  { action: 'speedDown', label: t('hotkey.speedDown'), group: 'game' },
  { action: 'speedUp', label: t('hotkey.speedUp'), group: 'game' },
  { action: 'rotateLeft', label: t('hotkey.rotateLeft'), group: 'camera' },
  { action: 'rotateRight', label: t('hotkey.rotateRight'), group: 'camera' },
  { action: 'orderStop', label: t('hotkey.orderStop'), group: 'commands' },
  { action: 'orderFormation', label: t('hotkey.orderFormation'), group: 'commands' },
  { action: 'orderAttackMove', label: t('hotkey.orderAttackMove'), group: 'commands' },
  { action: 'stanceAggressive', label: t('hotkey.stanceAggressive'), group: 'commands' },
  { action: 'stanceDefensive', label: t('hotkey.stanceDefensive'), group: 'commands' },
  { action: 'stancePassive', label: t('hotkey.stancePassive'), group: 'commands' },
  { action: 'orderPatrol', label: t('hotkey.orderPatrol'), group: 'commands' },
  { action: 'orderVolley', label: t('hotkey.orderVolley'), group: 'commands' },
  { action: 'orderRally', label: t('hotkey.orderRally'), group: 'commands' },
];

function commandAction(index: number): CommandHotkeyAction {
  return `command${index + 1}` as CommandHotkeyAction;
}

export const HOTKEYS: HotkeyDef[] = [
  ...NAMED_LABELS.map((entry) => ({ ...entry, key: DEFAULT_KEYMAP[entry.action] })),
  ...Array.from({ length: COMMAND_SLOT_COUNT }, (_, index) => ({
    action: commandAction(index),
    key: COMMAND_KEYS[index] ?? '',
    label: t('hotkey.command', { index: index + 1 }),
    group: 'commands' as const,
  })),
];

const RESERVED_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'f1',
  'f2',
  'f3',
  'f4',
  'escape',
]);

export function isReservedKey(key: string): boolean {
  return RESERVED_KEYS.has(key.toLowerCase());
}

export function keyFor(action: HotkeyAction, map: HotkeyMap = DEFAULT_KEYMAP): string {
  return map[action] ?? DEFAULT_KEYMAP[action] ?? '';
}

export function normalizeKeymap(raw: unknown): HotkeyMap {
  const out: HotkeyMap = { ...DEFAULT_KEYMAP };
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const seen = new Set<string>();
  const fallbackKeys = HOTKEYS.map((hotkey) => DEFAULT_KEYMAP[hotkey.action]);
  for (const hotkey of HOTKEYS) {
    const candidate = source[hotkey.action];
    let value =
      typeof candidate === 'string' && candidate.length > 0 && !isReservedKey(candidate) && !seen.has(candidate)
        ? candidate
        : DEFAULT_KEYMAP[hotkey.action];
    if (seen.has(value) || isReservedKey(value)) {
      value = fallbackKeys.find((key) => !seen.has(key) && !isReservedKey(key)) ?? value;
    }
    out[hotkey.action] = value;
    seen.add(value);
  }
  return out;
}

/** Actions whose current key collides with another action. */
export function keymapConflicts(map: HotkeyMap): HotkeyAction[] {
  const byKey = new Map<string, HotkeyAction[]>();
  for (const hotkey of HOTKEYS) {
    const key = map[hotkey.action];
    byKey.set(key, [...(byKey.get(key) ?? []), hotkey.action]);
  }
  return [...byKey.values()].filter((actions) => actions.length > 1).flat();
}

/** Human-readable shortcut line shared by the in-game help and tests. */
export function formatHotkeys(group?: HotkeyDef['group'], map: HotkeyMap = DEFAULT_KEYMAP): string {
  return HOTKEYS.filter((h) => !group || h.group === group)
    .map((h) => {
      const key = keyFor(h.action, map);
      const label = key === ' ' ? t('hotkey.space') : key.toUpperCase();
      const suffix = h.group === 'camera' ? t('hotkey.rotateSuffix') : '';
      return `${label}: ${h.label}${suffix}`;
    })
    .join(' · ');
}
