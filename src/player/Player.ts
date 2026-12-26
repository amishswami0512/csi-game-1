import { ARENA, PLAYER } from '../config/balance';
import { pushOut, type Rect } from '../core/geometry';

export class Player {
  x: number = ARENA.spawn.x;
  y: number = ARENA.spawn.y;
  vx = 0;
  vy = 0;
  aim = 0;
  speed: number = PLAYER.speed;
  defense: number = PLAYER.startDefense;
  readonly radius: number = PLAYER.radius;

  constructor(private readonly obstacles: readonly Rect[]) {}

  /** (ix, iy) is the raw key input, each -1, 0 or 1. */
  step(dt: number, ix: number, iy: number): void {
    const len = Math.hypot(ix, iy) || 1;
    const ease = 1 - Math.exp(-dt / PLAYER.accelTime);
    this.vx += ((ix / len) * this.speed - this.vx) * ease;
    this.vy += ((iy / len) * this.speed - this.vy) * ease;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    pushOut(this, this.radius, this.obstacles, ARENA.width, ARENA.height);
  }
}
