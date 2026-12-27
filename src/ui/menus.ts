import { MODES } from '../config/balance';
import type { RunResult } from '../run/results';
import type { Settings } from '../run/settings';
import { el } from './dom';
import { time, whole } from './format';
import { itemInfo, type ItemId } from '../items/items';
import { itemChip } from './itemChip';
import { Screen } from './Screen';

/** The game's idea in one line: out safe, back dangerous. */
const LOGO = `<svg viewBox="0 0 440 74" aria-hidden="true">
  <rect x="0" y="62" width="440" height="12" rx="3" fill="#f1e3c8"/>
  <path d="M24 6 L214 56" stroke="#74f2cf" stroke-width="7" stroke-linecap="round"/>
  <path d="M226 56 L402 10" stroke="#ff5b45" stroke-width="7" stroke-linecap="round"/>
  <circle cx="402" cy="10" r="8" fill="#ff5b45"/><circle cx="402" cy="10" r="4" fill="#fff0dc"/>
</svg>`;

export class MainMenu extends Screen {
  constructor(best: RunResult | null, chaosBest: RunResult | null, on: { play: () => void; chaos: () => void; tutorial: () => void; howTo: () => void; codex: () => void; settings: () => void }) {
    super('');
    this.root.classList.add('clear');
    this.panel.classList.add('title');
    el('h1', '', this.panel, 'Ricochet Survivors');
    el('div', 'logo', this.panel).innerHTML = LOGO;
    this.button('Play', on.play);
    this.button('Chaos mode', on.chaos, true);
    this.button('Tutorial', on.tutorial, true);
    this.button('How to Play', on.howTo, true);
    this.button('Codex', on.codex, true);
    this.button('Settings', on.settings, true);
    const text = best
      ? `Best run: ${whole(best.score)} points, wave ${best.wave}, ${time(best.survivalTime)}`
      : 'No best run yet';
    el('p', 'best', this.panel, text);
    if (chaosBest) el('p', 'muted', this.panel, `Chaos best: ${whole(chaosBest.score)} points, wave ${chaosBest.wave}`);
    el('p', 'muted', this.panel, 'Needs a keyboard and mouse. There are no touch controls.');
  }
}

export class HowToPlay extends Screen {
  constructor(back: () => void) {
    super('How to Play', back);
    const rule = (mark: string, title: string, text: string): void => {
      const row = el('div', 'rule', this.panel);
      el('span', `mark ${mark}`, row, mark === 'key' ? title : '');
      const body = el('div', '', row);
      if (mark !== 'key') el('b', '', body, title);
      el('div', '', body, text);
    };
    rule('safe', 'Fresh bullets are safe', 'They only hurt enemies.');
    rule('danger', 'Bounced bullets hurt you too', 'After one bounce they do half damage, to anyone. They vanish on the next wall or 1 second after firing.');
    rule('bank', 'Bank shots pay', 'Every hit with a bounced bullet scores, and each one in a row scores more. Kills that way give half as much XP again. A bullet that just misses you scores too.');
    rule('key', 'WASD', 'Move. Your gun always fires towards the mouse, so mind the walls.');
    rule('key', 'R', 'Observation: automatically dodge bullets until its charges run out. It does not stop zombies touching you.');
    rule('key', 'Esc', 'Pause.');
    rule('gem', 'Collect crystals to level up', 'Pick one card each level. A weapon card replaces your gun.');
    rule('key', 'Chest', 'Every boss drops one. Walk into it for an item that lasts the whole run.');
    el('p', 'muted', this.panel, `Chaos mode: ${MODES.chaos.shots} times the bullets, ${MODES.chaos.maxBounces} bounces each, hordes of zombies, constant bosses, lots of Luck and double points. It keeps its own best run.`);
    this.button('Back', back);
  }
}

export class SettingsMenu extends Screen {
  constructor(settings: Settings, onChange: () => void, back: () => void) {
    super('Settings', back);
    const slider = (label: string, key: 'effects' | 'music'): void => {
      const row = el('label', 'setting', this.panel, label);
      const input = el('input', '', row);
      const value = el('span', '', row, `${Math.round(settings[key] * 100)}%`);
      Object.assign(input, { type: 'range', min: '0', max: '100', step: '5', value: String(settings[key] * 100) });
      input.addEventListener('input', () => {
        settings[key] = Number(input.value) / 100;
        value.textContent = `${input.value}%`;
        onChange();
      });
    };
    slider('Sound effects', 'effects');
    slider('Music', 'music');
    const row = el('label', 'setting', this.panel, 'Screen shake');
    const box = el('input', '', row);
    box.type = 'checkbox';
    box.checked = settings.shake;
    box.addEventListener('change', () => {
      settings.shake = box.checked;
      onChange();
    });
    this.button('Back', back);
  }
}

export class PauseMenu extends Screen {
  constructor(items: readonly { id: ItemId; count: number }[], on: { resume: () => void; codex: () => void; settings: () => void; restart: () => void; quit: () => void }) {
    super('Paused', on.resume);
    this.button('Resume', on.resume);
    this.button('Codex', on.codex, true);
    this.button('Settings', on.settings, true);
    this.button('Restart', on.restart, true);
    this.button('Main menu', on.quit, true);
    if (items.length > 0) {
      const list = el('div', 'item-list', this.panel);
      for (const { id, count } of items) {
        const row = itemChip(list, id, count);
        el('small', 'muted', row, itemInfo(id).about);
      }
    }
  }
}
