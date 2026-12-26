import { FEEL, xpToNext } from '../config/balance';
import { RARITY_COLOR } from '../config/theme';
import type { Run } from '../run/Run';
import { el, uiRoot } from './dom';
import { percent, short } from './format';

const LOW_HEALTH = 0.3;

export class Hud {
  private readonly root = el('div', 'hud', uiRoot());
  private readonly health = el('div', 'health', this.root);
  private readonly track = el('div', 'health-track', this.health);
  private readonly lag = el('div', 'health-lag', this.track);
  private readonly fill = el('div', 'health-fill', this.track);
  private readonly healthText = el('div', 'health-text', this.track);
  private readonly xpRow = el('div', 'xp', this.root);
  private readonly level = el('span', '', this.xpRow);
  private readonly xpFill = el('div', 'xp-fill', el('div', 'xp-track', this.xpRow));
  private readonly wave = el('div', 'hud-wave', this.root);
  private readonly kills = el('div', 'hud-kills', this.root);
  private readonly corner = el('div', 'hud-corner', this.root);
  private readonly weapon = el('div', 'hud-weapon', this.corner);
  private readonly attributes = el('div', 'hud-attributes', this.corner);
  private readonly bannerBox = el('div', 'banner', this.root);
  private last = '';

  update(run: Run): void {
    const { player: p, weapon } = run;
    const health = Math.ceil(p.health);
    const state = [
      health, p.maxHealth, run.waves.wave, run.enemiesLeft, run.kills, run.level, run.xp,
      weapon.name, p.defense, p.luck, p.dexterity, p.moveBonus,
    ].join();
    if (state === this.last) return;
    this.last = state;

    const part = p.health / p.maxHealth;
    this.fill.style.transform = this.lag.style.transform = `scaleX(${part})`;
    this.health.classList.toggle('low', part <= LOW_HEALTH);
    this.healthText.textContent = `${health} / ${p.maxHealth}`;
    this.level.textContent = `Level ${run.level}`;
    this.xpFill.style.transform = `scaleX(${Math.min(1, run.xp / xpToNext(run.level))})`;
    this.kills.textContent = `${run.kills} kills`;
    this.wave.textContent = run.waves.wave ? `Wave ${run.waves.wave}` : 'Get ready';
    if (run.enemiesLeft) el('small', '', this.wave, `${run.enemiesLeft} left`);

    this.weapon.textContent = weapon.name;
    this.weapon.style.color = RARITY_COLOR[weapon.rarity];
    el('small', '', this.weapon, weapon.rarity);
    this.attributes.replaceChildren();
    const rows = [
      ['Defense', short(p.defense)], ['Luck', short(p.luck)],
      ['Fire rate', percent(p.dexterity)], ['Speed', percent(p.moveBonus)],
    ] as const;
    for (const [name, value] of rows) {
      const item = el('span', '', this.attributes, `${name} `);
      el('b', '', item, value);
    }
  }

  banner(title: string, detail = ''): void {
    this.bannerBox.textContent = title;
    if (detail) el('small', '', this.bannerBox, detail);
    this.bannerBox.style.setProperty('--time', `${FEEL.bannerTime}s`);
    this.bannerBox.classList.remove('show');
    void this.bannerBox.offsetWidth; // Restarts the animation if one is still playing.
    this.bannerBox.classList.add('show');
  }

  destroy(): void {
    this.root.remove();
  }
}
