import { SCORE, type Mode } from '../config/balance';

/** Everything worth keeping about a finished run, as plain data. */
export interface RunResult {
  score: number;
  level: number;
  wave: number;
  wavesCleared: number;
  /** Seconds. */
  survivalTime: number;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  /** Health lost to the player's own bullets. */
  ownDamage: number;
  bankHits: number;
  bankKills: number;
  bestCombo: number;
  mode: Mode;
  weapon: string;
  /** Item ids and how many of each. */
  items: { id: string; count: number }[];
  attributes: {
    maxHealth: number;
    defense: number;
    luck: number;
    /** Extra fire rate, as a fraction. */
    dexterity: number;
    moveSpeed: number;
    dodgeCharges: number;
    dodgeCooldown: number;
  };
}

/** Each mode keeps its own best. */
const KEY: Record<Mode, string> = { normal: 'ricochet-survivors.best', chaos: 'ricochet-survivors.best.chaos' };

/** For runs saved before these were counted. */
const MISSING = { ownDamage: 0, bankHits: 0, bankKills: 0, bestCombo: 0 } as const;

export const scoreOf = (kills: number, wavesCleared: number, bonus = 0): number =>
  SCORE.perKill * kills + SCORE.perWave * wavesCleared + bonus;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadBest(store: Store = localStorage, mode: Mode = 'normal'): RunResult | null {
  try {
    const best = JSON.parse(store.getItem(KEY[mode]) ?? 'null') as RunResult | null;
    return best && Number.isFinite(best.score) ? { ...MISSING, ...best, mode } : null;
  } catch {
    return null;
  }
}

/** Keeps the result if it beats the best so far. Returns whether it did. */
export function saveIfBest(result: RunResult, store: Store = localStorage): boolean {
  if (result.score <= (loadBest(store, result.mode)?.score ?? 0)) return false;
  try {
    store.setItem(KEY[result.mode], JSON.stringify(result));
  } catch {
    // Storage can be blocked or full. The run still counts as a best on screen.
  }
  return true;
}
