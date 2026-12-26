import { GEMS } from '../config/balance';
import type { Circle } from '../bullets/BulletSystem';

export interface Gem {
  x: number;
  y: number;
  value: number;
  /** Zero until the player comes near. From then on it homes in, however fast they run. */
  speed: number;
  /** The single large crystal a mini-boss drops. */
  readonly big: boolean;
}

export class GemSystem {
  readonly gems: Gem[] = [];

  drop(x: number, y: number, value: number, big = false): void {
    let merged = 0;
    if (this.gems.length >= GEMS.maxCount) {
      const oldest = this.gems.findIndex((g) => !g.big);
      merged = this.gems.splice(Math.max(0, oldest), 1)[0]!.value;
    }
    this.gems.push({ x, y, value: value + merged, speed: 0, big });
  }

  /** Sends every gem on the map to the player, however far away it is. */
  pullAll(): void {
    for (const g of this.gems) g.speed = Math.max(g.speed, GEMS.waveEndSpeed);
  }

  /** Returns the XP collected in this slice of time, and whether a big crystal was part of it. */
  step(dt: number, player: Circle, pullRadius: number = GEMS.pullRadius): { xp: number; big: boolean } {
    const collected = { xp: 0, big: false };
    let kept = 0;
    for (const g of this.gems) {
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (g.speed > 0 || dist <= pullRadius) {
        g.speed = Math.min(GEMS.maxSpeed, g.speed + GEMS.pullAccel * dt);
        const move = g.speed * dt;
        if (dist <= player.radius + move) {
          collected.xp += g.value;
          collected.big ||= g.big;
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
