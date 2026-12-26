import type { Attribute, Card } from '../cards/cards';
import { applyCard } from '../cards/cards';
import { FEEL, type WeaponStats } from '../config/balance';
import type { Player } from '../player/Player';
import type { Run } from '../run/Run';
import { el, uiRoot } from './dom';
import { percent, seconds, short } from './format';
import { dress, stars } from './rarity';

const ATTRIBUTE_TEXT: Record<Attribute, { name: string; about: string; read: (p: Player) => string }> = {
  maxHealth: { name: 'Max Health', about: 'More health, and heals you by the same amount', read: (p) => short(p.maxHealth) },
  defense: { name: 'Defense', about: 'Less damage from everything, including your own bullets', read: (p) => short(p.defense) },
  luck: { name: 'Luck', about: 'Better odds of rare weapons', read: (p) => short(p.luck) },
  dexterity: { name: 'Dexterity', about: 'Faster firing', read: (p) => percent(p.dexterity) },
  moveSpeed: { name: 'Movement Speed', about: 'Move faster', read: (p) => percent(p.moveBonus) },
  dodgeCharges: { name: 'Observation', about: 'One more dodge charge', read: (p) => `${p.dodgeCharges} charges` },
  dodgeCooldown: { name: 'Observation', about: 'Shorter cooldown', read: (p) => seconds(p.dodgeCooldown) },
};

const EMBLEM: Record<Attribute, string> = {
  maxHealth: '♥', defense: '◆', luck: '♣', dexterity: '»', moveSpeed: '➤', dodgeCharges: '◉', dodgeCooldown: '◉',
};

const bulletsPerPull = (w: WeaponStats): number => w.pellets * w.burst * (w.rear ? 2 : 1);

function damageText(w: WeaponStats): string {
  return bulletsPerPull(w) > 1 ? `${w.damage} × ${bulletsPerPull(w)}` : String(w.damage);
}

const WEAPON_ROWS: readonly { name: string; value: (w: WeaponStats) => number; text: (w: WeaponStats) => string }[] = [
  { name: 'Damage', value: (w) => w.damage * bulletsPerPull(w), text: damageText },
  { name: 'Fire rate', value: (w) => w.shotsPerSecond, text: (w) => `${short(w.shotsPerSecond)}/s` },
  { name: 'Bullet speed', value: (w) => w.bulletSpeed, text: (w) => String(w.bulletSpeed) },
  {
    name: 'Damage per second',
    value: (w) => w.damage * bulletsPerPull(w) * w.shotsPerSecond,
    text: (w) => short(w.damage * bulletsPerPull(w) * w.shotsPerSecond),
  },
];

/** The value after taking a card, found by applying it to a copy of the player. */
function preview(player: Player, attribute: Attribute): string {
  const copy = Object.assign(Object.create(Object.getPrototypeOf(player) as object) as Player, player);
  applyCard(copy, attribute);
  return ATTRIBUTE_TEXT[attribute].read(copy);
}

export class LevelUp {
  private readonly root = el('div', 'overlay', uiRoot());
  private readonly openedAt = performance.now();
  private readonly onKey = (e: KeyboardEvent): void => {
    const index = ['1', '2', '3'].indexOf(e.key);
    if (index >= 0 && !e.repeat) this.choose(index);
  };

  constructor(run: Run, private readonly onPick: (index: number) => void) {
    const box = el('div', 'levelup', this.root);
    el('h1', '', box, `Level ${run.level}`);
    el('p', 'muted', box, 'Pick one card');
    const row = el('div', 'cards', box);
    run.choice?.forEach((card, i) => this.addCard(row, card, i, run));
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.root.remove();
  }

  private choose(index: number): void {
    if (performance.now() - this.openedAt >= FEEL.cardGuard * 1000) this.onPick(index);
  }

  private addCard(row: HTMLElement, card: Card, index: number, run: Run): void {
    const box = el('button', 'card', row);
    box.addEventListener('click', () => this.choose(index));
    el('span', 'card-key', box, String(index + 1));
    if (card.type === 'weapon') this.fillWeapon(box, card.weapon, run.weapon);
    else this.fillAttribute(box, card.attribute, run.player);
  }

  private fillWeapon(box: HTMLElement, weapon: WeaponStats, held: WeaponStats): void {
    dress(box, weapon.rarity);
    el('span', 'card-kind', box, `${stars(weapon.rarity)} ${weapon.rarity} weapon`);
    el('span', 'card-name', box, weapon.name);
    el('span', 'card-about', box, weapon === held ? 'You already have this' : weapon.note);
    const table = el('span', 'card-table', box);
    el('span', 'muted', table, `Replaces ${held.name}`);
    for (const { name, value, text } of WEAPON_ROWS) {
      const line = el('span', 'card-row', table);
      el('span', 'muted', line, name);
      const change = Math.sign(value(weapon) - value(held));
      el('span', '', line, text(held));
      el('b', change < 0 ? 'worse' : '', line, `${change > 0 ? '▲' : change < 0 ? '▼' : '='} ${text(weapon)}`);
    }
  }

  private fillAttribute(box: HTMLElement, attribute: Attribute, player: Player): void {
    const { name, about, read } = ATTRIBUTE_TEXT[attribute];
    box.classList.add('attribute');
    el('span', 'card-emblem', box, EMBLEM[attribute]);
    el('span', 'card-kind', box, 'Attribute');
    el('span', 'card-name', box, name);
    el('span', 'card-about', box, about);
    const change = el('span', 'card-change', box);
    el('span', 'muted', change, read(player));
    el('span', 'muted', change, '→');
    el('b', '', change, preview(player, attribute));
  }
}
