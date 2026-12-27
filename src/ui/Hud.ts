import { FEEL, VOICE, xpToNext } from '../config/balance';
import { RARITY_COLOR } from '../config/theme';
import type { Enemy } from '../enemies/EnemySystem';
import { BOSS_LORE, HERO } from '../lore/lore';
import type { Run } from '../run/Run';
import { el, uiRoot } from './dom';
import { itemInfo } from '../items/items';
import { percent, seconds, short, whole } from './format';
import { ITEM_ICON } from './icons';

export class Hud {
  private readonly root = el('div', 'hud', uiRoot());
  private readonly vignette = el('div', 'vignette', this.root);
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
  private readonly items = el('div', 'hud-items', this.root);
  private lastItems = '';
  private readonly ability = el('div', 'ability', this.root);
  private readonly abilityKey = el('span', 'ability-key', this.ability, 'R');
  private readonly abilityState = el('span', 'ability-state', this.ability);
  private readonly pips = el('span', 'pips', this.ability);
  private readonly boss = el('div', 'boss-bar', this.root);
  private readonly bossName = el('div', '', this.boss);
  private readonly bossFill = el('div', 'boss-fill', el('div', 'boss-track', this.boss));
  private lastAbility = '';
  private lastBoss = '';
  private readonly bannerBox = el('div', 'banner', this.root);
  private readonly speech = el('div', 'speech', this.root);
  private readonly combo = el('div', 'combo', this.root);
  private readonly comboText = el('b', '', this.combo);
  private readonly comboFill = el('i', '', el('span', '', this.combo));
  private last = '';

  constructor(onPause: () => void) {
    const pause = el('button', 'pause', this.root);
    pause.setAttribute('aria-label', 'Pause');
    pause.tabIndex = -1;
    pause.addEventListener('click', onPause);
    this.abilityState.before(el('span', 'ability-name', this.ability, 'Observation'));
  }

  update(run: Run): void {
    this.updateAbility(run);
    this.updateItems(run);
    this.updateCombo(run);
    this.root.classList.toggle('frozen', run.frozen > 0);
    this.updateBoss(run.foes.enemies.find((e) => e.boss));
    const { player: p, weapon } = run;
    const health = Math.ceil(p.health);
    const state = [
      health, p.maxHealth, run.score, run.waves.wave, run.enemiesLeft, run.kills, run.level, run.xp,
      weapon.name, p.defense, p.luck, p.dexterity, p.moveBonus, p.itemSpeed,
    ].join();
    if (state === this.last) return;
    this.last = state;

    const part = p.health / p.maxHealth;
    this.fill.style.transform = this.lag.style.transform = `scaleX(${part})`;
    this.health.classList.toggle('low', part <= FEEL.lowHealth);
    this.vignette.classList.toggle('low', part <= FEEL.lowHealth && part > 0);
    this.healthText.textContent = `${health} / ${p.maxHealth}`;
    this.level.textContent = `Level ${run.level}`;
    this.xpFill.style.transform = `scaleX(${Math.min(1, run.xp / xpToNext(run.level))})`;
    this.kills.replaceChildren();
    el('small', '', this.kills, 'Score');
    el('b', '', this.kills, whole(run.score));
    el('small', '', this.kills, `Kills ${run.kills}`);
    this.wave.textContent = run.practice ? 'Practice' : run.waves.wave ? `Wave ${run.waves.wave}` : 'Get ready';
    const notes = [run.mode === 'chaos' ? 'Chaos' : '', run.enemiesLeft && !run.practice ? `${run.enemiesLeft} left` : ''].filter(Boolean);
    if (notes.length > 0) el('small', '', this.wave, notes.join(', '));

    this.weapon.textContent = weapon.name;
    this.weapon.style.color = RARITY_COLOR[weapon.rarity];
    el('small', '', this.weapon, weapon.rarity);
    this.attributes.replaceChildren();
    const rows = [
      ['Defense', short(p.defense)], ['Luck', short(p.luck)],
      ['Fire rate', percent(p.dexterity)], ['Speed', percent(p.moveBonus + p.itemSpeed)],
    ] as const;
    for (const [name, value] of rows) {
      const item = el('span', '', this.attributes, `${name} `);
      el('b', '', item, value);
    }
  }

  private updateCombo({ combo, comboLeft, comboTime }: Run): void {
    this.combo.classList.toggle('show', combo > 0);
    if (combo === 0) return;
    const text = combo > 1 ? `Bank shots ×${combo}` : 'Bank shot';
    if (this.comboText.textContent !== text) this.comboText.textContent = text;
    this.comboFill.style.transform = `scaleX(${comboLeft / comboTime})`;
  }

  private updateAbility(run: Run): void {
    const { state, charges, cooldownLeft } = run.observation;
    const max = run.player.dodgeCharges;
    const text = state === 'cooldown' ? seconds(cooldownLeft) : state === 'active' ? 'Active' : 'Ready';
    const key = [text, charges, max].join();
    if (key === this.lastAbility) return;
    this.lastAbility = key;
    this.ability.dataset.state = state;
    this.abilityState.textContent = text;
    const total = Math.max(max, charges);
    if (this.pips.childElementCount !== total) {
      this.pips.replaceChildren();
      for (let i = 0; i < total; i++) el('i', '', this.pips);
    }
    [...this.pips.children].forEach((pip, i) => pip.classList.toggle('on', i < charges));
    const ready = state === 'cooldown' ? 1 - cooldownLeft / run.observation.cooldown : 1;
    this.abilityKey.style.setProperty('--fill', `${Math.max(0, ready) * 100}%`);
  }

  private updateItems(run: Run): void {
    const owned = run.items.list();
    const waiting = run.clockWait > 0;
    const key = JSON.stringify([owned, waiting]);
    if (key === this.lastItems) return;
    this.lastItems = key;
    this.items.replaceChildren();
    for (const { id, count } of owned) {
      const box = el('span', 'hud-item', this.items);
      box.style.setProperty('--accent', RARITY_COLOR[itemInfo(id).rarity]);
      box.innerHTML = ITEM_ICON[id];
      box.classList.toggle('waiting', id === 'stoppedClock' && waiting);
      if (count > 1) el('b', '', box, String(count));
    }
  }

  private updateBoss(boss: Enemy | undefined): void {
    const key = boss ? `${boss.boss!.id},${Math.ceil(boss.health)}` : '';
    if (key === this.lastBoss) return;
    this.lastBoss = key;
    this.boss.classList.toggle('show', Boolean(boss));
    if (!boss) return;
    this.bossName.textContent = BOSS_LORE[boss.boss!.id].name;
    this.bossFill.style.transform = `scaleX(${boss.health / boss.maxHealth})`;
  }

  /** A quote makes it a boss introduction, which stays up a little longer. */
  banner(title: string, detail = '', quote = ''): void {
    this.bannerBox.classList.toggle('boss', Boolean(quote));
    this.bannerBox.textContent = title;
    if (detail) el('small', '', this.bannerBox, detail);
    if (quote) el('small', '', this.bannerBox, quote);
    this.bannerBox.style.setProperty('--time', `${quote ? FEEL.bossBannerTime : FEEL.bannerTime}s`);
    this.bannerBox.classList.remove('show');
    void this.bannerBox.offsetWidth; // Restarts the animation if one is still playing.
    this.bannerBox.classList.add('show');
  }

  /** One of Kuro's lines, along the bottom and out of the way. */
  say(line: string): void {
    this.speech.replaceChildren();
    el('b', '', this.speech, HERO.name);
    el('span', '', this.speech, line);
    this.speech.style.setProperty('--time', `${VOICE.showTime}s`);
    this.speech.classList.remove('show');
    void this.speech.offsetWidth;
    this.speech.classList.add('show');
  }

  show(visible: boolean): void {
    this.root.style.display = visible ? '' : 'none';
  }

  /** Reddens the edges of the screen for a moment. */
  hurt(): void {
    this.vignette.classList.remove('hit');
    void this.vignette.offsetWidth;
    this.vignette.classList.add('hit');
  }

  destroy(): void {
    this.root.remove();
  }
}
