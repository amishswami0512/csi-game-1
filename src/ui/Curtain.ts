import { ARENA_ORDER, FEEL, type ArenaId } from '../config/balance';
import { ARENA_LORE } from '../lore/lore';
import { el, uiRoot } from './dom';

/** Covers the screen while the arena changes, then opens on the new one. */
export class Curtain {
  private readonly root = el('div', 'curtain', uiRoot());
  private readonly timers: number[];

  constructor(to: ArenaId, onCovered: () => void, onOpen: () => void) {
    const { name, travel } = ARENA_LORE[to];
    this.root.dataset.arena = to;
    const stops = el('div', 'stops', this.root);
    for (const id of ARENA_ORDER) el('span', id === to ? 'stop here' : 'stop', stops, ARENA_LORE[id].name);
    el('h1', '', this.root, name);
    el('p', '', this.root, travel);
    const { cover, hold } = FEEL.travel;
    this.root.style.setProperty('--time', `${cover}s`);
    void this.root.offsetWidth;
    this.root.classList.add('closed');
    this.timers = [
      window.setTimeout(onCovered, cover * 1000),
      window.setTimeout(() => {
        this.root.classList.remove('closed');
        this.root.classList.add('opening');
        onOpen();
      }, (cover + hold) * 1000),
      window.setTimeout(() => this.root.remove(), (cover * 2 + hold) * 1000),
    ];
  }

  destroy(): void {
    this.timers.forEach((t) => window.clearTimeout(t));
    this.root.remove();
  }
}
