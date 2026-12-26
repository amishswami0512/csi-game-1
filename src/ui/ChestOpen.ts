import { CHEST, FEEL, type BossTier } from '../config/balance';
import type { ItemInfo } from '../items/items';
import { el, uiRoot } from './dom';
import { ITEM_ICON } from './icons';
import { dress, stars } from './rarity';

const chestArt = (tier: BossTier): string => {
  const [wood, trim] = tier === 'major' ? ['#5a2fd0', '#ffe9b8'] : ['#9a6a3c', '#f1e3c8'];
  return `<svg viewBox="0 0 160 130" aria-hidden="true" stroke="#0f232c" stroke-width="5" stroke-linejoin="round">
    <g class="lid"><path d="M14 58V44a30 30 0 0130-30h72a30 30 0 0130 30v14z" fill="${wood}"/><path d="M36 17v41M124 17v41" stroke="${trim}" stroke-width="8"/></g>
    <path d="M14 60h132v60H14z" fill="${wood}"/><path d="M36 62v56M124 62v56" stroke="${trim}" stroke-width="8"/>
    <path d="M66 52h28v26a14 14 0 01-28 0z" fill="${trim}"/><circle cx="80" cy="70" r="4" fill="#0f232c"/>
  </svg>`;
};

/** The chest shakes, bursts open in the item's rarity colour, then shows the item. */
export class ChestOpen {
  private readonly root = el('div', 'overlay', uiRoot());
  private readonly timers: number[] = [];

  constructor(item: ItemInfo, tier: BossTier, onOpen: () => void, onTake: () => void) {
    const stage = el('div', 'chest-stage', this.root);
    stage.dataset.rarity = item.rarity;
    el('div', 'rays', stage);
    const chest = el('div', 'chest shaking', stage);
    chest.innerHTML = chestArt(tier);
    chest.style.setProperty('--time', `${CHEST.openTime}s`);

    const card = el('div', 'card item-card', stage);
    dress(card, item.rarity);
    el('span', 'card-kind', card, `${stars(item.rarity)} ${item.rarity} item`);
    el('span', 'item-icon', card).innerHTML = ITEM_ICON[item.id];
    el('span', 'card-name', card, item.name);
    el('span', 'card-about', card, item.about);
    el('span', 'card-lore', card, item.lore);
    const button = el('button', 'button', card, 'Take it');
    stage.style.setProperty('--accent', card.style.getPropertyValue('--accent'));

    this.timers.push(window.setTimeout(() => {
      chest.classList.replace('shaking', 'open');
      stage.classList.add('open');
      onOpen();
      // A held key or stray click must not skip past the item.
      this.timers.push(window.setTimeout(() => {
        button.addEventListener('click', onTake, { once: true });
        button.focus({ preventScroll: true });
      }, FEEL.cardGuard * 1000));
    }, CHEST.openTime * 1000));
    this.root.addEventListener('mousedown', (e) => e.preventDefault());
  }

  destroy(): void {
    this.timers.forEach((t) => window.clearTimeout(t));
    this.root.remove();
  }
}
