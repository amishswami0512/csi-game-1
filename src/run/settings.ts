export interface Settings {
  /** Volumes from 0 to 1. */
  effects: number;
  music: number;
  shake: boolean;
}

const KEY = 'ricochet-survivors.settings';
const DEFAULTS: Settings = { effects: 0.8, music: 0.6, shake: true };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadSettings(store: Store = localStorage): Settings {
  try {
    const saved = JSON.parse(store.getItem(KEY) ?? '{}') as Partial<Settings> | null;
    const volume = (v: unknown, fallback: number): number =>
      typeof v === 'number' && v >= 0 && v <= 1 ? v : fallback;
    return {
      effects: volume(saved?.effects, DEFAULTS.effects),
      music: volume(saved?.music, DEFAULTS.music),
      shake: typeof saved?.shake === 'boolean' ? saved.shake : DEFAULTS.shake,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: Settings, store: Store = localStorage): void {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked. The settings still apply until the page closes.
  }
}
