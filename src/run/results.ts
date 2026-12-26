import { SCORE } from '../config/balance';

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

const KEY = 'ricochet-survivors.best';

export const scoreOf = (kills: number, wavesCleared: number): number =>
  SCORE.perKill * kills + SCORE.perWave * wavesCleared;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadBest(store: Store = localStorage): RunResult | null {
  try {
    const best = JSON.parse(store.getItem(KEY) ?? 'null') as RunResult | null;
    return best && Number.isFinite(best.score) ? best : null;
  } catch {
    return null;
  }
}

/** Keeps the result if it beats the best so far. Returns whether it did. */
export function saveIfBest(result: RunResult, store: Store = localStorage): boolean {
  if (result.score <= (loadBest(store)?.score ?? 0)) return false;
  try {
    store.setItem(KEY, JSON.stringify(result));
  } catch {
    // Storage can be blocked or full. The run still counts as a best on screen.
  }
  return true;
}
