import { ATTRIBUTES, type WeaponStats } from '../config/balance';
import type { Player } from '../player/Player';
import { rollWeapon } from './rarity';

export type Attribute =
  | 'maxHealth' | 'defense' | 'luck' | 'dexterity' | 'moveSpeed' | 'dodgeCharges' | 'dodgeCooldown';

export type Card = { type: 'weapon'; weapon: WeaponStats } | { type: 'attribute'; attribute: Attribute };

const EPS = 1e-9;

const isCapped = (p: Player, attribute: Attribute): boolean => {
  switch (attribute) {
    case 'dexterity': return p.dexterity >= ATTRIBUTES.dexterity.cap - EPS;
    case 'moveSpeed': return p.moveBonus >= ATTRIBUTES.moveSpeed.cap - EPS;
    case 'dodgeCharges': return p.dodgeCharges >= ATTRIBUTES.dodgeCharges.cap;
    case 'dodgeCooldown': return p.dodgeCooldown <= ATTRIBUTES.dodgeCooldown.cap;
    default: return false;
  }
};

/** An equal chance of each of the six attributes, rerolling any that is capped. */
export function rollAttribute(player: Player, random: () => number): Attribute {
  const faces = ['maxHealth', 'defense', 'luck', 'dexterity', 'moveSpeed', 'observation'] as const;
  for (;;) {
    const face = faces[Math.floor(random() * faces.length)]!;
    if (face !== 'observation') {
      if (!isCapped(player, face)) return face;
      continue;
    }
    // Observation is a coin flip between its two upgrades, until one of them is capped.
    const sides: Attribute[] = random() < 0.5 ? ['dodgeCharges', 'dodgeCooldown'] : ['dodgeCooldown', 'dodgeCharges'];
    const open = sides.find((side) => !isCapped(player, side));
    if (open) return open;
  }
}

export function rollCards(player: Player, level: number, random: () => number): Card[] {
  return [
    { type: 'weapon', weapon: rollWeapon(player.luck, level, random) },
    { type: 'attribute', attribute: rollAttribute(player, random) },
    { type: 'attribute', attribute: rollAttribute(player, random) },
  ];
}

export function applyCard(p: Player, attribute: Attribute): void {
  const { maxHealth, defense, luck, dexterity, moveSpeed, dodgeCharges, dodgeCooldown } = ATTRIBUTES;
  switch (attribute) {
    case 'maxHealth': p.raiseMaxHealth(maxHealth, maxHealth); break;
    case 'defense': p.defense += defense; break;
    case 'luck': p.luck += luck; break;
    case 'dexterity': p.dexterity = Math.min(dexterity.cap, p.dexterity + dexterity.step); break;
    case 'moveSpeed': p.moveBonus = Math.min(moveSpeed.cap, p.moveBonus + moveSpeed.step); break;
    case 'dodgeCharges': p.dodgeCharges = Math.min(dodgeCharges.cap, p.dodgeCharges + dodgeCharges.step); break;
    case 'dodgeCooldown': p.dodgeCooldown = Math.max(dodgeCooldown.cap, p.dodgeCooldown - dodgeCooldown.step); break;
  }
}
