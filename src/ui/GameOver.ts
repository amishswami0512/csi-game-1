import type { RunResult } from '../run/results';
import { percent, seconds } from './format';
import { el, uiRoot } from './dom';

const whole = (n: number): string => Math.round(n).toLocaleString('en');

export function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class GameOver {
  private readonly root = el('div', 'overlay', uiRoot());

  constructor(result: RunResult, best: RunResult | null, isBest: boolean, onRestart: () => void) {
    const panel = el('div', 'panel', this.root);
    el('h1', '', panel, 'Game over');
    el('div', 'score', panel, whole(result.score));
    if (isBest) el('p', 'best new', panel, 'New best score!');
    else el('p', 'best', panel, `Best: ${whole(best?.score ?? 0)}`);

    const stats = el('dl', 'stats', panel);
    const { attributes: a } = result;
    const rows: [string, string][] = [
      ['Wave', whole(result.wave)], ['Survived', formatTime(result.survivalTime)],
      ['Kills', whole(result.kills)], ['Level', whole(result.level)],
      ['Damage dealt', whole(result.damageDealt)], ['Damage taken', whole(result.damageTaken)],
      ['Max health', whole(a.maxHealth)], ['Defense', whole(a.defense)],
      ['Weapon', result.weapon], ['Fire rate', percent(a.dexterity)],
      ['Move speed', whole(a.moveSpeed)], ['Luck', whole(a.luck)],
      ['Dodge charges', whole(a.dodgeCharges)], ['Dodge cooldown', seconds(a.dodgeCooldown)],
    ];
    for (const [name, value] of rows) {
      const row = el('div', '', stats);
      el('dt', '', row, name);
      el('dd', '', row, value);
    }

    const button = el('button', 'button', panel, 'Play again');
    button.addEventListener('click', onRestart, { once: true });
    // Clicking the backdrop must not take focus away, so Enter and Space always restart.
    this.root.addEventListener('mousedown', (e) => e.preventDefault());
    button.focus();
  }

  destroy(): void {
    this.root.remove();
  }
}
