import { FEEL } from '../config/balance';
import type { Run } from '../run/Run';
import { el, uiRoot } from './dom';

const LOW_HEALTH = 0.3;

export class Hud {
  private readonly root = el('div', 'hud', uiRoot());
  private readonly health = el('div', 'health', this.root);
  private readonly track = el('div', 'health-track', this.health);
  private readonly lag = el('div', 'health-lag', this.track);
  private readonly fill = el('div', 'health-fill', this.track);
  private readonly healthText = el('div', 'health-text', this.track);
  private readonly wave = el('div', 'hud-wave', this.root);
  private readonly kills = el('div', 'hud-kills', this.root);
  private readonly bannerBox = el('div', 'banner', this.root);
  private last = '';

  update(run: Run): void {
    const { player } = run;
    const health = Math.ceil(player.health);
    const state = [health, player.maxHealth, run.waves.wave, run.enemiesLeft, run.kills].join();
    if (state === this.last) return;
    this.last = state;

    const part = player.health / player.maxHealth;
    this.fill.style.transform = this.lag.style.transform = `scaleX(${part})`;
    this.health.classList.toggle('low', part <= LOW_HEALTH);
    this.healthText.textContent = `${health} / ${player.maxHealth}`;
    this.kills.textContent = `${run.kills} kills`;
    this.wave.textContent = run.waves.wave ? `Wave ${run.waves.wave}` : 'Get ready';
    if (run.enemiesLeft) el('small', '', this.wave, `${run.enemiesLeft} left`);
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
