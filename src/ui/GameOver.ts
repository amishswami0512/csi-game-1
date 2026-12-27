import type { RunResult } from '../run/results';
import { el } from './dom';
import { percent, seconds, time, whole } from './format';
import type { ItemId } from '../items/items';
import { itemChip } from './itemChip';
import { LAST_WORDS } from '../lore/lore';
import { Screen } from './Screen';

export class GameOver extends Screen {
  constructor(result: RunResult, best: RunResult | null, isBest: boolean, on: { restart: () => void; quit: () => void }) {
    super(result.mode === 'chaos' ? 'Game over: Chaos mode' : 'Game over');
    el('div', 'score', this.panel, whole(result.score));
    if (isBest) el('p', 'best new', this.panel, 'New best score!');
    else el('p', 'best', this.panel, `Best: ${whole(best?.score ?? 0)}`);

    el('p', 'last-words muted', this.panel, LAST_WORDS[Math.floor(Math.random() * LAST_WORDS.length)]);

    const stats = el('dl', 'stats', this.panel);
    const { attributes: a } = result;
    const rows: [string, string][] = [
      ['Wave', whole(result.wave)], ['Survived', time(result.survivalTime)],
      ['Kills', whole(result.kills)], ['Level', whole(result.level)],
      ['Damage dealt', whole(result.damageDealt)], ['Damage taken', whole(result.damageTaken)],
      ['Bank-shot kills', whole(result.bankKills)], ['Damage to yourself', whole(result.ownDamage)],
      ['Weapon', result.weapon], ['Max health', whole(a.maxHealth)],
      ['Defense', whole(a.defense)], ['Luck', whole(a.luck)],
      ['Fire rate', percent(a.dexterity)], ['Move speed', whole(a.moveSpeed)],
      ['Dodge charges', whole(a.dodgeCharges)], ['Dodge cooldown', seconds(a.dodgeCooldown)],
    ];
    for (const [name, value] of rows) {
      const row = el('div', '', stats);
      el('dt', '', row, name);
      el('dd', '', row, value);
    }
    if (result.items.length > 0) {
      const row = el('div', 'item-row', this.panel);
      for (const { id, count } of result.items) itemChip(row, id as ItemId, count);
    }
    this.button('Play again', on.restart);
    this.button('Main menu', on.quit, true);
  }
}
