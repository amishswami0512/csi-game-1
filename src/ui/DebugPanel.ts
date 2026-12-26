import { WEAPONS } from '../config/balance';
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

    const row = el('label', '', this.root, 'Weapon');
    const select = el('select', '', row);
    for (const w of WEAPONS) el('option', '', select, w.name);
    select.addEventListener('change', () => {
      this.use((r) => r.equip(WEAPONS[select.selectedIndex]!));
      select.blur();
    });

    this.action('Spawn mini-boss', (r) => r.spawnBoss('mini'));
    this.action('Spawn major boss', (r) => r.spawnBoss('major'));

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

  private number(name: string, value: number, apply: (run: Run, n: number) => void): void {
    const form = el('form', '', this.root);
    const label = el('label', '', form, name);
    const input = el('input', '', label);
    Object.assign(input, { type: 'number', min: '1', max: '99', value: String(value) });
    input.addEventListener('focus', () => input.select());
    // Out-of-range numbers are clamped below instead of being refused.
    form.noValidate = true;
    el('button', '', form, 'Set');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.use((r) => apply(r, Math.max(1, Math.min(99, Math.floor(Number(input.value)) || 1))));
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
