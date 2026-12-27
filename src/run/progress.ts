import { loadBest } from './results';

const KEY = 'ricochet-survivors.tutorial';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** True once the tutorial was finished or skipped, or if there is a best run from before it existed. */
export function tutorialDone(store: Store = localStorage): boolean {
  try {
    return store.getItem(KEY) === 'done' || loadBest(store) !== null;
  } catch {
    return false;
  }
}

export function markTutorialDone(store: Store = localStorage): void {
  try {
    store.setItem(KEY, 'done');
  } catch {
    // Storage can be blocked. The tutorial is simply offered again next time.
  }
}
