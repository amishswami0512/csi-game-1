import { ARENA_ORDER, BOSS_ORDER, RARITIES, TRAVEL, WEAPONS } from '../config/balance';
import { ITEMS } from '../items/items';
import { ARENA_LORE, BOSS_LORE } from '../lore/lore';
import type { Run } from '../run/Run';
import { el, uiRoot } from './dom';

export const debugEnabled = (search: string = window.location.search): boolean =>
  new URLSearchParams(search).get('debug') === '1';

/** Test controls, only created with ?debug=1. Using any of them keeps the run out of the best score. */
export class DebugPanel {
  private readonly root = el('div', 'debug', uiRoot());

  constructor(private readonly run: () => Run) {
    el('b', '', this.root, 'Debug');
    this.number('Level', 1, (r, n) => r.setLevel(n));
    this.number('Wave', 1, (r, n) => r.startWave(n));

    this.number('Luck', 0, (r, n) => (r.player.luck = n));
    this.choose('Weapon', WEAPONS.map((w) => w.name), (r, i) => r.equip(WEAPONS[i]!));
    this.choose('Get item', ITEMS.map((x) => x.name), (r, i) => r.gain(ITEMS[i]!.id));
    this.choose('Cards', RARITIES, (r, i) => r.offerCards(RARITIES[i]!));

    this.choose('Arena', ARENA_ORDER.map((id) => ARENA_LORE[id].name), (r, i) => r.startWave(i * TRAVEL.wavesPerArena + 1));
    const bosses = [...BOSS_ORDER.mini, ...BOSS_ORDER.major];
    this.choose('Boss', bosses.map((id) => BOSS_LORE[id].name), (r, i) => r.spawnBoss(bosses[i]!));
    this.action('Mini chest', (r) => r.dropChest(r.player.x + 90, r.player.y, 'mini'));
    this.action('Major chest', (r) => r.dropChest(r.player.x + 90, r.player.y, 'major'));
    this.action('Kill all', (r) => r.killAll());
    this.action('Lose 20 health', (r) => r.hurt(20));

    const toggle = el('label', '', this.root, 'Invincible');
    const box = el('input', '', toggle);
    box.type = 'checkbox';
    box.addEventListener('change', () => {
      this.use((r) => (r.invincible = box.checked));
      box.blur();
    });
  }

  destroy(): void {
    this.root.remove();
  }

  private use(action: (run: Run) => void): void {
    const run = this.run();
    run.debugUsed = true;
    action(run);
  }

  /** A list that acts as soon as something is picked, then resets, so the same choice can be made twice. */
  private choose(name: string, options: readonly string[], apply: (run: Run, index: number) => void): void {
    const row = el('label', '', this.root, name);
    const select = el('select', '', row);
    for (const text of ['Pick', ...options]) el('option', '', select, text);
    select.addEventListener('change', () => {
      const index = select.selectedIndex - 1;
      if (index >= 0) this.use((r) => apply(r, index));
      select.selectedIndex = 0;
      select.blur();
    });
  }

  private number(name: string, value: number, apply: (run: Run, n: number) => void): void {
    const form = el('form', '', this.root);
    const label = el('label', '', form, name);
    const input = el('input', '', label);
    Object.assign(input, { type: 'number', min: String(Math.min(1, value)), max: '99', value: String(value) });
    input.addEventListener('focus', () => input.select());
    // Out-of-range numbers are clamped below instead of being refused.
    form.noValidate = true;
    el('button', '', form, 'Set');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.use((r) => apply(r, Math.max(Math.min(1, value), Math.min(99, Math.floor(Number(input.value)) || value))));
      // Give the keyboard back to the game.
      (document.activeElement as HTMLElement | null)?.blur();
    });
  }

  private action(name: string, apply: (run: Run) => void): void {
    const button = el('button', '', this.root, name);
    button.addEventListener('click', () => {
      this.use(apply);
      button.blur();
    });
  }
}
