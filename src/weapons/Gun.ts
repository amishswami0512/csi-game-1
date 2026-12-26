import { GUN, type WeaponStats } from '../config/balance';

const EPS = 1e-9;

/** Times the shots of whatever weapon is held: steady fire, bursts and spin-up. Independent of frame rate. */
export class Gun {
  private pullWait = 0;
  private burstLeft = 0;
  private burstWait = 0;
  private heldFor = 0;

  /** Call when the weapon changes. The new one fires at once. */
  reset(): void {
    this.pullWait = this.burstLeft = this.burstWait = this.heldFor = 0;
  }

  /** Returns how many shots leave the barrel in this slice of time. */
  update(dt: number, weapon: WeaponStats, rateBonus: number): number {
    const spin = weapon.spinUp > 0 ? Math.min(1, this.heldFor / weapon.spinUp) : 1;
    const rate = weapon.shotsPerSecond * (1 + rateBonus) * (GUN.spinStart + (1 - GUN.spinStart) * spin);
    this.heldFor += dt;

    let shots = 0;
    this.burstWait -= dt;
    while (this.burstLeft > 0 && this.burstWait <= EPS) {
      this.burstLeft--;
      this.burstWait += GUN.burstGap;
      shots++;
    }
    this.pullWait -= dt * rate;
    while (this.pullWait <= EPS) {
      this.pullWait += 1;
      this.burstLeft = weapon.burst - 1;
      this.burstWait = GUN.burstGap;
      shots++;
    }
    return shots;
  }
}

/** Directions for one shot. Pellets fan evenly across the cone with a little scatter; single bullets land anywhere in it. */
export function aimPellets(aim: number, weapon: WeaponStats, random: () => number): number[] {
  const { pellets, spread, rear } = weapon;
  const slot = spread / pellets;
  const front = Array.from({ length: pellets }, (_, i) => aim - spread / 2 + slot * (i + random()));
  return rear ? [...front, ...front.map((a) => a + Math.PI)] : front;
}
