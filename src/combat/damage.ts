import { DEFENSE_HALF } from '../config/balance';

/** Damage left after Defense. Never reaches zero, however high Defense goes. */
export function afterDefense(damage: number, defense: number): number {
  return damage * (1 - defense / (defense + DEFENSE_HALF));
}
