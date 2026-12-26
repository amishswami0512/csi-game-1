import {
  LUCK_HALF, ODDS, RARITIES, RARITY, WEAPONS, type OddsTable, type Rarity, type WeaponStats,
} from '../config/balance';

/** Chance of each rarity in percent. Always totals 100. */
export function rarityOdds(luck: number, table: OddsTable = 'weapon'): Record<Rarity, number> {
  const { base, cap } = ODDS[table];
  const s = luck / (luck + LUCK_HALF);
  const weights = RARITIES.map((r, i) => base[i]! * (1 + RARITY[r].luckGain * s));
  const total = weights.reduce((a, b) => a + b, 0);
  const odds = Object.fromEntries(RARITIES.map((r, i) => [r, (weights[i]! / total) * 100])) as Record<Rarity, number>;
  const excess = Math.max(0, odds.Legendary - cap);
  odds.Legendary -= excess;
  odds.Common += excess;
  return odds;
}

export function rollRarity(luck: number, random: () => number, table: OddsTable = 'weapon'): Rarity {
  const odds = rarityOdds(luck, table);
  let roll = random() * 100;
  for (const r of RARITIES) {
    roll -= odds[r];
    if (roll < 0) return r;
  }
  return 'Common';
}

/** A locked rarity becomes the highest one unlocked at this level. */
export function applyLevelLock(rolled: Rarity, level: number): Rarity {
  if (level >= RARITY[rolled].level) return rolled;
  return RARITIES.filter((r) => level >= RARITY[r].level).at(-1) ?? 'Common';
}

export function rollWeapon(luck: number, level: number, random: () => number): WeaponStats {
  const rarity = applyLevelLock(rollRarity(luck, random), level);
  const pool = WEAPONS.filter((w) => w.rarity === rarity);
  return pool[Math.floor(random() * pool.length)]!;
}
