import { paintProp } from '../arena/propArt';
import { ARENA_ORDER, BOSS_ORDER, type ArenaId, type EnemyKind, type PropKind } from '../config/balance';
import { RARITY_COLOR } from '../config/theme';
import { portrait } from '../enemies/art';
import { ITEMS } from '../items/items';
import { ARENA_LORE, BOSS_LORE, ENEMY_LORE, HERO, STORY } from '../lore/lore';
import { el } from './dom';
import { ITEM_ICON } from './icons';
import { Screen } from './Screen';

const DOT = `<svg viewBox="0 0 92 92" aria-hidden="true" stroke="#0f232c" stroke-width="3">
  <rect x="58" y="42" width="30" height="13" rx="3" fill="#f1e3c8"/><circle cx="44" cy="50" r="27" fill="#3fd6b0"/>
  <ellipse cx="42" cy="30" rx="38" ry="10" fill="#f2c14e"/><path d="M22 28c0-26 40-26 40 0z" fill="#f2c14e"/><path d="M22 28h40v-6H22z" fill="#c9485b"/>
  <circle cx="50" cy="48" r="2.5" fill="#0f232c"/><circle cx="62" cy="48" r="2.5" fill="#0f232c"/><path d="M50 58q7 6 13-1" fill="none"/>
</svg>`;

const LANDMARK: Record<ArenaId, PropKind> = { yard: 'bell', ship: 'mainmast', snow: 'tree' };

type Fill = (body: HTMLElement) => void;

function entry(body: HTMLElement, picture: HTMLElement | string, name: string, tag: string, text: string, color = ''): void {
  const row = el('div', 'entry', body);
  if (typeof picture === 'string') row.innerHTML = picture;
  else row.append(picture);
  const box = el('div', '', row);
  el('h2', '', box, name).style.color = color;
  if (tag) el('span', 'muted', box, tag);
  el('p', '', box, text);
}

const TABS: readonly (readonly [string, Fill])[] = [
  ['Story', (body) => STORY.forEach((text) => el('p', '', body, text))],
  ['Dot', (body) => {
    entry(body, DOT, HERO.name, HERO.role, HERO.bio[0]);
    el('p', '', body, HERO.bio[1]);
  }],
  ['Places', (body) => {
    for (const id of ARENA_ORDER) entry(body, paintProp(LANDMARK[id]), ARENA_LORE[id].name, '', ARENA_LORE[id].bio);
  }],
  ['The restless', (body) => {
    for (const kind of Object.keys(ENEMY_LORE) as EnemyKind[]) entry(body, portrait(kind), ENEMY_LORE[kind].name, '', ENEMY_LORE[kind].bio);
  }],
  ['Bosses', (body) => {
    for (const tier of ['mini', 'major'] as const) {
      for (const id of BOSS_ORDER[tier]) {
        const { name, title, bio } = BOSS_LORE[id];
        entry(body, portrait(id), name, `${tier === 'mini' ? 'Mini-boss' : 'Major boss'}. ${title}`, bio);
      }
    }
  }],
  ['Lost property', (body) => {
    for (const item of ITEMS) {
      const icon = el('span', 'hud-item', body);
      icon.style.setProperty('--accent', RARITY_COLOR[item.rarity]);
      icon.innerHTML = ITEM_ICON[item.id];
      entry(body, icon, item.name, item.rarity, `${item.about} ${item.lore}`, RARITY_COLOR[item.rarity]);
    }
  }],
];

export class Codex extends Screen {
  constructor(back: () => void) {
    super('Codex', back);
    this.panel.classList.add('codex');
    const tabs = el('div', 'tabs', this.panel);
    tabs.setAttribute('role', 'tablist');
    const body = el('div', 'codex-body', this.panel);
    body.tabIndex = 0;
    const buttons = TABS.map(([name, fill]) => {
      const tab = el('button', 'tab', tabs, name);
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => {
        for (const b of buttons) b.setAttribute('aria-selected', String(b === tab));
        body.replaceChildren();
        body.scrollTop = 0;
        fill(body);
      });
      return tab;
    });
    buttons[0]?.click();
    this.button('Back', back);
  }
}
