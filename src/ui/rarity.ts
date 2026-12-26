import { RARITIES, type Rarity } from '../config/balance';
import { RARITY_COLOR } from '../config/theme';
import { el } from './dom';

/** How many drifting motes each rarity gets. Below Rare, none. */
const MOTES: Record<Rarity, number> = { Common: 0, Uncommon: 0, Rare: 0, Epic: 12, Legendary: 20 };

export const stars = (rarity: Rarity): string => '★'.repeat(RARITIES.indexOf(rarity) + 1);

/** Gives an element its rarity look. All movement sits in a layer behind the text. */
export function dress(box: HTMLElement, rarity: Rarity): void {
  box.dataset.rarity = rarity;
  box.style.setProperty('--accent', RARITY_COLOR[rarity]);
  const layer = el('span', 'fx', box);
  for (let i = 0; i < MOTES[rarity]; i++) {
    const mote = el('i', '', layer);
    mote.style.left = `${Math.random() * 100}%`;
    mote.style.top = `${Math.random() * 100}%`;
    mote.style.animationDelay = `${-Math.random() * 4}s`;
    mote.style.setProperty('--size', `${3 + Math.random() * 4}px`);
  }
}
