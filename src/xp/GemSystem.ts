import { GEMS } from '../config/balance';
import type { Circle } from '../bullets/BulletSystem';

export interface Gem {
  x: number;
  y: number;
  value: number;
  /** Zero until the player comes near. From then on it homes in, however fast they run. */
  speed: number;
}

export class GemSystem {
  readonly gems: Gem[] = [];

  drop(x: number, y: number, value: number): void {
    const merged = this.gems.length >= GEMS.maxCount ? this.gems.shift()!.value : 0;
    this.gems.push({ x, y, value: value + merged, speed: 0 });
  }

  /** Returns the XP collected in this slice of time. */
  step(dt: number, player: Circle): number {
    let collected = 0;
    let kept = 0;
    for (const g of this.gems) {
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (g.speed > 0 || dist <= GEMS.pullRadius) {
        g.speed = Math.min(GEMS.maxSpeed, g.speed + GEMS.pullAccel * dt);
        const move = g.speed * dt;
        if (dist <= player.radius + move) {
          collected += g.value;
          continue;
        }
        g.x += (dx / dist) * move;
        g.y += (dy / dist) * move;
      }
      this.gems[kept++] = g;
    }
    this.gems.length = kept;
    return collected;
  }
}
