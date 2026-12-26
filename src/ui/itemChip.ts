import { RARITY_COLOR } from '../config/theme';
import { itemInfo, type ItemId } from '../items/items';
import { el } from './dom';
import { ITEM_ICON } from './icons';

/** An item's icon and name, with a count when there is more than one. */
export function itemChip(parent: HTMLElement, id: ItemId, count: number): HTMLElement {
  const info = itemInfo(id);
  const chip = el('span', 'item-chip', parent);
  chip.style.setProperty('--accent', RARITY_COLOR[info.rarity]);
  el('span', 'hud-item', chip).innerHTML = ITEM_ICON[id];
  el('span', '', chip, count > 1 ? `${info.name} x${count}` : info.name);
  return chip;
}
