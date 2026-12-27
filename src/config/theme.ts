import type { BossId, Rarity } from './balance';

/** Mint is yours and safe. Coral can hurt you. Nothing else may use those two colours. */
export const COLOR = {
  outside: 0x0f232c,
  floor: 0x1c3d49,
  floorTile: 0x20444f,
  shadow: 0x122a34,
  wallTop: 0xf1e3c8,
  wallInset: 0xe2cfab,
  wallEdge: 0xb99a6b,
  safe: 0x74f2cf,
  safeCore: 0xf0fffa,
  danger: 0xff5b45,
  dangerCore: 0xfff0dc,
  player: 0x74f2cf,
  playerDark: 0x1f8f7a,
  gun: 0xf5f7f2,
  basic: 0xa594f9,
  fast: 0xffd34d,
  tank: 0x5f8dff,
  ranged: 0xff7ad9,
  bank: 0xffd97a,
  boss: 0x7d4dff,
  bossTrim: 0xffe9b8,
  straw: 0xf2cf72,
  ribbon: 0x8f2f45,
  enemyShot: 0xff7ad9,
  gem: 0xc6f04f,
  gemDark: 0x7fae1f,
  crystal: 0xff5fc0,
  crystalDark: 0xc42b8d,
  crystalLight: 0xffd3ef,
  outline: 0x0f232c,
  white: 0xffffff,
} as const;

export const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

export const RARITY_COLOR: Record<Rarity, string> = {
  Common: '#c9d6da',
  Uncommon: '#93d860',
  Rare: '#62adff',
  Epic: '#c78bff',
  Legendary: '#ffb52e',
};

/** Body colour of each boss. Its trim is always COLOR.bossTrim. */
export const BOSS_COLOR: Record<BossId, number> = {
  warden: 0x7d4dff, crowned: 0x7d4dff, lamplighter: 0x3b55c4, spadeworth: 0x8c5b36, choirmaster: 0x2c6fae, magistrate: 0x56566c,
};

export const toNumber = (hex: string): number => parseInt(hex.slice(1), 16);
