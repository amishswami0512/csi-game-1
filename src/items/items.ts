import { BANK, ITEM, RARITIES, type OddsTable, type Rarity } from '../config/balance';
import { rollRarity } from '../cards/rarity';

export type ItemId = keyof typeof ITEM;

export interface ItemInfo {
  readonly id: ItemId;
  readonly name: string;
  readonly rarity: Rarity;
  readonly about: string;
  /** A line of flavour for the codex and the chest. */
  readonly lore: string;
}

const pct = (n: number): string => `${Math.round(n * 100)}%`;

/** No item may add bounces or bullet lifetime. */
export const ITEMS: readonly ItemInfo[] = [
  { id: 'corkVest', name: 'Cork Vest', rarity: 'Common', about: `Your own bullets hurt you ${pct(1 - ITEM.corkVest.ownDamage)} less.`, lore: 'Smells of old wine. Works better than it should.' },
  { id: 'lodestone', name: 'Lodestone Crumb', rarity: 'Common', about: `Crystals fly to you from ${pct(ITEM.lodestone.pickup)} further away.`, lore: 'It also collects spoons.' },
  { id: 'barleySugar', name: 'Barley Sugar', rarity: 'Common', about: `Clearing a wave restores ${pct(ITEM.barleySugar.waveHeal)} more of your missing health.`, lore: 'One for now, one for after the screaming.' },
  { id: 'closeShave', name: 'Close Shave', rarity: 'Common', about: `Heals ${ITEM.closeShave.heal} health when your own ricochet just misses you.`, lore: 'He has no idea what the razor is for.' },
  { id: 'luckyRivet', name: 'Lucky Rivet', rarity: 'Uncommon', about: `+${ITEM.luckyRivet.luck} Luck.`, lore: 'Fell off the bell tower and missed everybody.' },
  { id: 'redThimble', name: 'Red Thimble', rarity: 'Uncommon', about: 'Heals 1 health for every 2 kills.', lore: 'A stitch in time, and then several more.' },
  { id: 'springHeel', name: 'Spring Heel', rarity: 'Uncommon', about: `Move ${pct(ITEM.springHeel.speed)} faster.`, lore: 'Only the left one. You learn to live with it.' },
  { id: 'cueChalk', name: 'Cue Chalk', rarity: 'Uncommon', about: `Killing with a bank shot heals ${ITEM.cueChalk.heal} health.`, lore: 'Blue nose, steady aim.' },
  { id: 'dampFog', name: 'Bottled Fog', rarity: 'Rare', about: `Zombies near you walk ${pct(ITEM.dampFog.slow)} slower.`, lore: 'Cold, grey and clingy, like the best company in Low Vesper.' },
  { id: 'tuningPin', name: 'Tuning Pin', rarity: 'Rare', about: `Observation cools down ${pct(1 - ITEM.tuningPin.cooldown)} faster.`, lore: 'A quarter turn and the whole world comes into pitch.' },
  { id: 'thornCuff', name: 'Thorn Cuff', rarity: 'Rare', about: `Zombies that touch you take ${ITEM.thornCuff.damage} damage and are thrown back.`, lore: 'Not for handshakes.' },
  { id: 'crookedRuler', name: 'Crooked Ruler', rarity: 'Rare', about: `Your ricochets deal ${pct(ITEM.crookedRuler.damage)} more damage to enemies. They hurt you no more than before.`, lore: 'Every angle is right if you hold it wrong enough.' },
  { id: 'spareHeartbeat', name: 'Spare Heartbeat', rarity: 'Epic', about: `The next blow that would kill you leaves you with ${pct(ITEM.spareHeartbeat.revive)} health instead. Used up when it does.`, lore: 'Somebody was not using it.' },
  { id: 'paddedWalls', name: 'Pocket Echo', rarity: 'Epic', about: `Your own bullets hurt you ${pct(1 - ITEM.paddedWalls.ownDamage)} less.`, lore: 'It repeats your mistakes back to you, more quietly.' },
  { id: 'oldGrudge', name: 'Old Grudge', rarity: 'Epic', about: `Deal ${pct(ITEM.oldGrudge.damage)} more damage to enemies. Your own bullets hurt you no more than before.`, lore: 'Kept warm for years, just in case.' },
  { id: 'rallyBell', name: 'Rally Bell', rarity: 'Epic', about: `Your bullets deal ${pct(ITEM.rallyBell.perCombo)} more damage for each bank shot in your combo, up to ${pct(ITEM.rallyBell.perCombo * BANK.comboCap)}. Combos last ${ITEM.rallyBell.time} s longer.`, lore: 'Ding. Ding. Ding. Good boy.' },
  { id: 'stoppedClock', name: 'Stopped Clock', rarity: 'Legendary', about: `When a hit leaves you below ${pct(ITEM.stoppedClock.below)} health, everything but you freezes for ${ITEM.stoppedClock.freeze} s. Recharges in ${ITEM.stoppedClock.recharge} s.`, lore: 'Right twice a day. This is the other time.' },
  { id: 'bellClapper', name: 'The Lost Clapper', rarity: 'Legendary', about: `Every ${ITEM.bellClapper.kills} kills, a bell tolls and deals ${ITEM.bellClapper.damage} damage to every enemy around you.`, lore: 'The tongue of the Evening Bell. It was in lost property the whole time.' },
];

export const itemInfo = (id: ItemId): ItemInfo => ITEMS.find((i) => i.id === id)!;

/** What the player owns, and what it all adds up to. */
export class Inventory {
  private readonly owned = new Map<ItemId, number>();

  count(id: ItemId): number {
    return this.owned.get(id) ?? 0;
  }

  add(id: ItemId): void {
    this.owned.set(id, this.count(id) + 1);
  }

  remove(id: ItemId): void {
    const left = this.count(id) - 1;
    if (left > 0) this.owned.set(id, left);
    else this.owned.delete(id);
  }

  list(): { id: ItemId; count: number }[] {
    return [...this.owned].map(([id, count]) => ({ id, count }));
  }

  isFull(id: ItemId): boolean {
    return this.count(id) >= ITEM[id].max;
  }

  /** Share of damage taken from the player's own bullets. */
  get ownDamage(): number {
    return ITEM.corkVest.ownDamage ** this.count('corkVest') * ITEM.paddedWalls.ownDamage ** this.count('paddedWalls');
  }

  get pickup(): number {
    return 1 + ITEM.lodestone.pickup * this.count('lodestone');
  }

  get waveHeal(): number {
    return ITEM.barleySugar.waveHeal * this.count('barleySugar');
  }

  get healPerKill(): number {
    return ITEM.redThimble.healPerKill * this.count('redThimble');
  }

  get healPerNearMiss(): number {
    return ITEM.closeShave.heal * this.count('closeShave');
  }

  get healPerBankShot(): number {
    return ITEM.cueChalk.heal * this.count('cueChalk');
  }

  /** Damage of bounced bullets, against enemies only. */
  get bankDamage(): number {
    return 1 + ITEM.crookedRuler.damage * this.count('crookedRuler');
  }

  /** Extra damage per combo step. */
  get comboDamage(): number {
    return ITEM.rallyBell.perCombo * this.count('rallyBell');
  }

  get comboTime(): number {
    return ITEM.rallyBell.time * this.count('rallyBell');
  }

  /** Walking speed left to nearby zombies. */
  get slow(): { radius: number; factor: number } {
    const n = this.count('dampFog');
    return { radius: n > 0 ? ITEM.dampFog.radius : 0, factor: (1 - ITEM.dampFog.slow) ** n };
  }

  get cooldown(): number {
    return ITEM.tuningPin.cooldown ** this.count('tuningPin');
  }

  get thorns(): number {
    return ITEM.thornCuff.damage * this.count('thornCuff');
  }

  get damage(): number {
    return 1 + ITEM.oldGrudge.damage * this.count('oldGrudge');
  }
}

/**
 * Rolls what a chest holds. If the player already has every copy of that rarity's
 * items, it steps down to the next rarity. Common items never run out.
 */
export function rollItem(table: OddsTable, luck: number, owned: Inventory, random: () => number): ItemInfo {
  for (let tier = RARITIES.indexOf(rollRarity(luck, random, table)); tier >= 0; tier--) {
    const pool = ITEMS.filter((i) => i.rarity === RARITIES[tier] && !owned.isFull(i.id));
    if (pool.length > 0) return pool[Math.floor(random() * pool.length)]!;
  }
  return ITEMS[0]!;
}
